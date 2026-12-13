export type UserRole = 'USER' | 'ADMIN'
export type BookingStatus = 'CONFIRMED' | 'CANCELLED'

export interface User {
  id: string
  name: string
  email: string
  passwordHash: string
  role: UserRole
  createdAt: string
  updatedAt: string
}

export interface PublicUser {
  id: string
  name: string
  email: string
  role: UserRole
  createdAt?: string
}

export interface AuthUser {
  id: string
  email: string
  role: UserRole
}

export interface EventEntity {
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

export interface BookingEntity {
  id: string
  userId: string
  eventId: string
  tickets: number
  totalPrice: number
  status: BookingStatus
  bookedAt: string
  updatedAt: string
}

export interface BookingWithEvent {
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
