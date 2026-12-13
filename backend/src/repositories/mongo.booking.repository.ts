import {
  isValidObjectIdString,
  type MongoBookingDoc,
  type MongoEventDoc,
  type MongoModels,
  type MongoSessionLike,
} from '../db/mongo.types.js'
import type { BookingEntity, BookingWithEvent } from '../types/index.js'
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js'
import type { IBookingRepository } from './interfaces.js'

function isReplicaSetUnsupportedError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error)
  return /Transaction numbers are only allowed on a replica set/i.test(msg)
}

export class MongoBookingRepository implements IBookingRepository {
  constructor(private readonly models: MongoModels) {}

  async findByUserId(userId: string): Promise<BookingWithEvent[]> {
    if (!isValidObjectIdString(userId)) return []
    const docs = await this.models.BookingModel.find({ userId })
      .sort({ bookedAt: -1 })
      .populate('eventId')
      .lean()

    return docs.map((doc) => {
      const ev = doc.eventId as MongoEventDoc
      return {
        id: String(doc._id),
        userId: String(doc.userId),
        eventId: String(ev._id ?? doc.eventId),
        tickets: doc.tickets,
        totalPrice: doc.totalPrice,
        status: doc.status,
        bookedAt: new Date(doc.bookedAt).toISOString(),
        updatedAt: new Date(doc.updatedAt).toISOString(),
        event: {
          id: String(ev._id ?? doc.eventId),
          eventCode: ev.eventCode,
          name: ev.name,
          description: ev.description ?? '',
          venue: ev.venue,
          category: ev.category,
          dateTime: new Date(ev.dateTime).toISOString(),
          ticketPrice: ev.ticketPrice,
        },
      }
    })
  }

  async bookTicketsAtomically(params: {
    userId: string
    eventId: string
    tickets: number
    nowIso: string
  }): Promise<BookingEntity> {
    if (!isValidObjectIdString(params.eventId)) {
      throw new NotFoundError('Event not found.')
    }

    const runWithSession = async (session: MongoSessionLike | null): Promise<BookingEntity> => {
      const eventQuery = this.models.EventModel.findById(params.eventId)
      const event = session ? await eventQuery.session(session) : await eventQuery.lean()
      if (!event) {
        throw new NotFoundError('Event not found.')
      }

      const nowDate = new Date(params.nowIso)
      if (new Date(event.dateTime).getTime() <= nowDate.getTime()) {
        throw new ValidationError('Tickets cannot be booked after the event has started.')
      }

      if (params.tickets > event.availableSeats) {
        throw new ConflictError('Requested ticket count exceeds available seats.')
      }

      const updateQuery = this.models.EventModel.findOneAndUpdate(
        {
          _id: params.eventId,
          availableSeats: { $gte: params.tickets },
          dateTime: { $gt: nowDate },
        },
        { $inc: { availableSeats: -params.tickets } },
        session ? { new: true, session } : { new: true },
      )
      const updatedEvent = session ? await updateQuery.session(session) : await updateQuery.lean()
      if (!updatedEvent) {
        throw new ConflictError('Requested ticket count exceeds available seats.')
      }

      const totalPrice = Number((event.ticketPrice * params.tickets).toFixed(2))
      try {
        const created = (await this.models.BookingModel.create(
          [
            {
              userId: params.userId,
              eventId: params.eventId,
              tickets: params.tickets,
              totalPrice,
              status: 'CONFIRMED',
            },
          ],
          session ? { session } : undefined,
        )) as MongoBookingDoc[]

        return this.mapBookingDoc(created[0])
      } catch (err) {
        if (!session) {
          await this.models.EventModel.findByIdAndUpdate(params.eventId, {
            $inc: { availableSeats: params.tickets },
          }).lean()
        }
        throw err
      }
    }

    const session = await this.models.startSession()
    try {
      let booked!: BookingEntity
      try {
        await session.withTransaction(async () => {
          booked = await runWithSession(session)
        })
      } catch (err) {
        if (isReplicaSetUnsupportedError(err)) {
          booked = await runWithSession(null)
        } else {
          throw err
        }
      }
      return booked
    } finally {
      await session.endSession()
    }
  }

  async cancelBookingAtomically(params: {
    bookingId: string
    userId: string
    nowIso: string
  }): Promise<{ booking: BookingEntity; restoredSeats: number }> {
    if (!isValidObjectIdString(params.bookingId)) {
      throw new NotFoundError('Booking not found.')
    }

    const runWithSession = async (
      session: MongoSessionLike | null,
    ): Promise<{ booking: BookingEntity; restoredSeats: number }> => {
      const bookingQuery = this.models.BookingModel.findById(params.bookingId)
      const booking = session ? await bookingQuery.session(session) : await bookingQuery.lean()
      if (!booking) {
        throw new NotFoundError('Booking not found.')
      }

      if (String(booking.userId) !== params.userId) {
        throw new ForbiddenError('Only the user who created this booking can cancel it.')
      }

      if (booking.status !== 'CONFIRMED') {
        throw new ConflictError('This booking has already been cancelled.')
      }

      const eventQuery = this.models.EventModel.findById(String(booking.eventId))
      const event = session ? await eventQuery.session(session) : await eventQuery.lean()
      if (!event) {
        throw new NotFoundError('Associated event not found.')
      }

      if (new Date(event.dateTime).getTime() <= new Date(params.nowIso).getTime()) {
        throw new ValidationError('Bookings cannot be cancelled after the event has started.')
      }

      const flipQuery = this.models.BookingModel.findOneAndUpdate(
        { _id: params.bookingId, status: 'CONFIRMED' },
        { $set: { status: 'CANCELLED' } },
        session ? { new: true, session } : { new: true },
      )
      const cancelled = session ? await flipQuery.session(session) : await flipQuery.lean()
      if (!cancelled) {
        throw new ConflictError('This booking has already been cancelled.')
      }

      const restoreQuery = this.models.EventModel.findByIdAndUpdate(
        String(booking.eventId),
        { $inc: { availableSeats: booking.tickets } },
        session ? { session } : undefined,
      )
      if (session) await restoreQuery.session(session)
      else await restoreQuery.lean()

      return {
        booking: this.mapBookingDoc(cancelled),
        restoredSeats: booking.tickets,
      }
    }

    const session = await this.models.startSession()
    try {
      let result!: { booking: BookingEntity; restoredSeats: number }
      try {
        await session.withTransaction(async () => {
          result = await runWithSession(session)
        })
      } catch (err) {
        if (isReplicaSetUnsupportedError(err)) {
          result = await runWithSession(null)
        } else {
          throw err
        }
      }
      return result
    } finally {
      await session.endSession()
    }
  }

  private mapBookingDoc(doc: MongoBookingDoc): BookingEntity {
    return {
      id: String(doc._id),
      userId: String(doc.userId),
      eventId: String(doc.eventId),
      tickets: doc.tickets,
      totalPrice: doc.totalPrice,
      status: doc.status,
      bookedAt: new Date(doc.bookedAt).toISOString(),
      updatedAt: new Date(doc.updatedAt).toISOString(),
    }
  }
}
