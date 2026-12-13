import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog.js'
import { PlusIcon } from '../components/Icons.js'
import { useAuth } from '../context/AuthContext.js'
import { useRouter } from '../context/RouterContext.js'
import { useToast } from '../context/ToastContext.js'
import { apiClient, ApiError } from '../services/api.js'
import type { AdminOverviewResponse, EventItem } from '../types/index.js'
import { formatCurrency, formatEventDateTime, toDateTimeLocalInput } from '../utils/format.js'
import { validateEventForm, type FormErrors } from '../utils/validation.js'

interface AdminDashboardViewProps {
  overview: AdminOverviewResponse | null
  loading: boolean
  error: string
  onCreateClick: () => void
  onEditClick: (event: EventItem) => void
  onDeleteClick: (event: EventItem) => void
  onAddSeatsClick: (event: EventItem) => void
}

export function AdminDashboardView({
  overview,
  loading,
  error,
  onCreateClick,
  onEditClick,
  onDeleteClick,
  onAddSeatsClick,
}: AdminDashboardViewProps) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#536b4c]">
            Administration
          </p>
          <h1 className="mt-1 font-serif text-3xl text-stone-900 sm:text-4xl">Admin Dashboard</h1>
        </div>
        <button
          type="button"
          onClick={onCreateClick}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-[#293128] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#536b4c]"
        >
          <PlusIcon />
          Add Event
        </button>
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900" role="alert">
          {error}
        </div>
      )}

      {loading || !overview ? (
        <div className="mt-10 rounded-2xl border border-stone-200 bg-white py-16 text-center text-sm text-stone-500">
          Loading dashboard metrics...
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Total Events</p>
              <p className="mt-2 font-serif text-4xl text-stone-900">{overview.stats.totalEvents}</p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Upcoming Events</p>
              <p className="mt-2 font-serif text-4xl text-[#536b4c]">{overview.stats.upcomingEvents}</p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Total Bookings</p>
              <p className="mt-2 font-serif text-4xl text-stone-900">{overview.stats.totalBookings}</p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Available Seats</p>
              <p className="mt-2 font-serif text-4xl text-[#c9774e]">
                {overview.stats.totalAvailableSeats}
              </p>
            </div>
          </div>

          <div className="mt-10 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-stone-200 bg-[#f7f7f3] text-xs font-semibold uppercase tracking-wider text-stone-600">
                  <tr>
                    <th className="px-5 py-3.5">Event</th>
                    <th className="px-5 py-3.5">Venue & Date</th>
                    <th className="px-5 py-3.5">Price</th>
                    <th className="px-5 py-3.5">Seats</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {overview.events.map((event) => (
                    <tr key={event.id} className="hover:bg-[#fafaf7]">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-stone-900">{event.name}</p>
                        <p className="text-xs text-stone-500">
                          <span className="font-mono">{event.eventCode}</span> · {event.category}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-xs text-stone-600">
                        <p>{event.venue}</p>
                        <p className="mt-0.5 text-stone-500">{formatEventDateTime(event.dateTime)}</p>
                      </td>
                      <td className="px-5 py-4 font-semibold text-stone-900">
                        {formatCurrency(event.ticketPrice)}
                      </td>
                      <td className="px-5 py-4 text-xs font-medium text-stone-700">
                        {event.availableSeats} / {event.totalSeats}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onAddSeatsClick(event)}
                            className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                          >
                            Add Seats
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditClick(event)}
                            className="rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteClick(event)}
                            className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

const emptyEventForm = {
  eventCode: '',
  name: '',
  description: '',
  venue: '',
  category: 'Concert',
  dateTime: '',
  ticketPrice: '',
  totalSeats: '',
}

export function AdminDashboardPage() {
  const { user, loading: authLoading } = useAuth()
  const { navigate } = useRouter()
  const { showToast } = useToast()

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [formModalMode, setFormModalMode] = useState<'create' | 'edit' | null>(null)
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null)
  const [formValues, setFormValues] = useState(emptyEventForm)
  const [formErrors, setFormErrors] = useState<
    FormErrors<'eventCode' | 'name' | 'venue' | 'category' | 'dateTime' | 'ticketPrice' | 'totalSeats'>
  >({})
  const [savingEvent, setSavingEvent] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [seatsTarget, setSeatsTarget] = useState<EventItem | null>(null)
  const [seatsToAdd, setSeatsToAdd] = useState('25')
  const [addingSeats, setAddingSeats] = useState(false)

  const loadOverview = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await apiClient.getAdminOverview()
      setOverview(data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load admin overview.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (authLoading) return
    if (user?.role !== 'ADMIN') {
      setLoading(false)
      return
    }
    void loadOverview()
  }, [authLoading, user, loadOverview])

  if (!authLoading && user?.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="font-serif text-3xl text-stone-900">Administrator access required</h1>
        <p className="mt-2 text-sm text-stone-600">
          This area is restricted to platform administrators.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-6 rounded-lg bg-[#293128] px-6 py-2.5 text-sm font-semibold text-white"
        >
          Return to Discovery
        </button>
      </div>
    )
  }

  const openCreateModal = () => {
    setEditingEvent(null)
    setFormValues({
      ...emptyEventForm,
      dateTime: toDateTimeLocalInput(new Date(Date.now() + 7 * 86_400_000).toISOString()),
    })
    setFormErrors({})
    setFormModalMode('create')
  }

  const openEditModal = (event: EventItem) => {
    setEditingEvent(event)
    setFormValues({
      eventCode: event.eventCode,
      name: event.name,
      description: event.description,
      venue: event.venue,
      category: event.category,
      dateTime: toDateTimeLocalInput(event.dateTime),
      ticketPrice: String(event.ticketPrice),
      totalSeats: String(event.totalSeats),
    })
    setFormErrors({})
    setFormModalMode('edit')
  }

  const handleSaveEvent = async (e: FormEvent) => {
    e.preventDefault()
    const errors = validateEventForm(formValues)
    setFormErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSavingEvent(true)
    try {
      const payload = {
        eventCode: formValues.eventCode.trim(),
        name: formValues.name.trim(),
        description: formValues.description.trim(),
        venue: formValues.venue.trim(),
        category: formValues.category.trim(),
        dateTime: new Date(formValues.dateTime).toISOString(),
        ticketPrice: Number(formValues.ticketPrice),
        totalSeats: Number(formValues.totalSeats),
      }

      if (formModalMode === 'create') {
        await apiClient.createEvent(payload)
        showToast('Event created successfully.', 'success')
      } else if (formModalMode === 'edit' && editingEvent) {
        await apiClient.updateEvent(editingEvent.id, payload)
        showToast('Event updated successfully.', 'success')
      }
      setFormModalMode(null)
      await loadOverview()
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to save event.', 'error')
    } finally {
      setSavingEvent(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await apiClient.deleteEvent(deleteTarget.id)
      showToast(`Deleted "${deleteTarget.name}".`, 'success')
      setDeleteTarget(null)
      await loadOverview()
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to delete event.', 'error')
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  const handleAddSeats = async (e: FormEvent) => {
    e.preventDefault()
    if (!seatsTarget) return
    const count = Number(seatsToAdd)
    if (!Number.isInteger(count) || count < 1) {
      showToast('Please enter a positive whole number of seats.', 'error')
      return
    }
    setAddingSeats(true)
    try {
      await apiClient.addSeats(seatsTarget.id, count)
      showToast(`Added ${count} seats to "${seatsTarget.name}".`, 'success')
      setSeatsTarget(null)
      await loadOverview()
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to add seats.', 'error')
    } finally {
      setAddingSeats(false)
    }
  }

  return (
    <>
      <AdminDashboardView
        overview={overview}
        loading={loading || authLoading}
        error={error}
        onCreateClick={openCreateModal}
        onEditClick={openEditModal}
        onDeleteClick={setDeleteTarget}
        onAddSeatsClick={(event) => {
          setSeatsTarget(event)
          setSeatsToAdd('25')
        }}
      />

      {formModalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="event-form-title"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-stone-200 bg-[#f7f7f3] p-6 shadow-2xl">
            <h2 id="event-form-title" className="font-serif text-2xl text-stone-900">
              {formModalMode === 'create' ? 'Create New Event' : 'Edit Event'}
            </h2>

            <form onSubmit={handleSaveEvent} className="mt-5 space-y-3.5" noValidate>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Event Code</label>
                  <input
                    type="text"
                    value={formValues.eventCode}
                    onChange={(e) => setFormValues({ ...formValues, eventCode: e.target.value })}
                    placeholder="EVT-201"
                    className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                  />
                  {formErrors.eventCode && (
                    <p className="mt-1 text-xs text-red-700">{formErrors.eventCode}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Category</label>
                  <input
                    type="text"
                    value={formValues.category}
                    onChange={(e) => setFormValues({ ...formValues, category: e.target.value })}
                    placeholder="Concert"
                    className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                  />
                  {formErrors.category && (
                    <p className="mt-1 text-xs text-red-700">{formErrors.category}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">Event Name</label>
                <input
                  type="text"
                  value={formValues.name}
                  onChange={(e) => setFormValues({ ...formValues, name: e.target.value })}
                  placeholder="Acoustic Horizon"
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                />
                {formErrors.name && <p className="mt-1 text-xs text-red-700">{formErrors.name}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">Description</label>
                <textarea
                  rows={3}
                  value={formValues.description}
                  onChange={(e) => setFormValues({ ...formValues, description: e.target.value })}
                  placeholder="Describe the event experience..."
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">Venue</label>
                <input
                  type="text"
                  value={formValues.venue}
                  onChange={(e) => setFormValues({ ...formValues, venue: e.target.value })}
                  placeholder="The Glasshouse, New York"
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                />
                {formErrors.venue && <p className="mt-1 text-xs text-red-700">{formErrors.venue}</p>}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-stone-700">Ticket Price ($)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formValues.ticketPrice}
                    onChange={(e) => setFormValues({ ...formValues, ticketPrice: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                  />
                  {formErrors.ticketPrice && (
                    <p className="mt-1 text-xs text-red-700">{formErrors.ticketPrice}</p>
                  )}
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-stone-700">Total Seats</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={formValues.totalSeats}
                    onChange={(e) => setFormValues({ ...formValues, totalSeats: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                  />
                  {formErrors.totalSeats && (
                    <p className="mt-1 text-xs text-red-700">{formErrors.totalSeats}</p>
                  )}
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-stone-700">Date & Time</label>
                  <input
                    type="datetime-local"
                    value={formValues.dateTime}
                    onChange={(e) => setFormValues({ ...formValues, dateTime: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2 py-2 text-xs"
                  />
                  {formErrors.dateTime && (
                    <p className="mt-1 text-xs text-red-700">{formErrors.dateTime}</p>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setFormModalMode(null)}
                  className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEvent}
                  className="rounded-lg bg-[#293128] px-5 py-2 text-sm font-semibold text-white hover:bg-[#536b4c] disabled:opacity-50"
                >
                  {savingEvent ? 'Saving...' : formModalMode === 'create' ? 'Create Event' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {seatsTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-seats-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-[#f7f7f3] p-6 shadow-2xl">
            <h2 id="add-seats-title" className="font-serif text-2xl text-stone-900">
              Add Seats
            </h2>
            <p className="mt-1 text-xs text-stone-600">
              Add capacity to <strong>{seatsTarget.name}</strong> (currently{' '}
              {seatsTarget.availableSeats} / {seatsTarget.totalSeats} seats).
            </p>
            <form onSubmit={handleAddSeats} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700">Additional Seats</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={seatsToAdd}
                  onChange={(e) => setSeatsToAdd(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSeatsTarget(null)}
                  className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingSeats}
                  className="rounded-lg bg-[#293128] px-4 py-2 text-sm font-semibold text-white hover:bg-[#536b4c]"
                >
                  {addingSeats ? 'Adding...' : 'Add Seats'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this event?"
        description={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}" (${deleteTarget.eventCode})? Events with existing bookings cannot be deleted.`
            : ''
        }
        confirmLabel="Delete Event"
        danger
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  )
}
