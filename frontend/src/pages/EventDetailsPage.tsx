import { useEffect, useState } from 'react'
import { EventArtwork } from '../components/EventArtwork.js'
import { CalendarIcon, MapPinIcon, TicketIcon, UsersIcon } from '../components/Icons.js'
import { useAuth } from '../context/AuthContext.js'
import { useRouter } from '../context/RouterContext.js'
import { useToast } from '../context/ToastContext.js'
import { apiClient, ApiError } from '../services/api.js'
import type { BookingItem, EventItem, PublicUser } from '../types/index.js'
import { formatCurrency, formatEventDateTime } from '../utils/format.js'
import { validateTicketQuantity } from '../utils/validation.js'

interface EventDetailsViewProps {
  event: EventItem | null
  user: PublicUser | null
  quantity: number
  loading: boolean
  submitting: boolean
  error: string
  confirmedBooking: BookingItem | null
  onQuantityChange: (next: number) => void
  onBook: () => void
  onNavigate: (path: string) => void
}

export function EventDetailsView({
  event,
  user,
  quantity,
  loading,
  submitting,
  error,
  confirmedBooking,
  onQuantityChange,
  onBook,
  onNavigate,
}: EventDetailsViewProps) {
  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-stone-500">
        Loading event details...
      </div>
    )
  }

  if (!event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-serif text-3xl text-stone-900">Event not found</h1>
        <p className="mt-2 text-sm text-stone-600">{error || 'This event may have been removed.'}</p>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="mt-6 rounded-lg bg-[#293128] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to events
        </button>
      </div>
    )
  }

  const started = new Date(event.dateTime).getTime() <= Date.now()
  const soldOut = event.availableSeats === 0
  const quantityError = soldOut || started ? null : validateTicketQuantity(quantity, event.availableSeats)
  const bookingDisabled = !user || soldOut || started || submitting || Boolean(quantityError)
  const totalCost = Number((event.ticketPrice * Math.max(0, quantity)).toFixed(2))

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="mb-6 text-xs font-semibold text-stone-600 hover:text-stone-900"
      >
        ← Back to all events
      </button>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
            <EventArtwork category={event.category} eventCode={event.eventCode} className="h-60" />
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#eceee5] px-3 py-1 text-xs font-semibold text-[#536b4c]">
                  {event.category}
                </span>
                <span className="rounded-full border border-stone-200 px-3 py-1 font-mono text-xs text-stone-500">
                  {event.eventCode}
                </span>
              </div>

              <h1 className="mt-4 font-serif text-3xl text-stone-900 sm:text-4xl">{event.name}</h1>
              <p className="mt-4 leading-relaxed text-stone-600">
                {event.description || 'Join us for this live event experience.'}
              </p>

              <div className="mt-8 grid gap-4 border-t border-stone-100 pt-6 sm:grid-cols-3">
                <div className="flex items-start gap-2.5">
                  <CalendarIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#536b4c]" />
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Date & Time</p>
                    <p className="mt-0.5 text-sm font-medium text-stone-800">
                      {formatEventDateTime(event.dateTime)}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#c9774e]" />
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Venue</p>
                    <p className="mt-0.5 text-sm font-medium text-stone-800">{event.venue}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <UsersIcon className="mt-0.5 h-4 w-4 shrink-0 text-stone-600" />
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Availability</p>
                    <p className="mt-0.5 text-sm font-medium text-stone-800">
                      {event.availableSeats} / {event.totalSeats} seats
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <aside className="lg:col-span-5">
          <div className="sticky top-28 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
            <div className="flex items-baseline justify-between border-b border-stone-100 pb-4">
              <div>
                <span className="text-3xl font-bold text-stone-900">
                  {formatCurrency(event.ticketPrice)}
                </span>
                <span className="text-sm text-stone-500"> / ticket</span>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  soldOut
                    ? 'bg-red-100 text-red-800'
                    : started
                      ? 'bg-stone-200 text-stone-700'
                      : 'bg-emerald-50 text-emerald-800'
                }`}
              >
                {soldOut ? 'Sold Out' : started ? 'Event Already Started' : `${event.availableSeats} Available`}
              </span>
            </div>

            {error && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900" role="alert">
                {error}
              </div>
            )}

            {confirmedBooking && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950" role="status">
                <p className="font-semibold">Booking Confirmed</p>
                <p className="mt-1 text-xs">
                  Reserved {confirmedBooking.tickets} ticket{confirmedBooking.tickets === 1 ? '' : 's'} for{' '}
                  {formatCurrency(confirmedBooking.totalPrice)}.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('/bookings')}
                  className="mt-3 text-xs font-semibold text-emerald-900 underline underline-offset-4"
                >
                  View in My Bookings →
                </button>
              </div>
            )}

            <div className="mt-5">
              <label htmlFor="ticket-qty" className="block text-xs font-semibold text-stone-700">
                Number of tickets
              </label>
              <div className="mt-2 flex items-center gap-3">
                <button
                  type="button"
                  disabled={soldOut || started || quantity <= 1}
                  onClick={() => onQuantityChange(Math.max(1, quantity - 1))}
                  className="h-10 w-10 rounded-lg border border-stone-300 bg-[#fafaf7] text-lg font-semibold text-stone-800 disabled:opacity-40"
                  aria-label="Decrease tickets"
                >
                  −
                </button>
                <input
                  id="ticket-qty"
                  type="number"
                  min={1}
                  max={Math.max(1, event.availableSeats)}
                  step={1}
                  disabled={soldOut || started}
                  value={quantity}
                  onChange={(e) => onQuantityChange(Number(e.target.value))}
                  className="h-10 w-24 rounded-lg border border-stone-300 bg-[#fafaf7] text-center text-sm font-semibold text-stone-900 focus:border-[#536b4c] focus:outline-none disabled:opacity-50"
                />
                <button
                  type="button"
                  disabled={soldOut || started || quantity >= event.availableSeats}
                  onClick={() => onQuantityChange(Math.min(event.availableSeats, quantity + 1))}
                  className="h-10 w-10 rounded-lg border border-stone-300 bg-[#fafaf7] text-lg font-semibold text-stone-800 disabled:opacity-40"
                  aria-label="Increase tickets"
                >
                  +
                </button>
              </div>
              {quantityError && <p className="mt-1.5 text-xs text-red-700">{quantityError}</p>}
            </div>

            <div className="mt-6 space-y-2 rounded-xl bg-[#f7f7f3] p-4 text-sm">
              <div className="flex justify-between text-stone-600">
                <span>
                  {formatCurrency(event.ticketPrice)} × {Number.isFinite(quantity) ? quantity : 0}
                </span>
                <span>{formatCurrency(totalCost)}</span>
              </div>
              <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-bold text-stone-900">
                <span>Total</span>
                <span>{formatCurrency(totalCost)}</span>
              </div>
            </div>

            {!user ? (
              <div className="mt-5 space-y-2">
                <button
                  type="button"
                  disabled
                  className="w-full cursor-not-allowed rounded-lg bg-stone-300 py-3 text-sm font-semibold text-stone-600"
                >
                  Sign in required to book
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/login')}
                  className="w-full rounded-lg border border-[#293128] py-2.5 text-sm font-semibold text-[#293128] hover:bg-stone-100"
                >
                  Log in to continue
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={bookingDisabled}
                onClick={onBook}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#293128] py-3 text-sm font-semibold text-white transition hover:bg-[#536b4c] disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
              >
                <TicketIcon className="h-4 w-4" />
                {submitting
                  ? 'Confirming booking...'
                  : soldOut
                    ? 'Sold Out'
                    : started
                      ? 'Event Already Started'
                      : 'Book Now'}
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}

export function EventDetailsPage({ eventId }: { eventId: string }) {
  const { user } = useAuth()
  const { navigate } = useRouter()
  const { showToast } = useToast()

  const [event, setEvent] = useState<EventItem | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [confirmedBooking, setConfirmedBooking] = useState<BookingItem | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    apiClient
      .getEvent(eventId)
      .then((res) => {
        if (active) setEvent(res.event)
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof ApiError ? err.message : 'Unable to load event.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [eventId])

  const handleBook = async () => {
    if (!event) return
    setError('')
    setSubmitting(true)
    try {
      const res = await apiClient.bookTickets(event.id, quantity)
      setConfirmedBooking(res.booking)
      setEvent((prev) =>
        prev ? { ...prev, availableSeats: Math.max(0, prev.availableSeats - quantity) } : prev,
      )
      showToast(`Confirmed ${quantity} ticket${quantity === 1 ? '' : 's'}!`, 'success')
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Booking failed.'
      setError(msg)
      showToast(msg, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <EventDetailsView
      event={event}
      user={user}
      quantity={quantity}
      loading={loading}
      submitting={submitting}
      error={error}
      confirmedBooking={confirmedBooking}
      onQuantityChange={setQuantity}
      onBook={handleBook}
      onNavigate={navigate}
    />
  )
}
