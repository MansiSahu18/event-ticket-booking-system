import dns from 'node:dns'
import type { MongoModels } from './mongo.types.js'

interface DohResponse {
  Answer?: Array<{ data?: string }>
}

export async function resolveSrvUriViaDoh(
  srvUri: string,
  fetcher: typeof fetch = globalThis.fetch.bind(globalThis),
): Promise<string> {
  const parsed = new URL(srvUri)
  const host = parsed.hostname

  const [srvRes, txtRes] = await Promise.all([
    fetcher(`https://dns.google/resolve?name=${encodeURIComponent(`_mongodb._tcp.${host}`)}&type=SRV`),
    fetcher(`https://dns.google/resolve?name=${encodeURIComponent(host)}&type=TXT`),
  ])

  if (!srvRes.ok) {
    throw new Error(`DNS-over-HTTPS SRV lookup failed with status ${srvRes.status}`)
  }

  const srvJson = (await srvRes.json()) as DohResponse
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
  if (txtRes.ok) {
    const txtJson = (await txtRes.json()) as DohResponse
    for (const entry of txtJson.Answer ?? []) {
      const cleaned = (entry.data ?? '').replace(/^"|"$/g, '').replace(/"\s*"/g, '')
      const txtParams = new URLSearchParams(cleaned)
      txtParams.forEach((value, key) => {
        if (!params.has(key)) params.set(key, value)
      })
    }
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
  const pkgName = 'mongoose'
  const mongooseModule = (await import(pkgName)) as { default?: Record<string, unknown> } & Record<string, unknown>
  const mongoose = (mongooseModule.default ?? mongooseModule) as {
    connect: (uri: string) => Promise<void>
    disconnect: () => Promise<void>
    startSession: () => Promise<MongoModels['startSession'] extends () => Promise<infer S> ? S : never>
    Schema: new (def: Record<string, unknown>, opts?: Record<string, unknown>) => unknown
    models: Record<string, unknown>
    model: <T>(name: string, schema: unknown) => T
  }

  try {
    await mongoose.connect(uri)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (/querySrv/i.test(message) && uri.startsWith('mongodb+srv://')) {
      try {
        dns.setServers(['8.8.8.8', '1.1.1.1'])
        await mongoose.connect(uri)
      } catch (retryError) {
        const retryMessage = retryError instanceof Error ? retryError.message : String(retryError)
        if (/querySrv/i.test(retryMessage)) {
          const directUri = await resolveSrvUriViaDoh(uri)
          await mongoose.connect(directUri)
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
