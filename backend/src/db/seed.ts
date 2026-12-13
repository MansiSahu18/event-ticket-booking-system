import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import bcrypt from 'bcryptjs'
import { loadConfig } from '../config/env.js'
import { DatabaseStore } from './database.js'
import { connectMongo } from './mongo.js'
import { seedMongoDatabase } from './seedMongo.js'

export interface SeedOptions {
  adminEmail?: string
  adminPassword?: string
  demoUserEmail?: string
  demoUserPassword?: string
}

export async function seedDatabase(db: DatabaseStore, options: SeedOptions = {}): Promise<void> {
  const now = new Date().toISOString()
  const adminEmail = (options.adminEmail ?? process.env.ADMIN_EMAIL ?? 'admin@encore.events').toLowerCase()
  const adminPassword = options.adminPassword ?? process.env.ADMIN_PASSWORD ?? 'AdminPass123!'
  const demoEmail = (options.demoUserEmail ?? 'alex@encore.events').toLowerCase()
  const demoPassword = options.demoUserPassword ?? 'UserPass123!'

  const existingAdmin = db.queryOne<{ id: string }>('SELECT id FROM users WHERE email = ?', [adminEmail])
  if (!existingAdmin) {
    const hash = await bcrypt.hash(adminPassword, 10)
    db.run(
      `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'ADMIN', ?, ?)`,
      [randomUUID(), 'Encore Admin', adminEmail, hash, now, now],
    )
  }

  const existingDemo = db.queryOne<{ id: string }>('SELECT id FROM users WHERE email = ?', [demoEmail])
  if (!existingDemo) {
    const hash = await bcrypt.hash(demoPassword, 10)
    db.run(
      `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'USER', ?, ?)`,
      [randomUUID(), 'Alex Rivera', demoEmail, hash, now, now],
    )
  }

  const [{ count }] = db.query<{ count: number }>('SELECT COUNT(*) AS count FROM events')
  if (count === 0) {
    const base = Date.now()
    const sampleEvents = [
      {
        code: 'EVT-101',
        name: 'Midnight in Bloom',
        description:
          'An intimate candlelit indie-orchestral concert featuring acoustic ensembles and spatial sound design.',
        venue: 'The Glasshouse, New York',
        category: 'Concert',
        daysAhead: 12,
        price: 89,
        totalSeats: 150,
      },
      {
        code: 'EVT-102',
        name: 'The Future Forum 2027',
        description:
          'Two days of keynotes, architecture deep dives, and live engineering workshops with distributed systems leaders.',
        venue: 'Pier 27, San Francisco',
        category: 'Conference',
        daysAhead: 21,
        price: 145,
        totalSeats: 240,
      },
      {
        code: 'EVT-103',
        name: 'City Lights Half Marathon',
        description:
          'Twilight 21K road race winding along the waterfront with pace teams, live DJs, and post-race recovery lounge.',
        venue: 'Central Park, New York',
        category: 'Sports',
        daysAhead: 29,
        price: 55,
        totalSeats: 400,
      },
      {
        code: 'EVT-104',
        name: 'The Paper Lanterns',
        description:
          'An acclaimed contemporary stage drama exploring memory, distance, and second chances.',
        venue: 'Lyric Stage, Chicago',
        category: 'Theatre',
        daysAhead: 18,
        price: 72,
        totalSeats: 110,
      },
      {
        code: 'EVT-105',
        name: 'Solstice Jazz Sessions',
        description:
          'Late-evening quartet performances paired with vinyl listening rooms in an industrial loft setting.',
        venue: 'Blue Note Annex, Austin',
        category: 'Concert',
        daysAhead: 35,
        price: 64,
        totalSeats: 80,
      },
      {
        code: 'EVT-106',
        name: 'Craft & Code Design Summit',
        description:
          'Hands-on design systems and frontend engineering symposium for product builders and creative technologists.',
        venue: 'Union Hall, Seattle',
        category: 'Conference',
        daysAhead: 42,
        price: 120,
        totalSeats: 180,
      },
    ]

    for (const item of sampleEvents) {
      const dateTime = new Date(base + item.daysAhead * 86_400_000).toISOString()
      db.run(
        `INSERT INTO events (
           id, event_code, name, description, venue, category, date_time,
           ticket_price, total_seats, available_seats, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          item.code,
          item.name,
          item.description,
          item.venue,
          item.category,
          dateTime,
          item.price,
          item.totalSeats,
          item.totalSeats,
          now,
          now,
        ],
      )
    }
  }
}

const isDirectRun =
  Boolean(process.argv[1]) && fileURLToPath(import.meta.url) === resolve(process.argv[1])

if (isDirectRun) {
  const config = loadConfig()
  if (config.mongoUri && !config.mongoUri.includes('<username>')) {
    connectMongo(config.mongoUri)
      .then(async (models) => {
        await seedMongoDatabase(models)
        console.log('MongoDB database seeded successfully')
        await models.disconnect()
      })
      .catch((error) => {
        console.error('MongoDB seed failed:', error)
        process.exit(1)
      })
  } else {
    DatabaseStore.open(config.databasePath)
      .then(async (db) => {
        await seedDatabase(db)
        console.log(`Database seeded at ${config.databasePath}`)
        db.close()
      })
      .catch((error) => {
        console.error('Seed failed:', error)
        process.exit(1)
      })
  }
}
