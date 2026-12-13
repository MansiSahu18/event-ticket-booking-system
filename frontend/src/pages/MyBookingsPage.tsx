import { useCallback, useEffect, useState } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog.js'
import { CalendarIcon, MapPinIcon, TicketIcon } from '../components/Icons.js'
import { useAuth } from '../context/AuthContext.js'
import { useRouter } from '../context/RouterContext.js'
import { useToast } from '../context/ToastContext.js'
import { apiClient, ApiError } from '../services/api.js'
import type { BookingItem } from '../types/index.js'
import { formatCurrency, formatEventDateTime } from '../utils/format.js'

interface MyBookingsViewProps {
  bookings: BookingItem[]
  loading: boolean
  error: string
  cancellingId: string | null
  onRequestCancel: (booking: BookingItem) => void
  onExplore: () => void
}

export function MyBookingsView({
  bookings,
  loading,
  error,
  cancellingId,
  onRequestCancel,
  onExplore,
}: MyBookingsViewProps) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#536b4c]">
            Your Tickets
          </p>
          <h1 className="mt-1 font-serif text-3xl text-stone-900 sm:text-4xl">My Bookings</h1>
        </div>
        <button
          type="button"
          onClick={onExplore}
          className="self-start rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
        >
          Browse more events
        </button>
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-10 rounded-2xl border border-stone-200 bg-white py-16 text-center text-sm text-stone-500">
          Loading your bookings...
        </div>
      ) : bookings.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-stone-300 bg-white/70 px-6 py-16 text-center">
          <TicketIcon className="mx-auto h-8 w-8 text-stone-400" />
          <p className="mt-3 font-serif text-2xl text-stone-800">No bookings yet</p>
          <p className="mt-1 text-sm text-stone-500">
            Reserve tickets for an upcoming concert, summit, or match to see them here.
          </p>
          <button
            type="button"
            onClick={onExplore}
            className="mt-5 rounded-lg bg-[#293128] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#536b4c]"
          >
            Discover events
          </button>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {bookings.map((booking) => {
            const eventStarted = new Date(booking.event.dateTime).getTime() <= Date.now()
            const canCancel = booking.status === 'CONFIRMED' && !eventStarted

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`rounded-full px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                        booking.status === 'CONFIRMED'
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-stone-200 text-stone-600'
                      }`}
                    >
                      {booking.status}
                    </span>
                    <span className="font-mono text-xs text-stone-400">{booking.event.eventCode}</span>
                  </div>

                  <h2 className="font-serif text-2xl text-stone-900">{booking.event.name}</h2>

                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-stone-600">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarIcon className="h-3.5 w-3.5 text-[#536b4c]" />
                      {formatEventDateTime(booking.event.dateTime)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPinIcon className="h-3.5 w-3.5 text-[#c9774e]" />
                      {booking.event.venue}
                    </span>
                  </div>

                  <p className="text-xs text-stone-500">
                    Booked on {formatEventDateTime(booking.bookedAt)}
                  </p>
                </div>

                <div className="flex flex-col items-start gap-3 border-t border-stone-100 pt-4 sm:items-end sm:border-t-0 sm:pt-0">
                  <div className="sm:text-right">
                    <p className="text-lg font-bold text-stone-900">
                      {formatCurrency(booking.totalPrice)}
                    </p>
                    <p className="text-xs text-stone-500">
                      {booking.tickets} ticket{booking.tickets === 1 ? '' : 's'}
                    </p>
                  </div>

                  {canCancel && (
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => onRequestCancel(booking)}
                      className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-800 transition hover:bg-red-100 disabled:opacity-50"
                    >
                      {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function MyBookingsPage() {
  const { user, loading: authLoading } = useAuth()
  const { navigate } = useRouter()
  const { showToast } = useToast()

  const [bookings, setBookings] = useState<BookingItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pendingCancel, setPendingCancel] = useState<BookingItem | null>(null)
  const [cancellingId, setCancellingId] = useState<string | null>(null)

  const loadBookings = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await apiClient.getMyBookings()
      setBookings(res.bookings)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load bookings.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      setLoading(false)
      return
    }
    void loadBookings()
  }, [authLoading, user, loadBookings])

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="font-serif text-3xl text-stone-900">Sign in to view your bookings</h1>
        <p className="mt-2 text-sm text-stone-600">
          Your ticket history and cancellations are linked to your account.
        </p>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="mt-6 rounded-lg bg-[#293128] px-6 py-2.5 text-sm font-semibold text-white"
        >
          Go to Login
        </button>
      </div>
    )
  }

  const handleConfirmCancel = async () => {
    if (!pendingCancel) return
    const target = pendingCancel
    setCancellingId(target.id)
    try {
      await apiClient.cancelBooking(target.id)
      showToast(`Cancelled ${target.tickets} ticket${target.tickets === 1 ? '' : 's'} for ${target.event.name}.`, 'success')
      setPendingCancel(null)
      await loadBookings()
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to cancel booking.', 'error')
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <>
      <MyBookingsView
        bookings={bookings}
        loading={loading || authLoading}
        error={error}
        cancellingId={cancellingId}
        onRequestCancel={setPendingCancel}
        onExplore={() => navigate('/')}
      />
      <ConfirmDialog
        open={Boolean(pendingCancel)}
        title="Cancel this booking?"
        description={
          pendingCancel
            ? `This will cancel your ${pendingCancel.tickets} ticket${pendingCancel.tickets === 1 ? '' : 's'} for "${pendingCancel.event.name}" and return those seats to availability.`
            : ''
        }
        confirmLabel="Yes, cancel booking"
        danger
        loading={Boolean(cancellingId)}
        onConfirm={handleConfirmCancel}
        onCancel={() => setPendingCancel(null)}
      />
    </>
  )
}
