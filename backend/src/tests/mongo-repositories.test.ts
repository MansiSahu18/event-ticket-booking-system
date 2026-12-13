import { describe, expect, it, vi } from 'vitest'
import { resolveSrvUriViaDoh } from '../db/mongo.js'
import { MongoUserRepository } from '../repositories/mongo.user.repository.js'
import { MongoEventRepository } from '../repositories/mongo.event.repository.js'
import { MongoBookingRepository } from '../repositories/mongo.booking.repository.js'
import type { MongoModels } from '../db/mongo.types.js'
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js'

function createMockSession() {
  return {
    withTransaction: vi.fn(async (fn: () => Promise<unknown>) => fn()),
    endSession: vi.fn(async () => {}),
  }
}

describe('MongoDB / Mongoose Repositories (TDD)', () => {
  it('MongoUserRepository normalizes email and maps user documents', async () => {
    const createdDoc = {
      _id: '507f1f77bcf86cd799439011',
      name: 'Mansi Sahu',
      email: 'mansi@example.com',
      passwordHash: 'hashed',
      role: 'USER',
      createdAt: new Date('2026-12-13T10:00:00.000Z'),
      updatedAt: new Date('2026-12-13T10:00:00.000Z'),
    }

    const models = {
      UserModel: {
        findOne: vi.fn(() => ({ lean: async () => createdDoc })),
        findById: vi.fn(() => ({ lean: async () => createdDoc })),
        create: vi.fn(async () => createdDoc),
      },
    } as unknown as MongoModels

    const repo = new MongoUserRepository(models)
    const found = await repo.findByEmail('MANSI@Example.com')
    expect(models.UserModel.findOne).toHaveBeenCalledWith({ email: 'mansi@example.com' })
    expect(found?.id).toBe('507f1f77bcf86cd799439011')
    expect(found?.role).toBe('USER')

    const created = await repo.create({
      name: 'Mansi Sahu',
      email: 'MANSI@Example.com',
      passwordHash: 'hashed',
    })
    expect(created.email).toBe('mansi@example.com')
  })

  it('MongoEventRepository builds combined search queries and atomic addSeats updates', async () => {
    const future = new Date('2027-02-01T18:00:00.000Z')
    const eventDoc = {
      _id: '507f1f77bcf86cd799439022',
      eventCode: 'EVT-900',
      name: 'Jazz Night',
      description: 'Live jazz',
      venue: 'Blue Note, Austin',
      category: 'Concert',
      dateTime: future,
      ticketPrice: 75,
      totalSeats: 100,
      availableSeats: 100,
      createdAt: new Date(),
      updatedAt: new Date(),
    }

    const chain = {
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      lean: vi.fn(async () => [eventDoc]),
    }

    const models = {
      EventModel: {
        find: vi.fn(() => chain),
        countDocuments: vi.fn(async () => 1),
        findByIdAndUpdate: vi.fn(() => ({ lean: async () => ({ ...eventDoc, totalSeats: 150, availableSeats: 150 }) })),
      },
    } as unknown as MongoModels

    const repo = new MongoEventRepository(models)
    const res = await repo.findUpcoming(
      {
        name: 'Jazz',
        venue: 'Austin',
        category: 'Concert',
        minPrice: 50,
        maxPrice: 100,
        page: 1,
        limit: 10,
      },
      '2026-12-13T00:00:00.000Z',
    )

    expect(res.events).toHaveLength(1)
    expect(res.pagination.total).toBe(1)
    expect(models.EventModel.find).toHaveBeenCalledWith(
      expect.objectContaining({
        ticketPrice: { $gte: 50, $lte: 100 },
      }),
    )

    const expanded = await repo.addSeats('507f1f77bcf86cd799439022', 50)
    expect(models.EventModel.findByIdAndUpdate).toHaveBeenCalledWith(
      '507f1f77bcf86cd799439022',
      { $inc: { totalSeats: 50, availableSeats: 50 } },
      { new: true },
    )
    expect(expanded.totalSeats).toBe(150)
  })

  it('MongoBookingRepository books atomically inside a transaction and prevents oversell', async () => {
    const session = createMockSession()
    const future = new Date('2027-03-01T18:00:00.000Z')
    const eventDoc = {
      _id: '507f1f77bcf86cd799439033',
      ticketPrice: 50,
      dateTime: future,
      availableSeats: 4,
    }
    const bookingDoc = {
      _id: '507f1f77bcf86cd799439044',
      userId: '507f1f77bcf86cd799439011',
      eventId: '507f1f77bcf86cd799439033',
      tickets: 2,
      totalPrice: 100,
      status: 'CONFIRMED',
      bookedAt: new Date('2026-12-13T12:00:00.000Z'),
      updatedAt: new Date('2026-12-13T12:00:00.000Z'),
    }

    const models = {
      startSession: vi.fn(async () => session),
      EventModel: {
        findById: vi.fn(() => ({ session: vi.fn(async () => eventDoc) })),
        findOneAndUpdate: vi.fn(() => ({ session: vi.fn(async () => ({ ...eventDoc, availableSeats: 2 })) })),
      },
      BookingModel: {
        create: vi.fn(async () => [bookingDoc]),
      },
    } as unknown as MongoModels

    const repo = new MongoBookingRepository(models)
    const booked = await repo.bookTicketsAtomically({
      userId: '507f1f77bcf86cd799439011',
      eventId: '507f1f77bcf86cd799439033',
      tickets: 2,
      nowIso: '2026-12-13T10:00:00.000Z',
    })

    expect(session.withTransaction).toHaveBeenCalledTimes(1)
    expect(booked.totalPrice).toBe(100)
    expect(booked.status).toBe('CONFIRMED')

    // Simulate concurrent race where findOneAndUpdate returns null
    ;(models.EventModel.findOneAndUpdate as ReturnType<typeof vi.fn>).mockReturnValueOnce({
      session: vi.fn(async () => null),
    })

    await expect(
      repo.bookTicketsAtomically({
        userId: '507f1f77bcf86cd799439011',
        eventId: '507f1f77bcf86cd799439033',
        tickets: 2,
        nowIso: '2026-12-13T10:00:00.000Z',
      }),
    ).rejects.toThrow(ConflictError)
  })

  it('MongoBookingRepository enforces ownership, deadline, and single-cancellation on cancel', async () => {
    const session = createMockSession()
    const future = new Date('2027-03-01T18:00:00.000Z')
    const bookingDoc = {
      _id: '507f1f77bcf86cd799439044',
      userId: 'user-1',
      eventId: 'event-1',
      tickets: 3,
      totalPrice: 150,
      status: 'CONFIRMED',
      bookedAt: new Date(),
      updatedAt: new Date(),
    }

    const models = {
      startSession: vi.fn(async () => session),
      EventModel: {
        findById: vi.fn(() => ({ session: vi.fn(async () => ({ _id: 'event-1', dateTime: future })) })),
        findByIdAndUpdate: vi.fn(() => ({ session: vi.fn(async () => ({})) })),
      },
      BookingModel: {
        findById: vi.fn(() => ({ session: vi.fn(async () => bookingDoc) })),
        findOneAndUpdate: vi.fn(() => ({
          session: vi.fn(async () => ({ ...bookingDoc, status: 'CANCELLED' })),
        })),
      },
    } as unknown as MongoModels

    const repo = new MongoBookingRepository(models)

    await expect(
      repo.cancelBookingAtomically({
        bookingId: '507f1f77bcf86cd799439044',
        userId: 'other-user',
        nowIso: '2026-12-13T10:00:00.000Z',
      }),
    ).rejects.toThrow(ForbiddenError)

    const result = await repo.cancelBookingAtomically({
      bookingId: '507f1f77bcf86cd799439044',
      userId: 'user-1',
      nowIso: '2026-12-13T10:00:00.000Z',
    })
    expect(result.restoredSeats).toBe(3)
    expect(result.booking.status).toBe('CANCELLED')
    expect(models.EventModel.findByIdAndUpdate).toHaveBeenCalledWith(
      'event-1',
      { $inc: { availableSeats: 3 } },
      { session },
    )

    // Missing booking -> NotFoundError
    ;(models.BookingModel.findById as ReturnType<typeof vi.fn>).mockReturnValueOnce({
      session: vi.fn(async () => null),
    })
    await expect(
      repo.cancelBookingAtomically({
        bookingId: '507f1f77bcf86cd799439099',
        userId: 'user-1',
        nowIso: '2026-12-13T10:00:00.000Z',
      }),
    ).rejects.toThrow(NotFoundError)

    // Past event -> ValidationError
    ;(models.EventModel.findById as ReturnType<typeof vi.fn>).mockReturnValueOnce({
      session: vi.fn(async () => ({ _id: 'event-1', dateTime: new Date('2025-01-01T00:00:00.000Z') })),
    })
    await expect(
      repo.cancelBookingAtomically({
        bookingId: '507f1f77bcf86cd799439044',
        userId: 'user-1',
        nowIso: '2026-12-13T10:00:00.000Z',
      }),
    ).rejects.toThrow(ValidationError)
  })

  it('resolveSrvUriViaDoh expands mongodb+srv URIs and falls back across DoH endpoints', async () => {
    const mockFetch = vi.fn(async (url: string) => {
      if (url.startsWith('https://1.1.1.1')) {
        throw new TypeError('fetch failed')
      }
      if (url.includes('type=SRV')) {
        return {
          ok: true,
          json: async () => ({
            Answer: [
              { data: '0 0 27017 shard-00-00.example.mongodb.net.' },
              { data: '0 0 27017 shard-00-01.example.mongodb.net.' },
            ],
          }),
        }
      }
      return {
        ok: true,
        json: async () => ({
          Answer: [{ data: '"authSource=admin&replicaSet=atlas-xyz"' }],
        }),
      }
    })

    const resolved = await resolveSrvUriViaDoh(
      'mongodb+srv://user:pass@cluster0.example.mongodb.net/encore_events?retryWrites=true&w=majority',
      mockFetch as unknown as typeof fetch,
    )

    expect(resolved).toContain('mongodb://user:pass@shard-00-00.example.mongodb.net:27017,shard-00-01.example.mongodb.net:27017/encore_events?')
    expect(resolved).toContain('tls=true')
    expect(resolved).toContain('authSource=admin')
    expect(resolved).toContain('replicaSet=atlas-xyz')
    expect(resolved).toContain('retryWrites=true')
  })
})
