export function formatNumber(value: number): string {
  return (Number.isFinite(value) ? Math.round(value) : 0).toLocaleString("zh-TW");
}

export function formatCompact(value: number): string {
  const n = Number.isFinite(value) ? Math.round(value) : 0;
  if (Math.abs(n) < 10000) return formatNumber(n);
  const wan = n / 10000;
  return `${wan >= 100 ? Math.round(wan).toLocaleString("zh-TW") : wan.toFixed(1).replace(/\.0$/, "")}萬`;
}

export function todayLocal(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
