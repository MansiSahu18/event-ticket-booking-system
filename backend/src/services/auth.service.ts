import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import type { IUserRepository } from '../repositories/interfaces.js'
import type { PublicUser, User } from '../types/index.js'
import { ConflictError, NotFoundError, UnauthorizedError } from '../utils/errors.js'
import type { LoginInput, RegisterInput } from '../validators/auth.validator.js'

export interface AuthResult {
  token: string
  user: PublicUser
}

export class AuthService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly jwtSecret: string,
    private readonly jwtExpiresIn: string,
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const email = input.email.toLowerCase().trim()
    const existing = await this.userRepo.findByEmail(email)
    if (existing) {
      throw new ConflictError('An account with this email already exists.')
    }

    const passwordHash = await bcrypt.hash(input.password, 10)
    const user = await this.userRepo.create({
      name: input.name,
      email,
      passwordHash,
      role: 'USER',
    })

    return {
      token: this.signToken(user),
      user: this.toPublicUser(user),
    }
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const email = input.email.toLowerCase().trim()
    const user = await this.userRepo.findByEmail(email)
    if (!user) {
      throw new UnauthorizedError('Email or password is incorrect.')
    }

    const valid = await bcrypt.compare(input.password, user.passwordHash)
    if (!valid) {
      throw new UnauthorizedError('Email or password is incorrect.')
    }

    return {
      token: this.signToken(user),
      user: this.toPublicUser(user),
    }
  }

  async getProfile(userId: string): Promise<PublicUser> {
    const user = await this.userRepo.findById(userId)
    if (!user) {
      throw new NotFoundError('User not found.')
    }
    return this.toPublicUser(user)
  }

  private signToken(user: User): string {
    return jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      this.jwtSecret,
      { expiresIn: this.jwtExpiresIn as jwt.SignOptions['expiresIn'] },
    )
  }

  private toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    }
  }
}
