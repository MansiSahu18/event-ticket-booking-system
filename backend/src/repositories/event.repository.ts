import { randomUUID } from 'node:crypto'
import type { SqlValue } from 'sql.js'
import type { DatabaseStore } from '../db/database.js'
import type { EventEntity } from '../types/index.js'
import type { SearchEventsInput } from '../validators/event.validator.js'

interface EventRow extends Record<string, unknown> {
  id: string
  event_code: string
  name: string
  description: string
  venue: string
  category: string
  date_time: string
  ticket_price: number
  total_seats: number
  available_seats: number
  created_at: string
  updated_at: string
}

export interface PaginatedEvents {
  events: EventEntity[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export class EventRepository {
  constructor(private readonly db: DatabaseStore) {}

  findById(id: string): EventEntity | undefined {
    const row = this.db.queryOne<EventRow>(
      `SELECT id, event_code, name, description, venue, category, date_time,
              ticket_price, total_seats, available_seats, created_at, updated_at
       FROM events WHERE id = ?`,
      [id],
    )
    return row ? this.mapRow(row) : undefined
  }

  findByCode(eventCode: string): EventEntity | undefined {
    const row = this.db.queryOne<EventRow>(
      `SELECT id, event_code, name, description, venue, category, date_time,
              ticket_price, total_seats, available_seats, created_at, updated_at
       FROM events WHERE LOWER(event_code) = LOWER(?)`,
      [eventCode.trim()],
    )
    return row ? this.mapRow(row) : undefined
  }

  findAllForAdmin(): EventEntity[] {
    const rows = this.db.query<EventRow>(
      `SELECT id, event_code, name, description, venue, category, date_time,
              ticket_price, total_seats, available_seats, created_at, updated_at
       FROM events ORDER BY date_time ASC`,
    )
    return rows.map((row) => this.mapRow(row))
  }

  findUpcoming(filters: SearchEventsInput, nowIso: string): PaginatedEvents {
    const conditions = ['date_time > ?']
    const values: SqlValue[] = [nowIso]

    if (filters.name) {
      conditions.push('name LIKE ? COLLATE NOCASE')
      values.push(`%${filters.name}%`)
    }
    if (filters.venue) {
      conditions.push('venue LIKE ? COLLATE NOCASE')
      values.push(`%${filters.venue}%`)
    }
    if (filters.category) {
      conditions.push('LOWER(category) = LOWER(?)')
      values.push(filters.category)
    }
    if (filters.from) {
      conditions.push('date_time >= ?')
      values.push(filters.from)
    }
    if (filters.to) {
      conditions.push('date_time <= ?')
      values.push(filters.to)
    }
    if (filters.minPrice !== undefined) {
      conditions.push('ticket_price >= ?')
      values.push(filters.minPrice)
    }
    if (filters.maxPrice !== undefined) {
      conditions.push('ticket_price <= ?')
      values.push(filters.maxPrice)
    }

    const whereClause = conditions.join(' AND ')
    const countRow = this.db.queryOne<{ total: number }>(
      `SELECT COUNT(*) AS total FROM events WHERE ${whereClause}`,
      values,
    )
    const total = countRow?.total ?? 0
    const offset = (filters.page - 1) * filters.limit

    const rows = this.db.query<EventRow>(
      `SELECT id, event_code, name, description, venue, category, date_time,
              ticket_price, total_seats, available_seats, created_at, updated_at
       FROM events
       WHERE ${whereClause}
       ORDER BY date_time ASC
       LIMIT ? OFFSET ?`,
      [...values, filters.limit, offset],
    )

    return {
      events: rows.map((row) => this.mapRow(row)),
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / filters.limit)),
      },
    }
  }

  create(params: {
    eventCode: string
    name: string
    description: string
    venue: string
    category: string
    dateTime: string
    ticketPrice: number
    totalSeats: number
  }): EventEntity {
    const id = randomUUID()
    const now = new Date().toISOString()

    this.db.run(
      `INSERT INTO events (
         id, event_code, name, description, venue, category, date_time,
         ticket_price, total_seats, available_seats, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        params.eventCode.trim(),
        params.name.trim(),
        params.description.trim(),
        params.venue.trim(),
        params.category.trim(),
        params.dateTime,
        params.ticketPrice,
        params.totalSeats,
        params.totalSeats,
        now,
        now,
      ],
    )

    return this.findById(id)!
  }

  update(
    id: string,
    params: {
      eventCode: string
      name: string
      description: string
      venue: string
      category: string
      dateTime: string
      ticketPrice: number
      totalSeats: number
      availableSeats: number
    },
  ): EventEntity {
    const now = new Date().toISOString()
    this.db.run(
      `UPDATE events
       SET event_code = ?, name = ?, description = ?, venue = ?, category = ?,
           date_time = ?, ticket_price = ?, total_seats = ?, available_seats = ?, updated_at = ?
       WHERE id = ?`,
      [
        params.eventCode.trim(),
        params.name.trim(),
        params.description.trim(),
        params.venue.trim(),
        params.category.trim(),
        params.dateTime,
        params.ticketPrice,
        params.totalSeats,
        params.availableSeats,
        now,
        id,
      ],
    )

    return this.findById(id)!
  }

  addSeats(id: string, seats: number): EventEntity {
    const now = new Date().toISOString()
    this.db.transaction((tx) => {
      tx.run(
        `UPDATE events
         SET total_seats = total_seats + ?, available_seats = available_seats + ?, updated_at = ?
         WHERE id = ?`,
        [seats, seats, now, id],
      )
    })
    return this.findById(id)!
  }

  countBookingsForEvent(eventId: string): number {
    const row = this.db.queryOne<{ count: number }>(
      'SELECT COUNT(*) AS count FROM bookings WHERE event_id = ?',
      [eventId],
    )
    return row?.count ?? 0
  }

  delete(id: string): void {
    this.db.run('DELETE FROM events WHERE id = ?', [id])
  }

  getOverviewStats(nowIso: string): {
    totalEvents: number
    upcomingEvents: number
    totalBookings: number
    confirmedBookings: number
    totalAvailableSeats: number
  } {
    const eventStats = this.db.queryOne<{
      totalEvents: number
      upcomingEvents: number
      totalAvailableSeats: number
    }>(
      `SELECT
         COUNT(*) AS totalEvents,
         COALESCE(SUM(CASE WHEN date_time > ? THEN 1 ELSE 0 END), 0) AS upcomingEvents,
         COALESCE(SUM(available_seats), 0) AS totalAvailableSeats
       FROM events`,
      [nowIso],
    )

    const bookingStats = this.db.queryOne<{
      totalBookings: number
      confirmedBookings: number
    }>(
      `SELECT
         COUNT(*) AS totalBookings,
         COALESCE(SUM(CASE WHEN status = 'CONFIRMED' THEN 1 ELSE 0 END), 0) AS confirmedBookings
       FROM bookings`,
    )

    return {
      totalEvents: eventStats?.totalEvents ?? 0,
      upcomingEvents: eventStats?.upcomingEvents ?? 0,
      totalBookings: bookingStats?.totalBookings ?? 0,
      confirmedBookings: bookingStats?.confirmedBookings ?? 0,
      totalAvailableSeats: eventStats?.totalAvailableSeats ?? 0,
    }
  }

  private mapRow(row: EventRow): EventEntity {
    return {
      id: row.id,
      eventCode: row.event_code,
      name: row.name,
      description: row.description,
      venue: row.venue,
      category: row.category,
      dateTime: row.date_time,
      ticketPrice: row.ticket_price,
      totalSeats: row.total_seats,
      availableSeats: row.available_seats,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  }
}
