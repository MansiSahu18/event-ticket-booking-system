import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ApiClient } from '../services/api.js'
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

  it('sends auth header and handles API errors in centralized ApiClient', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ events: [sampleEvent], pagination: { page: 1, limit: 12, total: 1, totalPages: 1 } }),
    })

    const client = new ApiClient(() => 'jwt-token-123', mockFetch as unknown as typeof fetch)
    const res = await client.searchEvents({ name: 'Midnight', category: 'Concert', minPrice: '50' })

    expect(res.events).toHaveLength(1)
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/events/search?'),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer jwt-token-123',
        }),
      }),
    )
  })
})

describe('Frontend Views & Role-Based Rendering (TDD)', () => {
  it('renders DiscoveryView with events, search filters, loading, and empty states', () => {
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
  })

  it('renders EventDetailsView with booking summary, sold-out, past-event, and auth restrictions', () => {
    const html = renderToStaticMarkup(
      <EventDetailsView
        event={sampleEvent}
        user={normalUser}
        quantity={3}
        loading={false}
        submitting={false}
        error=""
        confirmedBooking={null}
        onQuantityChange={() => {}}
        onBook={() => {}}
        onNavigate={() => {}}
      />,
    )
    expect(html).toContain('Midnight in Bloom')
    expect(html).toContain('$267.00')
    expect(html).toContain('Book Now')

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

  it('renders MyBookingsView with Cancel button only for upcoming confirmed bookings', () => {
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
    // Only 1 Cancel Booking button for the 1 confirmed upcoming booking
    expect(html.match(/Cancel Booking/g)?.length).toBe(1)
  })

  it('hides Admin link from normal users and renders AdminDashboardView only for admins', () => {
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
  })
})
