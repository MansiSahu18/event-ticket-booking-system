import { Router, type RequestHandler } from 'express'
import type { EventController } from '../controllers/event.controller.js'

export function createEventRouter(
  controller: EventController,
  requireAuth: RequestHandler,
  requireAdmin: RequestHandler,
): Router {
  const router = Router()

  router.get('/', controller.list)
  router.get('/search', controller.search)
  router.get('/admin/overview', requireAuth, requireAdmin, controller.adminOverview)
  router.get('/:id', controller.getById)

  router.post('/', requireAuth, requireAdmin, controller.create)
  router.put('/:id', requireAuth, requireAdmin, controller.update)
  router.delete('/:id', requireAuth, requireAdmin, controller.remove)
  router.post('/:id/add-seats', requireAuth, requireAdmin, controller.addSeats)

  return router
}
