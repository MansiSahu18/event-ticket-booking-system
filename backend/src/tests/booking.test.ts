import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../app.js'
import { DatabaseStore } from '../db/database.js'

const jwtSecret = 'test-jwt-secret-with-plenty-of-entropy'

function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 86_400_000).toISOString()
}

function pastIso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 86_400_000).toISOString()
}

describe('Booking & Cancellation Business Rules (TDD)', () => {
  let db: DatabaseStore
  let app: ReturnType<typeof createApp>
  let adminToken: string
  let user1Token: string
  let user2Token: string
  let user1Id: string
  let user2Id: string

  beforeEach(async () => {
    db = await DatabaseStore.open(':memory:')
    app = createApp(db, { jwtSecret, jwtExpiresIn: '2h', corsOrigin: 'http://localhost:5173' })

    const now = new Date().toISOString()
    const adminId = randomUUID()
    user1Id = randomUUID()
    user2Id = randomUUID()
    const hash = await bcrypt.hash('Password123', 10)

    db.run(
      `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'ADMIN', ?, ?)`,
      [adminId, 'Admin', 'admin@example.com', hash, now, now],
    )
    db.run(
      `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'USER', ?, ?)`,
      [user1Id, 'User One', 'user1@example.com', hash, now, now],
    )
    db.run(
      `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'USER', ?, ?)`,
      [user2Id, 'User Two', 'user2@example.com', hash, now, now],
    )

    adminToken = jwt.sign({ userId: adminId, email: 'admin@example.com', role: 'ADMIN' }, jwtSecret)
    user1Token = jwt.sign({ userId: user1Id, email: 'user1@example.com', role: 'USER' }, jwtSecret)
    user2Token = jwt.sign({ userId: user2Id, email: 'user2@example.com', role: 'USER' }, jwtSecret)
  })

  afterEach(() => {
    db.close()
  })

  async function createSampleEvent(overrides: Partial<{
    eventCode: string
    ticketPrice: number
    totalSeats: number
    dateTime: string
  }> = {}) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: overrides.eventCode ?? `EVT-${Math.random().toString(36).slice(2, 7)}`,
        name: 'Symphony Under Stars',
        description: 'Live outdoor orchestra',
        venue: 'Grand Pavilion',
        category: 'Concert',
        dateTime: overrides.dateTime ?? futureIso(10),
        ticketPrice: overrides.ticketPrice ?? 50,
        totalSeats: overrides.totalSeats ?? 10,
      })
      .expect(201)
    return res.body.event as { id: string; availableSeats: number; ticketPrice: number }
  }

  it('requires authentication and books multiple tickets with accurate total and seat deduction', async () => {
    const event = await createSampleEvent({ ticketPrice: 75, totalSeats: 10 })

    await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 2 }).expect(401)

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 3 })
      .expect(201)

    expect(res.body.booking).toMatchObject({
      eventId: event.id,
      userId: user1Id,
      tickets: 3,
      totalPrice: 225,
      status: 'CONFIRMED',
    })

    const updated = await request(app).get(`/api/events/${event.id}`).expect(200)
    expect(updated.body.event.availableSeats).toBe(7)
  })

  it('rejects zero, negative, decimal, and over-capacity ticket counts without modifying seats', async () => {
    const event = await createSampleEvent({ totalSeats: 4 })

    for (const invalid of [0, -2, 1.5, 'two']) {
      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: invalid })
        .expect(400)
    }

    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 5 })
      .expect(409)

    const after = await request(app).get(`/api/events/${event.id}`).expect(200)
    expect(after.body.event.availableSeats).toBe(4)
  })

  it('rejects booking for past or already-started events', async () => {
    const pastEvent = await createSampleEvent({ dateTime: pastIso(1), totalSeats: 10 })

    const res = await request(app)
      .post(`/api/events/${pastEvent.id}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 2 })
      .expect(400)

    expect(res.body.error).toMatch(/started/i)

    const after = await request(app).get(`/api/events/${pastEvent.id}`).expect(200)
    expect(after.body.event.availableSeats).toBe(10)
  })

  it('preserves historical booking total price snapshot when event ticketPrice changes later', async () => {
    const event = await createSampleEvent({ ticketPrice: 60, totalSeats: 20 })

    const bookingRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 2 })
      .expect(201)

    expect(bookingRes.body.booking.totalPrice).toBe(120)

    await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 95 })
      .expect(200)

    const myBookings = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${user1Token}`)
      .expect(200)

    expect(myBookings.body.bookings).toHaveLength(1)
    expect(myBookings.body.bookings[0].totalPrice).toBe(120)
    expect(myBookings.body.bookings[0].event.ticketPrice).toBe(95)
  })

  it('prevents concurrent bookings from overselling available seats', async () => {
    const event = await createSampleEvent({ totalSeats: 3, ticketPrice: 40 })

    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 2 }),
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user2Token}`)
        .send({ tickets: 2 }),
    ])

    const statuses = [resA.status, resB.status].sort()
    expect(statuses).toEqual([201, 409])

    const after = await request(app).get(`/api/events/${event.id}`).expect(200)
    expect(after.body.event.availableSeats).toBe(1)

    // 3 simultaneous requests for 1 ticket each when only 1 seat remains
    const burst = await Promise.all([
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 1 }),
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user2Token}`)
        .send({ tickets: 1 }),
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 1 }),
    ])

    expect(burst.filter((r) => r.status === 201)).toHaveLength(1)
    expect(burst.filter((r) => r.status === 409)).toHaveLength(2)

    const finalEvent = await request(app).get(`/api/events/${event.id}`).expect(200)
    expect(finalEvent.body.event.availableSeats).toBe(0)
  })

  it('returns only the logged-in user bookings in GET /api/bookings/me', async () => {
    const event = await createSampleEvent({ totalSeats: 20 })

    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 2 })
      .expect(201)

    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ tickets: 3 })
      .expect(201)

    await request(app).get('/api/bookings/me').expect(401)

    const u1Bookings = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${user1Token}`)
      .expect(200)

    expect(u1Bookings.body.bookings).toHaveLength(1)
    expect(u1Bookings.body.bookings[0]).toMatchObject({
      tickets: 2,
      status: 'CONFIRMED',
      event: { id: event.id, name: 'Symphony Under Stars' },
    })
  })

  it('cancels own booking once, restores exact seats, and preserves cancelled booking history', async () => {
    const event = await createSampleEvent({ totalSeats: 10, ticketPrice: 50 })

    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 4 })
      .expect(201)

    const bookingId = booked.body.booking.id as string

    // Another user cannot cancel it
    await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${user2Token}`)
      .expect(403)

    // Owner cancels successfully
    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${user1Token}`)
      .expect(200)

    expect(cancelRes.body.booking).toMatchObject({
      id: bookingId,
      status: 'CANCELLED',
    })

    const afterCancel = await request(app).get(`/api/events/${event.id}`).expect(200)
    expect(afterCancel.body.event.availableSeats).toBe(10)

    // Repeated cancellation rejected and seats NOT restored twice
    await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${user1Token}`)
      .expect(409)

    const afterDoubleCancel = await request(app).get(`/api/events/${event.id}`).expect(200)
    expect(afterDoubleCancel.body.event.availableSeats).toBe(10)

    // History preserved
    const history = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${user1Token}`)
      .expect(200)
    expect(history.body.bookings[0].status).toBe('CANCELLED')
  })

  it('prevents cancellation after event starts and handles concurrent cancellation safely', async () => {
    const event = await createSampleEvent({ totalSeats: 10, dateTime: futureIso(5) })

    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ tickets: 2 })
      .expect(201)

    const bookingId = booked.body.booking.id as string

    // Concurrent cancellation attempt
    const [c1, c2] = await Promise.all([
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`),
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`),
    ])

    expect([c1.status, c2.status].sort()).toEqual([200, 409])
    const afterConcurrent = await request(app).get(`/api/events/${event.id}`).expect(200)
    expect(afterConcurrent.body.event.availableSeats).toBe(10)

    // Past-event cancellation check
    const booked2 = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ tickets: 1 })
      .expect(201)

    db.run('UPDATE events SET date_time = ? WHERE id = ?', [pastIso(1), event.id])

    await request(app)
      .post(`/api/bookings/${booked2.body.booking.id as string}/cancel`)
      .set('Authorization', `Bearer ${user2Token}`)
      .expect(400)
  })
})
