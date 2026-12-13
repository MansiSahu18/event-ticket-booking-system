import type { BookingStatus, UserRole } from '../types/index.js'

export interface MongoSessionLike {
  withTransaction<T>(fn: () => Promise<T>): Promise<T>
  endSession(): Promise<void>
}

export interface MongoQueryChain<T> {
  sort(arg: Record<string, 1 | -1>): MongoQueryChain<T>
  skip(n: number): MongoQueryChain<T>
  limit(n: number): MongoQueryChain<T>
  populate(field: string): MongoQueryChain<T>
  session(s: MongoSessionLike | null): Promise<T>
  lean(): Promise<T>
}

export interface MongoUserDoc {
  _id: unknown
  name: string
  email: string
  passwordHash: string
  role: UserRole
  createdAt: Date | string
  updatedAt: Date | string
}

export interface MongoEventDoc {
  _id: unknown
  eventCode: string
  name: string
  description: string
  venue: string
  category: string
  dateTime: Date | string
  ticketPrice: number
  totalSeats: number
  availableSeats: number
  createdAt: Date | string
  updatedAt: Date | string
}

export interface MongoBookingDoc {
  _id: unknown
  userId: unknown
  eventId: unknown
  tickets: number
  totalPrice: number
  status: BookingStatus
  bookedAt: Date | string
  updatedAt: Date | string
}

export interface MongoModelLike<T> {
  findOne(filter: Record<string, unknown>): MongoQueryChain<T | null>
  findById(id: string): MongoQueryChain<T | null>
  find(filter: Record<string, unknown>): MongoQueryChain<T[]>
  countDocuments(filter: Record<string, unknown>): Promise<number>
  create(doc: Record<string, unknown> | Record<string, unknown>[], options?: { session?: MongoSessionLike }): Promise<T | T[]>
  findByIdAndUpdate(
    id: string,
    update: Record<string, unknown>,
    options?: Record<string, unknown>,
  ): MongoQueryChain<T | null>
  findOneAndUpdate(
    filter: Record<string, unknown>,
    update: Record<string, unknown>,
    options?: Record<string, unknown>,
  ): MongoQueryChain<T | null>
  deleteOne(filter: Record<string, unknown>): Promise<{ deletedCount?: number }>
  aggregate<R = Record<string, unknown>>(pipeline: Record<string, unknown>[]): Promise<R[]>
}

export interface MongoModels {
  startSession(): Promise<MongoSessionLike>
  disconnect(): Promise<void>
  UserModel: MongoModelLike<MongoUserDoc>
  EventModel: MongoModelLike<MongoEventDoc>
  BookingModel: MongoModelLike<MongoBookingDoc>
}

export function isValidObjectIdString(id: string): boolean {
  return /^[a-fA-F0-9]{24}$/.test(id)
}
