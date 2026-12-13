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

describe('Events & Admin Management API (TDD)', () => {
  let db: DatabaseStore
  let app: ReturnType<typeof createApp>
  let adminToken: string
  let userToken: string
  let userId: string

  beforeEach(async () => {
    db = await DatabaseStore.open(':memory:')
    app = createApp(db, { jwtSecret, jwtExpiresIn: '2h', corsOrigin: 'http://localhost:5173' })

    const now = new Date().toISOString()
    const adminId = randomUUID()
    userId = randomUUID()
    const hash = await bcrypt.hash('Password123', 10)

    db.run(
      `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'ADMIN', ?, ?)`,
      [adminId, 'Admin', 'admin@example.com', hash, now, now],
    )
    db.run(
      `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'USER', ?, ?)`,
      [userId, 'Regular User', 'user@example.com', hash, now, now],
    )

    adminToken = jwt.sign({ userId: adminId, email: 'admin@example.com', role: 'ADMIN' }, jwtSecret)
    userToken = jwt.sign({ userId, email: 'user@example.com', role: 'USER' }, jwtSecret)
  })

  afterEach(() => {
    db.close()
  })

  it('creates an event as admin and rejects normal users and unauthenticated requests', async () => {
    const payload = {
      eventCode: 'EVT-CON-1',
      name: 'Indie Night',
      description: 'Live acoustic showcase',
      venue: 'Beacon Hall, Boston',
      category: 'Concert',
      dateTime: futureIso(10),
      ticketPrice: 45,
      totalSeats: 100,
    }

    await request(app).post('/api/events').send(payload).expect(401)

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send(payload)
      .expect(403)

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload)
      .expect(201)

    expect(res.body.event).toMatchObject({
      eventCode: 'EVT-CON-1',
      name: 'Indie Night',
      totalSeats: 100,
      availableSeats: 100,
      ticketPrice: 45,
    })
  })

  it('rejects duplicate event codes and invalid event payloads', async () => {
    const payload = {
      eventCode: 'EVT-DUP',
      name: 'Tech Conf',
      description: 'Annual conference',
      venue: 'Convention Center',
      category: 'Conference',
      dateTime: futureIso(15),
      ticketPrice: 120,
      totalSeats: 50,
    }

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload)
      .expect(201)

    const dup = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...payload, name: 'Another Event' })
      .expect(409)

    expect(dup.body.error).toMatch(/event code/i)

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...payload, eventCode: 'EVT-BAD', ticketPrice: -10 })
      .expect(400)

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...payload, eventCode: 'EVT-BAD2', totalSeats: 0 })
      .expect(400)
  })

  it('lists only upcoming events with pagination and excludes past events', async () => {
    const now = new Date().toISOString()
    db.run(
      `INSERT INTO events (id, event_code, name, description, venue, category, date_time, ticket_price, total_seats, available_seats, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['past-1', 'EVT-PAST', 'Past Show', 'Already started', 'Old Hall', 'Concert', pastIso(2), 30, 50, 50, now, now],
    )

    for (let i = 1; i <= 3; i++) {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: `EVT-UP-${i}`,
          name: `Upcoming ${i}`,
          description: 'Future event',
          venue: `Venue ${i}`,
          category: 'Concert',
          dateTime: futureIso(i * 5),
          ticketPrice: 30 * i,
          totalSeats: 50,
        })
        .expect(201)
    }

    const page1 = await request(app).get('/api/events?page=1&limit=2').expect(200)
    expect(page1.body.events).toHaveLength(2)
    expect(page1.body.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    })
    expect(page1.body.events.some((e: { eventCode: string }) => e.eventCode === 'EVT-PAST')).toBe(false)

    const page2 = await request(app).get('/api/events?page=2&limit=2').expect(200)
    expect(page2.body.events).toHaveLength(1)
  })

  it('supports searching and combining filters by name, venue, category, date range, and price range', async () => {
    const events = [
      {
        eventCode: 'EVT-S1',
        name: 'Summer Jazz Gala',
        description: 'Jazz outdoors',
        venue: 'Blue Note, Austin',
        category: 'Concert',
        dateTime: futureIso(5),
        ticketPrice: 60,
        totalSeats: 100,
      },
      {
        eventCode: 'EVT-S2',
        name: 'Winter Tech Summit',
        description: 'Cloud systems',
        venue: 'Pier 27, San Francisco',
        category: 'Conference',
        dateTime: futureIso(20),
        ticketPrice: 180,
        totalSeats: 200,
      },
      {
        eventCode: 'EVT-S3',
        name: 'Autumn Jazz Ensemble',
        description: 'Evening jazz',
        venue: 'Carnegie Hall, New York',
        category: 'Concert',
        dateTime: futureIso(30),
        ticketPrice: 110,
        totalSeats: 120,
      },
    ]

    for (const ev of events) {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(ev)
        .expect(201)
    }

    const byName = await request(app).get('/api/events/search?name=Jazz').expect(200)
    expect(byName.body.events).toHaveLength(2)

    const byVenue = await request(app).get('/api/events/search?venue=Austin').expect(200)
    expect(byVenue.body.events).toHaveLength(1)
    expect(byVenue.body.events[0].eventCode).toBe('EVT-S1')

    const byCategory = await request(app).get('/api/events/search?category=Conference').expect(200)
    expect(byCategory.body.events).toHaveLength(1)
    expect(byCategory.body.events[0].eventCode).toBe('EVT-S2')

    const byPrice = await request(app).get('/api/events/search?minPrice=100&maxPrice=150').expect(200)
    expect(byPrice.body.events).toHaveLength(1)
    expect(byPrice.body.events[0].eventCode).toBe('EVT-S3')

    const byDateRange = await request(app)
      .get(`/api/events/search?from=${encodeURIComponent(futureIso(10))}&to=${encodeURIComponent(futureIso(25))}`)
      .expect(200)
    expect(byDateRange.body.events).toHaveLength(1)
    expect(byDateRange.body.events[0].eventCode).toBe('EVT-S2')

    const combined = await request(app)
      .get('/api/events/search?name=Jazz&category=Concert&venue=New%20York&minPrice=90&maxPrice=130')
      .expect(200)
    expect(combined.body.events).toHaveLength(1)
    expect(combined.body.events[0].eventCode).toBe('EVT-S3')
  })

  it('updates events as admin while enforcing unique event codes and seat consistency', async () => {
    const e1 = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-U1',
        name: 'Event One',
        description: 'Desc 1',
        venue: 'Venue 1',
        category: 'Concert',
        dateTime: futureIso(10),
        ticketPrice: 50,
        totalSeats: 20,
      })
      .expect(201)

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-U2',
        name: 'Event Two',
        description: 'Desc 2',
        venue: 'Venue 2',
        category: 'Sports',
        dateTime: futureIso(12),
        ticketPrice: 40,
        totalSeats: 30,
      })
      .expect(201)

    const id1 = e1.body.event.id as string

    // Simulate 5 booked seats on e1 (totalSeats=20, availableSeats=15)
    db.run('UPDATE events SET available_seats = 15 WHERE id = ?', [id1])

    // Normal user rejected
    await request(app)
      .put(`/api/events/${id1}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Hacked' })
      .expect(403)

    // Duplicate code rejected
    await request(app)
      .put(`/api/events/${id1}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventCode: 'EVT-U2' })
      .expect(409)

    // Cannot reduce totalSeats below already booked seats (5)
    await request(app)
      .put(`/api/events/${id1}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ totalSeats: 4 })
      .expect(400)

    // Reducing totalSeats to 12 keeps 5 booked => availableSeats becomes 7
    const updated = await request(app)
      .put(`/api/events/${id1}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Event One Updated', totalSeats: 12 })
      .expect(200)

    expect(updated.body.event).toMatchObject({
      name: 'Event One Updated',
      totalSeats: 12,
      availableSeats: 7,
    })
  })

  it('deletes events safely and blocks deletion if bookings exist', async () => {
    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-DEL',
        name: 'Deletable Event',
        description: 'Desc',
        venue: 'Hall',
        category: 'Theatre',
        dateTime: futureIso(10),
        ticketPrice: 35,
        totalSeats: 40,
      })
      .expect(201)

    const eventId = created.body.event.id as string

    // Normal user rejected
    await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403)

    // Admin deletes cleanly when no bookings exist
    await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200)

    await request(app).get(`/api/events/${eventId}`).expect(404)

    // Create another event with an existing booking
    const createdWithBooking = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-PROTECTED',
        name: 'Booked Event',
        description: 'Desc',
        venue: 'Hall',
        category: 'Theatre',
        dateTime: futureIso(10),
        ticketPrice: 35,
        totalSeats: 40,
      })
      .expect(201)

    const bookedEventId = createdWithBooking.body.event.id as string
    const now = new Date().toISOString()
    db.run(
      `INSERT INTO bookings (id, user_id, event_id, tickets, total_price, status, booked_at, updated_at)
       VALUES (?, ?, ?, 2, 70, 'CONFIRMED', ?, ?)`,
      [randomUUID(), userId, bookedEventId, now, now],
    )

    await request(app)
      .delete(`/api/events/${bookedEventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409)
  })

  it('allows admin to add seats and rejects invalid quantities or normal users', async () => {
    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-SEATS',
        name: 'Expandable Event',
        description: 'Desc',
        venue: 'Arena',
        category: 'Concert',
        dateTime: futureIso(10),
        ticketPrice: 80,
        totalSeats: 50,
      })
      .expect(201)

    const eventId = created.body.event.id as string

    await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 25 })
      .expect(403)

    for (const invalid of [0, -10, 2.5]) {
      await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: invalid })
        .expect(400)
    }

    const res = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 })
      .expect(200)

    expect(res.body.event).toMatchObject({
      totalSeats: 100,
      availableSeats: 100,
    })
  })

  it('provides admin overview stats and enforces admin role', async () => {
    await request(app)
      .get('/api/events/admin/overview')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403)

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-OV',
        name: 'Overview Event',
        description: 'Desc',
        venue: 'Hall',
        category: 'Concert',
        dateTime: futureIso(8),
        ticketPrice: 50,
        totalSeats: 80,
      })
      .expect(201)

    const res = await request(app)
      .get('/api/events/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200)

    expect(res.body.stats).toMatchObject({
      totalEvents: 1,
      upcomingEvents: 1,
      totalBookings: 0,
      totalAvailableSeats: 80,
    })
    expect(res.body.events).toHaveLength(1)
  })
})
