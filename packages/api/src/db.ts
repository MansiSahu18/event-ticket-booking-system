import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createRequire } from 'node:module'
import initSqlJs, { type Database as SqlDatabase, type SqlValue } from 'sql.js'

const require = createRequire(import.meta.url)
const sqlDirectory = dirname(require.resolve('sql.js'))

export class DatabaseStore {
  private constructor(
    private readonly database: SqlDatabase,
    private readonly filePath: string,
  ) {}

  static async open(filePath: string) {
    const absolutePath = resolve(filePath)
    mkdirSync(dirname(absolutePath), { recursive: true })
    const SQL = await initSqlJs({
      locateFile: (file) => resolve(sqlDirectory, file),
    })
    const database = new SQL.Database(
      existsSync(absolutePath) ? new Uint8Array(readFileSync(absolutePath)) : undefined,
    )
    const store = new DatabaseStore(database, absolutePath)
    store.initialize()
    return store
  }

  query<T extends Record<string, unknown>>(sql: string, values: SqlValue[] = []): T[] {
    const statement = this.database.prepare(sql)
    try {
      statement.bind(values)
      const rows: T[] = []
      while (statement.step()) {
        rows.push(statement.getAsObject() as T)
      }
      return rows
    } finally {
      statement.free()
    }
  }

  run(sql: string, values: SqlValue[] = []) {
    this.database.run(sql, values)
    const changes = this.database.getRowsModified()
    this.persist()
    return changes
  }

  transaction<T>(operation: (run: (sql: string, values?: SqlValue[]) => number) => T): T {
    this.database.run('BEGIN IMMEDIATE')
    try {
      const run = (sql: string, values: SqlValue[] = []) => {
        this.database.run(sql, values)
        return this.database.getRowsModified()
      }
      const result = operation(run)
      this.database.run('COMMIT')
      this.persist()
      return result
    } catch (error) {
      this.database.run('ROLLBACK')
      throw error
    }
  }

  private initialize() {
    this.database.run(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY,
        event_code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        venue TEXT NOT NULL,
        category TEXT NOT NULL,
        starts_at TEXT NOT NULL,
        ticket_price REAL NOT NULL CHECK (ticket_price >= 0),
        seats_available INTEGER NOT NULL CHECK (seats_available >= 0),
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS bookings (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id),
        event_id TEXT NOT NULL REFERENCES events(id),
        tickets INTEGER NOT NULL CHECK (tickets >= 1),
        total_price REAL NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('confirmed', 'cancelled')),
        created_at TEXT NOT NULL
      );
    `)

    const [{ count }] = this.query<{ count: number }>('SELECT COUNT(*) AS count FROM events')
    if (count === 0) {
      const base = Date.now()
      const samples = [
        ['EVT-001', 'Midnight in Bloom', 'The Glasshouse, New York', 'Concert', 14, 89],
        ['EVT-002', 'The Future Forum', 'Pier 27, San Francisco', 'Conference', 22, 145],
        ['EVT-003', 'City Lights Marathon', 'Central Park, New York', 'Sports', 30, 55],
      ] as const
      for (const [code, name, venue, category, daysAhead, price] of samples) {
        const startsAt = new Date(base + daysAhead * 86_400_000).toISOString()
        this.database.run(
          `INSERT INTO events
            (id, event_code, name, venue, category, starts_at, ticket_price, seats_available, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            `seed-${code.toLowerCase()}`,
            code,
            name,
            venue,
            category,
            startsAt,
            price,
            120,
            new Date(base).toISOString(),
          ],
        )
      }
    }

    this.persist()
  }

  private persist() {
    writeFileSync(this.filePath, Buffer.from(this.database.export()))
  }
}
