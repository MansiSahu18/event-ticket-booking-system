import { describe, expect, it } from 'vitest'
import { cancelBooking, createBooking, DomainError } from '../src/domain/booking.js'

const event = {
  id: 'event-1',
  startsAt: '2027-01-01T20:00:00.000Z',
  ticketPrice: 25,
  seatsAvailable: 4,
}

const now = new Date('2026-12-01T12:00:00.000Z')

describe('createBooking', () => {
  it('calculates the total using the event price and ticket count', () => {
    expect(createBooking(event, 2, now)).toEqual({
      eventId: 'event-1',
      tickets: 2,
      totalPrice: 50,
    })
  })

  describe('cancelBooking', () => {
    const booking = {
      id: 'booking-1',
      userId: 'user-1',
      eventId: event.id,
      tickets: 2,
      status: 'confirmed' as const,
    }

    it('cancels a confirmed booking and restores its ticket count', () => {
      expect(cancelBooking(booking, 'user-1', event, now)).toEqual({
        status: 'cancelled',
        seatsToRestore: 2,
      })
    })

    it('rejects cancellation by another user', () => {
      expect(() => cancelBooking(booking, 'user-2', event, now)).toThrow(DomainError)
    })

    it('rejects repeated cancellation and cancellation after the event starts', () => {
      expect(() =>
        cancelBooking({ ...booking, status: 'cancelled' }, 'user-1', event, now),
      ).toThrow(DomainError)

      expect(() =>
        cancelBooking(booking, 'user-1', { ...event, startsAt: '2026-11-30T20:00:00.000Z' }, now),
      ).toThrow(DomainError)
    })
  })

  it('rejects non-integer and zero ticket counts', () => {
    for (const tickets of [0, 1.5, -1]) {
      expect(() => createBooking(event, tickets, now)).toThrow(DomainError)
    }
  })

  it('rejects requests exceeding availability without changing the event', () => {
    const soldEvent = { ...event }
    expect(() => createBooking(soldEvent, 5, now)).toThrow(DomainError)
    expect(soldEvent.seatsAvailable).toBe(4)
  })

  it('rejects booking an event that has already started', () => {
    const startedEvent = { ...event, startsAt: '2026-11-30T20:00:00.000Z' }
    expect(() => createBooking(startedEvent, 1, now)).toThrow(DomainError)
  })
})
