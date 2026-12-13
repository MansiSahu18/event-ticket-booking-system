import bcrypt from 'bcryptjs'
import type { MongoModels } from './mongo.types.js'

export async function seedMongoDatabase(models: MongoModels): Promise<void> {
  const adminEmail = (process.env.ADMIN_EMAIL ?? 'admin@encore.events').toLowerCase()
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'AdminPass123!'
  const demoEmail = 'alex@encore.events'
  const demoPassword = 'UserPass123!'

  const existingAdmin = await models.UserModel.findOne({ email: adminEmail }).lean()
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 10)
    await models.UserModel.create({
      name: 'Encore Admin',
      email: adminEmail,
      passwordHash,
      role: 'ADMIN',
    })
  }

  const existingDemo = await models.UserModel.findOne({ email: demoEmail }).lean()
  if (!existingDemo) {
    const passwordHash = await bcrypt.hash(demoPassword, 10)
    await models.UserModel.create({
      name: 'Alex Rivera',
      email: demoEmail,
      passwordHash,
      role: 'USER',
    })
  }

  const count = await models.EventModel.countDocuments({})
  if (count === 0) {
    const base = Date.now()
    const samples = [
      {
        eventCode: 'EVT-101',
        name: 'Midnight in Bloom',
        description:
          'An intimate candlelit indie-orchestral concert featuring acoustic ensembles and spatial sound design.',
        venue: 'The Glasshouse, New York',
        category: 'Concert',
        daysAhead: 12,
        ticketPrice: 89,
        totalSeats: 150,
      },
      {
        eventCode: 'EVT-102',
        name: 'The Future Forum 2027',
        description:
          'Two days of keynotes, architecture deep dives, and live engineering workshops with distributed systems leaders.',
        venue: 'Pier 27, San Francisco',
        category: 'Conference',
        daysAhead: 21,
        ticketPrice: 145,
        totalSeats: 240,
      },
      {
        eventCode: 'EVT-103',
        name: 'City Lights Half Marathon',
        description:
          'Twilight 21K road race winding along the waterfront with pace teams, live DJs, and post-race recovery lounge.',
        venue: 'Central Park, New York',
        category: 'Sports',
        daysAhead: 29,
        ticketPrice: 55,
        totalSeats: 400,
      },
      {
        eventCode: 'EVT-104',
        name: 'The Paper Lanterns',
        description:
          'An acclaimed contemporary stage drama exploring memory, distance, and second chances.',
        venue: 'Lyric Stage, Chicago',
        category: 'Theatre',
        daysAhead: 18,
        ticketPrice: 72,
        totalSeats: 110,
      },
      {
        eventCode: 'EVT-105',
        name: 'Solstice Jazz Sessions',
        description:
          'Late-evening quartet performances paired with vinyl listening rooms in an industrial loft setting.',
        venue: 'Blue Note Annex, Austin',
        category: 'Concert',
        daysAhead: 35,
        ticketPrice: 64,
        totalSeats: 80,
      },
      {
        eventCode: 'EVT-106',
        name: 'Craft & Code Design Summit',
        description:
          'Hands-on design systems and frontend engineering symposium for product builders and creative technologists.',
        venue: 'Union Hall, Seattle',
        category: 'Conference',
        daysAhead: 42,
        ticketPrice: 120,
        totalSeats: 180,
      },
    ]

    for (const item of samples) {
      await models.EventModel.create({
        eventCode: item.eventCode,
        name: item.name,
        description: item.description,
        venue: item.venue,
        category: item.category,
        dateTime: new Date(base + item.daysAhead * 86_400_000),
        ticketPrice: item.ticketPrice,
        totalSeats: item.totalSeats,
        availableSeats: item.totalSeats,
      })
    }
  }
}
