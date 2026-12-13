import { Router, type RequestHandler } from 'express'
import type { BookingController } from '../controllers/booking.controller.js'

export function createBookingRouter(
  controller: BookingController,
  requireAuth: RequestHandler,
): Router {
  const router = Router()

  router.get('/me', requireAuth, controller.myBookings)
  router.post('/:id/cancel', requireAuth, controller.cancel)

  return router
}
