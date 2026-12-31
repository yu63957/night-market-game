import { expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { applyMigrations } from "./database";

async function fixture(run: (root: string) => Promise<void>) {
  const root = resolve(`.database-test-${crypto.randomUUID()}`);
  mkdirSync(root);
  try {
    await run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("a failed batch rolls back schema and history; retries run once", () => fixture(async (root) => {
  using db = new Database(":memory:");
  writeFileSync(join(root, "0001_first.sql"), "CREATE TABLE sample (id INTEGER);");
  const second = join(root, "0002_second.sql");
  writeFileSync(second, "INSERT INTO missing VALUES (1);");
  await expect(applyMigrations(db, root)).rejects.toThrow();
  expect(db.query("SELECT name FROM sqlite_master WHERE type='table'").all()).toEqual([]);
  writeFileSync(second, "INSERT INTO sample VALUES (1);");
  expect(await applyMigrations(db, root)).toEqual(["0001_first.sql", "0002_second.sql"]);
  expect(await applyMigrations(db, root)).toEqual([]);
  expect(db.query("SELECT * FROM sample").all()).toEqual([{ id: 1 }]);
}));

function cli(root: string, script: string, env: Record<string, string>) {
  const args = script === "boot"
    ? ["-e", `import { openDatabase } from ${JSON.stringify(import.meta.dir + "/database.ts")}; (await openDatabase()).close()`]
    : [join(import.meta.dir, script)];
  const result = Bun.spawnSync([process.execPath, ...args], {
    cwd: root,
    env: { ...process.env, BACKUP_DIR: join(root, "nested", "copies"), ...env },
  });
  if (result.exitCode !== 0) throw new Error(result.stderr.toString());
}

test("backup and migration preserve the standalone save and snapshot the old schema", () => fixture(async (root) => {
  const path = join(root, "legacy.db");
  const copies = join(root, "nested", "copies");
  {
    using db = new Database(path);
    db.exec(`CREATE TABLE accounts (id TEXT PRIMARY KEY, username TEXT UNIQUE, password_hash TEXT,
      salt TEXT, token_hash TEXT, state_json TEXT, updated_at INTEGER, failed_attempts INTEGER DEFAULT 0);
      INSERT INTO accounts VALUES ('a','player','hash','salt','token','{}',123,2);`);
  }
  const env = { DATABASE_PATH: path, DB_PATH: join(root, "unused.db") };
  cli(root, "db-backup.ts", env);
  expect(readdirSync(copies)).toHaveLength(1);
  cli(root, "db-migrate.ts", env);
  expect(readdirSync(copies)).toHaveLength(2);
  for (const file of readdirSync(copies)) {
    using copy = new Database(join(copies, file), { readonly: true });
    expect(copy.query("SELECT name FROM sqlite_master WHERE type='table'").all()).toEqual([{ name: "accounts" }]);
    expect(copy.query("SELECT * FROM accounts").get()).not.toHaveProperty("created_at");
  }
  cli(root, "db-migrate.ts", env);
  expect(existsSync(env.DB_PATH)).toBe(false);
  using db = new Database(path);
  expect(await applyMigrations(db)).toEqual([]);
  expect(db.query("SELECT * FROM accounts").get()).toMatchObject({
    state_json: "{}", token_hash: "token", created_at: 123, updated_at: 123, failed_attempts: 2, locked_until: 0,
  });
}));

test("boot creates app.db in the current directory by default", () => fixture(async (root) => {
  cli(root, "boot", { DATABASE_PATH: "", DB_PATH: "" });
  expect(existsSync(join(root, "app.db"))).toBe(true);
}));

test("fresh migration creates missing parents without backing up an empty database", () => fixture(async (root) => {
  const path = join(root, "data", "app.db");
  const env = { DATABASE_PATH: "", DB_PATH: path, BACKUP_ON_BOOT: "1" };
  expect(() => cli(root, "db-backup.ts", env)).toThrow();
  expect(existsSync(path)).toBe(false);
  cli(root, "db-migrate.ts", env);
  expect(existsSync(join(root, "nested"))).toBe(false);
  cli(root, "boot", { ...env, BACKUP_ON_BOOT: "0" });
  expect(existsSync(join(root, "nested"))).toBe(false);
  cli(root, "boot", env);
  expect(readdirSync(join(root, "nested", "copies"))).toHaveLength(1);
  using db = new Database(path, { readonly: true });
  expect(db.query("SELECT * FROM accounts").all()).toEqual([]);
}));
