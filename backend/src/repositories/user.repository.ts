import { randomUUID } from 'node:crypto'
import type { DatabaseStore } from '../db/database.js'
import type { User, UserRole } from '../types/index.js'
import type { IUserRepository } from './interfaces.js'

interface UserRow extends Record<string, unknown> {
  id: string
  name: string
  email: string
  password_hash: string
  role: UserRole
  created_at: string
  updated_at: string
}

export class UserRepository implements IUserRepository {
  constructor(private readonly db: DatabaseStore) {}

  findByEmail(email: string): User | undefined {
    const row = this.db.queryOne<UserRow>(
      `SELECT id, name, email, password_hash, role, created_at, updated_at
       FROM users WHERE email = ?`,
      [email.toLowerCase()],
    )
    return row ? this.mapRow(row) : undefined
  }

  findById(id: string): User | undefined {
    const row = this.db.queryOne<UserRow>(
      `SELECT id, name, email, password_hash, role, created_at, updated_at
       FROM users WHERE id = ?`,
      [id],
    )
    return row ? this.mapRow(row) : undefined
  }

  create(params: { name: string; email: string; passwordHash: string; role?: UserRole }): User {
    const id = randomUUID()
    const now = new Date().toISOString()
    const role: UserRole = params.role ?? 'USER'
    const normalizedEmail = params.email.toLowerCase()

    this.db.run(
      `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, params.name.trim(), normalizedEmail, params.passwordHash, role, now, now],
    )

    return {
      id,
      name: params.name.trim(),
      email: normalizedEmail,
      passwordHash: params.passwordHash,
      role,
      createdAt: now,
      updatedAt: now,
    }
  }

  private mapRow(row: UserRow): User {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      passwordHash: row.password_hash,
      role: row.role,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  }
}
