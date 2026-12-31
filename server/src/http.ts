import type { ActionsModule } from "./action-runtime";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { existsSync } from "node:fs";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { Actions } from "./actions";
import { openDatabase } from "./database";
import * as schema from "./schema";

const sqlite = await openDatabase();
const actions: ActionsModule = Actions;
const db = drizzle(sqlite, { schema });
await mkdir("blobs/diag-captures", { recursive: true });
const captureKey = /^diag-captures\/[A-Za-z0-9]+\.(jpg|png)$/;
function blobPath(key: string) {
  if (!captureKey.test(key)) throw new Error("Invalid capture key");
  return resolve("blobs", key);
}

function safeFile(pathname: string): string {
  const root = resolve("./client/dist");
  const file = resolve(root, `.${pathname === "/" ? "/index.html" : pathname}`);
  return file.startsWith(root + sep) ? file : "";
}

function actionContext(req: Request) {
  return {
    db: () => db,
    viewer: { isOwner: Boolean(process.env.OWNER_PASSWORD && req.headers.get("x-owner-password") === process.env.OWNER_PASSWORD) },
    invalidateQueries: () => {},
    blobs: {
      async put(key: string, bytes: Uint8Array) { await writeFile(blobPath(key), bytes, { flag: "wx" }); },
      async delete(key: string) { await unlink(blobPath(key)); },
      async getUrl(key: string) { return `/blobs/${key}`; },
    },
    inference: { async complete() { throw new Error("圖片分析未設定"); } },
  };
}

const securityHeaders = {
  "content-security-policy": "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
};

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port <= 0 || port > 65535) throw new Error("PORT 必須是 1–65535");

Bun.serve({
  port,
  hostname: process.env.HOST || "127.0.0.1",
  maxRequestBodySize: 3 * 1024 * 1024,
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/actions/")) {
      if (req.method !== "POST") return Response.json({ error: "只接受 POST" }, { status: 405 });
      const base = url.pathname.startsWith("/api/") ? "/api/" : "/actions/";
      const actionName = url.pathname.slice(base.length);
      if (!Object.hasOwn(actions, actionName)) return Response.json({ error: "未知 action" }, { status: 404 });
      const action = actions[actionName];
      if (req.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
        return Response.json({ error: "只接受 JSON" }, { status: 415 });
      let body: unknown;
      try { body = await req.json(); }
      catch { return Response.json({ error: "請求 JSON 格式不正確" }, { status: 400 }); }
      try {
        const parsed = action.request.safeParse(body);
        if (!parsed.success) {
          const issue = parsed.error.issues[0]?.message ?? "輸入格式不正確";
          return Response.json({ error: issue }, { status: 400 });
        }
        return Response.json(await action.handler(actionContext(req), parsed.data));
      } catch (error) {
        if (error instanceof Error && /^[\u4e00-\u9fff]/.test(error.message))
          return Response.json({ error: error.message }, { status: 400 });
        console.error(actionName, error instanceof Error ? error.name : "unknown error");
        return Response.json({ error: "伺服器處理失敗" }, { status: 500 });
      }
    }

    if (url.pathname.startsWith("/blobs/")) {
      const key = url.pathname.slice(7);
      if (!captureKey.test(key)) return new Response("Not found", { status: 404 });
      const image = Bun.file(blobPath(key));
      if (!await image.exists()) return new Response("Not found", { status: 404 });
      return new Response(image, { headers: { ...securityHeaders, "cache-control": "private, no-store" } });
    }

    const file = safeFile(url.pathname);
    if (file && existsSync(file)) return new Response(Bun.file(file), { headers: securityHeaders });
    if (url.pathname !== "/") return new Response("Not found", { status: 404 });
    return new Response("請先執行 bun run build", { status: 503 });
  },
});

console.log(`Night Market listening on http://localhost:${port}`);
