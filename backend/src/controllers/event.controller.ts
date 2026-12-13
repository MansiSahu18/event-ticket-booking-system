import type { Request, Response } from 'express'
import type { EventService } from '../services/event.service.js'
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsSchema,
  updateEventSchema,
} from '../validators/event.validator.js'

export class EventController {
  constructor(private readonly eventService: EventService) {}

  list = (req: Request, res: Response): void => {
    const filters = searchEventsSchema.parse(req.query)
    const result = this.eventService.listUpcoming(filters)
    res.status(200).json(result)
  }

  search = (req: Request, res: Response): void => {
    const filters = searchEventsSchema.parse(req.query)
    const result = this.eventService.listUpcoming(filters)
    res.status(200).json(result)
  }

  getById = (req: Request, res: Response): void => {
    const event = this.eventService.getEventById(String(req.params.id))
    res.status(200).json({ event })
  }

  create = (req: Request, res: Response): void => {
    const input = createEventSchema.parse(req.body)
    const event = this.eventService.createEvent(input)
    res.status(201).json({ event })
  }

  update = (req: Request, res: Response): void => {
    const input = updateEventSchema.parse(req.body)
    const event = this.eventService.updateEvent(String(req.params.id), input)
    res.status(200).json({ event })
  }

  remove = (req: Request, res: Response): void => {
    this.eventService.deleteEvent(String(req.params.id))
    res.status(200).json({ message: 'Event deleted successfully.' })
  }

  addSeats = (req: Request, res: Response): void => {
    const { seats } = addSeatsSchema.parse(req.body)
    const event = this.eventService.addSeats(String(req.params.id), seats)
    res.status(200).json({ event })
  }

  adminOverview = (_req: Request, res: Response): void => {
    const overview = this.eventService.getAdminOverview()
    res.status(200).json(overview)
  }
}
