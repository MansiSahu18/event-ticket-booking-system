import type { BookingEntity, BookingWithEvent, EventEntity, User, UserRole } from '../types/index.js'
import type { SearchEventsInput } from '../validators/event.validator.js'

export interface PaginatedEvents {
  events: EventEntity[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface AdminOverviewStats {
  totalEvents: number
  upcomingEvents: number
  totalBookings: number
  confirmedBookings: number
  totalAvailableSeats: number
}

export interface IUserRepository {
  findByEmail(email: string): Promise<User | undefined> | User | undefined
  findById(id: string): Promise<User | undefined> | User | undefined
  create(params: {
    name: string
    email: string
    passwordHash: string
    role?: UserRole
  }): Promise<User> | User
}

export interface IEventRepository {
  findById(id: string): Promise<EventEntity | undefined> | EventEntity | undefined
  findByCode(eventCode: string): Promise<EventEntity | undefined> | EventEntity | undefined
  findAllForAdmin(): Promise<EventEntity[]> | EventEntity[]
  findUpcoming(filters: SearchEventsInput, nowIso: string): Promise<PaginatedEvents> | PaginatedEvents
  create(params: {
    eventCode: string
    name: string
    description: string
    venue: string
    category: string
    dateTime: string
    ticketPrice: number
    totalSeats: number
  }): Promise<EventEntity> | EventEntity
  update(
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
  ): Promise<EventEntity> | EventEntity
  addSeats(id: string, seats: number): Promise<EventEntity> | EventEntity
  countBookingsForEvent(eventId: string): Promise<number> | number
  delete(id: string): Promise<void> | void
  getOverviewStats(nowIso: string): Promise<AdminOverviewStats> | AdminOverviewStats
}

export interface IBookingRepository {
  findByUserId(userId: string): Promise<BookingWithEvent[]> | BookingWithEvent[]
  bookTicketsAtomically(params: {
    userId: string
    eventId: string
    tickets: number
    nowIso: string
  }): Promise<BookingEntity> | BookingEntity
  cancelBookingAtomically(params: {
    bookingId: string
    userId: string
    nowIso: string
  }): Promise<{ booking: BookingEntity; restoredSeats: number }> | {
    booking: BookingEntity
    restoredSeats: number
  }
}
