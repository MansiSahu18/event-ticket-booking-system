import type {
  AdminOverviewResponse,
  AuthResponse,
  BookingItem,
  EventItem,
  EventSearchFilters,
  EventsListResponse,
  PublicUser,
} from '../types/index.js'

export class ApiError extends Error {
  statusCode: number
  code?: string

  constructor(message: string, statusCode: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.code = code
  }
}

export class ApiClient {
  private readonly getToken: () => string | null
  private readonly fetcher: typeof fetch

  constructor(getToken: () => string | null, fetcher: typeof fetch = globalThis.fetch.bind(globalThis)) {
    this.getToken = getToken
    this.fetcher = fetcher
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers as Record<string, string> | undefined),
    }

    const token = this.getToken()
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }

    const response = await this.fetcher(path, { ...init, headers })
    let payload: Record<string, unknown> = {}
    try {
      payload = (await response.json()) as Record<string, unknown>
    } catch {
      payload = {}
    }

    if (!response.ok) {
      const message =
        typeof payload.error === 'string'
          ? payload.error
          : 'An unexpected error occurred while communicating with the server.'
      const code = typeof payload.code === 'string' ? payload.code : undefined
      throw new ApiError(message, response.status, code)
    }

    return payload as T
  }

  register(body: { name: string; email: string; password: string }): Promise<AuthResponse> {
    return this.request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  login(body: { email: string; password: string }): Promise<AuthResponse> {
    return this.request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  getMe(): Promise<{ user: PublicUser }> {
    return this.request<{ user: PublicUser }>('/api/auth/me')
  }

  listEvents(page = 1, limit = 12): Promise<EventsListResponse> {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) })
    return this.request<EventsListResponse>(`/api/events?${params.toString()}`)
  }

  searchEvents(filters: Partial<EventSearchFilters>, page = 1, limit = 12): Promise<EventsListResponse> {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) })
    if (filters.name?.trim()) params.set('name', filters.name.trim())
    if (filters.venue?.trim()) params.set('venue', filters.venue.trim())
    if (filters.category && filters.category !== 'All') params.set('category', filters.category)
    if (filters.from) params.set('from', filters.from)
    if (filters.to) params.set('to', filters.to)
    if (filters.minPrice !== undefined && filters.minPrice !== '') params.set('minPrice', filters.minPrice)
    if (filters.maxPrice !== undefined && filters.maxPrice !== '') params.set('maxPrice', filters.maxPrice)
    return this.request<EventsListResponse>(`/api/events/search?${params.toString()}`)
  }

  getEvent(id: string): Promise<{ event: EventItem }> {
    return this.request<{ event: EventItem }>(`/api/events/${encodeURIComponent(id)}`)
  }

  bookTickets(eventId: string, tickets: number): Promise<{ booking: BookingItem }> {
    return this.request<{ booking: BookingItem }>(`/api/events/${encodeURIComponent(eventId)}/book`, {
      method: 'POST',
      body: JSON.stringify({ tickets }),
    })
  }

  getMyBookings(): Promise<{ bookings: BookingItem[] }> {
    return this.request<{ bookings: BookingItem[] }>('/api/bookings/me')
  }

  cancelBooking(bookingId: string): Promise<{ booking: { id: string; status: 'CANCELLED' }; restoredSeats: number }> {
    return this.request<{ booking: { id: string; status: 'CANCELLED' }; restoredSeats: number }>(
      `/api/bookings/${encodeURIComponent(bookingId)}/cancel`,
      { method: 'POST' },
    )
  }

  getAdminOverview(): Promise<AdminOverviewResponse> {
    return this.request<AdminOverviewResponse>('/api/events/admin/overview')
  }

  createEvent(body: {
    eventCode: string
    name: string
    description: string
    venue: string
    category: string
    dateTime: string
    ticketPrice: number
    totalSeats: number
  }): Promise<{ event: EventItem }> {
    return this.request<{ event: EventItem }>('/api/events', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  updateEvent(
    id: string,
    body: Partial<{
      eventCode: string
      name: string
      description: string
      venue: string
      category: string
      dateTime: string
      ticketPrice: number
      totalSeats: number
    }>,
  ): Promise<{ event: EventItem }> {
    return this.request<{ event: EventItem }>(`/api/events/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  }

  deleteEvent(id: string): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/api/events/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  }

  addSeats(id: string, seats: number): Promise<{ event: EventItem }> {
    return this.request<{ event: EventItem }>(`/api/events/${encodeURIComponent(id)}/add-seats`, {
      method: 'POST',
      body: JSON.stringify({ seats }),
    })
  }
}

export const TOKEN_STORAGE_KEY = 'encore_auth_token'

export const apiClient = new ApiClient(() => {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem(TOKEN_STORAGE_KEY)
})
