// Typed RPC client over plain fetch: POST /api/actions/<name>.
import type { Actions } from "../../server/src/actions";
type ActionMap = typeof Actions;
export type ApiRequest<A, K extends keyof A> = A[K] extends (args: infer T) => unknown ? T : never;
export type ApiResponse<A, K extends keyof A> = A[K] extends (...args: never[]) => Promise<infer T> ? T : never;
async function call(name: string, args: unknown): Promise<unknown> {
  const res = await fetch(`/api/actions/${name}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(args ?? {}),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error ?? `request failed: ${res.status}`);
  return data;
}
export const api = new Proxy({} as Record<string, unknown>, {
  get(_target, prop) {
    if (typeof prop !== "string") return undefined;
    return (args?: unknown) => call(prop, args);
  },
}) as { [K in keyof ActionMap]: (args: ActionMap[K]["request"]["_output"]) => Promise<ActionMap[K]["response"]["_output"]> };
