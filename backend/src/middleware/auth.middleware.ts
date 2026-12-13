import type { NextFunction, Request, RequestHandler, Response } from 'express'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import type { AuthUser } from '../types/index.js'
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js'

export type AuthenticatedRequest = Request & { authUser?: AuthUser }

const tokenClaimsSchema = z.object({
  userId: z.string().min(1),
  email: z.string().email(),
  role: z.enum(['USER', 'ADMIN']),
})

export function authenticate(jwtSecret: string): RequestHandler {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization
    if (!authHeader || !/^Bearer\s+/i.test(authHeader)) {
      next(new UnauthorizedError('Authentication is required.'))
      return
    }

    const token = authHeader.replace(/^Bearer\s+/i, '').trim()
    if (!token) {
      next(new UnauthorizedError('Authentication is required.'))
      return
    }

    try {
      const payload = jwt.verify(token, jwtSecret)
      const claims = tokenClaimsSchema.parse(payload)
      req.authUser = { id: claims.userId, email: claims.email, role: claims.role }
      next()
    } catch {
      next(new UnauthorizedError('The authentication token is invalid or expired.'))
    }
  }
}

export function requireAdmin(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  if (!req.authUser) {
    next(new UnauthorizedError('Authentication is required.'))
    return
  }
  if (req.authUser.role !== 'ADMIN') {
    next(new ForbiddenError('Administrator privileges are required.'))
    return
  }
  next()
}
