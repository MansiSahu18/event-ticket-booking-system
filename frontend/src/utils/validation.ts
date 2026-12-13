export type FormErrors<T extends string> = Partial<Record<T, string>>

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateRegisterForm(values: {
  name: string
  email: string
  password: string
  confirmPassword: string
}): FormErrors<'name' | 'email' | 'password' | 'confirmPassword'> {
  const errors: FormErrors<'name' | 'email' | 'password' | 'confirmPassword'> = {}

  if (values.name.trim().length < 2) {
    errors.name = 'Name must be at least 2 characters.'
  }
  if (!emailRegex.test(values.email.trim())) {
    errors.email = 'Please enter a valid email address.'
  }
  if (
    values.password.length < 8 ||
    !/[A-Za-z]/.test(values.password) ||
    !/[0-9]/.test(values.password)
  ) {
    errors.password = 'Password must be at least 8 characters and include a letter and a number.'
  }
  if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords do not match.'
  }

  return errors
}

export function validateLoginForm(values: {
  email: string
  password: string
}): FormErrors<'email' | 'password'> {
  const errors: FormErrors<'email' | 'password'> = {}

  if (!emailRegex.test(values.email.trim())) {
    errors.email = 'Please enter a valid email address.'
  }
  if (!values.password) {
    errors.password = 'Password is required.'
  }

  return errors
}

export function validateEventForm(values: {
  eventCode: string
  name: string
  description: string
  venue: string
  category: string
  dateTime: string
  ticketPrice: string
  totalSeats: string
}): FormErrors<'eventCode' | 'name' | 'venue' | 'category' | 'dateTime' | 'ticketPrice' | 'totalSeats'> {
  const errors: FormErrors<
    'eventCode' | 'name' | 'venue' | 'category' | 'dateTime' | 'ticketPrice' | 'totalSeats'
  > = {}

  if (values.eventCode.trim().length < 2) {
    errors.eventCode = 'Event code must be at least 2 characters.'
  }
  if (values.name.trim().length < 2) {
    errors.name = 'Event name must be at least 2 characters.'
  }
  if (values.venue.trim().length < 2) {
    errors.venue = 'Venue must be at least 2 characters.'
  }
  if (values.category.trim().length < 2) {
    errors.category = 'Category is required.'
  }
  if (!values.dateTime || Number.isNaN(Date.parse(values.dateTime))) {
    errors.dateTime = 'Please enter a valid date and time.'
  }

  const price = Number(values.ticketPrice)
  if (values.ticketPrice === '' || Number.isNaN(price) || price < 0) {
    errors.ticketPrice = 'Ticket price must be 0 or greater.'
  }

  const seats = Number(values.totalSeats)
  if (!Number.isInteger(seats) || seats < 1) {
    errors.totalSeats = 'Total seats must be a whole number of at least 1.'
  }

  return errors
}

export function validateTicketQuantity(tickets: number, availableSeats: number): string | null {
  if (!Number.isInteger(tickets) || tickets < 1) {
    return 'Ticket quantity must be a whole number of at least 1.'
  }
  if (tickets > availableSeats) {
    return `Only ${availableSeats} seat${availableSeats === 1 ? '' : 's'} available.`
  }
  return null
}
