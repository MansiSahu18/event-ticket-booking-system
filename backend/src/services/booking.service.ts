import type { BookingRepository } from '../repositories/booking.repository.js'
import type { BookingEntity, BookingWithEvent } from '../types/index.js'
import { ValidationError } from '../utils/errors.js'

export class BookingService {
  constructor(private readonly bookingRepo: BookingRepository) {}

  bookTickets(userId: string, eventId: string, tickets: number, now: Date = new Date()): BookingEntity {
    if (!Number.isInteger(tickets) || tickets < 1) {
      throw new ValidationError('Ticket count must be a whole number of at least 1.')
    }

    return this.bookingRepo.bookTicketsAtomically({
      userId,
      eventId,
      tickets,
      nowIso: now.toISOString(),
    })
  }

  getMyBookings(userId: string): BookingWithEvent[] {
    return this.bookingRepo.findByUserId(userId)
  }

  cancelBooking(
    bookingId: string,
    userId: string,
    now: Date = new Date(),
  ): { booking: BookingEntity; restoredSeats: number } {
    return this.bookingRepo.cancelBookingAtomically({
      bookingId,
      userId,
      nowIso: now.toISOString(),
    })
  }
}
