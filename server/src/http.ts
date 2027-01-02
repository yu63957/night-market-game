// Standalone HTTP server: serves the built client and the game API.
//   POST /api/actions/<name>   body: JSON args  -> JSON response
//   GET  /api/health
//   GET  /blobs/<key>          diagnostic capture images
// Database: SQLite via bun:sqlite + drizzle-orm, auto-created/migrated
// from ./drizzle/*.sql on first start. Data lives in DATA_DIR (default ./data).
import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve, extname, sep } from "node:path";
import { Actions } from "./actions";
import * as schema from "./schema";
import type { Ctx } from "./sdk";

const ROOT = resolve(import.meta.dir, "../..");
const DATA_DIR = resolve(process.env.DATA_DIR ?? join(ROOT, "data"));
const DB_PATH = resolve(process.env.DB_PATH ?? join(DATA_DIR, "game.db"));
const CLIENT_DIST = join(ROOT, "client", "dist");
const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? "0.0.0.0";
const ADMIN_TOKEN = process.env.ADMIN_TOKEN ?? "";

mkdirSync(DATA_DIR, { recursive: true });
mkdirSync(join(DATA_DIR, "blobs"), { recursive: true });

const sqlite = new Database(DB_PATH, { create: true });
sqlite.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;");
// --- migrations: apply drizzle/*.sql once, tracked in _migrations ---
sqlite.exec("CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)");
const applied = new Set(
  (sqlite.query("SELECT name FROM _migrations").all() as { name: string }[]).map((r) => r.name),
);
const migDir = join(ROOT, "drizzle");
for (const file of readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort()) {
  if (applied.has(file)) continue;
  const sql = readFileSync(join(migDir, file), "utf8");
  sqlite.transaction(() => {
    for (const stmt of sql.split("--> statement-breakpoint")) {
      const s = stmt.trim();
      if (s) sqlite.exec(s);
    }
    sqlite.query("INSERT INTO _migrations (name, applied_at) VALUES (?, ?)").run(file, Date.now());
  })();
  console.log(`[db] applied migration ${file}`);
}
const db = drizzle(sqlite, { schema });

function makeCtx(req: Request): Ctx {
  const isOwner = ADMIN_TOKEN.length > 0 && req.headers.get("x-admin-token") === ADMIN_TOKEN;
  return {
    db: () => db as never,
    viewer: { isOwner },
    invalidateQueries: () => {},
    blobs: {
      async put(key, bytes) {
        const path = join(DATA_DIR, "blobs", key);
        mkdirSync(resolve(path, ".."), { recursive: true });
        await Bun.write(path, bytes);
      },
      async delete(key) {
        try { await Bun.file(join(DATA_DIR, "blobs", key)).delete(); } catch { /* already gone */ }
      },
      async getUrl(key) {
        return `/blobs/${key}`;
      },
    },
    inference: {
      // No AI in standalone mode: diagnostic image analysis gracefully
      // reports unavailable instead of crashing (handler catches this).
      async complete() {
        throw new Error("AI inference is not available in standalone mode");
      },
    },
  };
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml",
  ".json": "application/json", ".ico": "image/x-icon", ".woff2": "font/woff2",
};

const server = Bun.serve({
  port: PORT,
  hostname: HOST,
  maxRequestBodySize: 8 * 1024 * 1024,
  async fetch(req) {
    const url = new URL(req.url);
    const path = decodeURIComponent(url.pathname);

    if (path === "/api/health") {
      return Response.json({ ok: true, game: "老闆來一份", time: new Date().toISOString() });
    }

    if (path.startsWith("/api/actions/") && req.method === "POST") {
      const name = path.slice("/api/actions/".length);
      const action = (Actions as Record<string, any>)[name];
      if (!action) return Response.json({ error: `unknown action: ${name}` }, { status: 404 });
      let args: unknown = {};
      try { args = await req.json(); } catch { args = {}; }
      const parsed = action.request.safeParse(args ?? {});
      if (!parsed.success) {
        return Response.json({ error: "invalid request", issues: parsed.error.issues }, { status: 400 });
      }
      try {
        const result = await action.handler(makeCtx(req), parsed.data);
        return Response.json(result ?? {});
      } catch (err) {
        console.error(`[action:${name}]`, err);
        return Response.json({ error: err instanceof Error ? err.message : "server error" }, { status: 500 });
      }
    }

    if (path.startsWith("/blobs/")) {
      const file = Bun.file(join(DATA_DIR, "blobs", path.slice("/blobs/".length)));
      if (await file.exists()) return new Response(file);
      return new Response("not found", { status: 404 });
    }

    // static client (SPA fallback to index.html)
    const rel = path === "/" ? "index.html" : path.slice(1);
    // resolve() normalizes Windows backslashes; the sep check stops
    // prefix tricks (client/dist-evil) and mixed-separator mismatches.
    const filePath = resolve(CLIENT_DIST, rel);
    if ((filePath === CLIENT_DIST || filePath.startsWith(CLIENT_DIST + sep)) && existsSync(filePath)) {
      return new Response(Bun.file(filePath), {
        headers: { "content-type": MIME[extname(filePath)] ?? "application/octet-stream" },
      });
    }
    const index = join(CLIENT_DIST, "index.html");
    if (existsSync(index)) {
      return new Response(Bun.file(index), { headers: { "content-type": "text/html; charset=utf-8" } });
    }
    return new Response("client not built yet — run: bun run build", { status: 503 });
  },
});

console.log(`老闆來一份 已啟動：http://localhost:${server.port}（資料庫：${DB_PATH}）`);
console.log(`健康檢查：http://localhost:${server.port}/api/health`);
if (!existsSync(join(CLIENT_DIST, "index.html"))) {
  console.error("[警告] client/dist/index.html 不存在，首頁會是空白。請先執行 bun run build，或用 play.cmd / play.sh 一鍵啟動。");
}
