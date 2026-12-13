import dns from 'node:dns'
import type { MongoModels } from './mongo.types.js'

interface DohResponse {
  Answer?: Array<{ data?: string }>
}

const DOH_ENDPOINTS = [
  (name: string, type: 'SRV' | 'TXT') =>
    `https://1.1.1.1/dns-query?name=${encodeURIComponent(name)}&type=${type}`,
  (name: string, type: 'SRV' | 'TXT') =>
    `https://8.8.8.8/resolve?name=${encodeURIComponent(name)}&type=${type}`,
  (name: string, type: 'SRV' | 'TXT') =>
    `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`,
  (name: string, type: 'SRV' | 'TXT') =>
    `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`,
]

async function queryDohRecord(
  name: string,
  type: 'SRV' | 'TXT',
  fetcher: typeof fetch,
): Promise<DohResponse> {
  const errors: string[] = []
  for (const buildUrl of DOH_ENDPOINTS) {
    const url = buildUrl(name, type)
    try {
      const response = await fetcher(url, {
        headers: { accept: 'application/dns-json' },
        signal: AbortSignal.timeout(5000),
      })
      if (!response.ok) {
        errors.push(`${url} -> HTTP ${response.status}`)
        continue
      }
      return (await response.json()) as DohResponse
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      const cause = err instanceof Error && err.cause ? ` (${String(err.cause)})` : ''
      errors.push(`${url} -> ${msg}${cause}`)
    }
  }
  throw new Error(`All DNS-over-HTTPS lookups failed for ${name} (${type}): ${errors.join('; ')}`)
}

export async function resolveSrvUriViaDoh(
  srvUri: string,
  fetcher: typeof fetch = globalThis.fetch.bind(globalThis),
): Promise<string> {
  const parsed = new URL(srvUri)
  const host = parsed.hostname

  const srvJson = await queryDohRecord(`_mongodb._tcp.${host}`, 'SRV', fetcher)
  let txtJson: DohResponse = {}
  try {
    txtJson = await queryDohRecord(host, 'TXT', fetcher)
  } catch {
    // TXT record is optional; SRV hosts + URI params are sufficient.
  }

  const hosts = (srvJson.Answer ?? [])
    .map((entry) => {
      const parts = (entry.data ?? '').trim().split(/\s+/)
      if (parts.length < 4) return null
      const port = parts[2]
      const target = parts[3].replace(/\.$/, '')
      return `${target}:${port}`
    })
    .filter((v): v is string => Boolean(v))

  if (hosts.length === 0) {
    throw new Error(`No MongoDB SRV records returned for ${host}`)
  }

  const params = new URLSearchParams()
  for (const entry of txtJson.Answer ?? []) {
    const cleaned = (entry.data ?? '').replace(/^"|"$/g, '').replace(/"\s*"/g, '')
    const txtParams = new URLSearchParams(cleaned)
    txtParams.forEach((value, key) => {
      if (!params.has(key)) params.set(key, value)
    })
  }

  parsed.searchParams.forEach((value, key) => {
    params.set(key, value)
  })
  if (!params.has('tls') && !params.has('ssl')) {
    params.set('tls', 'true')
  }

  const auth = parsed.username
    ? `${encodeURIComponent(decodeURIComponent(parsed.username))}:${encodeURIComponent(decodeURIComponent(parsed.password))}@`
    : ''
  const dbPath = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '/encore_events'
  return `mongodb://${auth}${hosts.join(',')}${dbPath}?${params.toString()}`
}

export async function connectMongo(uri: string): Promise<MongoModels> {
  if (typeof dns.setDefaultResultOrder === 'function') {
    dns.setDefaultResultOrder('ipv4first')
  }

  const pkgName = 'mongoose'
  const mongooseModule = (await import(pkgName)) as { default?: Record<string, unknown> } & Record<string, unknown>
  const mongoose = (mongooseModule.default ?? mongooseModule) as {
    connect: (uri: string, opts?: Record<string, unknown>) => Promise<void>
    disconnect: () => Promise<void>
    startSession: () => Promise<MongoModels['startSession'] extends () => Promise<infer S> ? S : never>
    Schema: new (def: Record<string, unknown>, opts?: Record<string, unknown>) => unknown
    models: Record<string, unknown>
    model: <T>(name: string, schema: unknown) => T
  }

  const connectOpts = { serverSelectionTimeoutMS: 10_000, family: 4 }

  try {
    await mongoose.connect(uri, connectOpts)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (/querySrv/i.test(message) && uri.startsWith('mongodb+srv://')) {
      try {
        dns.setServers(['1.1.1.1', '8.8.8.8'])
        await mongoose.connect(uri, connectOpts)
      } catch (retryError) {
        const retryMessage = retryError instanceof Error ? retryError.message : String(retryError)
        if (/querySrv/i.test(retryMessage)) {
          const directUri = await resolveSrvUriViaDoh(uri)
          await mongoose.connect(directUri, connectOpts)
        } else {
          throw retryError
        }
      }
    } else {
      throw error
    }
  }

  const SchemaCtor = mongoose.Schema as unknown as {
    new (def: Record<string, unknown>, opts?: Record<string, unknown>): {
      index: (fields: Record<string, unknown>, opts?: Record<string, unknown>) => void
    }
    Types: { ObjectId: unknown }
  }

  const userSchema = new SchemaCtor(
    {
      name: { type: String, required: true, trim: true },
      email: { type: String, required: true, unique: true, lowercase: true, trim: true },
      passwordHash: { type: String, required: true },
      role: { type: String, enum: ['USER', 'ADMIN'], default: 'USER', required: true },
    },
    { timestamps: true },
  )

  const eventSchema = new SchemaCtor(
    {
      eventCode: { type: String, required: true, unique: true, trim: true },
      name: { type: String, required: true, trim: true },
      description: { type: String, default: '', trim: true },
      venue: { type: String, required: true, trim: true },
      category: { type: String, required: true, trim: true },
      dateTime: { type: Date, required: true, index: true },
      ticketPrice: { type: Number, required: true, min: 0 },
      totalSeats: { type: Number, required: true, min: 1 },
      availableSeats: { type: Number, required: true, min: 0 },
    },
    { timestamps: true },
  )
  eventSchema.index({ category: 1, dateTime: 1 })

  const bookingSchema = new SchemaCtor(
    {
      userId: { type: SchemaCtor.Types.ObjectId, ref: 'User', required: true, index: true },
      eventId: { type: SchemaCtor.Types.ObjectId, ref: 'Event', required: true, index: true },
      tickets: { type: Number, required: true, min: 1 },
      totalPrice: { type: Number, required: true, min: 0 },
      status: { type: String, enum: ['CONFIRMED', 'CANCELLED'], default: 'CONFIRMED', required: true },
    },
    { timestamps: { createdAt: 'bookedAt', updatedAt: 'updatedAt' } },
  )

  const UserModel =
    (mongoose.models.User as MongoModels['UserModel']) ??
    mongoose.model<MongoModels['UserModel']>('User', userSchema)
  const EventModel =
    (mongoose.models.Event as MongoModels['EventModel']) ??
    mongoose.model<MongoModels['EventModel']>('Event', eventSchema)
  const BookingModel =
    (mongoose.models.Booking as MongoModels['BookingModel']) ??
    mongoose.model<MongoModels['BookingModel']>('Booking', bookingSchema)

  return {
    UserModel,
    EventModel,
    BookingModel,
    startSession: () => mongoose.startSession(),
    disconnect: () => mongoose.disconnect(),
  }
}
