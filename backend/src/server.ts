import { createApp, createAppWithRepositories } from './app.js'
import { loadConfig } from './config/env.js'
import { DatabaseStore } from './db/database.js'
import { connectMongo } from './db/mongo.js'
import { seedDatabase } from './db/seed.js'
import { seedMongoDatabase } from './db/seedMongo.js'
import { MongoBookingRepository } from './repositories/mongo.booking.repository.js'
import { MongoEventRepository } from './repositories/mongo.event.repository.js'
import { MongoUserRepository } from './repositories/mongo.user.repository.js'
import { logger } from './utils/logger.js'

function hasRealMongoUri(uri: string): boolean {
  return Boolean(uri) && !uri.includes('<username>') && !uri.includes('<password>')
}

async function start() {
  const config = loadConfig()

  let app
  if (hasRealMongoUri(config.mongoUri)) {
    const models = await connectMongo(config.mongoUri)
    await seedMongoDatabase(models)
    logger.info('Connected to MongoDB and verified seed data')
    app = createAppWithRepositories(
      {
        userRepo: new MongoUserRepository(models),
        eventRepo: new MongoEventRepository(models),
        bookingRepo: new MongoBookingRepository(models),
      },
      {
        jwtSecret: config.jwtSecret,
        jwtExpiresIn: config.jwtExpiresIn,
        corsOrigin: config.corsOrigin,
      },
    )
  } else {
    const db = await DatabaseStore.open(config.databasePath)
    await seedDatabase(db)
    logger.info('MONGODB_URI not configured; using local SQLite fallback store', {
      databasePath: config.databasePath,
    })
    app = createApp(db, {
      jwtSecret: config.jwtSecret,
      jwtExpiresIn: config.jwtExpiresIn,
      corsOrigin: config.corsOrigin,
    })
  }

  app.listen(config.port, () => {
    logger.info(`Event booking API listening on http://localhost:${config.port}`)
  })
}

start().catch((error) => {
  logger.error('Failed to start server', {
    error: error instanceof Error ? error.message : String(error),
    cause: error instanceof Error && error.cause ? String(error.cause) : undefined,
  })
  process.exit(1)
})
