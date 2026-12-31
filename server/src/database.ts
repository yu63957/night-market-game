import { Database } from "bun:sqlite";
import { mkdir, readdir, readFile, stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const MIGRATION_PATTERN = /^\d{4}_.*\.sql$/;

const migrationsPath = resolve(import.meta.dir, "..", "..", "drizzle");

export function databasePath() {
  return process.env.DATABASE_PATH || process.env.DB_PATH || "app.db";
}

function hasTable(db: Database, name: string) {
  return !!db.query("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
}

// Only adapt the original, untracked releases. New migrations must fail on conflicts.
function runMigration(db: Database, file: string, sql: string) {
  switch (file) {
    case "0001_initial.sql":
    case "0002_game_state.sql":
      if (hasTable(db, "game_state")) return;
      db.exec(sql.replaceAll("CREATE TABLE ", "CREATE TABLE IF NOT EXISTS ")
        .replaceAll("DROP TABLE ", "DROP TABLE IF EXISTS "));
      return;
    case "0003_accounts.sql":
      if (hasTable(db, "accounts")) {
        if (!db.query("SELECT 1 FROM pragma_table_info('accounts') WHERE name='created_at'").get()) {
          db.exec("ALTER TABLE accounts ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0");
          db.exec("UPDATE accounts SET created_at = updated_at");
        }
        return;
      }
      break;
    case "0004_login_lockout.sql":
      for (const statement of sql.split("--> statement-breakpoint")) {
        const column = statement.match(/ADD COLUMN (\w+)/i)?.[1];
        if (column && db.query("SELECT 1 FROM pragma_table_info('accounts') WHERE name=?").get(column)) continue;
        db.exec(statement);
      }
      return;
    case "0005_challenge_entries.sql":
    case "0006_add_app_config_for_donate.sql":
    case "0007_add_diag_captures.sql":
      db.exec(sql.replace("CREATE TABLE ", "CREATE TABLE IF NOT EXISTS ")
        .replace("CREATE UNIQUE INDEX ", "CREATE UNIQUE INDEX IF NOT EXISTS "));
      return;
  }
  db.exec(sql);
}

async function migrationFiles(dir: string) {
  return (await readdir(dir)).filter(name => MIGRATION_PATTERN.test(name)).sort();
}

export async function applyMigrations(db: Database, migrationsDir = migrationsPath): Promise<string[]> {
  return applyFiles(db, migrationsDir, await migrationFiles(migrationsDir));
}

async function applyFiles(db: Database, migrationsDir: string, files: string[]): Promise<string[]> {
  const migrations = await Promise.all(files.map(async file => ({
    file, sql: await readFile(resolve(migrationsDir, file), "utf8"),
  })));
  return db.transaction(() => {
    db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)");
    const applied = db.query("SELECT 1 FROM schema_migrations WHERE name=?");
    const record = db.query("INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)");
    const completed: string[] = [];
    for (const { file, sql } of migrations) {
      if (applied.get(file)) continue;
      runMigration(db, file, sql);
      record.run(file, Date.now());
      completed.push(file);
    }
    return completed;
  }).immediate();
}

export async function openDatabase({ backup = process.env.BACKUP_ON_BOOT === "1" } = {}): Promise<Database> {
  const path = databasePath();
  if (path !== ":memory:" && dirname(path) !== ".") await mkdir(dirname(path), { recursive: true });
  const existing = path !== ":memory:" && await stat(path).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  const db = new Database(path);
  try {
    const files = await migrationFiles(migrationsPath);
    if (existing && existing.size > 0) {
      const pending = !hasTable(db, "schema_migrations") ||
        files.some(file => !db.query("SELECT 1 FROM schema_migrations WHERE name=?").get(file));
      if (backup || pending) console.log(`[db] backup saved: ${await backupDatabase(db)}`);
    }
    db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
    await applyFiles(db, migrationsPath, files);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

export async function backupDatabase(
  sqlite: Database,
  backupDir = process.env.BACKUP_DIR || resolve("./backups"),
  filePrefix = "night-market",
): Promise<string> {
  await mkdir(backupDir, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const destination = resolve(backupDir, `${filePrefix}-${timestamp}-${crypto.randomUUID()}.db`);
  sqlite.run("VACUUM INTO ?", [destination]);
  return destination;
}
