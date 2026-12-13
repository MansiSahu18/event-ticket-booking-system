import { z } from 'zod'

export const createBookingSchema = z.object({
  tickets: z
    .number({ error: 'Ticket count must be a whole number.' })
    .int('Ticket count must be a whole number.')
    .min(1, 'Ticket count must be at least 1.'),
})

export type CreateBookingInput = z.infer<typeof createBookingSchema>
