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

  list = async (req: Request, res: Response): Promise<void> => {
    const filters = searchEventsSchema.parse(req.query)
    const result = await this.eventService.listUpcoming(filters)
    res.status(200).json(result)
  }

  search = async (req: Request, res: Response): Promise<void> => {
    const filters = searchEventsSchema.parse(req.query)
    const result = await this.eventService.listUpcoming(filters)
    res.status(200).json(result)
  }

  getById = async (req: Request, res: Response): Promise<void> => {
    const event = await this.eventService.getEventById(String(req.params.id))
    res.status(200).json({ event })
  }

  create = async (req: Request, res: Response): Promise<void> => {
    const input = createEventSchema.parse(req.body)
    const event = await this.eventService.createEvent(input)
    res.status(201).json({ event })
  }

  update = async (req: Request, res: Response): Promise<void> => {
    const input = updateEventSchema.parse(req.body)
    const event = await this.eventService.updateEvent(String(req.params.id), input)
    res.status(200).json({ event })
  }

  remove = async (req: Request, res: Response): Promise<void> => {
    await this.eventService.deleteEvent(String(req.params.id))
    res.status(200).json({ message: 'Event deleted successfully.' })
  }

  addSeats = async (req: Request, res: Response): Promise<void> => {
    const { seats } = addSeatsSchema.parse(req.body)
    const event = await this.eventService.addSeats(String(req.params.id), seats)
    res.status(200).json({ event })
  }

  adminOverview = async (_req: Request, res: Response): Promise<void> => {
    const overview = await this.eventService.getAdminOverview()
    res.status(200).json(overview)
  }
}
