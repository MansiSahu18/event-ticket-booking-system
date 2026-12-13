import { isValidObjectIdString, type MongoModels, type MongoUserDoc } from '../db/mongo.types.js'
import type { User, UserRole } from '../types/index.js'
import type { IUserRepository } from './interfaces.js'

export class MongoUserRepository implements IUserRepository {
  constructor(private readonly models: MongoModels) {}

  async findByEmail(email: string): Promise<User | undefined> {
    const doc = await this.models.UserModel.findOne({ email: email.toLowerCase().trim() }).lean()
    return doc ? this.mapDoc(doc) : undefined
  }

  async findById(id: string): Promise<User | undefined> {
    if (!isValidObjectIdString(id)) return undefined
    const doc = await this.models.UserModel.findById(id).lean()
    return doc ? this.mapDoc(doc) : undefined
  }

  async create(params: {
    name: string
    email: string
    passwordHash: string
    role?: UserRole
  }): Promise<User> {
    const created = (await this.models.UserModel.create({
      name: params.name.trim(),
      email: params.email.toLowerCase().trim(),
      passwordHash: params.passwordHash,
      role: params.role ?? 'USER',
    })) as MongoUserDoc

    return this.mapDoc(created)
  }

  private mapDoc(doc: MongoUserDoc): User {
    return {
      id: String(doc._id),
      name: doc.name,
      email: doc.email,
      passwordHash: doc.passwordHash,
      role: doc.role,
      createdAt: new Date(doc.createdAt).toISOString(),
      updatedAt: new Date(doc.updatedAt).toISOString(),
    }
  }
}
