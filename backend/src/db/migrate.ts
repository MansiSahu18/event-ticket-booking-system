import { loadConfig } from '../config/env.js'
import { DatabaseStore } from './database.js'

async function main() {
  const config = loadConfig()
  const db = await DatabaseStore.open(config.databasePath)
  console.log(`Database migrations verified at ${config.databasePath}`)
  db.close()
}

main().catch((error) => {
  console.error('Migration failed:', error)
  process.exit(1)
})
