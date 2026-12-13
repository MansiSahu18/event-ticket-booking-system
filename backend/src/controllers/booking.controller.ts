import type { Response } from 'express'
import type { AuthenticatedRequest } from '../middleware/auth.middleware.js'
import type { BookingService } from '../services/booking.service.js'
import { createBookingSchema } from '../validators/booking.validator.js'

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = (req: AuthenticatedRequest, res: Response): void => {
    const { tickets } = createBookingSchema.parse(req.body)
    const booking = this.bookingService.bookTickets(
      req.authUser!.id,
      String(req.params.id),
      tickets,
    )
    res.status(201).json({ booking })
  }

  myBookings = (req: AuthenticatedRequest, res: Response): void => {
    const bookings = this.bookingService.getMyBookings(req.authUser!.id)
    res.status(200).json({ bookings })
  }

  cancel = (req: AuthenticatedRequest, res: Response): void => {
    const result = this.bookingService.cancelBooking(String(req.params.id), req.authUser!.id)
    res.status(200).json(result)
  }
}
