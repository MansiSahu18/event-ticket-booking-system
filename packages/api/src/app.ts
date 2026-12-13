import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import cors from 'cors'
import express, { type NextFunction, type Request, type Response } from 'express'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { DatabaseStore } from './db.js'
import { cancelBooking, createBooking, DomainError, type BookableEvent } from './domain/booking.js'

type AuthUser = { id: string; role: 'user' | 'admin' }
type AuthenticatedRequest = Request & { authUser?: AuthUser }
type EventRow = BookableEvent & {
  event_code: string
  name: string
  venue: string
  category: string
}

class HttpError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message)
  }
}

const registerSchema = z.object({
  email: z.email(),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
})

const bookingSchema = z.object({ tickets: z.number().int().min(1) })

export function createApp(database: DatabaseStore, jwtSecret: string) {
  const app = express()
  app.use(cors())
  app.use(express.json())

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok' })
  })

  app.post('/api/auth/register', async (request, response) => {
    const { email, password } = registerSchema.parse(request.body)
    if (database.query('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]).length) {
      throw new HttpError('An account with this email already exists.', 409)
    }

    const user = { id: randomUUID(), email: email.toLowerCase(), role: 'user' as const }
    const passwordHash = await bcrypt.hash(password, 10)
    database.run(
      'INSERT INTO users (id, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)',
      [user.id, user.email, passwordHash, user.role, new Date().toISOString()],
    )
    response.status(201).json({ token: signToken(user, jwtSecret), user })
  })

  app.post('/api/auth/login', async (request, response) => {
    const { email, password } = registerSchema.parse(request.body)
    const [user] = database.query<{
      id: string
      email: string
      role: AuthUser['role']
      password_hash: string
    }>('SELECT id, email, role, password_hash FROM users WHERE email = ?', [email.toLowerCase()])
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      throw new HttpError('Email or password is incorrect.', 401)
    }

    const authUser = { id: user.id, email: user.email, role: user.role }
    response.json({ token: signToken(authUser, jwtSecret), user: authUser })
  })

  app.get('/api/events', (request, response) => {
    response.json(listEvents(database, request.query))
  })

  app.get('/api/events/search', (request, response) => {
    response.json(listEvents(database, request.query))
  })

  app.post('/api/events/:id/book', authenticate(jwtSecret), (request, response) => {
    const { tickets } = bookingSchema.parse(request.body)
    const [event] = database.query<EventRow>(
      'SELECT id, starts_at AS startsAt, ticket_price AS ticketPrice, seats_available AS seatsAvailable FROM events WHERE id = ?',
      [request.params.id],
    )
    if (!event) throw new HttpError('Event not found.', 404)

    const booking = createBooking(event, tickets)
    const user = (request as AuthenticatedRequest).authUser!
    const id = randomUUID()
    const createdAt = new Date().toISOString()
    database.transaction((run) => {
      const changed = run(
        'UPDATE events SET seats_available = seats_available - ? WHERE id = ? AND seats_available >= ?',
        [tickets, event.id, tickets],
      )
      if (changed === 0) {
        throw new HttpError('Requested ticket count exceeds available seats.', 409)
      }
      run(
        `INSERT INTO bookings (id, user_id, event_id, tickets, total_price, status, created_at)
         VALUES (?, ?, ?, ?, ?, 'confirmed', ?)`,
        [id, user.id, event.id, tickets, booking.totalPrice, createdAt],
      )
    })
    response.status(201).json({ id, ...booking, totalPrice: booking.totalPrice, status: 'confirmed' })
  })

  app.get('/api/bookings/me', authenticate(jwtSecret), (request, response) => {
    const user = (request as AuthenticatedRequest).authUser!
    const bookings = database.query(
      `SELECT b.id, b.event_id AS eventId, e.name AS eventName, e.venue, e.starts_at AS startsAt,
              b.tickets, b.total_price AS totalPrice, b.status, b.created_at AS createdAt
       FROM bookings b JOIN events e ON e.id = b.event_id
       WHERE b.user_id = ? ORDER BY b.created_at DESC`,
      [user.id],
    )
    response.json(bookings)
  })

  app.post('/api/bookings/:id/cancel', authenticate(jwtSecret), (request, response) => {
    const user = (request as AuthenticatedRequest).authUser!
    const [booking] = database.query<{
      id: string
      user_id: string
      event_id: string
      tickets: number
      status: 'confirmed' | 'cancelled'
      startsAt: string
      ticketPrice: number
      seatsAvailable: number
    }>(
      `SELECT b.id, b.user_id, b.event_id, b.tickets, b.status, e.starts_at AS startsAt,
              e.ticket_price AS ticketPrice, e.seats_available AS seatsAvailable
       FROM bookings b JOIN events e ON e.id = b.event_id WHERE b.id = ?`,
      [request.params.id],
    )
    if (!booking) throw new HttpError('Booking not found.', 404)
    const cancellation = cancelBooking(
      { id: booking.id, userId: booking.user_id, eventId: booking.event_id, tickets: booking.tickets, status: booking.status },
      user.id,
      { id: booking.event_id, startsAt: booking.startsAt, ticketPrice: booking.ticketPrice, seatsAvailable: booking.seatsAvailable },
    )
    database.transaction((run) => {
      const changed = run(
        'UPDATE bookings SET status = ? WHERE id = ? AND status = ?',
        [cancellation.status, booking.id, 'confirmed'],
      )
      if (changed === 0) throw new HttpError('This booking has already been cancelled.', 409)
      run(
        'UPDATE events SET seats_available = seats_available + ? WHERE id = ?',
        [cancellation.seatsToRestore, booking.event_id],
      )
    })
    response.json({ id: booking.id, status: cancellation.status })
  })

  app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
    if (error instanceof z.ZodError) {
      response.status(400).json({ error: error.issues[0]?.message ?? 'Invalid request.' })
      return
    }
    if (error instanceof DomainError || error instanceof HttpError) {
      response.status(error.statusCode).json({ error: error.message })
      return
    }
    console.error(error)
    response.status(500).json({ error: 'An unexpected server error occurred.' })
  })

  return app
}

