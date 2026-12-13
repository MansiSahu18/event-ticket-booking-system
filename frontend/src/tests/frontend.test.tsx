import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ApiClient, ApiError } from '../services/api.js'
import {
  validateEventForm,
  validateLoginForm,
  validateRegisterForm,
  validateTicketQuantity,
} from '../utils/validation.js'
import { DiscoveryView } from '../pages/DiscoveryPage.js'
import { EventDetailsView } from '../pages/EventDetailsPage.js'
import { MyBookingsView } from '../pages/MyBookingsPage.js'
import { AdminDashboardView } from '../pages/AdminDashboardPage.js'
import { ConfirmDialog } from '../components/ConfirmDialog.js'
import { NavbarView } from '../components/Navbar.js'
import type { BookingItem, EventItem, PublicUser } from '../types/index.js'

const sampleEvent: EventItem = {
  id: 'evt-1',
  eventCode: 'EVT-101',
  name: 'Midnight in Bloom',
  description: 'Candlelit acoustic concert.',
  venue: 'The Glasshouse, New York',
  category: 'Concert',
  dateTime: new Date(Date.now() + 10 * 86_400_000).toISOString(),
  ticketPrice: 89,
  totalSeats: 100,
  availableSeats: 42,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

const soldOutEvent: EventItem = {
  ...sampleEvent,
  id: 'evt-2',
  eventCode: 'EVT-102',
  name: 'Sold Out Gala',
  availableSeats: 0,
}

const pastEvent: EventItem = {
  ...sampleEvent,
  id: 'evt-3',
  eventCode: 'EVT-103',
  name: 'Yesterday Show',
  dateTime: new Date(Date.now() - 86_400_000).toISOString(),
}

const normalUser: PublicUser = {
  id: 'u-1',
  name: 'Alex Rivera',
  email: 'alex@example.com',
  role: 'USER',
}

const adminUser: PublicUser = {
  id: 'u-admin',
  name: 'Admin User',
  email: 'admin@example.com',
  role: 'ADMIN',
}

describe('Frontend Validation & API Client (TDD)', () => {
  it('validates registration form fields accurately', () => {
    const invalid = validateRegisterForm({
      name: 'A',
      email: 'bad-email',
      password: 'short',
      confirmPassword: 'different',
    })
    expect(invalid.name).toBeTruthy()
    expect(invalid.email).toBeTruthy()
    expect(invalid.password).toBeTruthy()
    expect(invalid.confirmPassword).toBeTruthy()

    const valid = validateRegisterForm({
      name: 'Alex Rivera',
      email: 'alex@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    })
    expect(Object.keys(valid)).toHaveLength(0)
  })

  it('validates login, event creation, and ticket quantity rules', () => {
    expect(validateLoginForm({ email: 'bad', password: '' }).email).toBeTruthy()
    expect(validateLoginForm({ email: 'a@b.com', password: 'secret' })).toEqual({})

    const badEvent = validateEventForm({
      eventCode: '',
      name: 'X',
      description: '',
      venue: '',
      category: '',
      dateTime: '',
      ticketPrice: '-5',
      totalSeats: '0',
    })
    expect(badEvent.eventCode).toBeTruthy()
    expect(badEvent.ticketPrice).toBeTruthy()
    expect(badEvent.totalSeats).toBeTruthy()

    expect(validateTicketQuantity(0, 10)).toBeTruthy()
    expect(validateTicketQuantity(1.5, 10)).toBeTruthy()
    expect(validateTicketQuantity(11, 10)).toBeTruthy()
    expect(validateTicketQuantity(3, 10)).toBeNull()
  })

  it('sends auth header, serializes combined search filters, and throws ApiError on failure', async () => {
    const mockFetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        events: [sampleEvent],
        pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
      }),
    })

    const client = new ApiClient(() => 'jwt-token-123', mockFetch as unknown as typeof fetch)
    const res = await client.searchEvents({
      name: 'Midnight',
      venue: 'New York',
      category: 'Concert',
      from: '2026-12-01',
      to: '2027-02-01',
      minPrice: '50',
      maxPrice: '150',
    })

    expect(res.events).toHaveLength(1)
    const [calledUrl, calledInit] = mockFetch.mock.calls[0] as [string, RequestInit]
    expect(calledUrl).toContain('/api/events/search?')
    expect(calledUrl).toContain('name=Midnight')
    expect(calledUrl).toContain('venue=New+York')
    expect(calledUrl).toContain('category=Concert')
    expect(calledUrl).toContain('from=2026-12-01')
    expect(calledUrl).toContain('to=2027-02-01')
    expect(calledUrl).toContain('minPrice=50')
    expect(calledUrl).toContain('maxPrice=150')
    expect(calledInit.headers).toMatchObject({ Authorization: 'Bearer jwt-token-123' })

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 409,
      json: async () => ({ error: 'Duplicate event code.', code: 'CONFLICT' }),
    })

    await expect(client.bookTickets('evt-1', 2)).rejects.toThrow(ApiError)
  })
})

