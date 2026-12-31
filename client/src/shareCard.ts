// 分享戰績圖：用 Canvas 即時畫一張夜市風戰績卡（1080×1350），
// 優先用系統分享（navigator.share 帶檔案），不支援就下載 PNG。
// 全部用形狀與文字繪製，不引用外部圖片，不會有跨來源污染問題。

export type ShareStats = {
  stallName: string;
  levelName: string;
  night: number;
  reputation: number;
  totalCustomers: number;
  totalProfit: number;
  bestProfit: number;
  cardsCollected: number;
  cardsTotal: number;
  tonightProfit?: number | null;
  challengeBest?: number | null;
};

import { formatNumber } from "./format";
const fmt = formatNumber;

function drawCard(stats: ShareStats): HTMLCanvasElement {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("戰績圖產生失敗：瀏覽器不支援 Canvas");
  const font = (weight: number, size: number) =>
    `${weight} ${size}px "PingFang TC", "Microsoft JhengHei", sans-serif`;

  // 夜空底 + 遠處樓影
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#1c1a2e");
  sky.addColorStop(0.55, "#2c2740");
  sky.addColorStop(1, "#26242f");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(255,244,214,0.85)";
  for (let i = 0; i < 70; i++) {
    const x = (i * 173) % W;
    const y = (i * 97) % 420;
    ctx.fillRect(x, y, i % 5 === 0 ? 5 : 3, i % 5 === 0 ? 5 : 3);
  }
  ctx.fillStyle = "#f3e5bb";
  ctx.beginPath();
  ctx.arc(W - 150, 130, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#241f38";
  ctx.beginPath();
  ctx.arc(W - 178, 112, 46, 0, Math.PI * 2);
  ctx.fill();

  // 紅白條紋遮雨棚
  const awningY = 300;
  const stripeW = 90;
  for (let x = -stripeW; x < W + stripeW; x += stripeW) {
    ctx.fillStyle = Math.round(x / stripeW) % 2 === 0 ? "#b5544a" : "#f2e7d3";
    ctx.beginPath();
    ctx.moveTo(x, awningY);
    ctx.lineTo(x + stripeW, awningY);
    ctx.lineTo(x + stripeW - 18, awningY + 110);
    ctx.lineTo(x - 18, awningY + 110);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.fillRect(0, awningY + 104, W, 12);

  // 串燈
  for (let i = 0; i <= 10; i++) {
    const x = 40 + i * ((W - 80) / 10);
    const y = awningY + 140 + Math.sin((i / 10) * Math.PI) * 26;
    ctx.strokeStyle = "rgba(20,16,28,0.8)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, awningY + 116);
    ctx.lineTo(x, y - 14);
    ctx.stroke();
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 34);
    glow.addColorStop(0, "rgba(255,214,140,0.95)");
    glow.addColorStop(1, "rgba(255,214,140,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd98c";
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  // 招牌
  const signY = 520;
  ctx.fillStyle = "#f6ecd7";
  ctx.strokeStyle = "#211e29";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(90, signY, W - 180, 190, 24);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#4a3421";
  ctx.font = font(900, stats.stallName.length > 8 ? 76 : 96);
  ctx.fillText(stats.stallName, W / 2, signY + 108);
  const stars = Math.max(0, Math.min(5, Math.round(stats.reputation / 20)));
  ctx.font = font(900, 44);
  ctx.fillStyle = "#c9962e";
  ctx.fillText(
    `${"★".repeat(stars)}${"☆".repeat(5 - stars)} 口碑 ${stats.reputation}`,
    W / 2, signY + 164);

  // 戰績列
  const rows: [string, string][] = [
    ["攤位等級", stats.levelName],
    ["經營晚數", `第 ${stats.night} 晚`],
    ["累計接待", `${fmt(stats.totalCustomers)} 位客人`],
    ["累計獲利", `${fmt(stats.totalProfit)} 元`],
    ["最佳單晚", `${fmt(stats.bestProfit)} 元`],
    ["客人收藏", `${stats.cardsCollected} / ${stats.cardsTotal} 張`],
  ];
  if (stats.tonightProfit != null) {
    rows.push(["今晚利潤", `${stats.tonightProfit >= 0 ? "+" : ""}${fmt(stats.tonightProfit)} 元`]);
  }
  if (stats.challengeBest != null) {
    rows.push(["每日挑戰最佳", `${fmt(stats.challengeBest)} 元`]);
  }
  const panelY = 770;
  const rowH = 62;
  ctx.fillStyle = "rgba(28,26,35,0.88)";
  ctx.strokeStyle = "#211e29";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(90, panelY, W - 180, rows.length * rowH + 36, 20);
  ctx.fill();
  ctx.stroke();
  rows.forEach(([label, value], i) => {
    const y = panelY + 62 + i * rowH;
    ctx.textAlign = "left";
    ctx.fillStyle = "#bdb6c4";
    ctx.font = font(700, 38);
    ctx.fillText(label, 140, y);
    ctx.textAlign = "right";
    ctx.fillStyle = "#f6f1e6";
    ctx.font = font(900, 42);
    ctx.fillText(value, W - 140, y);
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "#e3c98f";
  ctx.font = font(900, 40);
  ctx.fillText("老闆來一份 — 今晚也來擺攤！", W / 2, H - 56);
  return canvas;
}

/** 產生戰績圖並分享/下載；回傳實際走的路徑供介面提示。 */
export async function shareStatsCard(
  stats: ShareStats,
): Promise<"shared" | "downloaded" | "cancelled"> {
  const canvas = drawCard(stats);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("戰績圖產生失敗");
  const file = new File([blob], "夜市攤位戰績.png", { type: "image/png" });
  const nav = navigator as Navigator & {
    canShare?: (data: { files: File[] }) => boolean;
  };
  if (nav.canShare?.({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({
        files: [file],
        title: `${stats.stallName} 的夜市戰績`,
        text: `我的攤位「${stats.stallName}」經營到第 ${stats.night} 晚，累計接待 ${fmt(stats.totalCustomers)} 位客人！`,
      });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
      // 分享失敗就退回下載，不讓玩家白按
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "夜市攤位戰績.png";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "downloaded";
}
