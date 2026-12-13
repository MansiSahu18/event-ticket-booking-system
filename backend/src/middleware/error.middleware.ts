import type { NextFunction, Request, Response } from 'express'
import { z } from 'zod'
import { AppError } from '../utils/errors.js'
import { logger } from '../utils/logger.js'

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (error instanceof z.ZodError) {
    res.status(400).json({
      error: error.issues[0]?.message ?? 'Invalid request payload.',
      details: error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    })
    return
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({ error: error.message, code: error.code })
    return
  }

  logger.error('Unhandled error', {
    error: error instanceof Error ? error.message : String(error),
  })
  res.status(500).json({ error: 'An unexpected server error occurred.' })
}
