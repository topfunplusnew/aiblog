import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";

const DEFAULT_ADMIN_USERNAME = process.env.ADMIN_USERNAME || "xsadmin";
const DEFAULT_ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@xinshang.com";
const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Xs@Admin2026!";
const DEFAULT_SQLITE_JOURNAL_MODE = fs.existsSync("/.dockerenv") ? "DELETE" : "WAL";
const SQLITE_JOURNAL_MODE = normalizeJournalMode(
  process.env.SQLITE_JOURNAL_MODE || DEFAULT_SQLITE_JOURNAL_MODE,
);
const DATABASE_INIT_LOCK_TIMEOUT_MS = parsePositiveInteger(
  process.env.SQLITE_INIT_LOCK_TIMEOUT_MS,
  30_000,
);
const DATABASE_INIT_LOCK_POLL_MS = parsePositiveInteger(
  process.env.SQLITE_INIT_LOCK_POLL_MS,
  100,
);

const schemaSql = `
  CREATE TABLE IF NOT EXISTS users (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    username   TEXT NOT NULL UNIQUE,
    email      TEXT NOT NULL UNIQUE,
    password   TEXT NOT NULL,
    role       TEXT NOT NULL DEFAULT 'user',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS categories (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL UNIQUE,
    description TEXT,
    sort_order  INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS articles (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER,
    title       TEXT,
    title_en    TEXT,
    source      TEXT,
    cover_image TEXT,
    content     TEXT NOT NULL,
    content_en  TEXT,
    status      TEXT NOT NULL DEFAULT 'pending',
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    article_id     INTEGER NOT NULL,
    auditor_id     INTEGER NOT NULL,
    category_id    INTEGER,
    audit_result   TEXT NOT NULL,
    audit_comment  TEXT,
    audit_time     DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS bot_tokens (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    bot_name   TEXT NOT NULL UNIQUE,
    token      TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    is_active  BOOLEAN DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS crawl_jobs (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    source_name      TEXT NOT NULL,
    query            TEXT,
    subtype          TEXT,
    requested_count  INTEGER NOT NULL DEFAULT 0,
    discovered_count INTEGER NOT NULL DEFAULT 0,
    imported_count   INTEGER NOT NULL DEFAULT 0,
    skipped_count    INTEGER NOT NULL DEFAULT 0,
    failed_count     INTEGER NOT NULL DEFAULT 0,
    status           TEXT NOT NULL DEFAULT 'running',
    error_message    TEXT,
    created_at       DATETIME DEFAULT CURRENT_TIMESTAMP,
    finished_at      DATETIME
  );

  CREATE TABLE IF NOT EXISTS crawl_items (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    job_id        INTEGER NOT NULL,
    source_name   TEXT NOT NULL,
    external_id   TEXT NOT NULL,
    source_url    TEXT,
    title         TEXT,
    raw_payload   TEXT NOT NULL,
    status        TEXT NOT NULL DEFAULT 'processing',
    article_id    INTEGER,
    error_message TEXT,
    created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`;

function getTableColumns(db: Database.Database, tableName: string): Set<string> {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  return new Set(columns.map((column) => column.name));
}

function ensureColumn(
  db: Database.Database,
  tableName: string,
  columnName: string,
  columnSql: string,
): void {
  const columns = getTableColumns(db, tableName);
  if (!columns.has(columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnSql}`);
  }
}

function applyRuntimeMigrations(db: Database.Database): void {
  ensureColumn(db, "articles", "title_en", "TEXT");
  ensureColumn(db, "articles", "source", "TEXT");
  ensureColumn(db, "articles", "source_platform", "TEXT");
  ensureColumn(db, "articles", "source_url", "TEXT");
  ensureColumn(db, "articles", "external_id", "TEXT");
  ensureColumn(db, "articles", "import_job_id", "INTEGER");
  ensureColumn(db, "articles", "content_en", "TEXT");
  ensureColumn(db, "articles", "view_count", "INTEGER DEFAULT 0");
  ensureColumn(db, "audit_logs", "category_id", "INTEGER");

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_articles_status_created_at
    ON articles (status, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_articles_source_external
    ON articles (source_platform, external_id);

    CREATE INDEX IF NOT EXISTS idx_crawl_jobs_source_created_at
    ON crawl_jobs (source_name, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_crawl_items_job_id
    ON crawl_items (job_id);

    CREATE INDEX IF NOT EXISTS idx_crawl_items_article_id
    ON crawl_items (article_id);

    CREATE UNIQUE INDEX IF NOT EXISTS idx_crawl_items_source_external
    ON crawl_items (source_name, external_id);
  `);
}

export function resolveDbPath(): string {
  return path.join(/* turbopackIgnore: true */ process.cwd(), "data", "blog.db");
}

export function ensureDatabaseDirectory(dbPath: string): void {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
}

function normalizeJournalMode(mode: string): string {
  const normalized = mode.trim().toUpperCase();
  const supportedModes = new Set([
    "DELETE",
    "TRUNCATE",
    "PERSIST",
    "MEMORY",
    "WAL",
    "OFF",
  ]);

  return supportedModes.has(normalized) ? normalized : DEFAULT_SQLITE_JOURNAL_MODE;
}

function parsePositiveInteger(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value || "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function isExistingLockError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error && error.code === "EEXIST";
}

function clearStaleInitializationLock(lockPath: string): boolean {
  try {
    const stats = fs.statSync(lockPath);
    if (Date.now() - stats.mtimeMs < DATABASE_INIT_LOCK_TIMEOUT_MS) {
      return false;
    }

    fs.rmSync(lockPath, { recursive: true, force: true });
    return true;
  } catch {
    return false;
  }
}

function cleanupWalSidecars(dbPath: string, journalMode: string): void {
  if (journalMode === "WAL") {
    return;
  }

  for (const suffix of ["-shm", "-wal"]) {
    const filePath = `${dbPath}${suffix}`;
    if (fs.existsSync(filePath)) {
      fs.rmSync(filePath, { force: true });
    }
  }
}

export function prepareDatabaseForOpen(dbPath: string): void {
  cleanupWalSidecars(dbPath, SQLITE_JOURNAL_MODE);
}

export function withDatabaseInitializationLock<T>(dbPath: string, action: () => T): T {
  const lockPath = `${dbPath}.init.lock`;
  const deadline = Date.now() + DATABASE_INIT_LOCK_TIMEOUT_MS;

  while (true) {
    try {
      fs.mkdirSync(lockPath);
      break;
    } catch (error) {
      if (!isExistingLockError(error)) {
        throw error;
      }

      if (clearStaleInitializationLock(lockPath)) {
        continue;
      }

      if (Date.now() >= deadline) {
        throw new Error(`Timed out waiting for database initialization lock: ${lockPath}`);
      }

      sleepSync(DATABASE_INIT_LOCK_POLL_MS);
    }
  }

  try {
    return action();
  } finally {
    fs.rmSync(lockPath, { recursive: true, force: true });
  }
}

export function initializeDatabase(db: Database.Database): void {
  db.pragma(`journal_mode = ${SQLITE_JOURNAL_MODE}`);
  db.exec(schemaSql);
  applyRuntimeMigrations(db);

  const hashedPassword = bcrypt.hashSync(DEFAULT_ADMIN_PASSWORD, 12);
  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (username, email, password, role)
    VALUES (?, ?, ?, ?)
  `);

  insertUser.run(
    DEFAULT_ADMIN_USERNAME,
    DEFAULT_ADMIN_EMAIL,
    hashedPassword,
    "admin",
  );
}
