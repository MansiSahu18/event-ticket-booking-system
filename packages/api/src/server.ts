import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import { createApp } from './app.js'
import { DatabaseStore } from './db.js'

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env') })

const database = await DatabaseStore.open(process.env.DATABASE_PATH ?? './data/events.sqlite')
const app = createApp(database, process.env.JWT_SECRET ?? 'development-only-secret-change-me')
const port = Number(process.env.PORT ?? 3001)

app.listen(port, () => {
  console.log(`Event booking API listening on http://localhost:${port}`)
})
