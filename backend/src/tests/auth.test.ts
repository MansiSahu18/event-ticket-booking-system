import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import { createApp } from '../app.js'
import { DatabaseStore } from '../db/database.js'

const jwtSecret = 'test-jwt-secret-with-plenty-of-entropy'

describe('Authentication API (TDD)', () => {
  let db: DatabaseStore
  let app: ReturnType<typeof createApp>

  beforeEach(async () => {
    db = await DatabaseStore.open(':memory:')
    app = createApp(db, { jwtSecret, jwtExpiresIn: '2h', corsOrigin: 'http://localhost:5173' })
  })

  afterEach(() => {
    db.close()
  })

  it('registers a new user with USER role, hashed password, and returns JWT', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Mansi Sahu',
        email: 'Mansi@Example.com',
        password: 'Password123',
        role: 'ADMIN', // Attempted privilege escalation must be ignored
      })
      .expect(201)

    expect(res.body.token).toBeTypeOf('string')
    expect(res.body.user).toMatchObject({
      name: 'Mansi Sahu',
      email: 'mansi@example.com',
      role: 'USER',
    })
    expect(res.body.user.passwordHash).toBeUndefined()

    const stored = db.queryOne<{ password_hash: string; role: string }>(
      'SELECT password_hash, role FROM users WHERE email = ?',
      ['mansi@example.com'],
    )
    expect(stored?.role).toBe('USER')
    expect(stored?.password_hash).not.toBe('Password123')
  })

  it('rejects duplicate email registration', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'First User', email: 'dup@example.com', password: 'Password123' })
      .expect(201)

    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Second User', email: 'DUP@example.com', password: 'Password123' })
      .expect(409)

    expect(res.body.error).toMatch(/already exists/i)
  })

  it('rejects invalid email and invalid name', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Valid Name', email: 'not-an-email', password: 'Password123' })
      .expect(400)

    await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'valid@example.com', password: 'Password123' })
      .expect(400)
  })

  it('rejects weak passwords', async () => {
    for (const password of ['short1', 'alllowercase', '12345678']) {
      await request(app)
        .post('/api/auth/register')
        .send({ name: 'Valid Name', email: 'weak@example.com', password })
        .expect(400)
    }
  })

  it('logs in an existing user and rejects wrong credentials', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Jane Doe', email: 'jane@example.com', password: 'Password123' })
      .expect(201)

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'jane@example.com', password: 'Password123' })
      .expect(200)

    expect(loginRes.body.token).toBeTypeOf('string')
    expect(loginRes.body.user).toMatchObject({
      name: 'Jane Doe',
      email: 'jane@example.com',
      role: 'USER',
    })

    await request(app)
      .post('/api/auth/login')
      .send({ email: 'jane@example.com', password: 'WrongPassword1' })
      .expect(401)

    await request(app)
      .post('/api/auth/login')
      .send({ email: 'unknown@example.com', password: 'Password123' })
      .expect(401)
  })

  it('protects /api/auth/me against missing and invalid tokens and succeeds with valid token', async () => {
    await request(app).get('/api/auth/me').expect(401)

    await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token')
      .expect(401)

    const reg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Auth User', email: 'auth@example.com', password: 'Password123' })
      .expect(201)

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.token as string}`)
      .expect(200)

    expect(meRes.body.user).toMatchObject({
      name: 'Auth User',
      email: 'auth@example.com',
      role: 'USER',
    })
  })
})
