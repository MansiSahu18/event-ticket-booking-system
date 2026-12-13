import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import initSqlJs, { type Database as SqlDatabase, type SqlValue } from 'sql.js'

const require = createRequire(import.meta.url)
const sqlDirectory = dirname(require.resolve('sql.js'))
const currentDir = dirname(fileURLToPath(import.meta.url))
const migrationsDirectory = existsSync(resolve(currentDir, 'migrations'))
  ? resolve(currentDir, 'migrations')
  : resolve(currentDir, '../../src/db/migrations')

export interface TransactionContext {
  query<T extends Record<string, unknown>>(sql: string, values?: SqlValue[]): T[]
  queryOne<T extends Record<string, unknown>>(sql: string, values?: SqlValue[]): T | undefined
  run(sql: string, values?: SqlValue[]): number
}

export class DatabaseStore implements TransactionContext {
  private constructor(
    private readonly database: SqlDatabase,
    private readonly filePath: string | null,
  ) {}

  static async open(filePath: string): Promise<DatabaseStore> {
    const isMemory = filePath === ':memory:'
    const absolutePath = isMemory ? null : resolve(filePath)
    if (absolutePath) {
      mkdirSync(dirname(absolutePath), { recursive: true })
    }

    const SQL = await initSqlJs({
      locateFile: (file) => resolve(sqlDirectory, file),
    })

    const existingBytes =
      absolutePath && existsSync(absolutePath) ? new Uint8Array(readFileSync(absolutePath)) : undefined

    const database = new SQL.Database(existingBytes)
    database.run('PRAGMA foreign_keys = ON;')

    const store = new DatabaseStore(database, absolutePath)
    store.runMigrations()
    return store
  }

  runMigrations(): string[] {
    this.database.run(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS _migrations (
        name TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL
      );
    `)

    const applied = new Set(
      this.query<{ name: string }>('SELECT name FROM _migrations').map((row) => row.name),
    )

    const files = readdirSync(migrationsDirectory)
      .filter((file) => file.endsWith('.sql'))
      .sort()

    const newlyApplied: string[] = []
    for (const file of files) {
      if (applied.has(file)) continue
      const sql = readFileSync(join(migrationsDirectory, file), 'utf8')
      this.database.run('BEGIN IMMEDIATE;')
      try {
        this.database.exec(sql)
        this.database.run('INSERT INTO _migrations (name, applied_at) VALUES (?, ?)', [
          file,
          new Date().toISOString(),
        ])
        this.database.run('COMMIT;')
        newlyApplied.push(file)
      } catch (error) {
        this.database.run('ROLLBACK;')
        throw error
      }
    }

    if (newlyApplied.length > 0) {
      this.persist()
    }
    return newlyApplied
  }

  query<T extends Record<string, unknown>>(sql: string, values: SqlValue[] = []): T[] {
    const statement = this.database.prepare(sql)
    try {
      statement.bind(values)
      const rows: T[] = []
      while (statement.step()) {
        rows.push(statement.getAsObject() as T)
      }
      return rows
    } finally {
      statement.free()
    }
  }

  queryOne<T extends Record<string, unknown>>(sql: string, values: SqlValue[] = []): T | undefined {
    return this.query<T>(sql, values)[0]
  }

  run(sql: string, values: SqlValue[] = []): number {
    this.database.run(sql, values)
    const changes = this.database.getRowsModified()
    this.persist()
    return changes
  }

  transaction<T>(operation: (tx: TransactionContext) => T): T {
    this.database.run('BEGIN IMMEDIATE;')
    try {
      const tx: TransactionContext = {
        query: <R extends Record<string, unknown>>(sql: string, values: SqlValue[] = []) =>
          this.query<R>(sql, values),
        queryOne: <R extends Record<string, unknown>>(sql: string, values: SqlValue[] = []) =>
          this.queryOne<R>(sql, values),
        run: (sql: string, values: SqlValue[] = []) => {
          this.database.run(sql, values)
          return this.database.getRowsModified()
        },
      }
      const result = operation(tx)
      this.database.run('COMMIT;')
      this.persist()
      return result
    } catch (error) {
      try {
        this.database.run('ROLLBACK;')
      } catch {
        // Ignore rollback errors if transaction was already closed.
      }
      throw error
    }
  }

  close(): void {
    this.persist()
    this.database.close()
  }

  private persist(): void {
    if (!this.filePath) return
    writeFileSync(this.filePath, Buffer.from(this.database.export()))
  }
}
