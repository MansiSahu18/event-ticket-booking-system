import type { IEventRepository, PaginatedEvents } from '../repositories/interfaces.js'
import type { EventEntity } from '../types/index.js'
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors.js'
import type {
  CreateEventInput,
  SearchEventsInput,
  UpdateEventInput,
} from '../validators/event.validator.js'

export class EventService {
  constructor(private readonly eventRepo: IEventRepository) {}

  async listUpcoming(filters: SearchEventsInput): Promise<PaginatedEvents> {
    if (
      filters.minPrice !== undefined &&
      filters.maxPrice !== undefined &&
      filters.minPrice > filters.maxPrice
    ) {
      throw new ValidationError('Minimum price cannot exceed maximum price.')
    }
    return this.eventRepo.findUpcoming(filters, new Date().toISOString())
  }

  async getEventById(id: string): Promise<EventEntity> {
    const event = await this.eventRepo.findById(id)
    if (!event) {
      throw new NotFoundError('Event not found.')
    }
    return event
  }

  async createEvent(input: CreateEventInput): Promise<EventEntity> {
    const existing = await this.eventRepo.findByCode(input.eventCode)
    if (existing) {
      throw new ConflictError(`An event with event code "${input.eventCode}" already exists.`)
    }
    return this.eventRepo.create(input)
  }

  async updateEvent(id: string, input: UpdateEventInput): Promise<EventEntity> {
    const existing = await this.eventRepo.findById(id)
    if (!existing) {
      throw new NotFoundError('Event not found.')
    }

    if (input.eventCode && input.eventCode.trim().toLowerCase() !== existing.eventCode.toLowerCase()) {
      const conflict = await this.eventRepo.findByCode(input.eventCode)
      if (conflict && conflict.id !== id) {
        throw new ConflictError(`An event with event code "${input.eventCode}" already exists.`)
      }
    }

    const bookedSeats = existing.totalSeats - existing.availableSeats
    const nextTotalSeats = input.totalSeats ?? existing.totalSeats
    if (nextTotalSeats < bookedSeats) {
      throw new ValidationError(
        `Total seats cannot be reduced below ${bookedSeats} already booked seats.`,
      )
    }

    const nextAvailableSeats = nextTotalSeats - bookedSeats

    return this.eventRepo.update(id, {
      eventCode: input.eventCode ?? existing.eventCode,
      name: input.name ?? existing.name,
      description: input.description ?? existing.description,
      venue: input.venue ?? existing.venue,
      category: input.category ?? existing.category,
      dateTime: input.dateTime ?? existing.dateTime,
      ticketPrice: input.ticketPrice ?? existing.ticketPrice,
      totalSeats: nextTotalSeats,
      availableSeats: nextAvailableSeats,
    })
  }

  async deleteEvent(id: string): Promise<void> {
    const existing = await this.eventRepo.findById(id)
    if (!existing) {
      throw new NotFoundError('Event not found.')
    }

    const bookingCount = await this.eventRepo.countBookingsForEvent(id)
    if (bookingCount > 0) {
      throw new ConflictError(
        'Cannot delete an event that has existing bookings. Cancel or archive it instead.',
      )
    }

    await this.eventRepo.delete(id)
  }

  async addSeats(id: string, seats: number): Promise<EventEntity> {
    const existing = await this.eventRepo.findById(id)
    if (!existing) {
      throw new NotFoundError('Event not found.')
    }
    if (!Number.isInteger(seats) || seats < 1) {
      throw new ValidationError('Seats to add must be a positive integer.')
    }
    return this.eventRepo.addSeats(id, seats)
  }

  async getAdminOverview() {
    const nowIso = new Date().toISOString()
    const [stats, events] = await Promise.all([
      this.eventRepo.getOverviewStats(nowIso),
      this.eventRepo.findAllForAdmin(),
    ])
    return { stats, events }
  }
}