describe('Frontend Views & Role-Based Rendering (TDD)', () => {
  it('renders DiscoveryView with events, search filters, loading, empty, and error states', () => {
    const html = renderToStaticMarkup(
      <DiscoveryView
        events={[sampleEvent, soldOutEvent]}
        pagination={{ page: 1, limit: 12, total: 2, totalPages: 1 }}
        filters={{ name: '', venue: '', category: 'All', from: '', to: '', minPrice: '', maxPrice: '' }}
        loading={false}
        error=""
        onFilterChange={() => {}}
        onResetFilters={() => {}}
        onPageChange={() => {}}
        onSelectEvent={() => {}}
      />,
    )
    expect(html).toContain('Midnight in Bloom')
    expect(html).toContain('Sold out')
    expect(html).toContain('Search events')

    const loadingHtml = renderToStaticMarkup(
      <DiscoveryView
        events={[]}
        pagination={{ page: 1, limit: 12, total: 0, totalPages: 1 }}
        filters={{ name: '', venue: '', category: 'All', from: '', to: '', minPrice: '', maxPrice: '' }}
        loading={true}
        error=""
        onFilterChange={() => {}}
        onResetFilters={() => {}}
        onPageChange={() => {}}
        onSelectEvent={() => {}}
      />,
    )
    expect(loadingHtml).toContain('Loading upcoming events')

    const emptyAndErrorHtml = renderToStaticMarkup(
      <DiscoveryView
        events={[]}
        pagination={{ page: 1, limit: 12, total: 0, totalPages: 1 }}
        filters={{ name: 'Nonexistent', venue: '', category: 'All', from: '', to: '', minPrice: '', maxPrice: '' }}
        loading={false}
        error="Network failure"
        onFilterChange={() => {}}
        onResetFilters={() => {}}
        onPageChange={() => {}}
        onSelectEvent={() => {}}
      />,
    )
    expect(emptyAndErrorHtml).toContain('Network failure')
    expect(emptyAndErrorHtml).toContain('No upcoming events match your criteria')
    expect(emptyAndErrorHtml).toContain('Clear filters')
  })

  it('renders EventDetailsView with booking summary, confirmation, sold-out, past-event, and auth restrictions', () => {
    const html = renderToStaticMarkup(
      <EventDetailsView
        event={sampleEvent}
        user={normalUser}
        quantity={3}
        loading={false}
        submitting={false}
        error=""
        confirmedBooking={{
          id: 'b-1',
          userId: 'u-1',
          eventId: 'evt-1',
          tickets: 3,
          totalPrice: 267,
          status: 'CONFIRMED',
          bookedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          event: {
            id: sampleEvent.id,
            eventCode: sampleEvent.eventCode,
            name: sampleEvent.name,
            description: sampleEvent.description,
            venue: sampleEvent.venue,
            category: sampleEvent.category,
            dateTime: sampleEvent.dateTime,
            ticketPrice: sampleEvent.ticketPrice,
          },
        }}
        onQuantityChange={() => {}}
        onBook={() => {}}
        onNavigate={() => {}}
      />,
    )
    expect(html).toContain('Midnight in Bloom')
    expect(html).toContain('$267.00')
    expect(html).toContain('Book Now')
    expect(html).toContain('Booking Confirmed')

    const unauthHtml = renderToStaticMarkup(
      <EventDetailsView
        event={sampleEvent}
        user={null}
        quantity={1}
        loading={false}
        submitting={false}
        error=""
        confirmedBooking={null}
        onQuantityChange={() => {}}
        onBook={() => {}}
        onNavigate={() => {}}
      />,
    )
    expect(unauthHtml).toContain('Sign in required to book')

    const soldOutHtml = renderToStaticMarkup(
      <EventDetailsView
        event={soldOutEvent}
        user={normalUser}
        quantity={1}
        loading={false}
        submitting={false}
        error=""
        confirmedBooking={null}
        onQuantityChange={() => {}}
        onBook={() => {}}
        onNavigate={() => {}}
      />,
    )
    expect(soldOutHtml).toContain('Sold Out')

    const pastHtml = renderToStaticMarkup(
      <EventDetailsView
        event={pastEvent}
        user={normalUser}
        quantity={1}
        loading={false}
        submitting={false}
        error=""
        confirmedBooking={null}
        onQuantityChange={() => {}}
        onBook={() => {}}
        onNavigate={() => {}}
      />,
    )
    expect(pastHtml).toContain('Event Already Started')
  })

  it('renders MyBookingsView, empty/error states, and cancellation ConfirmDialog', () => {
    const bookings: BookingItem[] = [
      {
        id: 'b-confirmed',
        userId: 'u-1',
        eventId: 'evt-1',
        tickets: 2,
        totalPrice: 178,
        status: 'CONFIRMED',
        bookedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        event: {
          id: 'evt-1',
          eventCode: 'EVT-101',
          name: 'Upcoming Concert',
          description: 'Desc',
          venue: 'Glasshouse',
          category: 'Concert',
          dateTime: sampleEvent.dateTime,
          ticketPrice: 89,
        },
      },
      {
        id: 'b-cancelled',
        userId: 'u-1',
        eventId: 'evt-2',
        tickets: 1,
        totalPrice: 50,
        status: 'CANCELLED',
        bookedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        event: {
          id: 'evt-2',
          eventCode: 'EVT-102',
          name: 'Cancelled Show',
          description: 'Desc',
          venue: 'Arena',
          category: 'Sports',
          dateTime: sampleEvent.dateTime,
          ticketPrice: 50,
        },
      },
    ]

    const html = renderToStaticMarkup(
      <MyBookingsView
        bookings={bookings}
        loading={false}
        error=""
        cancellingId={null}
        onRequestCancel={() => {}}
        onExplore={() => {}}
      />,
    )
    expect(html).toContain('Upcoming Concert')
    expect(html).toContain('Cancelled Show')
    expect(html).toContain('CONFIRMED')
    expect(html).toContain('CANCELLED')
    expect(html.match(/Cancel Booking/g)?.length).toBe(1)

    const emptyHtml = renderToStaticMarkup(
      <MyBookingsView
        bookings={[]}
        loading={false}
        error="Failed to fetch"
        cancellingId={null}
        onRequestCancel={() => {}}
        onExplore={() => {}}
      />,
    )
    expect(emptyHtml).toContain('No bookings yet')
    expect(emptyHtml).toContain('Failed to fetch')

    const confirmHtml = renderToStaticMarkup(
      <ConfirmDialog
        open={true}
        title="Cancel this booking?"
        description="Confirm ticket cancellation"
        confirmLabel="Yes, cancel booking"
        danger
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    )
    expect(confirmHtml).toContain('Cancel this booking?')
    expect(confirmHtml).toContain('Yes, cancel booking')
  })

  it('hides Admin link from normal users and renders AdminDashboardView states', () => {
    const userNav = renderToStaticMarkup(
      <NavbarView currentPath="/" user={normalUser} onNavigate={() => {}} onLogout={() => {}} />,
    )
    expect(userNav).toContain('My Bookings')
    expect(userNav).not.toContain('Admin Dashboard')

    const adminNav = renderToStaticMarkup(
      <NavbarView currentPath="/admin" user={adminUser} onNavigate={() => {}} onLogout={() => {}} />,
    )
    expect(adminNav).toContain('Admin Dashboard')

    const adminHtml = renderToStaticMarkup(
      <AdminDashboardView
        overview={{
          stats: {
            totalEvents: 5,
            upcomingEvents: 4,
            totalBookings: 12,
            confirmedBookings: 10,
            totalAvailableSeats: 340,
          },
          events: [sampleEvent],
        }}
        loading={false}
        error=""
        onCreateClick={() => {}}
        onEditClick={() => {}}
        onDeleteClick={() => {}}
        onAddSeatsClick={() => {}}
      />,
    )
    expect(adminHtml).toContain('Total Events')
    expect(adminHtml).toContain('Add Event')
    expect(adminHtml).toContain('Add Seats')

    const adminLoadingHtml = renderToStaticMarkup(
      <AdminDashboardView
        overview={null}
        loading={true}
        error="Permission denied"
        onCreateClick={() => {}}
        onEditClick={() => {}}
        onDeleteClick={() => {}}
        onAddSeatsClick={() => {}}
      />,
    )
    expect(adminLoadingHtml).toContain('Loading dashboard metrics')
    expect(adminLoadingHtml).toContain('Permission denied')
  })
})
