import cors from 'cors'
import express, { type Express } from 'express'
import { AuthController } from './controllers/auth.controller.js'
import { BookingController } from './controllers/booking.controller.js'
import { EventController } from './controllers/event.controller.js'
import type { DatabaseStore } from './db/database.js'
import { authenticate, requireAdmin } from './middleware/auth.middleware.js'
import { errorHandler } from './middleware/error.middleware.js'
import { BookingRepository } from './repositories/booking.repository.js'
import { EventRepository } from './repositories/event.repository.js'
import type { IBookingRepository, IEventRepository, IUserRepository } from './repositories/interfaces.js'
import { UserRepository } from './repositories/user.repository.js'
import { createAuthRouter } from './routes/auth.routes.js'
import { createBookingRouter } from './routes/booking.routes.js'
import { createEventRouter } from './routes/event.routes.js'
import { AuthService } from './services/auth.service.js'
import { BookingService } from './services/booking.service.js'
import { EventService } from './services/event.service.js'

export interface CreateAppOptions {
  jwtSecret: string
  jwtExpiresIn?: string
  corsOrigin?: string
}

export interface AppRepositories {
  userRepo: IUserRepository
  eventRepo: IEventRepository
  bookingRepo: IBookingRepository
}

export function createAppWithRepositories(
  repos: AppRepositories,
  options: CreateAppOptions,
): Express {
  const app = express()
  app.use(cors({ origin: options.corsOrigin ?? '*' }))
  app.use(express.json())

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  const authService = new AuthService(repos.userRepo, options.jwtSecret, options.jwtExpiresIn ?? '2h')
  const eventService = new EventService(repos.eventRepo)
  const bookingService = new BookingService(repos.bookingRepo)

  const authController = new AuthController(authService)
  const eventController = new EventController(eventService)
  const bookingController = new BookingController(bookingService)

  const requireAuth = authenticate(options.jwtSecret)

  app.use('/api/auth', createAuthRouter(authController, requireAuth))
  app.use('/api/events', createEventRouter(eventController, bookingController, requireAuth, requireAdmin))
  app.use('/api/bookings', createBookingRouter(bookingController, requireAuth))

  app.use(errorHandler)
  return app
}

export function createApp(db: DatabaseStore, options: CreateAppOptions): Express {
  return createAppWithRepositories(
    {
      userRepo: new UserRepository(db),
      eventRepo: new EventRepository(db),
      bookingRepo: new BookingRepository(db),
    },
    options,
  )
}
