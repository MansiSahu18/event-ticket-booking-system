import { useEffect, useState } from 'react'
import { EventArtwork } from '../components/EventArtwork.js'
import { ArrowRightIcon, CalendarIcon, MapPinIcon, SearchIcon } from '../components/Icons.js'
import { useRouter } from '../context/RouterContext.js'
import { apiClient, ApiError } from '../services/api.js'
import type { EventItem, EventSearchFilters, PaginationMeta } from '../types/index.js'
import { formatCurrency, formatEventDateTime } from '../utils/format.js'

const CATEGORIES = ['All', 'Concert', 'Conference', 'Sports', 'Theatre']

const initialFilters: EventSearchFilters = {
  name: '',
  venue: '',
  category: 'All',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
}

interface DiscoveryViewProps {
  events: EventItem[]
  pagination: PaginationMeta
  filters: EventSearchFilters
  loading: boolean
  error: string
  onFilterChange: (patch: Partial<EventSearchFilters>) => void
  onResetFilters: () => void
  onPageChange: (page: number) => void
  onSelectEvent: (eventId: string) => void
}

export function DiscoveryView({
  events,
  pagination,
  filters,
  loading,
  error,
  onFilterChange,
  onResetFilters,
  onPageChange,
  onSelectEvent,
}: DiscoveryViewProps) {
  const hasActiveFilters =
    Boolean(filters.name) ||
    Boolean(filters.venue) ||
    filters.category !== 'All' ||
    Boolean(filters.from) ||
    Boolean(filters.to) ||
    Boolean(filters.minPrice) ||
    Boolean(filters.maxPrice)

  return (
    <div>
      <section className="border-b border-stone-200 bg-[#eceee5]">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#536b4c]">
              <span className="inline-block h-px w-6 bg-[#c9774e]" />
              Make room for the moment
            </p>
            <h1 className="mt-4 font-serif text-4xl leading-[1.03] tracking-tight text-stone-900 sm:text-6xl">
              Find your next <span className="italic text-[#536b4c]">unforgettable.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-stone-600">
              Discover live concerts, engineering summits, theatre premieres, and city marathons with
              real-time seat availability and instant ticket confirmation.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="#upcoming-events"
                className="inline-flex items-center gap-2 rounded-lg bg-[#293128] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#536b4c]"
              >
                Explore upcoming events
                <ArrowRightIcon />
              </a>
              <span className="text-xs font-medium text-stone-500">
                {pagination.total} upcoming event{pagination.total === 1 ? '' : 's'} available
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-2xl border border-stone-300/70 bg-[#cfdbca] p-8 shadow-sm">
              <div className="mx-auto flex h-60 max-w-xs flex-col items-center justify-center rounded-xl border border-stone-700/15 bg-[#f7f7f3]/85 p-6 text-center shadow-md backdrop-blur-xs">
                <span className="rounded-full bg-[#c9774e] px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white">
                  Instant Pass
                </span>
                <p className="mt-4 font-serif text-3xl leading-tight text-stone-900">
                  Live seats, zero guesswork.
                </p>
                <p className="mt-2 text-xs text-stone-600">
                  Transactional booking with guaranteed seat lock and one-click cancellation before start.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="upcoming-events" className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-stone-500">
              Upcoming Calendar
            </p>
            <h2 className="mt-1 font-serif text-3xl text-stone-900 sm:text-4xl">
              Discover live <span className="italic text-[#536b4c]">experiences.</span>
            </h2>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="self-start text-xs font-semibold text-[#c9774e] underline-offset-4 hover:underline sm:self-auto"
            >
              Reset all filters
            </button>
          )}
        </div>

        <div className="mt-8 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-stone-600">Search events</span>
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="search"
                  value={filters.name}
                  onChange={(e) => onFilterChange({ name: e.target.value })}
                  placeholder="Event name..."
                  aria-label="Search events"
                  className="w-full rounded-lg border border-stone-300 bg-[#fafaf7] py-2 pr-3 pl-9 text-sm text-stone-900 focus:border-[#536b4c] focus:outline-none"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-stone-600">Venue or city</span>
              <input
                type="text"
                value={filters.venue}
                onChange={(e) => onFilterChange({ venue: e.target.value })}
                placeholder="e.g. New York, Pier 27"
                aria-label="Filter by venue"
                className="w-full rounded-lg border border-stone-300 bg-[#fafaf7] px-3 py-2 text-sm text-stone-900 focus:border-[#536b4c] focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-stone-600">Min price ($)</span>
                <input
                  type="number"
                  min="0"
                  value={filters.minPrice}
                  onChange={(e) => onFilterChange({ minPrice: e.target.value })}
                  placeholder="0"
                  aria-label="Minimum ticket price"
                  className="w-full rounded-lg border border-stone-300 bg-[#fafaf7] px-3 py-2 text-sm text-stone-900 focus:border-[#536b4c] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-stone-600">Max price ($)</span>
                <input
                  type="number"
                  min="0"
                  value={filters.maxPrice}
                  onChange={(e) => onFilterChange({ maxPrice: e.target.value })}
                  placeholder="500"
                  aria-label="Maximum ticket price"
                  className="w-full rounded-lg border border-stone-300 bg-[#fafaf7] px-3 py-2 text-sm text-stone-900 focus:border-[#536b4c] focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-stone-600">From date</span>
                <input
                  type="date"
                  value={filters.from}
                  onChange={(e) => onFilterChange({ from: e.target.value })}
                  aria-label="Start date"
                  className="w-full rounded-lg border border-stone-300 bg-[#fafaf7] px-2.5 py-2 text-sm text-stone-900 focus:border-[#536b4c] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-stone-600">To date</span>
                <input
                  type="date"
                  value={filters.to}
                  onChange={(e) => onFilterChange({ to: e.target.value })}
                  aria-label="End date"
                  className="w-full rounded-lg border border-stone-300 bg-[#fafaf7] px-2.5 py-2 text-sm text-stone-900 focus:border-[#536b4c] focus:outline-none"
                />
              </label>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 border-t border-stone-100 pt-4" role="group" aria-label="Filter by category">
            {CATEGORIES.map((category) => {
              const active = filters.category === category
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => onFilterChange({ category })}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#293128] text-white'
                      : 'border border-stone-200 bg-[#fafaf7] text-stone-700 hover:border-stone-400'
                  }`}
                >
                  {category}
                </button>
              )
            })}
          </div>
        </div>

        {error && (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-10 rounded-2xl border border-stone-200 bg-white py-16 text-center text-sm text-stone-500">
            Loading upcoming events...
          </div>
        ) : events.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-stone-300 bg-white/70 px-6 py-16 text-center">
            <p className="font-serif text-2xl text-stone-800">No upcoming events match your criteria</p>
            <p className="mt-2 text-sm text-stone-500">
              Try widening your price range, date window, or clearing active filters.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="mt-5 rounded-lg bg-[#293128] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#536b4c]"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => {
                const soldOut = event.availableSeats === 0
                return (
                  <article
                    key={event.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="relative">
                      <EventArtwork category={event.category} eventCode={event.eventCode} className="h-44" />
                      <span className="absolute top-3 left-3 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-stone-800 backdrop-blur-xs">
                        {event.category}
                      </span>
                      <span
                        className={`absolute top-3 right-3 rounded-full px-3 py-1 text-[11px] font-semibold ${
                          soldOut
                            ? 'bg-red-700 text-white'
                            : event.availableSeats <= 15
                              ? 'bg-[#c9774e] text-white'
                              : 'bg-[#293128]/90 text-white'
                        }`}
                      >
                        {soldOut ? 'Sold out' : `${event.availableSeats} seats left`}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="font-serif text-2xl leading-snug text-stone-900">{event.name}</h3>
                      <p className="mt-2 line-clamp-2 text-sm text-stone-600">
                        {event.description || 'Live curated experience.'}
                      </p>

                      <div className="mt-4 space-y-1.5 text-xs text-stone-500">
                        <p className="flex items-center gap-2">
                          <CalendarIcon className="h-3.5 w-3.5 text-[#536b4c]" />
                          <span>{formatEventDateTime(event.dateTime)}</span>
                        </p>
                        <p className="flex items-center gap-2">
                          <MapPinIcon className="h-3.5 w-3.5 text-[#c9774e]" />
                          <span>{event.venue}</span>
                        </p>
                      </div>

                      <div className="mt-auto flex items-center justify-between border-t border-stone-100 pt-4">
                        <div>
                          <span className="text-lg font-bold text-stone-900">
                            {formatCurrency(event.ticketPrice)}
                          </span>
                          <span className="text-xs text-stone-500"> / ticket</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectEvent(event.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#293128] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#536b4c]"
                        >
                          {soldOut ? 'View details' : 'Book tickets'}
                          <ArrowRightIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>

            {pagination.totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-4">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => onPageChange(pagination.page - 1)}
                  className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-xs font-medium text-stone-600">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => onPageChange(pagination.page + 1)}
                  className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}

export function DiscoveryPage() {
  const { navigate } = useRouter()
  const [filters, setFilters] = useState<EventSearchFilters>(initialFilters)
  const [page, setPage] = useState(1)
  const [events, setEvents] = useState<EventItem[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 9,
    total: 0,
    totalPages: 1,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')

    const hasFilters =
      Boolean(filters.name.trim()) ||
      Boolean(filters.venue.trim()) ||
      filters.category !== 'All' ||
      Boolean(filters.from) ||
      Boolean(filters.to) ||
      Boolean(filters.minPrice) ||
      Boolean(filters.maxPrice)

    const request = hasFilters
      ? apiClient.searchEvents(filters, page, 9)
      : apiClient.listEvents(page, 9)

    request
      .then((res) => {
        if (!active) return
        setEvents(res.events)
        setPagination(res.pagination)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(err instanceof ApiError ? err.message : 'Unable to load events.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [filters, page])

  const handleFilterChange = (patch: Partial<EventSearchFilters>) => {
    setPage(1)
    setFilters((prev) => ({ ...prev, ...patch }))
  }

  const handleResetFilters = () => {
    setPage(1)
    setFilters(initialFilters)
  }

  return (
    <DiscoveryView
      events={events}
      pagination={pagination}
      filters={filters}
      loading={loading}
      error={error}
      onFilterChange={handleFilterChange}
      onResetFilters={handleResetFilters}
      onPageChange={setPage}
      onSelectEvent={(id) => navigate(`/events/${id}`)}
    />
  )
}
