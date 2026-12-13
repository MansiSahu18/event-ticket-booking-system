import { z } from 'zod'

const isoDateString = z
  .string({ error: 'Date and time is required.' })
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Please provide a valid date and time.')
  .transform((val) => new Date(val).toISOString())

const endDateString = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Please provide a valid end date.')
  .transform((val) =>
    /^\d{4}-\d{2}-\d{2}$/.test(val.trim()) ? `${val.trim()}T23:59:59.999Z` : new Date(val).toISOString(),
  )

export const createEventSchema = z.object({
  eventCode: z
    .string({ error: 'Event code is required.' })
    .trim()
    .min(2, 'Event code must be at least 2 characters.')
    .max(40, 'Event code must be at most 40 characters.'),
  name: z
    .string({ error: 'Event name is required.' })
    .trim()
    .min(2, 'Event name must be at least 2 characters.')
    .max(150, 'Event name must be at most 150 characters.'),
  description: z.string().trim().max(2000).optional().default(''),
  venue: z
    .string({ error: 'Venue is required.' })
    .trim()
    .min(2, 'Venue must be at least 2 characters.')
    .max(150),
  category: z
    .string({ error: 'Category is required.' })
    .trim()
    .min(2, 'Category must be at least 2 characters.')
    .max(60),
  dateTime: isoDateString,
  ticketPrice: z.coerce
    .number({ error: 'Ticket price must be a valid number.' })
    .min(0, 'Ticket price cannot be negative.'),
  totalSeats: z.coerce
    .number({ error: 'Total seats must be a valid number.' })
    .int('Total seats must be a whole number.')
    .min(1, 'Total seats must be at least 1.'),
})

export const updateEventSchema = z
  .object({
    eventCode: z.string().trim().min(2).max(40).optional(),
    name: z.string().trim().min(2).max(150).optional(),
    description: z.string().trim().max(2000).optional(),
    venue: z.string().trim().min(2).max(150).optional(),
    category: z.string().trim().min(2).max(60).optional(),
    dateTime: isoDateString.optional(),
    ticketPrice: z.coerce.number().min(0, 'Ticket price cannot be negative.').optional(),
    totalSeats: z.coerce.number().int('Total seats must be a whole number.').min(1).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'At least one field must be provided for update.')

export const addSeatsSchema = z.object({
  seats: z
    .number({ error: 'Seats must be an integer.' })
    .int('Seats must be a whole number.')
    .min(1, 'Seats to add must be at least 1.'),
})

export const searchEventsSchema = z.object({
  name: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  category: z.string().trim().optional(),
  from: isoDateString.optional(),
  to: endDateString.optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(12),
})

export type CreateEventInput = z.infer<typeof createEventSchema>
export type UpdateEventInput = z.infer<typeof updateEventSchema>
export type AddSeatsInput = z.infer<typeof addSeatsSchema>
export type SearchEventsInput = z.infer<typeof searchEventsSchema>
