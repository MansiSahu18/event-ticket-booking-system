import cors from 'cors'
import express, { type Express } from 'express'
import { AuthController } from './controllers/auth.controller.js'
import type { DatabaseStore } from './db/database.js'
import { authenticate } from './middleware/auth.middleware.js'
import { errorHandler } from './middleware/error.middleware.js'
import { UserRepository } from './repositories/user.repository.js'
import { createAuthRouter } from './routes/auth.routes.js'
import { AuthService } from './services/auth.service.js'

export interface CreateAppOptions {
  jwtSecret: string
  jwtExpiresIn?: string
  corsOrigin?: string
}

export function createApp(db: DatabaseStore, options: CreateAppOptions): Express {
  const app = express()
  app.use(cors({ origin: options.corsOrigin ?? '*' }))
  app.use(express.json())

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  const userRepo = new UserRepository(db)
  const authService = new AuthService(userRepo, options.jwtSecret, options.jwtExpiresIn ?? '2h')
  const authController = new AuthController(authService)
  const requireAuth = authenticate(options.jwtSecret)

  app.use('/api/auth', createAuthRouter(authController, requireAuth))

  app.use(errorHandler)
  return app
}
