export type BookableEvent = {
  id: string
  startsAt: string
  ticketPrice: number
  seatsAvailable: number
}

export type BookingStatus = 'confirmed' | 'cancelled'

export type CancellableBooking = {
  id: string
  userId: string
  eventId: string
  tickets: number
  status: BookingStatus
}

export class DomainError extends Error {
  constructor(
    message: string,
    readonly statusCode = 400,
  ) {
    super(message)
    this.name = 'DomainError'
  }
}

export function createBooking(
  event: BookableEvent,
  tickets: number,
  now: Date = new Date(),
) {
  if (!Number.isInteger(tickets) || tickets < 1) {
    throw new DomainError('Ticket count must be a whole number of at least 1.')
  }

  if (new Date(event.startsAt).getTime() <= now.getTime()) {
    throw new DomainError('Tickets cannot be booked after the event has started.')
  }

  if (tickets > event.seatsAvailable) {
    throw new DomainError('Requested ticket count exceeds available seats.')
  }

  return {
    eventId: event.id,
    tickets,
    totalPrice: event.ticketPrice * tickets,
  }
}

export function cancelBooking(
  booking: CancellableBooking,
  userId: string,
  event: BookableEvent,
  now: Date = new Date(),
) {
  if (booking.userId !== userId) {
    throw new DomainError('Only the user who made this booking can cancel it.', 403)
  }

  if (booking.status !== 'confirmed') {
    throw new DomainError('This booking has already been cancelled.')
  }

  if (new Date(event.startsAt).getTime() <= now.getTime()) {
    throw new DomainError('Bookings cannot be cancelled after the event has started.')
  }

  return {
    status: 'cancelled' as const,
    seatsToRestore: booking.tickets,
  }
}
