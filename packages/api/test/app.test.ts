import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { DatabaseStore } from '../src/db.js'

const jwtSecret = 'test-secret-with-enough-entropy'

describe('booking API', () => {
  let directory: string
  let app: ReturnType<typeof createApp>

  beforeEach(async () => {
    directory = mkdtempSync(join(tmpdir(), 'encore-api-test-'))
    const database = await DatabaseStore.open(join(directory, 'test.sqlite'))
    app = createApp(database, jwtSecret)
  })

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true })
  })

  it('requires authentication and books tickets while updating available seats', async () => {
    const events = await request(app).get('/api/events').expect(200)
    const event = events.body[0] as { id: string; seatsAvailable: number }

    await request(app)
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 2 })
      .expect(401)

    const registration = await request(app)
      .post('/api/auth/register')
      .send({ email: 'person@example.com', password: 'strong-password' })
      .expect(201)

    const booking = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${registration.body.token as string}`)
      .send({ tickets: 2 })
      .expect(201)

    expect(booking.body).toMatchObject({ tickets: 2, totalPrice: 178, status: 'confirmed' })
    const updatedEvents = await request(app).get('/api/events').expect(200)
    expect((updatedEvents.body[0] as { seatsAvailable: number }).seatsAvailable).toBe(
      event.seatsAvailable - 2,
    )
  })

  it("cancels the owner's booking once and restores the seats", async () => {
    const registration = await request(app)
      .post('/api/auth/register')
      .send({ email: 'another@example.com', password: 'strong-password' })
      .expect(201)
    const events = await request(app).get('/api/events').expect(200)
    const event = events.body[0] as { id: string; seatsAvailable: number }
    const auth = `Bearer ${registration.body.token as string}`
    const booking = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', auth)
      .send({ tickets: 1 })
      .expect(201)

    await request(app)
      .post(`/api/bookings/${booking.body.id as string}/cancel`)
      .set('Authorization', auth)
      .expect(200, { id: booking.body.id, status: 'cancelled' })
    await request(app)
      .post(`/api/bookings/${booking.body.id as string}/cancel`)
      .set('Authorization', auth)
      .expect(400)

    const updatedEvents = await request(app).get('/api/events').expect(200)
    expect((updatedEvents.body[0] as { seatsAvailable: number }).seatsAvailable).toBe(
      event.seatsAvailable,
    )
  })
})
