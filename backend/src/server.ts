import { loadConfig } from './config/env.js'
import { createApp } from './app.js'
import { DatabaseStore } from './db/database.js'
import { seedDatabase } from './db/seed.js'
import { logger } from './utils/logger.js'

async function start() {
  const config = loadConfig()
  const db = await DatabaseStore.open(config.databasePath)
  await seedDatabase(db)

  const app = createApp(db, {
    jwtSecret: config.jwtSecret,
    jwtExpiresIn: config.jwtExpiresIn,
    corsOrigin: config.corsOrigin,
  })

  app.listen(config.port, () => {
    logger.info(`Event booking API listening on http://localhost:${config.port}`)
  })
}

start().catch((error) => {
  logger.error('Failed to start server', { error: error instanceof Error ? error.message : String(error) })
  process.exit(1)
})
