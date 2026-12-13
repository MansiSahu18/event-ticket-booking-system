import { isValidObjectIdString, type MongoEventDoc, type MongoModels } from '../db/mongo.types.js'
import type { EventEntity } from '../types/index.js'
import type { SearchEventsInput } from '../validators/event.validator.js'
import type { AdminOverviewStats, IEventRepository, PaginatedEvents } from './interfaces.js'

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export class MongoEventRepository implements IEventRepository {
  constructor(private readonly models: MongoModels) {}

  async findById(id: string): Promise<EventEntity | undefined> {
    if (!isValidObjectIdString(id)) return undefined
    const doc = await this.models.EventModel.findById(id).lean()
    return doc ? this.mapDoc(doc) : undefined
  }

  async findByCode(eventCode: string): Promise<EventEntity | undefined> {
    const doc = await this.models.EventModel.findOne({
      eventCode: { $regex: new RegExp(`^${escapeRegex(eventCode.trim())}$`, 'i') },
    }).lean()
    return doc ? this.mapDoc(doc) : undefined
  }

  async findAllForAdmin(): Promise<EventEntity[]> {
    const docs = await this.models.EventModel.find({}).sort({ dateTime: 1 }).lean()
    return docs.map((doc) => this.mapDoc(doc))
  }

  async findUpcoming(filters: SearchEventsInput, nowIso: string): Promise<PaginatedEvents> {
    const query: Record<string, unknown> = {}
    const dateFilter: Record<string, Date> = { $gt: new Date(nowIso) }

    if (filters.from) {
      const fromDate = new Date(filters.from)
      if (fromDate > dateFilter.$gt) dateFilter.$gte = fromDate
    }
    if (filters.to) {
      dateFilter.$lte = new Date(filters.to)
    }
    query.dateTime = dateFilter

    if (filters.name) {
      query.name = { $regex: new RegExp(escapeRegex(filters.name), 'i') }
    }
    if (filters.venue) {
      query.venue = { $regex: new RegExp(escapeRegex(filters.venue), 'i') }
    }
    if (filters.category) {
      query.category = { $regex: new RegExp(`^${escapeRegex(filters.category)}$`, 'i') }
    }
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      const priceRange: Record<string, number> = {}
      if (filters.minPrice !== undefined) priceRange.$gte = filters.minPrice
      if (filters.maxPrice !== undefined) priceRange.$lte = filters.maxPrice
      query.ticketPrice = priceRange
    }

    const total = await this.models.EventModel.countDocuments(query)
    const skip = (filters.page - 1) * filters.limit
    const docs = await this.models.EventModel.find(query)
      .sort({ dateTime: 1 })
      .skip(skip)
      .limit(filters.limit)
      .lean()

    return {
      events: docs.map((doc) => this.mapDoc(doc)),
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / filters.limit)),
      },
    }
  }

  async create(params: {
    eventCode: string
    name: string
    description: string
    venue: string
    category: string
    dateTime: string
    ticketPrice: number
    totalSeats: number
  }): Promise<EventEntity> {
    const created = (await this.models.EventModel.create({
      eventCode: params.eventCode.trim(),
      name: params.name.trim(),
      description: params.description.trim(),
      venue: params.venue.trim(),
      category: params.category.trim(),
      dateTime: new Date(params.dateTime),
      ticketPrice: params.ticketPrice,
      totalSeats: params.totalSeats,
      availableSeats: params.totalSeats,
    })) as MongoEventDoc

    return this.mapDoc(created)
  }

  async update(
    id: string,
    params: {
      eventCode: string
      name: string
      description: string
      venue: string
      category: string
      dateTime: string
      ticketPrice: number
      totalSeats: number
      availableSeats: number
    },
  ): Promise<EventEntity> {
    const updated = await this.models.EventModel.findByIdAndUpdate(
      id,
      {
        $set: {
          eventCode: params.eventCode.trim(),
          name: params.name.trim(),
          description: params.description.trim(),
          venue: params.venue.trim(),
          category: params.category.trim(),
          dateTime: new Date(params.dateTime),
          ticketPrice: params.ticketPrice,
          totalSeats: params.totalSeats,
          availableSeats: params.availableSeats,
        },
      },
      { new: true },
    ).lean()

    return this.mapDoc(updated!)
  }

  async addSeats(id: string, seats: number): Promise<EventEntity> {
    const updated = await this.models.EventModel.findByIdAndUpdate(
      id,
      { $inc: { totalSeats: seats, availableSeats: seats } },
      { new: true },
    ).lean()

    return this.mapDoc(updated!)
  }

  async countBookingsForEvent(eventId: string): Promise<number> {
    if (!isValidObjectIdString(eventId)) return 0
    return this.models.BookingModel.countDocuments({ eventId })
  }

  async delete(id: string): Promise<void> {
    if (!isValidObjectIdString(id)) return
    await this.models.EventModel.deleteOne({ _id: id })
  }

  async getOverviewStats(nowIso: string): Promise<AdminOverviewStats> {
    const nowDate = new Date(nowIso)
    const [totalEvents, upcomingEvents, totalBookings, confirmedBookings, seatAgg] = await Promise.all([
      this.models.EventModel.countDocuments({}),
      this.models.EventModel.countDocuments({ dateTime: { $gt: nowDate } }),
      this.models.BookingModel.countDocuments({}),
      this.models.BookingModel.countDocuments({ status: 'CONFIRMED' }),
      this.models.EventModel.aggregate<{ totalAvailableSeats: number }>([
        { $group: { _id: null, totalAvailableSeats: { $sum: '$availableSeats' } } },
      ]),
    ])

    return {
      totalEvents,
      upcomingEvents,
      totalBookings,
      confirmedBookings,
      totalAvailableSeats: seatAgg[0]?.totalAvailableSeats ?? 0,
    }
  }

  private mapDoc(doc: MongoEventDoc): EventEntity {
    return {
      id: String(doc._id),
      eventCode: doc.eventCode,
      name: doc.name,
      description: doc.description ?? '',
      venue: doc.venue,
      category: doc.category,
      dateTime: new Date(doc.dateTime).toISOString(),
      ticketPrice: doc.ticketPrice,
      totalSeats: doc.totalSeats,
      availableSeats: doc.availableSeats,
      createdAt: new Date(doc.createdAt).toISOString(),
      updatedAt: new Date(doc.updatedAt).toISOString(),
    }
  }
}
