// Standalone action runtime (no Muse dependency).
// defineAction is an identity wrapper: request/response schemas are zod,
// handlers receive a Ctx provided by server/src/http.ts.
import { z } from "zod";
import type { BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
export { z };

export interface Ctx {
  db<T extends Record<string, unknown> = Record<string, never>>(): BunSQLiteDatabase<T>;
  viewer?: { isOwner: boolean };
  invalidateQueries(): void;
  blobs: {
    put(key: string, bytes: Uint8Array, opts?: { contentType?: string }): Promise<void>;
    delete(key: string): Promise<void>;
    getUrl(key: string): Promise<string>;
  };
  inference: {
    complete(prompt: string, opts?: unknown): Promise<any>;
  };
}

export interface ActionDef<Req extends z.ZodTypeAny, Res extends z.ZodTypeAny> {
  description?: string;
  request: Req;
  response: Res;
  handler(ctx: Ctx, args: z.infer<Req>): Promise<z.infer<Res>>;
}

export function defineAction<Req extends z.ZodTypeAny, Res extends z.ZodTypeAny>(
  def: ActionDef<Req, Res>,
): ActionDef<Req, Res> {
  return def;
}

export type ActionsModule = Record<string, ActionDef<any, any>>;
