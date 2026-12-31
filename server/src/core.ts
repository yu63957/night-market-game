export type EconomyInput = {
  prep: number;
  price: number;
  cost: number;
  demand: number;
  capacity: number;
  rent: number;
  wages: number;
};

export function clampInt(value: number, min: number, max: number, fallback = min): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(value)));
}

export function simulateEconomy(input: EconomyInput) {
  const prep = clampInt(input.prep, 0, 10000);
  const price = clampInt(input.price, 0, 100000);
  const cost = clampInt(input.cost, 0, 100000);
  const demand = clampInt(input.demand, 0, 100000);
  const capacity = clampInt(input.capacity, 0, 100000);
  const served = Math.min(demand, capacity, prep);
  const revenue = served * price;
  const costTotal = prep * cost;
  const rent = clampInt(input.rent, 0, 10000000);
  const wages = clampInt(input.wages, 0, 10000000);
  return { served, waste: prep - served, revenue, profit: revenue - costTotal - rent - wages };
}

export function reputationChange(current: number, quality: number, served: number, demand: number): number {
  const base = Number.isFinite(current) ? clampInt(current, -100, 100) : 0;
  const lost = Math.max(0, demand - served);
  const q = clampInt(quality, 0, 100);
  const gain = lost === 0 && q >= 70 ? 1 : lost > 0 ? -1 : 0;
  return clampInt(base + gain, -100, 100);
}

export function validToday(today: string, now = new Date()) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today);
  if (!match) return serverToday(now);
  const y = Number(match[1]); const m = Number(match[2]); const d = Number(match[3]);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  const real = parsed.getUTCFullYear() === y && parsed.getUTCMonth() === m - 1 && parsed.getUTCDate() === d;
  if (!real) return serverToday(now);
  const server = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.abs(parsed.getTime() - server) <= 86_400_000 ? today : serverToday(now);
}

function serverToday(now: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}`;
}

export function weekKeyOf(today: string): string {
  const d = new Date(`${validToday(today)}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThu = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const fday = (firstThu.getUTCDay() + 6) % 7;
  firstThu.setUTCDate(firstThu.getUTCDate() - fday + 3);
  const week = 1 + Math.round((d.getTime() - firstThu.getTime()) / (7 * 86_400_000));
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function challengeSeed(date: string): number {
  return [...date].reduce((seed, c) => (seed * 31 + c.charCodeAt(0)) >>> 0, 7);
}

export function simulateChallenge(date: string, prep: number, pricePct: number, focus: "quality" | "speed" | "balanced") {
  const seed = challengeSeed(validToday(date));
  const menu = [
    { price: 70, cost: 30 }, { price: 50, cost: 18 }, { price: 65, cost: 24 },
  ];
  const avgPrice = menu.reduce((sum, item) => sum + item.price, 0) / menu.length;
  const avgCost = menu.reduce((sum, item) => sum + item.cost, 0) / menu.length;
  const rand = (n: number) => {
    let x = (seed ^ Math.imul(n + 1, 0x45d9f3b)) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
    x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  };
  const eventDemand = [0.9, 1, 1.08, 1.15][Math.floor(rand(1) * 4)] ?? 1;
  const demandBase = 30 + Math.floor(rand(2) * 14);
  const capacityBase = 26 + Math.floor(rand(3) * 10);
  const avgBasket = 1.45 + rand(4) * 0.4;
  let demand = demandBase * eventDemand * Math.pow(1 + clampInt(pricePct, -50, 100) / 100, -1.6);
  if (focus === "quality") demand *= 0.98;
  const capacity = Math.round(capacityBase * (focus === "speed" ? 1.25 : focus === "quality" ? 0.88 : 1.05));
  const served = clampInt(Math.max(0, Math.min(Math.round(demand), capacity, Math.floor(clampInt(prep, 0, 10000) / avgBasket))), 0, 10000);
  const itemsSold = Math.min(clampInt(prep, 0, 10000), Math.round(served * avgBasket));
  const revenue = Math.round(itemsSold * avgPrice * (1 + clampInt(pricePct, -50, 100) / 100));
  const otherCost = focus === "quality" ? served * 4 : focus === "balanced" ? served * 2 : 0;
  const profit = revenue - Math.round(clampInt(prep, 0, 10000) * avgCost) - 450 - 350 - otherCost;
  return { profit, served, itemsSold, waste: clampInt(prep, 0, 10000) - itemsSold, revenue };
}

export async function hashPassword(password: string, salt: string, iterations = 120_000): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations, hash: "SHA-256" }, key, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomHex(bytes = 24): string {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
