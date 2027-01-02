// Backup the SQLite save database to data/backups/game-<timestamp>.db
import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
const root = resolve(import.meta.dir, "..");
const dataDir = resolve(process.env.DATA_DIR ?? join(root, "data"));
const dbPath = resolve(process.env.DB_PATH ?? join(dataDir, "game.db"));
mkdirSync(join(dataDir, "backups"), { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const dest = join(dataDir, "backups", `game-${stamp}.db`);
const db = new Database(dbPath, { readonly: true });
db.exec(`VACUUM INTO '${dest.replace(/'/g, "''")}'`);
db.close();
console.log(`備份完成：${dest}`);
