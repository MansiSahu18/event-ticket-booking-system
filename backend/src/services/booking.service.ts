import type { IBookingRepository } from '../repositories/interfaces.js'
import type { BookingEntity, BookingWithEvent } from '../types/index.js'
import { ValidationError } from '../utils/errors.js'

export class BookingService {
  constructor(private readonly bookingRepo: IBookingRepository) {}

  async bookTickets(
    userId: string,
    eventId: string,
    tickets: number,
    now: Date = new Date(),
  ): Promise<BookingEntity> {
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

  async getMyBookings(userId: string): Promise<BookingWithEvent[]> {
    return this.bookingRepo.findByUserId(userId)
  }

  async cancelBooking(
    bookingId: string,
    userId: string,
    now: Date = new Date(),
  ): Promise<{ booking: BookingEntity; restoredSeats: number }> {
    return this.bookingRepo.cancelBookingAtomically({
      bookingId,
      userId,
      nowIso: now.toISOString(),
    })
  }
}
