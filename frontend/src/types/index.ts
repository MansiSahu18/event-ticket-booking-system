export type UserRole = 'USER' | 'ADMIN'
export type BookingStatus = 'CONFIRMED' | 'CANCELLED'

export interface PublicUser {
  id: string
  name: string
  email: string
  role: UserRole
  createdAt?: string
}

export interface AuthResponse {
  token: string
  user: PublicUser
}

export interface EventItem {
  id: string
  eventCode: string
  name: string
  description: string
  venue: string
  category: string
  dateTime: string
  ticketPrice: number
  totalSeats: number
  availableSeats: number
  createdAt: string
  updatedAt: string
}

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface EventsListResponse {
  events: EventItem[]
  pagination: PaginationMeta
}

export interface BookingItem {
  id: string
  userId: string
  eventId: string
  tickets: number
  totalPrice: number
  status: BookingStatus
  bookedAt: string
  updatedAt: string
  event: {
    id: string
    eventCode: string
    name: string
    description: string
    venue: string
    category: string
    dateTime: string
    ticketPrice: number
  }
}

export interface AdminOverviewResponse {
  stats: {
    totalEvents: number
    upcomingEvents: number
    totalBookings: number
    confirmedBookings: number
    totalAvailableSeats: number
  }
  events: EventItem[]
}

export interface EventSearchFilters {
  name: string
  venue: string
  category: string
  from: string
  to: string
  minPrice: string
  maxPrice: string
}
