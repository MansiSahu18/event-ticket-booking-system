import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DatabaseStore } from '../db/database.js'
import { seedDatabase } from '../db/seed.js'

describe('DatabaseStore schema, migrations, constraints, and persistence', () => {
  it('applies initial migration idempotently and enforces unique and check constraints', async () => {
    const db = await DatabaseStore.open(':memory:')
    expect(db.runMigrations()).toEqual([])

    const now = new Date().toISOString()
    db.run(
      `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'USER', ?, ?)`,
      ['u-1', 'Alice', 'alice@example.com', 'hash', now, now],
    )

    expect(() =>
      db.run(
        `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'USER', ?, ?)`,
        ['u-2', 'Alice 2', 'alice@example.com', 'hash', now, now],
      ),
    ).toThrow()

    db.run(
      `INSERT INTO events (id, event_code, name, description, venue, category, date_time, ticket_price, total_seats, available_seats, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['e-1', 'EVT-1', 'Concert', 'Desc', 'Hall', 'Concert', '2027-01-01T18:00:00.000Z', 50, 10, 10, now, now],
    )

    // Negative available seats rejected by CHECK constraint
    expect(() =>
      db.run('UPDATE events SET available_seats = -1 WHERE id = ?', ['e-1']),
    ).toThrow()

    // Foreign key violation rejected on bookings
    expect(() =>
      db.run(
        `INSERT INTO bookings (id, user_id, event_id, tickets, total_price, status, booked_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'CONFIRMED', ?, ?)`,
        ['b-1', 'missing-user', 'e-1', 1, 50, now, now],
      ),
    ).toThrow()

    db.close()
  })

  it('persists seeded data across database close and reopen', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'encore-db-persist-'))
    const dbPath = join(dir, 'events.sqlite')
    try {
      const db1 = await DatabaseStore.open(dbPath)
      await seedDatabase(db1, {
        adminEmail: 'admin@encore.events',
        adminPassword: 'AdminTestPassword123!',
      })
      const count1 = db1.queryOne<{ count: number }>('SELECT COUNT(*) AS count FROM events')?.count
      expect(count1).toBeGreaterThanOrEqual(6)
      db1.close()

      const db2 = await DatabaseStore.open(dbPath)
      const count2 = db2.queryOne<{ count: number }>('SELECT COUNT(*) AS count FROM events')?.count
      const admin = db2.queryOne<{ role: string }>('SELECT role FROM users WHERE email = ?', [
        'admin@encore.events',
      ])
      expect(count2).toBe(count1)
      expect(admin?.role).toBe('ADMIN')
      db2.close()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
