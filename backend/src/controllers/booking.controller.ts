import type { Response } from 'express'
import type { AuthenticatedRequest } from '../middleware/auth.middleware.js'
import type { BookingService } from '../services/booking.service.js'
import { createBookingSchema } from '../validators/booking.validator.js'

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { tickets } = createBookingSchema.parse(req.body)
    const booking = await this.bookingService.bookTickets(
      req.authUser!.id,
      String(req.params.id),
      tickets,
    )
    res.status(201).json({ booking })
  }

  myBookings = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const bookings = await this.bookingService.getMyBookings(req.authUser!.id)
    res.status(200).json({ bookings })
  }

  cancel = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const result = await this.bookingService.cancelBooking(String(req.params.id), req.authUser!.id)
    res.status(200).json(result)
  }
}
