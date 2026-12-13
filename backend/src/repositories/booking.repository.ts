import { randomUUID } from 'node:crypto'
import type { DatabaseStore } from '../db/database.js'
import type { BookingEntity, BookingStatus, BookingWithEvent } from '../types/index.js'
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js'
import type { IBookingRepository } from './interfaces.js'

interface BookingEventJoinRow extends Record<string, unknown> {
  id: string
  user_id: string
  event_id: string
  tickets: number
  total_price: number
  status: BookingStatus
  booked_at: string
  updated_at: string
  event_code: string
  event_name: string
  event_description: string
  event_venue: string
  event_category: string
  event_date_time: string
  event_ticket_price: number
}

interface EventTxRow extends Record<string, unknown> {
  id: string
  date_time: string
  ticket_price: number
  available_seats: number
}

interface BookingCancelTxRow extends Record<string, unknown> {
  id: string
  user_id: string
  event_id: string
  tickets: number
  total_price: number
  status: BookingStatus
  booked_at: string
  updated_at: string
  event_date_time: string
}

export class BookingRepository implements IBookingRepository {
  constructor(private readonly db: DatabaseStore) {}

  findByUserId(userId: string): BookingWithEvent[] {
    const rows = this.db.query<BookingEventJoinRow>(
      `SELECT
         b.id, b.user_id, b.event_id, b.tickets, b.total_price, b.status, b.booked_at, b.updated_at,
         e.event_code, e.name AS event_name, e.description AS event_description,
         e.venue AS event_venue, e.category AS event_category,
         e.date_time AS event_date_time, e.ticket_price AS event_ticket_price
       FROM bookings b
       JOIN events e ON e.id = b.event_id
       WHERE b.user_id = ?
       ORDER BY b.booked_at DESC`,
      [userId],
    )

    return rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      eventId: row.event_id,
      tickets: row.tickets,
      totalPrice: row.total_price,
      status: row.status,
      bookedAt: row.booked_at,
      updatedAt: row.updated_at,
      event: {
        id: row.event_id,
        eventCode: row.event_code,
        name: row.event_name,
        description: row.event_description,
        venue: row.event_venue,
        category: row.event_category,
        dateTime: row.event_date_time,
        ticketPrice: row.event_ticket_price,
      },
    }))
  }

  bookTicketsAtomically(params: {
    userId: string
    eventId: string
    tickets: number
    nowIso: string
  }): BookingEntity {
    return this.db.transaction((tx) => {
      const event = tx.queryOne<EventTxRow>(
        'SELECT id, date_time, ticket_price, available_seats FROM events WHERE id = ?',
        [params.eventId],
      )

      if (!event) {
        throw new NotFoundError('Event not found.')
      }

      if (new Date(event.date_time).getTime() <= new Date(params.nowIso).getTime()) {
        throw new ValidationError('Tickets cannot be booked after the event has started.')
      }

      if (params.tickets > event.available_seats) {
        throw new ConflictError('Requested ticket count exceeds available seats.')
      }

      const updatedSeats = tx.run(
        `UPDATE events
         SET available_seats = available_seats - ?, updated_at = ?
         WHERE id = ? AND available_seats >= ?`,
        [params.tickets, params.nowIso, params.eventId, params.tickets],
      )

      if (updatedSeats !== 1) {
        throw new ConflictError('Requested ticket count exceeds available seats.')
      }

      const bookingId = randomUUID()
      const totalPrice = Number((event.ticket_price * params.tickets).toFixed(2))

      tx.run(
        `INSERT INTO bookings (id, user_id, event_id, tickets, total_price, status, booked_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'CONFIRMED', ?, ?)`,
        [bookingId, params.userId, params.eventId, params.tickets, totalPrice, params.nowIso, params.nowIso],
      )

      return {
        id: bookingId,
        userId: params.userId,
        eventId: params.eventId,
        tickets: params.tickets,
        totalPrice,
        status: 'CONFIRMED',
        bookedAt: params.nowIso,
        updatedAt: params.nowIso,
      }
    })
  }

  cancelBookingAtomically(params: {
    bookingId: string
    userId: string
    nowIso: string
  }): { booking: BookingEntity; restoredSeats: number } {
    return this.db.transaction((tx) => {
      const booking = tx.queryOne<BookingCancelTxRow>(
        `SELECT b.id, b.user_id, b.event_id, b.tickets, b.total_price, b.status,
                b.booked_at, b.updated_at, e.date_time AS event_date_time
         FROM bookings b
         JOIN events e ON e.id = b.event_id
         WHERE b.id = ?`,
        [params.bookingId],
      )

      if (!booking) {
        throw new NotFoundError('Booking not found.')
      }

      if (booking.user_id !== params.userId) {
        throw new ForbiddenError('Only the user who created this booking can cancel it.')
      }

      if (booking.status !== 'CONFIRMED') {
        throw new ConflictError('This booking has already been cancelled.')
      }

      if (new Date(booking.event_date_time).getTime() <= new Date(params.nowIso).getTime()) {
        throw new ValidationError('Bookings cannot be cancelled after the event has started.')
      }

      const updatedBooking = tx.run(
        `UPDATE bookings
         SET status = 'CANCELLED', updated_at = ?
         WHERE id = ? AND status = 'CONFIRMED'`,
        [params.nowIso, params.bookingId],
      )

      if (updatedBooking !== 1) {
        throw new ConflictError('This booking has already been cancelled.')
      }

      tx.run(
        `UPDATE events
         SET available_seats = available_seats + ?, updated_at = ?
         WHERE id = ?`,
        [booking.tickets, params.nowIso, booking.event_id],
      )

      return {
        booking: {
          id: booking.id,
          userId: booking.user_id,
          eventId: booking.event_id,
          tickets: booking.tickets,
          totalPrice: booking.total_price,
          status: 'CANCELLED',
          bookedAt: booking.booked_at,
          updatedAt: params.nowIso,
        },
        restoredSeats: booking.tickets,
      }
    })
  }
}
