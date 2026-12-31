export type ApiRequest<T> = T;
export type ApiResponse<T, K extends keyof T> = T[K] extends (...args: any[]) => infer R ? Awaited<R> : any;

async function callAction(name: string, args: unknown): Promise<unknown> {
  const response = await fetch(`/api/${encodeURIComponent(name)}`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(args ?? {}),
  });
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try { data = JSON.parse(text); } catch { throw new Error("伺服器回傳格式不正確"); }
  }
  if (!response.ok) {
    const message = typeof data === "object" && data !== null && "error" in data
      ? String((data as { error: unknown }).error)
      : `請求失敗（${response.status}）`;
    throw new Error(message);
  }
  return data;
}

export const api = new Proxy({}, {
  get(_target, name: string) {
    if (typeof name !== "string") return undefined;
    return (args: unknown) => callAction(name, args);
  },
}) as { [action: string]: (args?: any) => Promise<any> };
