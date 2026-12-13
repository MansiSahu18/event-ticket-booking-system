import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

const currentDir = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: resolve(currentDir, '../../../.env') })
dotenv.config({ path: resolve(currentDir, '../../.env') })

export interface AppConfig {
  port: number
  jwtSecret: string
  jwtExpiresIn: string
  mongoUri: string
  databasePath: string
  corsOrigin: string
}

export function loadConfig(): AppConfig {
  const jwtSecret = process.env.JWT_SECRET?.trim()
  return {
    port: Number(process.env.PORT ?? 3001),
    jwtSecret: jwtSecret && jwtSecret.length >= 16 ? jwtSecret : 'development-only-secret-change-me',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '2h',
    mongoUri: process.env.MONGODB_URI?.trim() || '',
    databasePath: process.env.DATABASE_PATH?.trim() || './data/events.sqlite',
    corsOrigin: process.env.CORS_ORIGIN?.trim() || 'http://localhost:5173',
  }
}