function listEvents(database: DatabaseStore, query: Request['query']) {
  const conditions = ['starts_at > ?']
  const values: (string | number)[] = [new Date().toISOString()]
  const filters = z
    .object({
      name: z.string().optional(),
      venue: z.string().optional(),
      category: z.string().optional(),
      from: z.iso.datetime().optional(),
      to: z.iso.datetime().optional(),
      minPrice: z.coerce.number().nonnegative().optional(),
      maxPrice: z.coerce.number().nonnegative().optional(),
    })
    .parse(query)

  for (const [column, value] of [
    ['name', filters.name],
    ['venue', filters.venue],
    ['category', filters.category],
  ] as const) {
    if (value) {
      conditions.push(`${column} LIKE ? COLLATE NOCASE`)
      values.push(`%${value}%`)
    }
  }
  if (filters.from) {
    conditions.push('starts_at >= ?')
    values.push(filters.from)
  }
  if (filters.to) {
    conditions.push('starts_at <= ?')
    values.push(filters.to)
  }
  if (filters.minPrice !== undefined) {
    conditions.push('ticket_price >= ?')
    values.push(filters.minPrice)
  }
  if (filters.maxPrice !== undefined) {
    conditions.push('ticket_price <= ?')
    values.push(filters.maxPrice)
  }

  return database.query(
    `SELECT id, event_code AS eventCode, name, venue, category, starts_at AS startsAt,
            ticket_price AS ticketPrice, seats_available AS seatsAvailable
     FROM events WHERE ${conditions.join(' AND ')} ORDER BY starts_at ASC`,
    values,
  )
}

function authenticate(jwtSecret: string): express.RequestHandler {
  return (request, _response, next) => {
    const token = request.headers.authorization?.replace(/^Bearer\s+/i, '')
    if (!token) {
      next(new HttpError('Authentication is required.', 401))
      return
    }
    try {
      const claims = z.object({ userId: z.string(), role: z.enum(['user', 'admin']) }).parse(
        jwt.verify(token, jwtSecret),
      )
      ;(request as AuthenticatedRequest).authUser = { id: claims.userId, role: claims.role }
      next()
    } catch {
      next(new HttpError('The authentication token is invalid or expired.', 401))
    }
  }
}

function signToken(user: AuthUser, secret: string) {
  return jwt.sign({ userId: user.id, role: user.role }, secret, { expiresIn: '2h' })
}
