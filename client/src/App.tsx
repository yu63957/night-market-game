import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { OneScreen } from "./OneScreen";
import {
  Armchair, BookOpen, Bug, CalendarCheck, Camera, Check, ChefHat, ChevronDown, ChevronUp, CircleUserRound, CodeXml, Coins, Copy, Dices, Download, Droplets, FastForward, Flame, Footprints, Gauge, Ghost, Hand, HandPlatter, Heart, History, House, LifeBuoy, Crown, KeyRound, Layers, Lock, LogOut, Map as MapIcon, MapPin, Medal, Megaphone, MessageCircle, Minus, Moon, Package, Palette, PersonStanding, Play, Plus, RotateCcw, Settings, Share2, ShieldCheck, ShoppingBag, Sparkles, Star, Store, Tag, Timer, Trash2, TrendingDown, TrendingUp, Trophy, Users, UtensilsCrossed, Volume2, VolumeX, Waves, X, Zap
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { Scene, MoodFace, DishIcon, DecorArt, type NightScript, type SceneMode } from "./Scene";
import stallBackImg from "./assets/scene/stall-back.webp";
import { COUNTY_BACKGROUND_LANDMARK, countyBackground } from "./countyBackgrounds";
import counterFrontImg from "./assets/scene/counter-front.webp";
import keyVisualImg from "./assets/scene/key-visual.webp";
import flipCrowdImg from "./assets/flip/flip-crowd.webp";
import flipRepImg from "./assets/flip/flip-rep.webp";
import flipRedpacketImg from "./assets/flip/flip-redpacket.webp";
import flipSupplyImg from "./assets/flip/flip-supply.webp";
import flipSpeedImg from "./assets/flip/flip-speed.webp";
import flipQualityImg from "./assets/flip/flip-quality.webp";
import flipLuckyImg from "./assets/flip/flip-lucky.webp";
import flipRegularImg from "./assets/flip/flip-regular.webp";
import flipSignatureImg from "./assets/flip/flip-signature.webp";
import flipBondImg from "./assets/flip/flip-bond.webp";
import taiwanMapImg from "./assets/taiwan-map-pixel.webp";
import badge01Img from "./assets/badges/badge-01-lienchiang.webp";
import badge02Img from "./assets/badges/badge-02-penghu.webp";
import badge03Img from "./assets/badges/badge-03-kinmen.webp";
import badge04Img from "./assets/badges/badge-04-taitung.webp";
import badge05Img from "./assets/badges/badge-05-hualien.webp";
import badge06Img from "./assets/badges/badge-06-nantou.webp";
import badge07Img from "./assets/badges/badge-07-miaoli.webp";
import badge08Img from "./assets/badges/badge-08-yunlin.webp";
import badge09Img from "./assets/badges/badge-09-yilan.webp";
import badge10Img from "./assets/badges/badge-10-keelung.webp";
import badge11Img from "./assets/badges/badge-11-chiayi-county.webp";
import badge12Img from "./assets/badges/badge-12-hsinchu-county.webp";
import badge13Img from "./assets/badges/badge-13-changhua.webp";
import badge14Img from "./assets/badges/badge-14-pingtung.webp";
import badge15Img from "./assets/badges/badge-15-chiayi-city.webp";
import badge16Img from "./assets/badges/badge-16-hsinchu-city.webp";
import badge17Img from "./assets/badges/badge-17-taoyuan.webp";
import badge18Img from "./assets/badges/badge-18-newtaipei.webp";
import badge19Img from "./assets/badges/badge-19-tainan.webp";
import badge20Img from "./assets/badges/badge-20-kaohsiung.webp";
import badge21Img from "./assets/badges/badge-21-taichung.webp";
import badge22Img from "./assets/badges/badge-22-taipei.webp";
import { EVENT_ART } from "./eventArt";
import {
  ALL_SHEET_SRCS, EMOTES, GUEST_CARDS, RARITY_META, SpriteImg,
  guestPoseSrcs, staffIdleSrc, staffPoseSrcs, type PoseSrc,
  type CardRarity,
} from "./Character";
import { nightMarketMusic } from "./music";
import { sfx } from "./sfx";
import { RankingPanel } from "./Ranking";
import { FRONT_THEME_ART } from "./hd2d/types";
import { warmAssets } from "./preload";
import { captureStageFrame, captureStallPreview } from "./hd2d/Hd2dStage";
import { shareStatsCard } from "./shareCard";
import { readJson, readNumberMap, removeStorage, writeJson } from "./storage";
import { formatCompact, formatNumber, todayLocal } from "./format";

const FIELDS = {
  renameStall: { name: { name: "stallName", autoComplete: "off", maxLength: 24 } },
  setLaunchInfo: { supportContact: { name: "supportContact", autoComplete: "off" } },
  setDonate: {
    url: { name: "donateUrl", autoComplete: "off", inputMode: "url" as const },
    goal: { name: "donateGoal", autoComplete: "off", inputMode: "numeric" as const },
    raised: { name: "donateRaised", autoComplete: "off", inputMode: "numeric" as const },
    note: { name: "donateNote", autoComplete: "off" },
  },
  createAccount: {
    username: { name: "username", autoComplete: "username" },
    password: { name: "password", autoComplete: "new-password" },
    stallName: { name: "stallName", autoComplete: "off", maxLength: 24 },
  },
  login: {
    username: { name: "username", autoComplete: "username" },
    password: { name: "password", autoComplete: "current-password" },
  },
  convertGuest: {
    username: { name: "username", autoComplete: "username" },
    password: { name: "password", autoComplete: "new-password" },
  },
  changePassword: {
    currentPassword: { name: "currentPassword", autoComplete: "current-password" },
    newPassword: { name: "newPassword", autoComplete: "new-password" },
  },
  deleteAccount: {
    confirmText: { name: "confirmText", autoComplete: "off" },
    password: { name: "password", autoComplete: "current-password" },
  },
} as const;

// 宿主底部導覽列預留區（OneScreen 欄位下方）也鋪縣市背景圖，
// 場景延伸到畫面最底，不留一整條平黑空帶。進遊戲後依進駐縣市換圖
// （見主元件 countyId effect），這裡先鋪起點縣市連江。
if (typeof document !== "undefined") {
  document.body.style.backgroundImage = `url(${countyBackground(undefined)})`;
}

type GameData = ApiResponse<typeof api, "getState">;
type Settlement = ApiResponse<typeof api, "playNight">["settlement"];
type Focus = "quality" | "speed" | "balanced";
type Tab = "stall" | "growth" | "staff" | "menu" | "decor" | "milestones" | "ranking" | "account" | "reputation" | "donate" | "launch" | "map";
type Phase = "prep" | "serving" | "dilemma" | "settlement";

const fmt = formatNumber;
const fmtCompact = formatCompact;

/** 擷取回報圖片加工：縮到寬 1280、底部加一條診斷摘要字幕，
 *  並量近黑像素比例（擷到黑圖時診斷裡看得出來）。 */
async function prepareCaptureImage(
  rawDataUrl: string, caption: string,
): Promise<{ base64: string; dataUrl: string; blackRatio: number }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("截圖讀取失敗，再試一次"));
    el.src = rawDataUrl;
  });
  const scale = Math.min(1, 1280 / Math.max(1, img.naturalWidth));
  const w = Math.max(2, Math.round(img.naturalWidth * scale));
  const h = Math.max(2, Math.round(img.naturalHeight * scale));
  const strip = 40;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h + strip;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("截圖產生失敗，再試一次");
  g.drawImage(img, 0, 0, w, h);
  let blackRatio = 0;
  try {
    const px = g.getImageData(0, 0, w, h).data;
    let black = 0;
    let total = 0;
    for (let i = 0; i < px.length; i += 16 * 4) {
      total += 1;
      if ((px[i] ?? 0) < 12 && (px[i + 1] ?? 0) < 12 && (px[i + 2] ?? 0) < 12) black += 1;
    }
    blackRatio = total > 0 ? Math.round((black / total) * 1000) / 1000 : 0;
  } catch { /* 量不到不擋擷取 */ }
  g.fillStyle = "#14121c";
  g.fillRect(0, h, w, strip);
  g.fillStyle = "#f6ecd4";
  g.font = "700 21px \"PingFang TC\", \"Microsoft JhengHei\", sans-serif";
  g.textBaseline = "middle";
  g.fillText(caption, 12, h + strip / 2, w - 24);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
  return { base64: dataUrl.split(",")[1] ?? "", dataUrl, blackRatio };
}

/** 場景還沒就緒（未登入/載入中/讀檔失敗）時的擷取圖：以主視覺為底、
 *  疊上目前狀態文字，讓每個狀況都拍得到一張可回報的圖，而不是拒絕擷取。 */
async function composeStatusCapture(lines: string[]): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("截圖產生失敗，再試一次"));
    el.src = keyVisualImg;
  });
  const w = 960;
  const h = 720;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("截圖產生失敗，再試一次");
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  g.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  g.fillStyle = "rgba(20,18,28,0.78)";
  g.fillRect(0, h - 300, w, 300);
  g.fillStyle = "#e3c98f";
  g.font = "900 40px \"PingFang TC\", \"Microsoft JhengHei\", sans-serif";
  g.fillText("擷取回報（畫面狀態）", 36, h - 232);
  g.fillStyle = "#f6ecd4";
  g.font = "700 30px \"PingFang TC\", \"Microsoft JhengHei\", sans-serif";
  lines.slice(0, 5).forEach((line, i) => {
    g.fillText(line, 36, h - 176 + i * 42, w - 72);
  });
  return canvas.toDataURL("image/jpeg", 0.85);
}

function metricValue(data: GameData, metric: string): number {
  const s = data.state;
  switch (metric) {
    case "nights": return s.nightCount;
    case "customers": return s.totalCustomers;
    case "profit": return s.totalProfit;
    case "menu": return s.menu.length;
    case "rep": return s.reputation;
    case "streak": return s.streak;
    case "stall": return s.stallLevel;
    case "rainyBest": return s.rainyBest;
    case "bestProfit": return s.bestProfit;
    case "cards": return Object.values(s.guestCards as Record<string, number>).filter((n) => n > 0).length;
    case "regulars": return Object.values(s.guestCards as Record<string, number>).filter((n) => n >= 5).length;
    case "profitStreak": return s.bestProfitStreak;
    case "tips": return s.totalTips;
    default: return 0;
  }
}

// ------------------------------------------------------------ staff helpers
type StaffRole = "cashier" | "cook" | "server" | "rest";
const ROLE_LABEL: Record<StaffRole, string> = {
  cashier: "點餐", cook: "製作", server: "給餐", rest: "休息",
};
function staffCardOf(data: GameData, id: string) {
  return id === "owner" ? data.catalog.ownerCard
    : data.catalog.staffCards.find((c: any) => c.id === id);
}
function staffLevelOf(data: GameData, id: string): number {
  if (id === "owner") return 1;
  const row = data.state.staffRoster.find((r: any) => r.cardId === id);
  return row ? Math.max(1, Math.min(5, row.copies)) : 1;
}
function staminaOf(data: GameData, id: string): number {
  const n = data.state.staffStamina[id];
  return typeof n === "number" && Number.isFinite(n)
    ? Math.max(0, Math.min(100, Math.round(n))) : 100;
}
// 體力規則（與伺服器同一套）：休息一晚回復 70、低於 30 疲勞警告、
// 歸零強制休息（老闆例外，歸零效率 35%）、員工餐 80 元回復 45。
const STAMINA_REST_RECOVER = 70;
const STAMINA_MEAL_COST = 80;
const STAMINA_MEAL_RECOVER = 45;
function staminaFactor(stamina: number): number {
  return stamina <= 0 ? 0.35
    : stamina >= 60 ? 1 : stamina >= 35 ? 0.86 : stamina >= 15 ? 0.72 : 0.58;
}
function isForcedRest(data: GameData, id: string): boolean {
  return id !== "owner" && staminaOf(data, id) <= 0;
}
function staffStatsOf(data: GameData, id: string) {
  const card = staffCardOf(data, id) ?? data.catalog.ownerCard;
  const level = staffLevelOf(data, id);
  const stamina = staminaOf(data, id);
  const factor = staminaFactor(stamina);
  const mult = (1 + (level - 1) * 0.04) * factor;
  const train = (data.state.staffTraining[id] ?? 0) * 2;
  return {
    card, level, stamina, staminaFactor: factor, trainLevel: train / 2,
    speed: Math.round((card.speed + train) * mult),
    charm: Math.round((card.charm + train) * mult),
    quality: Math.round((card.quality + train) * mult),
    service: Math.round((card.service + train) * mult),
    wage: Math.round(card.wage * (1 + (level - 1) * 0.1)),
  };
}
function roleOfMember(data: GameData, id: string): StaffRole {
  const role = data.state.staffRoles[id];
  return role === "cashier" || role === "cook" || role === "server" ? role : "rest";
}
function dutyMembers(data: GameData): { id: string; role: Exclude<StaffRole, "rest">; stamina: number }[] {
  const ids = ["owner", ...data.state.staffRoster.map((r: any) => r.cardId)];
  const out: { id: string; role: Exclude<StaffRole, "rest">; stamina: number }[] = [];
  const taken = new Set<string>();
  for (const id of ids) {
    const role = roleOfMember(data, id);
    if (role === "rest" || isForcedRest(data, id)) continue;
    if (role !== "cook") {
      if (taken.has(role)) continue;
      taken.add(role);
    }
    out.push({ id, role, stamina: staminaOf(data, id) });
  }
  return out;
}
/** 團隊效果（與伺服器結算同一套公式，給介面預覽） */
function teamSummary(data: GameData) {
  const duty = dutyMembers(data);
  const cooks = duty.filter((d) => d.role === "cook");
  const cashier = duty.find((d) => d.role === "cashier");
  const server = duty.find((d) => d.role === "server");
  const cookSpeed = cooks.reduce((a, d) => a + staffStatsOf(data, d.id).speed, 0);
  const cookQuality = cooks.length > 0
    ? Math.round(cooks.reduce((a, d) => a + staffStatsOf(data, d.id).quality, 0) / cooks.length)
    : 45;
  const frontCharm = [cashier, server].filter(Boolean)
    .reduce((a, d) => a + staffStatsOf(data, d!.id).charm, 0);
  const cookCharm = cooks.reduce((a, d) => a + staffStatsOf(data, d.id).charm, 0);
  const demandPct = Math.round(Math.max(-6, (frontCharm + cookCharm * 0.35 - 60) / 4.2));
  const capacity = duty.length === 0 ? 0 : Math.round(12 + cookSpeed / 8
    + (cashier ? staffStatsOf(data, cashier.id).service / 14 : 0)
    + (server ? staffStatsOf(data, server.id).service / 14 : 0)
    + (data.state.stallLevel - 1) * 6);
  const wages = duty.reduce((a, d) => a + staffStatsOf(data, d.id).wage, 0);
  return { duty, cooks, cashier, server, cookQuality, frontCharm, demandPct, capacity, wages };
}

/** 體力條：綠（60+ 全效）→ 黃（30-59）→ 紅（<30 疲勞警告＋冒汗） */
function StaminaBar({ value, showValue = true }: { value: number; showValue?: boolean }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const color = v >= 60 ? "#8fb8a4" : v >= 30 ? "#e3c98f" : "#d94f3d";
  const warn = v < 30;
  return (
    <span className="flex items-center gap-1.5" role="img"
      aria-label={`體力 ${v}/100${warn ? "，疲勞警告" : ""}${v < 60 ? `，效率 ${Math.round(staminaFactor(v) * 100)}%` : ""}`}
      title={`體力 ${v}/100${v < 60 ? `（效率 ${Math.round(staminaFactor(v) * 100)}%，休息一晚回復 ${STAMINA_REST_RECOVER}）` : ""}`}>
      <Zap size={13} className="shrink-0" style={{ color }} aria-hidden="true" />
      <span className="h-2.5 min-w-0 flex-1 overflow-hidden border border-[#211e29] bg-black/35" style={{ borderRadius: 3 }} aria-hidden="true">
        <span className="block h-full transition-[width] duration-300" style={{ width: `${v}%`, background: color }} />
      </span>
      {warn && <Droplets size={13} className="shrink-0 text-[#7fb3c8]" aria-hidden="true" />}
      {showValue && (
        <span className="shrink-0 text-[11px] font-black tabular-nums" style={{ color }}>
          {v}{v < 60 ? `・${Math.round(staminaFactor(v) * 100)}%` : ""}
        </span>
      )}
    </span>
  );
}

/** 卡片大圖 portal 到遊戲根節點：面板有 pop-in transform，會把 fixed
 *  彈窗困在面板範圍內裁切；portal 後 absolute inset-0 以 OneScreen
 *  為界，整張卡完整顯示且不滑到宿主底部導覽列下。 */
function portalToGame(node: ReactNode): ReactNode {
  if (typeof document === "undefined") return node;
  const root = document.getElementById("night-market-root");
  return root ? createPortal(node, root) : node;
}

/** 開場主視覺 loading：關鍵素材（主視覺/場景/全員站立幀/表情）載完
 *  才進場，開場人物不再邊載邊閃；其餘動作幀進場後背景續載。 */
const BOOT_TIPS = [
  "叫賣量條維持在 90% 以上，不買的路人也會被喊進來",
  "營業中點「補給」：全員體力回復、速度 +200%，冷卻好就能再用",
  "員工體力低於 30 會冒汗警告，歸零強制休息；補給和員工餐能回復體力",
  "翻牌三張全開，挑最適合今晚的那一張",
  "客人等太久表情會變，留意他們的臉",
  "備料太多賣不完會浪費，太少會錯過客人",
];
function bootStatus(progress: number): string {
  if (progress >= 100) return "開攤！";
  if (progress >= 78) return "客人入場中…";
  if (progress >= 52) return "備料中…";
  if (progress >= 28) return "熱油鍋中…";
  return "掛招牌中…";
}
function BootLoading({ progress, fading, tonightLabel }: {
  progress: number; fading: boolean; tonightLabel: string;
}) {
  const [tipIndex, setTipIndex] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTipIndex((i) => (i + 1) % BOOT_TIPS.length), 2600);
    return () => clearInterval(t);
  }, []);
  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  return (
    <div
      role="status"
      aria-label={`遊戲載入中 ${pct}%`}
      className={`fixed inset-0 z-[400] overflow-hidden bg-[#17131f] text-[var(--text)] transition-opacity duration-500 ${fading ? "pointer-events-none opacity-0" : "opacity-100"}`}
    >
      <img
        src={keyVisualImg}
        alt=""
        className="anim-key-visual absolute inset-0 h-full w-full object-cover object-[50%_42%]"
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(23,19,31,0.18)_0%,transparent_34%,transparent_52%,rgba(23,19,31,0.88)_82%,rgba(23,19,31,0.97)_100%)]" aria-hidden="true" />
      <div className="pb-safe absolute inset-x-0 bottom-0">
        <div className="mx-auto w-full max-w-xl px-5 pb-6 pt-10 sm:pb-9">
          {tonightLabel && (
            <p className="pixel-chip mb-2.5 inline-flex items-center gap-1.5 bg-[var(--bg-deep)]/85 px-2.5 py-1 text-xs font-black text-[var(--accent)]">
              <Moon size={13} aria-hidden="true" /> {tonightLabel}
            </p>
          )}
          <h1 className="pixel-title text-4xl leading-tight text-[var(--accent)] sm:text-5xl">
            老闆來一份
          </h1>
          <p className="mt-1 text-sm font-black text-[#f6f1e6]/90 sm:text-base">
            從一人小攤，賣成夜市傳說
          </p>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            aria-label="載入進度"
            className="mt-4 h-5 overflow-hidden border-[2.5px] border-[#211e29] bg-black/55 shadow-[0_4px_14px_rgba(0,0,0,0.45)]"
            style={{ borderRadius: 8 }}
          >
            <div
              className="h-full transition-[width] duration-300 ease-out"
              style={{
                width: `${pct}%`,
                background:
                  "repeating-linear-gradient(45deg, rgba(255,255,255,0.16) 0 8px, transparent 8px 16px), linear-gradient(90deg, #c0786a, #e3c98f)",
              }}
            />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-3">
            <p className="text-sm font-black text-[#f6f1e6]">{bootStatus(pct)}</p>
            <p className="pixel-title text-lg tabular-nums text-[var(--accent)]">{pct}%</p>
          </div>
          <p key={tipIndex} className="anim-pop-in mt-2.5 flex items-start gap-1.5 text-[13px] font-bold leading-snug text-[#f6f1e6]/75">
            <Sparkles size={14} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            {BOOT_TIPS[tipIndex]}
          </p>
        </div>
      </div>
    </div>
  );
}

type Session = { accountId: string; token: string; username: string; guest?: boolean };
const SESSION_KEY = "night-market-account";
function loadSession(): Session | null {
  try {
    const parsed = readJson<Partial<Session>>(SESSION_KEY);
    if (!parsed) return null;
    // 損壞或被竄改的 session 直接丟棄回登入畫面，不讓它卡在載入失敗
    if (typeof parsed.accountId !== "string" || !parsed.accountId
      || parsed.accountId.length > 64
      || typeof parsed.token !== "string" || !parsed.token
      || parsed.token.length > 128) return null;
    return {
      accountId: parsed.accountId,
      token: parsed.token,
      username: typeof parsed.username === "string" && parsed.username
        ? parsed.username.slice(0, 32) : "玩家",
      guest: parsed.guest === true,
    };
  } catch { return null; }
}

/** 把總備料份數依熱門程度分配到各品項（逐品項備料的預設值） */
function allocatePrep(
  menu: { id: string; price: number }[], total: number,
): Record<string, number> {
  const out: Record<string, number> = {};
  if (menu.length === 0) return out;
  const weights = menu.map((m) => Math.max(2, 14 - m.price / 9));
  const wSum = weights.reduce((a, b) => a + b, 0);
  let assigned = 0;
  menu.forEach((m, i) => {
    out[m.id] = Math.floor((total * (weights[i] ?? 1)) / wSum);
    assigned += out[m.id] ?? 0;
  });
  for (let i = 0; assigned < total; i++) {
    const m = menu[i % menu.length]!;
    out[m.id] = (out[m.id] ?? 0) + 1;
    assigned += 1;
  }
  return out;
}

// ------------------------------------------------------- 逐晚解鎖 + 新手引導
// 第1晚教學夜（備料+開攤）→ 第2晚叫賣 → 第3晚員工抽卡分工 → 第4晚定價+專注
// → 第5晚菜單/佈置/收藏卡/翻牌 → 第6晚里程碑+擴建。老玩家依既有進度判定不回鎖。
function unlocksOf(data: GameData) {
  const s = data.state;
  const night = s.nightCount + 1;
  const progressed = s.menu.length > 2 || s.decor.length > 0;
  const v = s.veteran;
  return {
    night,
    tutorial: s.nightCount === 0 && !v,
    shout: v || night >= 2 || s.history.some((h) => h.bonusShoutSuccess > 0),
    staff: v || night >= 3 || s.staffRoster.length > 0,
    pricing: v || night >= 4 || progressed || s.stallLevel > 1,
    night5: v || night >= 5 || progressed,
    milestones: v || night >= 6 || s.claimedMilestones.length > 0 || s.stallLevel > 1,
  };
}
type Unlocks = ReturnType<typeof unlocksOf>;
// 速度依序開放（老玩家照累計晚數判定）：第 1 晚就給 2x
// （小朋友不用乾等）、第 7 晚 4x、第 10 晚跳過；未開放不顯示。
function speedOptions(nightCount: number): number[] {
  const night = nightCount + 1;
  return [1, 2, ...(night >= 7 ? [4] : [])];
}
const skipUnlocked = (nightCount: number) => nightCount + 1 >= 10;
// 台灣地圖挑戰評級（與伺服器同公式，catalog 帶門檻）
type CountyInfo = GameData["catalog"]["counties"][number];
type CountyStat = { revenue: number; customers: number; bestLevel: number; bestRep: number };
function countyGrade(c: CountyInfo, st: CountyStat | undefined): string {
  if (!st) return "";
  for (const g of ["S", "A", "B", "C"]) {
    const r = c.reqs[g];
    if (r && st.bestLevel >= r.level && st.revenue >= r.revenue && st.bestRep >= r.rep) return g;
  }
  return "";
}
const TAB_UNLOCK_NIGHT: Record<Exclude<Tab, "account" | "reputation" | "donate" | "launch">, number> = {
  stall: 1, growth: 5, staff: 3, menu: 5, decor: 5, milestones: 6, ranking: 1, map: 1,
};
function tabUnlocked(u: Unlocks, tab: Tab): boolean {
  switch (tab) {
    case "stall": case "account": case "reputation": case "ranking": case "donate": case "launch": case "map": return true;
    case "growth": return u.night5 || u.milestones;
    case "staff": return u.staff;
    case "menu": case "decor": return u.night5;
    case "milestones": return u.milestones;
  }
}
const UNLOCK_BY_NIGHT: Record<number, string> = {
  2: "叫賣招客",
  3: "員工抽卡＋分工、2 倍速",
  4: "定價調整＋專注",
  5: "菜單研發、攤位佈置、客人收藏卡、翻牌事件",
  6: "里程碑＋攤位擴建",
  7: "4 倍速",
  10: "跳過（跳到結算）",
};
const UNLOCK_HINT: Record<number, string> = {
  2: "營業中按住「叫賣」蓄力，維持 90% 以上把路人喊進隊伍——喊到的人買到才算數，每一波結果都會即時顯示，結算也會明列招來幾位、買到幾位。底部「補給」點一下全員回體力加速，冷卻好再用。",
  3: "去「員工」抽卡招募，再指派點餐／製作／給餐分工；上崗消耗體力、休息回復，老闆也可休息。營業速度開放 2 倍速。",
  4: "備料時可逐項調整售價 %，並選專注（品質／均衡／速度）影響評價。",
  5: "研發新菜、佈置攤位、收集客人卡，營業中還會觸發翻牌。",
  6: "領里程碑獎勵、擴建攤位，往夜市傳奇邁進。",
  7: "營業速度開放 4 倍速，尖峰夜也能快速結算。",
  10: "營業中可跳過直接到結算（會放棄剩下的叫賣與翻牌）。",
};
/** 今晚目標：每晚一句，達成打勾。 */
function nightGoal(night: number, ctx: {
  sold: number; shout: number; roster: number;
  pricingUsed: boolean; flips: number; claimed: number; stallLevel: number;
}): { text: string; done: boolean; progress: string } {
  switch (night) {
    case 1: return { text: "賣出 12 份餐點", done: ctx.sold >= 12, progress: `${Math.min(ctx.sold, 12)}/12 份` };
    case 2: return { text: "叫賣招來 3 位路人", done: ctx.shout >= 3, progress: `${Math.min(ctx.shout, 3)}/3 位` };
    case 3: return { text: "招募 1 位員工上崗", done: ctx.roster >= 1, progress: `${Math.min(ctx.roster, 1)}/1 位` };
    case 4: return { text: "調整定價或專注，完成今晚", done: ctx.pricingUsed, progress: ctx.pricingUsed ? "已調整" : "尚未調整" };
    case 5: return { text: "觸發翻牌 1 次", done: ctx.flips >= 1, progress: `${Math.min(ctx.flips, 1)}/1 次` };
    default: {
      const done = ctx.claimed > 0 || ctx.stallLevel > 1;
      return done
        ? { text: "自由經營：衝刺下一級攤位與稀有收藏卡", done: true, progress: `攤位 Lv.${ctx.stallLevel}` }
        : { text: "領取 1 個里程碑或擴建攤位", done: false, progress: "尚未完成" };
    }
  }
}
function seenFlag(key: string): boolean {
  try { return localStorage.getItem(key) === "1"; } catch { return false; }
}
function markFlag(key: string) {
  try { localStorage.setItem(key, "1"); } catch { /* private mode */ }
}
function clearFlag(key: string) {
  try { localStorage.removeItem(key); } catch { /* private mode */ }
}
function GoalLine({ night, goal, compact = false, hud = false }: {
  night: number;
  goal: { text: string; done: boolean; progress: string };
  compact?: boolean;
  hud?: boolean;
}) {
  // 左上小卡：自由經營（第 6 晚後已達成）只留綠底打勾標籤，
  // 右邊的自由經營說明文字不顯示（2026-12-29 使用者要求）。
  const hideFreeText = hud && goal.done && goal.text.startsWith("自由經營");
  return (
    <p className={`flex min-w-0 items-center gap-1.5 font-black ${compact ? "text-[12px]" : "text-[13px]"}`}
      aria-label={`第 ${night} 晚目標：${goal.text}，${goal.done ? "已達成" : `進度 ${goal.progress}`}`}>
      <span className={`pixel-chip flex shrink-0 items-center gap-1 px-1.5 py-0.5 text-[11px] ${
        goal.done ? "bg-[#4e7d5a] text-white" : "bg-[#55525e] text-[#cfc9d8]"}`}>
        {goal.done ? <Check size={12} /> : <Trophy size={12} />}
        <span className={hud || compact ? "max-sm:hidden" : undefined}>第{night}晚目標</span>
      </span>
      {!hideFreeText && (
        <span className={`min-w-0 truncate ${goal.done ? "text-[var(--mint)]" : ""}`}>{goal.text}</span>
      )}
      <span className="shrink-0 tabular-nums text-[var(--dim)]">{goal.done ? "達成！" : goal.progress}</span>
    </p>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const today = todayLocal();
  const [session, setSessionState] = useState<Session | null>(loadSession);
  const setSession = (next: Session | null) => {
    setSessionState(next);
    if (next) writeJson(SESSION_KEY, next);
    else removeStorage(SESSION_KEY);
  };
  const auth = session ? { accountId: session.accountId, token: session.token } : null;
  const game = useQuery({
    queryKey: ["game", today, session?.accountId],
    queryFn: () => api.getState({ ...auth!, today }),
    enabled: !!auth,
  });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["game"] });

  const [tab, setTab] = useState<Tab>("stall");
  const [phase, setPhase] = useState<Phase>("prep");
  // 逐品項備料：每道菜備幾份自己決定（左側存量從這個數字逐份扣）
  const [prepByDish, setPrepByDish] = useState<Record<string, number>>({});
  // 逐品項定價：每道菜各自的調整 %（沒設的品項 = 原價）
  const [pricePcts, setPricePcts] = useState<Record<string, number>>({});
  const [focus, setFocus] = useState<Focus>("balanced");
  // 營業中互動：叫賣 + 翻牌，累計到結算時併入今晚成果
  const [shoutSignal, setShoutSignal] = useState(0);
  // 叫賣量條（垂直顯示在畫面右側）：按住量條往上蓄、放開往下掉；
  // 持續維持在 90% 以上才會一波波喊出去，每波有機會把本來不買的
  // 路人喊成客人，每波耗 14 點氣——要一直按住補回 90% 以上才連續招客。
  const [shoutEnergy, setShoutEnergyState] = useState(0);
  const shoutEnergyRef = useRef(0);
  const setShoutEnergy = (v: number) => {
    shoutEnergyRef.current = Math.max(0, Math.min(100, v));
    setShoutEnergyState(shoutEnergyRef.current);
  };
  const [shoutHolding, setShoutHolding] = useState(false);
  const shoutHoldRef = useRef(false);
  const lastShoutWaveRef = useRef(0);
  const [shoutSuccess, setShoutSuccess] = useState(0);
  // 叫賣即時回饋（2027-01-02 使用者：第二晚解鎖叫賣但不知道有沒有用）：
  // 每一波喊到/沒喊到都明示結果與原因；招來的人買到也即時報。
  const [shoutBought, setShoutBought] = useState(0);
  const [shoutFeedback, setShoutFeedback] = useState<{
    text: string; good: boolean;
  } | null>(null);
  const shoutFeedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showShoutFeedback = (text: string, good: boolean) => {
    setShoutFeedback({ text, good });
    if (shoutFeedbackTimerRef.current) clearTimeout(shoutFeedbackTimerRef.current);
    shoutFeedbackTimerRef.current = setTimeout(() => setShoutFeedback(null), 3000);
  };
  const [combo, setCombo] = useState(0);
  const [flipsUsed, setFlipsUsed] = useState(0);
  const [cardEffects, setCardEffects] = useState({ money: 0, rep: 0, extra: 0, prepBonus: 0 });
  const [cardSpeedMult, setCardSpeedMult] = useState(1);
  // 營業中補給（2026-12-29 簡化）：一顆按鈕、無條件，點一下
  // 全員體力 +10、全員速度 +200%（3 倍速）15 秒，花 50 元，
  // 冷卻 45 秒後可再用。秒數以遊戲時間計（跟著倍速走）。
  const [supplyUses, setSupplyUses] = useState(0);
  // 補給回復的全員體力累計（營業中頭上體力條即時反映，結算入帳）
  const [tacticStaminaGain, setTacticStaminaGain] = useState(0);
  const [tacticEffects, setTacticEffects] = useState({ money: 0, rep: 0 });
  const [boosts, setBoostsState] = useState({ supply: 0, cooldown: 0 });
  const boostsRef = useRef(boosts);
  const setBoosts = (next: typeof boosts) => { boostsRef.current = next; setBoostsState(next); };
  // 現場壅塞（Scene 即時回報）：排隊人數 / 待製作份數 / 等餐人數
  const [liveStats, setLiveStats] = useState({ queue: 0, cooking: 0, pickup: 0, disappointed: 0 });
  const [clockInfo, setClockInfo] = useState({ progress: 0, label: "17:00", phase: "開攤暖身", served: 0, arrivals: 0 });
  const [pendingFlips, setPendingFlips] = useState<string[]>([]);
  const [currentFlip, setCurrentFlip] = useState<{ reason: string; cards: FlipCard[]; picked: number | null } | null>(null);
  // 防誤觸：事件/翻牌彈窗剛彈出時，叫賣連點的手指很容易順手點掉卡片。
  // 彈窗開啟後 0.7 秒內卡片與取消鈕停用（連點不穿透），叫賣量條
  // 同時強制放開＋停用，要重新按住才會再蓄力。
  const [mistapGuard, setMistapGuard] = useState(false);
  const mistapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const armMistapGuard = (ms = 700) => {
    setMistapGuard(true);
    if (mistapTimerRef.current) clearTimeout(mistapTimerRef.current);
    mistapTimerRef.current = setTimeout(() => setMistapGuard(false), ms);
  };
  const bonusRef = useRef({ shoutSuccess: 0, flipsUsed: 0, money: 0, rep: 0, extra: 0, prepBonus: 0, tacticMoney: 0, tacticRep: 0, tacticsUsed: [] as string[] });
  bonusRef.current = {
    shoutSuccess, flipsUsed,
    money: cardEffects.money, rep: cardEffects.rep,
    extra: cardEffects.extra, prepBonus: cardEffects.prepBonus,
    tacticMoney: tacticEffects.money, tacticRep: tacticEffects.rep,
    tacticsUsed: Array.from({ length: supplyUses }, () => "supply"),
  };
  const settlementRef = useRef<Settlement | null>(null);
  // 開攤瞬間鎖定的今晚設定：營業中就算資料重新整理，結算也用這份，
  // 不會被中途改動的備料/定價/分工影響；expectedNight 防重複結算。
  const nightInputRef = useRef<{
    expectedNight: number;
    prepList: { id: string; qty: number }[];
    pricePcts: { id: string; pct: number }[];
    focus: Focus;
  } | null>(null);
  const choosingRef = useRef(false);
  const [confirmSkip, setConfirmSkip] = useState(false);
  const settlementPanelRef = useRef<HTMLDivElement | null>(null);
  const bonusAppliedRef = useRef(false);
  const [settlement, setSettlement] = useState<Settlement | null>(null);
  useEffect(() => {
    if (phase === "settlement" && settlementPanelRef.current) {
      settlementPanelRef.current.scrollTop = 0;
    }
  }, [phase, settlement?.night]);
  // 今晚即時收入：營業中左上角金額即時加上賺到的錢
  const [liveRevenue, setLiveRevenue] = useState(0);
  const [liveSold, setLiveSold] = useState(0);
  const [showOnboarding, setShowOnboarding] = useState(false);
  // 每晚提示只彈出一次：看過就記住，玩家自己記下來才有趣，
  // 不再常駐在開攤面板裡（2026-12-29 使用者要求）。
  const [showNightTip, setShowNightTip] = useState(false);
  // 收合選單（音效/帳號/登入狀態/顯示偏好/快捷功能都收在這裡，不佔上方空間）
  const [menuOpen, setMenuOpen] = useState(false);
  const [showDiag, setShowDiag] = useState(false);
  // 偵錯模式（齒輪選單切換，記住設定）：開啟才顯示擷取 icon 按鈕，
  // 關閉完全隱藏——擷取是修 bug 用，不常駐擋畫面。
  const [debugMode, setDebugMode] = useState(() => {
    try { return localStorage.getItem("night-market-debug-mode") === "on"; } catch { return false; }
  });
  const toggleDebugMode = () => setDebugMode((v) => {
    try { localStorage.setItem("night-market-debug-mode", v ? "off" : "on"); } catch { /* ignore */ }
    if (v) setCaptureResult(null);
    return !v;
  });
  // 擷取回報：截圖＋診斷存到伺服器拿編號，把編號告訴白金之星就能讀回
  const [captureBusy, setCaptureBusy] = useState(false);
  const [captureResult, setCaptureResult] = useState<{
    code: string; thumb: string; verdict: string; analyzing: boolean;
    local?: boolean;
    statusImage?: boolean;
  } | null>(null);
  const [, setDiagTick] = useState(0);
  useEffect(() => {
    if (!showDiag) return;
    const t = window.setInterval(() => setDiagTick((v) => v + 1), 1000);
    return () => window.clearInterval(t);
  }, [showDiag]);
  // 小卡實際高度動態量測：時間量條/存量/面板永遠排在小卡下方 8px，
  // 小卡因行情多品項或字體放大變高也不會擋住時間量條。
  const hudObserverRef = useRef<ResizeObserver | null>(null);
  const hudCardRef = useCallback((el: HTMLDivElement | null) => {
    hudObserverRef.current?.disconnect();
    if (!el) return;
    const update = () => {
      document.documentElement.style.setProperty(
        "--hud-bottom", `${el.offsetTop + el.offsetHeight}px`);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    hudObserverRef.current = ro;
  }, []);
  const [confirmHome, setConfirmHome] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  // 手機版下方只留必要操作：備料面板預設收合成摘要列，場景為主；
  // 營業中補給按鈕常駐底部列，不收合、不左右滑動。
  const [prepExpanded, setPrepExpanded] = useState(false);
  // 桌面開攤營業設定比照右上角視窗覆蓋到最上方（蓋住主選單列，
  // 換取完整高度）；收合後變回底部摘要列，主選單重新露出。
  // 開攤設定預設收合：主畫面只留摘要列＋調整備料/開攤，
  // 玩家主動點調整備料才展開，不自動叫出
  const [prepCollapsed, setPrepCollapsed] = useState(true);
  const [showStock, setShowStock] = useState(() => {
    try { return localStorage.getItem("night-market-show-stock") !== "off"; } catch { return true; }
  });
  const [showGoal, setShowGoal] = useState(() => {
    try { return localStorage.getItem("night-market-show-goal") !== "off"; } catch { return true; }
  });
  const toggleStock = () => setShowStock((v) => {
    try { localStorage.setItem("night-market-show-stock", v ? "off" : "on"); } catch { /* ignore */ }
    return !v;
  });
  const [qualityMode, setQualityMode] = useState<"auto" | "high" | "medium" | "low">(() => {
    try {
      const v = localStorage.getItem("night-market-quality");
      return v === "high" || v === "medium" || v === "low" ? v : "auto";
    } catch { return "auto"; }
  });
  const changeQuality = (v: "auto" | "high" | "medium" | "low") => {
    setQualityMode(v);
    try { localStorage.setItem("night-market-quality", v); } catch { /* ignore */ }
    setToast(v === "auto" ? "畫質：自動（依裝置調整）"
      : `畫質：${{ high: "高", medium: "中", low: "低（最順）" }[v]}`);
  };
  const toggleGoal = () => setShowGoal((v) => {
    try { localStorage.setItem("night-market-show-goal", v ? "off" : "on"); } catch { /* ignore */ }
    return !v;
  });
  const [, setGuideTick] = useState(0);
  const pricingUsedRef = useRef(false);
  // 開攤快照：結算在營業中途就入帳（nightCount+1），當晚的解鎖/目標/金額
  // 必須以開攤那一刻為準，不能中途跳到下一晚。
  const [nightSnapshot, setNightSnapshot] = useState<{ unlock: Unlocks; money: number } | null>(null);
  // 新客人登場提示：一晚只跳一次訊息（場上 NEW 標記每位新客都有）
  const newGuestToastRef = useRef(false);
  const [script, setScript] = useState<NightScript | null>(null);
  const [sessionKey, setSessionKey] = useState(0);
  const [speed, setSpeed] = useState(1); // 速度依序開放，預設 1x 起步
  const [skipSignal, setSkipSignal] = useState(0);
  const [notice, setNotice] = useState<string[]>([]);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const phaseRef = useRef<Phase>("prep");
  phaseRef.current = phase;

  const data = game.data;
  const unlock = data ? unlocksOf(data) : null;
  // 畫面底圖（宿主底部預留區＋OneScreen 外圍）跟進駐縣市走：
  // 22 縣市各一張專屬背景，切換縣市整片場景一起換。
  const countyIdNow = data?.state.countyId;
  useEffect(() => {
    if (!countyIdNow) return;
    // 先暖進瀏覽器快取，場景貼圖與底圖換上時不閃佔位色
    const warm = new Image();
    warm.src = countyBackground(countyIdNow);
    const url = `url(${countyBackground(countyIdNow)})`;
    document.body.style.backgroundImage = url;
    document.body.style.backgroundSize = "cover";
    document.body.style.backgroundPosition = "50% 100%";
    document.documentElement.style.backgroundImage = url;
    document.documentElement.style.backgroundSize = "cover";
    document.documentElement.style.backgroundPosition = "50% 100%";
    // session 一併當依賴：登出再登入同一縣市時 countyId 沒變，
    // 但登入畫面卸載會把底圖還原成起點縣市，要重新套用目前縣市。
  }, [countyIdNow, session]);
  // 未開放的速度不給用：目前速度超過已開放上限就降回可用最高速
  useEffect(() => {
    if (!data) return;
    const opts = speedOptions(data.state.nightCount);
    if (!opts.includes(speed)) setSpeed(opts[opts.length - 1] ?? 1);
  }, [data?.state.nightCount, speed]);
  // 逐品項備料預設值：第一次載入依攤位等級分配，新解鎖的菜補上預設份數，
  // 玩家自己改過的數字不動。
  const restoredSettingsRef = useRef("");
  useEffect(() => {
    if (!data || !session) return;
    const owned = data.catalog.menu.filter((m) => data.state.menu.includes(m.id));
    // 記住上次設定：同帳號上次開攤的備料/定價/專注直接帶入，
    // 不用每晚重調（新解鎖的菜用預設補上）。
    if (restoredSettingsRef.current !== session.accountId) {
      restoredSettingsRef.current = session.accountId;
      try {
        const saved = readJson<{
            prepByDish?: Record<string, number>;
            pricePcts?: Record<string, number>;
            focus?: Focus;
          }>(`night-market-last-prep-${session.accountId}`);
        if (saved) {
          const ownedIds = new Set<string>(owned.map((m: any) => m.id));
          const pickNums = (rec?: Record<string, number>) => readNumberMap(rec, ownedIds);
          const savedPrep = pickNums(saved.prepByDish);
          if (Object.keys(savedPrep).length > 0) setPrepByDish(savedPrep);
          setPricePcts(pickNums(saved.pricePcts));
          if (saved.focus === "quality" || saved.focus === "speed" || saved.focus === "balanced") {
            setFocus(saved.focus);
          }
        }
      } catch { /* 損壞的本機設定直接忽略，用預設 */ }
    }
    const defaults = allocatePrep(owned, data.state.nightCount === 0
      ? 26
      : data.tonight.forecast.suggestedPrep || 34 + (data.state.stallLevel - 1) * 10);
    setPrepByDish((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const m of owned) {
        if (next[m.id] === undefined) { next[m.id] = defaults[m.id] ?? 0; changed = true; }
      }
      return changed ? next : prev;
    });
  }, [data]);

  // 台味那卡西背景音樂：第一次點擊/按鍵後開始（瀏覽器出聲規定）
  const [musicOn, setMusicOn] = useState(nightMarketMusic.enabled);
  const [sfxOn, setSfxOn] = useState(sfx.enabled);
  useEffect(() => {
    sfx.onChange = () => setSfxOn(sfx.enabled);
    return () => { sfx.onChange = null; };
  }, []);
  useEffect(() => {
    nightMarketMusic.onChange = () => setMusicOn(nightMarketMusic.enabled);
    const kick = () => nightMarketMusic.start();
    window.addEventListener("pointerdown", kick);
    window.addEventListener("keydown", kick);
    return () => {
      window.removeEventListener("pointerdown", kick);
      window.removeEventListener("keydown", kick);
      nightMarketMusic.onChange = null;
    };
  }, []);

  // 開場 loading：先把關鍵素材（主視覺/場景圖/全員站立幀/表情圖）
  // 載入並解碼完成才進場，開場人物不閃爍、第一晚不卡；進度條即
  // 真實載入比例。最短顯示 1 秒不閃跳，最長等 12 秒強制進場
  // （素材慢不擋玩家，剩下的背景續載）。
  const [boot, setBoot] = useState<"loading" | "fading" | "done">("loading");
  const [bootAssets, setBootAssets] = useState(0); // 0..1
  const [bootMinElapsed, setBootMinElapsed] = useState(false);
  const [bootForced, setBootForced] = useState(false);
  useEffect(() => {
    // 全部人物幀圖在 loading 期間建好 WebGL 貼圖並解碼完成才進場。
    // 上一版只預載站立幀、動作幀邊玩邊載，環境客人隨機造型走路幀
    // 逐張到達＝人物閃爍（2026-12-29 使用者回報仍在）。loading
    // 本來就是為此存在，寧可多等一兩秒，進場後零逐張載入。
    // 全部素材（客人/員工全幀 Canvas 貼圖＋場景圖＋表情）讀取完成
    // 才進場，進場後零逐張載入、人物不突然消失。主視覺 DOM 圖另解碼。
    let cancelled = false;
    const kv = new Image();
    kv.src = keyVisualImg;
    void kv.decode().catch(() => {});
    void warmAssets(
      [
        ...ALL_SHEET_SRCS,
        // 縣市背景只暖目前進駐那張（22 張全暖要多載 3.7MB）；
        // 切換縣市前地圖預覽圖已先載入該縣市背景，換圖不閃爍。
        countyBackground(data?.state.countyId), stallBackImg, counterFrontImg,
        ...Object.values(EMOTES),
      ],
      (ratio) => { if (!cancelled) setBootAssets(ratio); },
    );
    const minTimer = window.setTimeout(() => setBootMinElapsed(true), 1000);
    // 僅斷網/素材損壞時的安全閥：正常情況全部載完才進場
    const forceTimer = window.setTimeout(() => setBootForced(true), 30000);
    return () => {
      cancelled = true;
      window.clearTimeout(minTimer);
      window.clearTimeout(forceTimer);
    };
  }, []);
  const bootDataReady = !session || !!data || !!game.error;
  const bootProgress = session
    ? bootAssets * 92 + (bootDataReady ? 8 : 0)
    : bootAssets * 100;
  useEffect(() => {
    if (boot !== "loading") return;
    if (!bootForced && !(bootAssets >= 1 && bootMinElapsed && bootDataReady)) return;
    setBoot("fading");
    const t = window.setTimeout(() => setBoot("done"), 520);
    return () => window.clearTimeout(t);
  }, [boot, bootAssets, bootMinElapsed, bootDataReady, bootForced]);

  // One-time welcome notices (record reset / offline earnings / daily bonus).
  const resetNoticedRef = useRef(false);
  useEffect(() => {
    if (!data) return;
    const lines: string[] = [];
    if (data.recordsReset && !resetNoticedRef.current) {
      resetNoticedRef.current = true;
      lines.push("你的舊紀錄已重置，從一人小攤重新開始！招牌名稱有保留。");
    }
    // 第 1 晚不疊每日獎勵彈窗（獎勵照給），小朋友只看新手引導
    if (data.dailyBonus > 0 && data.state.nightCount > 0) lines.push(`每日登入獎勵 +${fmt(data.dailyBonus)} 元（連續 ${data.state.streak} 天）`);
    if (data.offlineEarned > 0) lines.push(`你不在的時候，攤位默默賣了 +${fmt(data.offlineEarned)} 元`);
    if (data.rescueMoney > 0) lines.push(`資金見底，夜市管理處先借你 ${fmt(data.rescueMoney)} 元周轉金，今晚好好賣！`);
    if (lines.length > 0) setNotice(lines);
    // Only on first load of this data snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.state.lastDailyDate, data?.recordsReset, data?.rescueMoney]);

  // 首次進入 30 秒三步引導：只在第 1 晚、還沒看過時跳出。
  useEffect(() => {
    if (!data || !session) return;
    if (data.state.nightCount === 0 && !data.state.veteran
      && !seenFlag(`night-market-onboarded-${session.accountId}`)) {
      setShowOnboarding(true);
    }
  }, [data, session]);

  useEffect(() => {
    if (!data || !session || boot !== "done") return;
    if (phase !== "prep" || tab !== "stall") return;
    if (showOnboarding || notice.length > 0) return;
    if (data.state.nightCount === 0) return; // 第 1 晚有新手引導，不疊彈窗
    const key = `night-market-night-tip-${session.accountId}-${data.state.nightCount + 1}`;
    if (!seenFlag(key)) setShowNightTip(true);
  }, [data, session, boot, phase, tab, showOnboarding, notice.length]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const playNight = useMutation({
    mutationFn: (eventChoice: 0 | 1 | 2) => {
      const input = nightInputRef.current;
      if (!input) throw new Error("尚未開攤");
      const prepTotal = input.prepList.reduce((a, r) => a + r.qty, 0);
      return api.playNight({
        ...auth!, today,
        prepPortions: Math.max(10, Math.min(data?.tonight.forecast.prepCap || 140, prepTotal)),
        prepByDish: input.prepList,
        focus: input.focus, eventChoice,
        pricePcts: input.pricePcts,
        expectedNight: input.expectedNight,
      });
    },
    onError: () => {},
  });
  const buy = useMutation({
    mutationFn: (args: { kind: "menu" | "decor" | "stall" | "frontTheme"; id: string; decorId?: string }) =>
      api.buyUpgrade({ ...auth!, ...args }),
    onSuccess: (res) => { setToast(res.message); invalidate(); },
    onError: () => setToast("操作失敗，請再試一次"),
  });
  const setAvatar = useMutation({
    mutationFn: (staffId: string) => api.setAvatar({ ...auth!, staffId }),
    onSuccess: (res) => { setToast(res.message); setAvatarOpen(false); invalidate(); },
    onError: () => setToast("換頭像失敗，請再試一次"),
  });
  const claim = useMutation({
    mutationFn: (id: string) => api.claimMilestone({ ...auth!, id }),
    onSuccess: (res) => { setToast(res.message); invalidate(); },
    onError: () => setToast("領取失敗，請再試一次"),
  });
  const switchCounty = useMutation({
    mutationFn: (countyId: string) => api.switchCounty({ ...auth!, countyId }),
    onSuccess: (res) => {
      setToast(res.message);
      if (res.ok) { setTab("stall"); setPhase("prep"); setSettlement(null); setScript(null); }
      invalidate();
    },
    onError: () => setToast("切換縣市失敗，請再試一次"),
  });

  // 進度重置（方便測試重跑新手節奏）：「更多」選單裡隨時按得到，
  // 不必等里程碑第 6 晚解鎖。重置後連同本機的引導/解鎖/提示旗標
  // 一起清掉，教學夜與逐晚解鎖提示會重新出現。
  const [confirmReset, setConfirmReset] = useState(false);
  function afterReset() {
    if (session) {
      clearFlag(`night-market-onboarded-${session.accountId}`);
      clearFlag(`night-market-hint-queue-${session.accountId}`);
      clearFlag(`night-market-hint-soldout-${session.accountId}`);
      for (let n = 1; n <= 10; n++) {
        clearFlag(`night-market-unlock-${session.accountId}-${n}`);
      }
    }
    resetPrepSettings();
    clearPendingSettlement();
    setSettlement(null);
    settlementRef.current = null;
    setScript(null);
    setConfirmReset(false);
    setMenuOpen(false);
    setTab("stall");
    setPhase("prep");
    setSessionKey((k) => k + 1);
    invalidate();
    setToast("進度已重置，重新開張！祝生意興隆");
  }
  const resetProgress = useMutation({
    mutationFn: () => api.resetGame({ ...auth! }),
    onSuccess: afterReset,
    onError: () => { setConfirmReset(false); setToast("重置失敗，請再試一次"); },
  });

  function startNight() {
    if (!data || !unlock) return;
    // 備料成本透支防呆（伺服器也會擋）：超過資金+賒帳額度不開攤
    const ownedIds = data.state.menu;
    const prepList = ownedIds.map((id) => ({ id, qty: prepByDish[id] ?? 0 }));
    if (session) {
      try {
        const lastPrep = { prepByDish, pricePcts, focus };
        writeJson(`night-market-last-prep-${session.accountId}`, lastPrep);
        writeJson("night-market-last-prep-current", lastPrep);
      } catch { /* ignore */ }
    }
    nightInputRef.current = {
      expectedNight: data.state.nightCount + 1,
      prepList,
      pricePcts: (unlock.pricing ? Object.entries(pricePcts) : [])
        .filter(([, pct]) => pct !== 0)
        .map(([id, pct]) => ({ id, pct })),
      focus: unlock.pricing ? focus : "balanced",
    };
    choosingRef.current = false;
    setConfirmSkip(false);
    setMenuOpen(false);
    setPrepExpanded(false);
    setPrepCollapsed(true);
    nightMarketMusic.start();
    setError("");
    setLiveRevenue(0);
    setLiveSold(0);
    pricingUsedRef.current = focus !== "balanced"
      || Object.values(pricePcts).some((pct) => pct !== 0);
    if (data) setNightSnapshot({ unlock: unlocksOf(data), money: data.state.money });
    if (session && unlock) {
      markFlag(`night-market-unlock-${session.accountId}-${unlock.night}`);
    }
    newGuestToastRef.current = false;
    setSettlement(null);
    settlementRef.current = null;
    bonusAppliedRef.current = false;
    setScript(null);
    setShoutSuccess(0);
    setShoutBought(0);
    setShoutFeedback(null);
    setCombo(0);
    setFlipsUsed(0);
    setCardEffects({ money: 0, rep: 0, extra: 0, prepBonus: 0 });
    setSupplyUses(0);
    setTacticStaminaGain(0);
    setTacticEffects({ money: 0, rep: 0 });
    setBoosts({ supply: 0, cooldown: 0 });
    setLiveStats({ queue: 0, cooking: 0, pickup: 0, disappointed: 0 });
    shoutHoldRef.current = false;
    setShoutHolding(false);
    setCardSpeedMult(1);
    setPendingFlips([]);
    setCurrentFlip(null);
    flipCountRef.current = 0;
    setShoutEnergy(0);
    setSessionKey((k) => k + 1);
    setPhase("serving");
  }

  // 翻牌觸發：叫賣連續成功 / 尖峰 / 好評里程碑 / 危機，一晚最多 4 次
  const flipCountRef = useRef(0);
  function queueFlip(reason: string) {
    // 情境提示只出現一次：排隊太長提示叫賣、售完提示多備料。
    if (session && reason.includes("隊伍排太長")) {
      const key = `night-market-hint-queue-${session.accountId}`;
      if (!seenFlag(key)) {
        markFlag(key);
        setToast(unlock?.shout
          ? "點擊或按住畫面叫賣，維持 90% 以上招來客人"
          : "叫賣第 2 晚解鎖");
      }
    }
    if (session && reason.includes("備料見底")) {
      const key = `night-market-hint-soldout-${session.accountId}`;
      if (!seenFlag(key)) {
        markFlag(key);
        setToast("賣完了！明天備料多一點，別讓客人空手離開");
      }
    }
    if (!unlock?.night5) return; // 翻牌第 5 晚才解鎖
    if (flipCountRef.current >= 4) return;
    flipCountRef.current += 1;
    setPendingFlips((q) => [...q, reason]);
  }
  useEffect(() => {
    if (phase !== "serving" || currentFlip || pendingFlips.length === 0) return;
    const [reason, ...rest] = pendingFlips;
    setPendingFlips(rest);
    setCurrentFlip({ reason: reason ?? "好運降臨", cards: drawFlipCards(), picked: null });
  }, [phase, currentFlip, pendingFlips]);

  useEffect(() => {
    if (phase !== "serving") {
      setCurrentFlip(null);
      setPendingFlips([]);
    }
  }, [phase]);
  const prevFlipRef = useRef<typeof currentFlip>(null);
  useEffect(() => {
    if (currentFlip && currentFlip !== prevFlipRef.current && currentFlip.picked === null) {
      // 三張依序翻開約 0.9 秒，防誤觸蓋住整個翻開過程才開放自選
      armMistapGuard(950);
      sfx.flip();
    }
    prevFlipRef.current = currentFlip;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentFlip]);
  useEffect(() => {
    if (phase === "dilemma") armMistapGuard();
    if (phase !== "serving" || currentFlip) {
      shoutHoldRef.current = false;
      setShoutHolding(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentFlip]);

  function pickFlipCard(index: number) {
    if (mistapGuard) return;
    if (!currentFlip || currentFlip.picked !== null) return;
    const card = currentFlip.cards[index];
    if (!card) return;
    sfx.flip();
    setCurrentFlip({ ...currentFlip, picked: index });
    // 選牌即生效、自動回到營業，不再按第二次確認（2026-12-29 使用者）：
    // 短暫停留讓玩家看清選中哪張，之後自動關閉；防誤觸窗蓋住關閉瞬間，
    // 連點不會穿透到叫賣。只關已選定的這副牌，不誤關後續排隊的翻牌。
    armMistapGuard(900);
    setTimeout(() => {
      setCurrentFlip((prev) => (prev && prev.picked !== null ? null : prev));
    }, 750);
    setFlipsUsed((n) => n + 1);
    setCardEffects((e) => ({
      money: e.money + card.money,
      rep: e.rep + card.rep,
      extra: e.extra + card.extra,
      prepBonus: e.prepBonus + card.prepBonus,
    }));
    if (card.speedMult !== 1) setCardSpeedMult((m) => Math.min(1.6, m * card.speedMult));
  }

  function onShoutResult(r: {
    converted: number;
    reason: "converted" | "missed" | "noPasser" | "noStock" | "cap";
  }) {
    if (r.converted > 0) {
      sfx.shout();
      setShoutSuccess((n) => n + r.converted);
      setCombo((c) => {
        const next = c + 1;
        if (next >= 3) {
          queueFlip("叫賣連續成功 3 次");
          return 0;
        }
        return next;
      });
      showShoutFeedback(
        `喊到 ${r.converted} 位路人排進隊伍！今晚已招來 ${shoutSuccess + r.converted} 位`,
        true);
    } else {
      setCombo(0);
      showShoutFeedback(
        r.reason === "noPasser" ? "附近沒有路人，等人走近攤位再喊"
          : r.reason === "noStock" ? "備料都被預訂完了，喊來也沒得賣——明天多備一點"
            : r.reason === "cap" ? "今晚叫賣招客已達上限"
              : "這波沒喊到人——繼續按住，維持 90% 以上再喊",
        false);
    }
  }

  function onShoutServed() {
    setShoutBought((n) => n + 1);
    showShoutFeedback("叫賣招來的客人買到了！結算會多算這一位", true);
  }

  // 叫賣量條：按住每秒 +32、放開每秒 -26；按住且維持 90% 以上時，
  // 每 0.9 秒喊出一波（耗 14 點氣，要繼續按住補回 90% 以上才有下一波），
  // 每一波才有機會把本來不買的路人喊成客人。翻牌暫停時不蓄不掉。
  useEffect(() => {
    if (phase !== "serving") return;
    const t = setInterval(() => {
      if (currentFlip) return;
      const holding = shoutHoldRef.current;
      let e = shoutEnergyRef.current + (holding ? 3.2 : -2.6);
      e = Math.max(0, Math.min(100, e));
      const now = performance.now();
      if (holding && e >= 90 && now - lastShoutWaveRef.current >= 900) {
        lastShoutWaveRef.current = now;
        e = Math.max(0, e - 14);
        setShoutSignal((n) => n + 1);
      }
      if (e !== shoutEnergyRef.current) setShoutEnergy(e);
    }, 100);
    return () => clearInterval(t);
  }, [phase, currentFlip]);
  // 鍵盤叫賣：營業中按住空白鍵蓄力（畫面點擊的鍵盤替代）
  useEffect(() => {
    if (phase !== "serving") return;
    const down = (e: KeyboardEvent) => {
      if (e.key !== " " || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
      e.preventDefault();
      shoutHoldRef.current = true;
      setShoutHolding(true);
    };
    const up = (e: KeyboardEvent) => {
      if (e.key !== " ") return;
      shoutHoldRef.current = false;
      setShoutHolding(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      shoutHoldRef.current = false;
    };
  }, [phase]);
  // 補給倒數：加速與冷卻都以遊戲時間計（跟著倍速走），翻牌暫停時不扣。
  useEffect(() => {
    if (phase !== "serving") return;
    const t = setInterval(() => {
      if (currentFlip) return;
      const b = boostsRef.current;
      if (b.supply <= 0 && b.cooldown <= 0) return;
      const step = 0.2 * speed;
      setBoosts({
        supply: Math.max(0, b.supply - step),
        cooldown: Math.max(0, b.cooldown - step),
      });
    }, 200);
    return () => clearInterval(t);
  }, [phase, speed, currentFlip]);
  // 營業中斷恢復：結算成功後在裝置上記下「今晚結算還沒看完」，
  // 中途重新整理/關掉頁面，進來會把結算畫面補給玩家看。
  const pendingKey = session
    ? `night-market-pending-settlement-${session.accountId}` : null;
  function markPendingSettlement(night: number) {
    if (!pendingKey) return;
    try { localStorage.setItem(pendingKey, String(night)); } catch { /* ignore */ }
  }
  function clearPendingSettlement() {
    if (!pendingKey) return;
    try { localStorage.removeItem(pendingKey); } catch { /* ignore */ }
  }
  // 事件卡還沒選（今晚尚未結算）時可以反悔回去調整備料
  function cancelNight() {
    if (script || playNight.isPending) return;
    nightInputRef.current = null;
    choosingRef.current = false;
    setCurrentFlip(null);
    setPendingFlips([]);
    setLiveRevenue(0);
    setLiveSold(0);
    setShoutEnergy(0);
    setSupplyUses(0);
    setTacticStaminaGain(0);
    setTacticEffects({ money: 0, rep: 0 });
    setBoosts({ supply: 0, cooldown: 0 });
    setLiveStats({ queue: 0, cooking: 0, pickup: 0, disappointed: 0 });
    setPhase("prep");
    setSessionKey((k) => k + 1);
    setToast("已取消開攤，調整好再來");
  }

  // 營業中（已開攤、事件卡/翻牌進行中）鎖定其他面板：
  // 中途抽卡、改分工、買菜單、重置或登出會讓場上與結算對不起來，
  // 結算完再調整。音樂/速度/存量欄等顯示設定不受影響。
  function goTab(next: Tab) {
    setMenuOpen(false);
    if (next !== "stall" && (phase === "serving" || phase === "dilemma")) {
      setToast("營業中先專心顧攤，結算後再調整");
      return;
    }
    setTab(next);
  }
  // Esc 關閉最上層：更多選單 → 頭像 → 面板（營業/事件/翻牌進行中不關，
  // 避免誤按把結算流程弄丟）。iPad 外接鍵盤與桌面都適用。
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (menuOpen) { setMenuOpen(false); return; }
      if (avatarOpen) { setAvatarOpen(false); return; }
      if (tab !== "stall" && phase === "prep" && !currentFlip) setTab("stall");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen, avatarOpen, tab, phase, currentFlip]);

  // 開任何其他面板時把開攤設定收合：關閉面板回到主畫面
  // （摘要列＋調整備料/開攤），不得自動叫出開攤設定；
  // 要調整由玩家主動點「調整備料」開啟。
  useEffect(() => {
    if (tab !== "stall") { setPrepCollapsed(true); setPrepExpanded(false); }
  }, [tab]);

  // 換帳號/重置後，上一攤的備料/定價/專注不能帶過來
  function resetPrepSettings() {
    setPrepByDish({});
    setPricePcts({});
    setFocus("balanced");
    nightInputRef.current = null;
  }

  // The scene pauses mid-service when the night's event happens; the choice
  // settles the night server-side and returns the script the scene then
  // plays out (how many arrive, get served, or walk away).
  async function chooseOption(choice: 0 | 1 | 2) {
    if (mistapGuard) return; // 彈窗剛開啟的防誤觸窗內不接受選擇
    if (choosingRef.current) return; // 連點事件卡只結算一次
    choosingRef.current = true;
    try {
      const res = await playNight.mutateAsync(choice);
      const st = res.settlement;
      markPendingSettlement(st.night);
      setSettlement(st);
      settlementRef.current = st;
      setScript({
        arrivals: st.arrivals, served: st.served, walkouts: st.walkouts,
        soldOut: st.soldOut, prep: st.prep, revenue: st.revenue,
        speedMult: st.speedMult,
        orderPlan: st.orderPlan,
        prepByDish: st.prepByDish,
      });
      setPhase("serving");
    } catch {
      // 可能已在其他分頁結算、或網路中斷但伺服器已入帳：
      // 重新載入最新進度，讓玩家確認狀態後再決定，不盲目重結算。
      choosingRef.current = false;
      invalidate();
      setError("結算沒有完成，或今晚已在其他分頁結算。已重新載入最新進度，請確認後再開攤。");
      setPhase("prep");
      setSessionKey((k) => k + 1);
    }
  }
  function onSimDone() {
    if (phaseRef.current !== "serving") return;
    // 先立刻顯示結算畫面，互動加成在背景併入——網路慢或卡住時
    // 也不能讓玩家對著空街道等不到結算。
    setPhase("settlement");
    invalidate();
    const st = settlementRef.current;
    if (st) sfx.settle(st.profit + st.taskBonus);
    if (st && auth && !bonusAppliedRef.current) {
      bonusAppliedRef.current = true;
      const b = bonusRef.current;
      const bonusPromise = api.applyNightBonus({
        ...auth,
        night: st.night,
        shoutSuccess: Math.max(0, Math.min(24, b.shoutSuccess)),
        cardMoney: Math.max(-900, Math.min(1500, b.money)),
        cardRep: Math.max(-8, Math.min(14, b.rep)),
        cardExtraCustomers: Math.max(0, Math.min(12, b.extra)),
        cardPrepBonus: Math.max(-24, Math.min(36, b.prepBonus)),
        flipsUsed: Math.max(0, Math.min(5, b.flipsUsed)),
        tacticMoney: Math.max(-600, Math.min(0, b.tacticMoney)),
        tacticRep: Math.max(-3, Math.min(3, b.tacticRep)),
        tacticsUsed: b.tacticsUsed.filter(
          (t): t is "supply" => t === "supply").slice(0, 8),
        sootheCount: 0,
      });
      const timeout = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), 8000));
      Promise.race([bonusPromise, timeout])
        .then((res) => {
          // 只接受今晚的回應，遲到的舊加成不能蓋掉新一晚的結算
          if (settlementRef.current?.night === res.settlement.night) {
            setSettlement(res.settlement);
            settlementRef.current = res.settlement;
          }
          clearPendingSettlement();
          invalidate();
        })
        .catch(() => {
          invalidate();
          setToast("互動加成同步失敗，先看基本結算；重新整理會補上");
        });
    }
  }

  // 結算看門狗：營業 sim 時間累計超過上限還沒結算就強制結算，
  // 不管場景那邊卡在哪裡（掉幀、客人卡住、翻牌沒關…）都不空等。
  const simSecondsRef = useRef(0);
  useEffect(() => {
    if (phase !== "serving" || !script) { simSecondsRef.current = 0; return; }
    const t = setInterval(() => {
      if (currentFlip) return; // 翻牌暫停中不計時
      simSecondsRef.current += 2 * speed;
      if (simSecondsRef.current > 360) onSimDone();
    }, 2000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, script, speed, currentFlip]);

  // 營業中斷恢復：上次結算還沒看完就離開，進來先補看結算畫面，
  // 並把互動加成以 0 結清（叫賣/翻牌累計已隨頁面關閉消失）。
  const restoredRef = useRef("");
  useEffect(() => {
    if (!data || !session || !pendingKey || phase !== "prep") return;
    let pendingNight = 0;
    try { pendingNight = Number(localStorage.getItem(pendingKey)) || 0; } catch { /* ignore */ }
    if (!pendingNight) return;
    const latest = data.state.history[0];
    if (!latest || latest.night !== pendingNight
      || data.state.lastBonusNight >= pendingNight) {
      clearPendingSettlement();
      return;
    }
    const restoreId = `${session.accountId}-${pendingNight}`;
    if (restoredRef.current === restoreId) return;
    restoredRef.current = restoreId;
    setSettlement(latest);
    settlementRef.current = latest;
    bonusAppliedRef.current = true;
    setPhase("settlement");
    setToast("上次營業中斷，這是今晚的結算（互動加成未計入）");
    if (auth) {
      api.applyNightBonus({
        ...auth, night: pendingNight, shoutSuccess: 0, cardMoney: 0,
        cardRep: 0, cardExtraCustomers: 0, cardPrepBonus: 0, flipsUsed: 0,
        tacticMoney: 0, tacticRep: 0, tacticsUsed: [], sootheCount: 0,
      }).then(() => { clearPendingSettlement(); invalidate(); })
        .catch(() => { /* 下次進來再補 */ });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, session, phase]);

  // 營業中誤按重新整理/關閉分頁先警告（結算已入帳，但叫賣/翻牌加成會消失）
  useEffect(() => {
    if (phase !== "serving" && phase !== "dilemma") return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [phase]);

  const captureForReport = async () => {
    if (captureBusy) return;
    setCaptureBusy(true);
    try {
      const stageRaw = captureStageFrame();
      const raw = stageRaw ?? await composeStatusCapture([
        !session ? "狀態：未登入（登入畫面）"
          : game.isPending ? "狀態：載入中（讀檔/素材）"
          : game.error ? "狀態：攤位載入失敗"
          : "狀態：場景尚未就緒",
        `階段 ${phase}・分頁 ${tab}・開場 ${boot} ${Math.round(bootProgress)}%`,
        currentFlip ? `翻牌中：${currentFlip.reason}` : "翻牌：無",
        `畫面 ${window.innerWidth}x${window.innerHeight}・${new Date().toLocaleString("zh-TW", { hour12: false })}`,
      ]);
      const hd = ((window as unknown as { __hdDiag?: Record<string, unknown> }).__hdDiag ?? {});
      const now = new Date();
      const caption = `擷取 ${now.toLocaleString("zh-TW", { hour12: false })}`
        + `・heartbeat ${String(hd.heartbeatFrames ?? "-")}`
        + `・客人 ${String(hd.customers ?? "-")} 人物 ${String(hd.charVisible ?? "-")}/${String(hd.charRigs ?? "-")}`
        + `・員工 ${String(hd.staffVisible ?? "-")}/${String(hd.staffRigs ?? "-")}`;
      const prepared = await prepareCaptureImage(raw, caption);
      if (!prepared.base64) throw new Error("截圖產生失敗，再試一次");
      if (!auth) {
        // 未登入沒有帳號可存編號：本機截圖直接給下載，圖上已有狀態診斷
        setCaptureResult({
          code: "", thumb: prepared.dataUrl, verdict: "", analyzing: false,
          local: true, statusImage: !stageRaw,
        });
        return;
      }
      const diagJson = JSON.stringify({
        capturedAt: now.toISOString(),
        phase, tab, boot,
        flip: currentFlip?.reason ?? null,
        menuOpen, showOnboarding, showNightTip,
        stallName: data?.state.stallName ?? "",
        night: data ? data.state.nightCount + 1 : null,
        stallLevel: data?.state.stallLevel ?? null,
        decor: data?.state.decor ?? [],
        decorColors: data?.state.decorColors ?? {},
        frontTheme: data?.state.frontTheme ?? "",
        frontThemes: data?.state.frontThemes ?? [],
        viewport: `${window.innerWidth}x${window.innerHeight}`,
        dpr: window.devicePixelRatio,
        userAgent: navigator.userAgent,
        captureBlackRatio: prepared.blackRatio,
        stageFrame: !!stageRaw,
        hdDiag: hd,
      });
      const res = await api.submitDiagCapture({
        ...auth, imageBase64: prepared.base64, diagJson,
      });
      if (!res.ok) throw new Error(res.message || "擷取失敗，再試一次");
      setMenuOpen(false);
      setCaptureResult({ code: res.code, thumb: prepared.dataUrl, verdict: "", analyzing: true, statusImage: !stageRaw });
      // 背景判讀截圖裡人物是否可見，結果存回同一編號；失敗不影響編號回報
      void api.analyzeDiagCapture({ ...auth, code: res.code, imageBase64: prepared.base64 })
        .then((r) => setCaptureResult((cur) => (cur && cur.code === res.code
          ? { ...cur, analyzing: false, verdict: r.ok ? r.summary : "" } : cur)))
        .catch(() => setCaptureResult((cur) => (cur && cur.code === res.code
          ? { ...cur, analyzing: false } : cur)));
    } catch (e) {
      setToast(e instanceof Error ? e.message : "擷取失敗，再試一次");
    } finally {
      setCaptureBusy(false);
    }
  };


  const bootOverlay = boot !== "done" ? (
    <BootLoading
      progress={boot === "fading" ? 100 : bootProgress}
      fading={boot === "fading"}
      tonightLabel={data ? `「${data.state.stallName}」第 ${data.state.nightCount + 1} 晚・${data.tonight.title}` : ""}
    />
  ) : null;

  // 擷取回報層：固定在最上層（高於面板/翻牌/事件/結算/新手引導/
  // 載入遮罩），任何狀況都點得到、拍得到；結果編號與提示也同層，
  // 翻牌中擷取不會被翻牌遮罩蓋住看不到編號。位置固定在老闆卡
  // 下方右側（手機電腦一致），不擋底部補給/叫賣與卡片選擇。
  const captureLayer = (
    <>
      {debugMode && (
      <button type="button" disabled={captureBusy}
        aria-label={captureBusy ? "擷取中" : "擷取畫面回報問題，截圖加診斷一起存起來拿編號給白金之星"}
        title="擷取畫面回報（截圖＋診斷）"
        onClick={() => void captureForReport()}
        className="pixel-btn fixed right-2 z-[500] flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface)]/95 text-[var(--text)] backdrop-blur-[2px] disabled:opacity-50"
        style={{
          top: "calc(var(--header-height, 0px) + var(--twsa-safe-area-inset-top, 0px) + var(--hud-bottom, 120px) + 8px)",
          borderRadius: 999,
        }}>
        <Camera size={20} className={captureBusy ? "animate-pulse" : undefined} aria-hidden="true" />
      </button>
      )}

      {captureResult && (
        <div role="status" aria-label={captureResult.local ? "擷取完成，本機截圖可下載" : `擷取完成，編號 ${captureResult.code}`}
          className="anim-pop-in pixel-panel fixed left-1/2 z-[490] max-h-[calc(100dvh-120px)] w-[min(340px,92vw)] -translate-x-1/2 overflow-y-auto bg-[var(--bg-deep)]/98 p-3 bottom-[calc(max(var(--bottom-padding,0px),var(--twsa-safe-area-inset-bottom,0px))+96px)] sm:bottom-[calc(max(var(--bottom-padding,0px),var(--twsa-safe-area-inset-bottom,0px))+24px)]">
          <div className="flex items-start justify-between gap-2">
            <p className="flex items-center gap-1.5 font-black">
              <Camera size={16} className="text-[var(--mint)]" aria-hidden="true" />
              {captureResult.statusImage ? "已擷取（狀態回報圖）" : "已擷取"}
            </p>
            <button type="button" onClick={() => setCaptureResult(null)}
              aria-label="關閉擷取結果"
              className="pixel-btn flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--surface)]">
              <X size={15} aria-hidden="true" />
            </button>
          </div>
          <img src={captureResult.thumb}
            alt={captureResult.statusImage ? "狀態回報圖（非實際畫面截圖，場景尚未就緒時以主視覺加狀態文字產生）" : "剛擷取的場景截圖"}
            className="mt-2 max-h-[36dvh] w-full border-2 border-[#211e29] object-cover object-top" style={{ borderRadius: 8 }} />
          {captureResult.local ? (
            <>
              <p className="mt-2 text-[13px] font-bold leading-snug text-[var(--dim)]">
                未登入先存本機狀態回報圖（非實際畫面截圖，圖上已有狀態診斷），下載後傳給白金之星即可；登入後擷取會直接拿編號。
              </p>
              <a href={captureResult.thumb} download="night-market-capture.jpg"
                aria-label="下載這張擷取截圖"
                className="pixel-btn mt-1.5 flex min-h-[44px] items-center justify-center gap-1.5 bg-[var(--accent)] px-3 py-2 font-black text-[var(--on-accent)]">
                <Camera size={15} aria-hidden="true" /> 下載截圖
              </a>
            </>
          ) : (
          <>
          <p className="mt-2 text-[13px] font-bold leading-snug text-[var(--dim)]">
            把編號告訴白金之星，就能讀這張截圖與診斷：
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="pixel-chip flex-1 bg-black/40 px-3 py-2 text-center text-[22px] font-black tracking-[0.2em] text-[var(--accent)]">
              {captureResult.code}
            </span>
            <button type="button"
              aria-label={`複製擷取編號 ${captureResult.code}`}
              onClick={() => {
                void navigator.clipboard?.writeText(captureResult.code)
                  .then(() => setToast(`編號 ${captureResult.code} 已複製`))
                  .catch(() => setToast(`編號是 ${captureResult.code}`));
              }}
              className="pixel-btn flex min-h-[44px] items-center gap-1 bg-[var(--surface)] px-3 py-2 font-black">
              <Copy size={15} aria-hidden="true" /> 複製
            </button>
          </div>
          </>
          )}
          {(captureResult.analyzing || captureResult.verdict) && (
            <p className="mt-2 text-[12px] font-bold leading-snug text-[var(--dim)]">
              {captureResult.analyzing ? "正在判讀截圖裡人物是否可見…" : `判讀：${captureResult.verdict}`}
            </p>
          )}
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="pixel-chip pointer-events-none fixed left-1/2 top-[166px] z-[480] max-w-[92%] -translate-x-1/2 bg-[var(--accent)] px-4 py-2.5 text-center font-black text-[var(--on-accent)] sm:top-[100px] lg:top-[54px]"
        >
          {toast}
        </div>
      )}
    </>
  );

  if (!session) {
    return (
      <>
        <LoginScreen onLogin={(next) => { setSession(next); resetPrepSettings(); setTab("stall"); setPhase("prep"); setSettlement(null); setScript(null); setSessionKey((k) => k + 1); }} />
        {bootOverlay}
        {captureLayer}
      </>
    );
  }
  if (game.isPending) {
    // 開場 loading 期間進度條即真實進度；登入後讀檔也用同一畫面
    return (
      <>
        {bootOverlay ?? (
          <BootLoading progress={100} fading={false} tonightLabel="" />
        )}
        {captureLayer}
      </>
    );
  }
  if (game.error || !data) {
    const expired = game.error instanceof Error
      && game.error.message.includes("登入已失效");
    return (
      <>
      <div
        className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--bg)] px-6 text-center text-[var(--text)]"
        style={{
          backgroundImage: `linear-gradient(rgba(23,19,31,0.78), rgba(23,19,31,0.88)), url(${keyVisualImg})`,
          backgroundSize: "cover", backgroundPosition: "50% 42%",
        }}
      >
        <p className="pixel-title text-lg">{expired ? "登入已失效" : "攤位載入失敗"}</p>
        {expired && (
          <p className="max-w-sm text-sm font-bold text-[var(--dim)]">
            這個帳號可能剛在另一台裝置登入（同一帳號同時只能一台），
            或登入狀態已過期。重新登入就能繼續，進度都還在。
          </p>
        )}
        <button
          type="button"
          onClick={() => game.refetch()}
          className="pixel-btn bg-[var(--accent)] px-5 py-2 font-black text-[var(--on-accent)]"
        >
          重新載入
        </button>
        <button
          type="button"
          onClick={() => setSession(null)}
          className="pixel-btn bg-[var(--surface)] px-5 py-2 font-black"
        >
          回到登入畫面
        </button>
      </div>
      {bootOverlay}
      {captureLayer}
      </>
    );
  }

  const s = data.state;
  const levelInfo = data.catalog.stallLevels[s.stallLevel - 1];
  const stars = Math.round(s.reputation / 20);
  const ownedMenu = data.catalog.menu.filter((m) => s.menu.includes(m.id));
  const avgPricePct = ownedMenu.length > 0
    ? ownedMenu.reduce((a, m) => a + (pricePcts[m.id] ?? 0), 0) / ownedMenu.length
    : 0;
  const prepTotal = ownedMenu.reduce((a, m) => a + (prepByDish[m.id] ?? 0), 0);
  const prepCostTotal = Math.round(ownedMenu.reduce(
    (a, m) => a + (prepByDish[m.id] ?? 0) * m.cost
      * (1 + (data.tonight.market.find((x) => x.dishId === m.id)?.costPct ?? 0) / 100), 0));
  const sceneMode: SceneMode =
    tab === "growth" ? "paused"
    : phase === "serving" ? (currentFlip ? "paused" : "serving")
    : phase === "dilemma" ? "paused"
    : phase === "settlement" ? "celebrate"
    : "ambient";
  const tasksDoneCount = data.dailyTasks.filter((t) => t.done).length;
  const claimable = data.catalog.milestones.filter(
    (m) => !s.claimedMilestones.includes(m.id) && metricValue(data, m.metric) >= m.target,
  ).length;
  const u = (phase === "serving" || phase === "dilemma" || phase === "settlement") && nightSnapshot
    ? nightSnapshot.unlock
    : unlocksOf(data);
  const moneyBase = (phase === "serving" || phase === "dilemma") && nightSnapshot
    ? nightSnapshot.money
    : s.money;
  const dutyBase = u.staff ? dutyMembers(data) : dutyMembers(data).filter((d) => d.id === "owner");
  // 伺服器開攤當下就結算體力，state 已是結算後的值；營業中場景要從
  // 結算的 before 起算即時下降，否則會重複扣一次。
  const duty = (phase === "serving" || phase === "settlement") && settlement
    ? dutyBase.map((d) => ({
        ...d,
        stamina: Math.min(100,
          (settlement.staminaChanges.find((c) => c.id === d.id)?.before ?? d.stamina)
          + tacticStaminaGain),
      }))
    : dutyBase;
  const anyPriceChanged = ownedMenu.some((m) => (pricePcts[m.id] ?? 0) !== 0);
  const goal = nightGoal(u.night, {
    sold: phase === "settlement" && settlement ? settlement.itemsSold : liveSold,
    shout: phase === "settlement" && settlement ? settlement.bonusShoutSuccess : shoutSuccess,
    roster: s.staffRoster.length,
    pricingUsed: phase === "prep"
      ? anyPriceChanged || focus !== "balanced"
      : pricingUsedRef.current,
    flips: phase === "settlement" && settlement ? settlement.bonusFlips : flipsUsed,
    claimed: s.claimedMilestones.length,
    stallLevel: s.stallLevel,
  });
  const unlockNote = !s.veteran && UNLOCK_BY_NIGHT[u.night] && session
    && !seenFlag(`night-market-unlock-${session.accountId}-${u.night}`)
    ? { title: UNLOCK_BY_NIGHT[u.night]!, hint: UNLOCK_HINT[u.night] ?? "" }
    : null;
  // 有新解鎖提示時手機備料面板自動展開，不然提示會被收合藏住
  const prepOpenMobile = prepExpanded || !!unlockNote;
  const noDuty = duty.length === 0;
  const prepCap = data.tonight.forecast.prepCap || 140;
  const prepStartBlocked = noDuty || prepTotal < 10 || prepTotal > prepCap
    || prepCostTotal > s.money + 1000;
  const forcedRestNames = s.staffRoster
    .filter((r) => isForcedRest(data, r.cardId))
    .map((r) => staffCardOf(data, r.cardId)?.name ?? r.cardId);
  const prepWarning = noDuty
    ? forcedRestNames.length > 0
      ? `${forcedRestNames.join("、")}體力歸零強制休息中——到員工頁買員工餐回復，或讓老闆上崗（歸零效率 35%）`
      : "今晚沒人上崗，先到員工頁指派至少一位（老闆休息也可以）"
    : prepTotal < 10 || prepTotal > prepCap
      ? `備料要在 10–${prepCap} 份（目前 ${prepTotal} 份，上限隨攤位等級放大）`
      : prepCostTotal > s.money + 1000
        ? "成本超過資金加賒帳額度，請減少備料"
        : "";
  // 補給即時倍率：生效中全員 +200% = 3 倍速（點餐/製作/出餐都算）。
  const supplyMult = boosts.supply > 0 ? 3 : 1;
  const orderBoost = supplyMult;
  const cookBoost = supplyMult;
  const serveBoost = supplyMult;
  const supplyReady = boosts.cooldown <= 0;
  const useSupply = () => {
    if (!supplyReady || currentFlip) return;
    setSupplyUses((n) => n + 1);
    setTacticEffects((e) => ({ ...e, money: e.money - 50 }));
    setTacticStaminaGain((g) => g + 10);
    setBoosts({ supply: 15, cooldown: 45 });
    setToast("補給！全員體力 +10・速度 +200%");
  };

  return (
    <>
    <OneScreen id="night-market-root" maxWidth="100%" className="relative overflow-hidden bg-[var(--bg)] text-[var(--text)]"
      style={{ backgroundImage: `url(${countyBackground(s.countyId)})`, backgroundSize: "cover", backgroundPosition: "50% 100%" }}>
      {/* fullscreen game stage: scene fills the screen, every control
          floats on top of it like a game HUD / command window.
          Dialogs below are absolute (not fixed) inside this OneScreen so
          they stay above the host's bottom tab bar instead of sliding
          under it. */}
      <OneScreen.Fill
        className="relative min-h-0"
        inert={phase === "dilemma" || phase === "settlement" || !!currentFlip || showOnboarding || showNightTip}
      >
        <div
          onPointerDown={(e) => {
            if (tab !== "stall" || phase !== "serving" || !u.shout || currentFlip || mistapGuard) return;
            e.preventDefault();
            shoutHoldRef.current = true;
            setShoutHolding(true);
            setShoutEnergy(shoutEnergyRef.current + 4);
          }}
          onPointerUp={() => { shoutHoldRef.current = false; setShoutHolding(false); }}
          onPointerCancel={() => { shoutHoldRef.current = false; setShoutHolding(false); }}
          onPointerLeave={() => { shoutHoldRef.current = false; setShoutHolding(false); }}
          onContextMenu={(e) => { if (phase === "serving" && u.shout) e.preventDefault(); }}
          className={`absolute inset-x-0 top-0 z-0 isolate ${tab === "stall" && phase === "serving" && u.shout ? "cursor-pointer touch-none select-none" : ""} ${
          tab === "stall" && phase === "prep"
            ? (prepOpenMobile ? "h-[60%] sm:h-full" : "h-[calc(100%-56px)] sm:h-full")
          : tab === "stall" && phase === "serving"
            ? (u.shout
              ? "h-[calc(100%-116px)] sm:h-full"
              : "h-[calc(100%-52px)] sm:h-full")
          : tab === "stall" && phase === "dilemma" ? "h-[calc(100%-58px)] sm:h-full"
          : tab === "decor" ? "h-[62%] sm:h-full"
          : "h-full"
        }`}>
          <Scene
            stallName={s.stallName}
            level={s.stallLevel}
            reputation={s.reputation}
            showInventory={showStock && tab === "stall" && (phase === "prep" || phase === "serving" || phase === "dilemma")}
            shoutEnergy={shoutEnergy}
            decor={s.decor}
            frontTheme={s.frontTheme}
            decorColors={s.decorColors ?? {}}
            staffMembers={duty.length > 0 ? duty : [{ id: "owner", role: "cook" as const, stamina: staminaOf(data, "owner") }]}
            orderSpeedMult={(() => {
              // 沒人專責點餐時由其他上崗人員遞補：比專責慢（要跑來跑去），
              // 但比完全沒人快。
              const c = duty.find((d) => d.role === "cashier");
              if (c) return 0.72 + staffStatsOf(data, c.id).service / 150;
              const best = Math.max(0, ...duty.map((d) => staffStatsOf(data, d.id).service));
              return duty.length > 0 ? 0.55 + best / 190 : 0.7;
            })()}
            serveSpeedMult={(() => {
              const c = duty.find((d) => d.role === "server");
              if (c) return 0.72 + staffStatsOf(data, c.id).service / 150;
              const best = Math.max(0, ...duty.map((d) => staffStatsOf(data, d.id).service));
              return duty.length > 0 ? 0.55 + best / 190 : 0.7;
            })()}
            shoutBonus={u.staff ? Math.min(0.25, teamSummary(data).frontCharm / 600) : 0}
            menu={ownedMenu.map((m) => ({
              id: m.id, name: m.name,
              price: Math.round(m.price * (1 + (u.pricing ? (pricePcts[m.id] ?? 0) : 0) / 100)),
            }))}
            mode={sceneMode}
            sessionKey={sessionKey}
            focus={u.pricing ? focus : "balanced"}
            pricePct={u.pricing ? avgPricePct : 0}
            prepPortions={prepTotal}
            prepByDish={prepByDish}
            script={script}
            eventId={data.tonight.eventId}
            speed={speed}
            skipSignal={skipSignal}
            shoutSignal={shoutSignal}
            cardSpeedMult={cardSpeedMult}
            orderBoost={orderBoost}
            cookBoost={cookBoost}
            serveBoost={serveBoost}
            onLiveStats={setLiveStats}
            onClock={setClockInfo}
            prepBonus={cardEffects.prepBonus}
            onDilemmaReady={() => {
              if (phaseRef.current !== "serving") return;
              // 教學夜不跳事件卡，直接結算今晚劇本專心賣完 20 份。
              if (u.tutorial) void chooseOption(0);
              else setPhase("dilemma");
            }}
            onDone={onSimDone}
            onLiveRevenue={setLiveRevenue}
            onLiveSold={setLiveSold}
            collectedCards={s.guestCards}
            onNewGuest={(cardId) => {
              if (newGuestToastRef.current) return;
              newGuestToastRef.current = true;
              const card = GUEST_CARDS.find((g) => g.id === cardId);
              setToast(cardId === "mystery"
                ? "神秘客登場！成功買到就收藏暗金卡"
                : `新客人「${card?.name ?? "新面孔"}」登場！成功買到就收藏`);
            }}
            onShoutResult={onShoutResult}
            onShoutServed={onShoutServed}
            onFlipTrigger={queueFlip}
            onSfx={(kind) => { if (kind === "order") sfx.order(); else sfx.soldOut(); }}
            qualityMode={qualityMode}
            paused={tab === "growth"}
            countyId={s.countyId}
          />
          {/* 成長面板開啟：場景凍結當背景並壓暗，焦點在右側面板，
              左側不再是一片空畫面（體力條等標記已在 Scene 隱藏） */}
          {tab === "growth" && (
            <div className="pointer-events-none absolute inset-0 z-[100] bg-[#14101f]/45" aria-hidden="true" />
          )}
        </div>

        {/* top HUD 一體化面板（2026-12-29 使用者要求整合）：
            店名/Lv/營業額/評級/目標/更多＋主選單全收進同一塊，
            不再是散落的 chip；音效帳號等仍收在「更多」裡。 */}
        <div ref={hudCardRef} className="pointer-events-none absolute inset-x-0 top-0 z-[140] flex flex-wrap items-start gap-x-2 gap-y-1.5 px-2 pt-1.5 sm:pt-2 [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_input]:pointer-events-auto [&_summary]:pointer-events-auto">
         <div className="pixel-panel pointer-events-auto relative flex w-[calc(100%-54px)] flex-col bg-[var(--bg-deep)]/92 px-2 py-1 backdrop-blur-[2px] sm:w-[400px] sm:px-2.5 sm:py-2">
          {/* 老闆卡：左照片｜中店名+資訊兩列｜右金額/口碑上下疊。
              直向堆疊（主列＋目標列），所有分頁常駐不被擠掉 */}
          <div className="flex w-full min-w-0 flex-nowrap items-stretch gap-2 overflow-hidden sm:gap-2.5">
            {/* 攤位小卡：頭像（可換已抽員工，預設老闆）＋店名/Lv */}
            <button
              type="button"
              onClick={() => setAvatarOpen(true)}
              aria-label={`攤位小卡，設定頭像，目前是${staffCardOf(data, s.avatarStaffId ?? "owner")?.name ?? "老闆"}`}
              title="點小卡換頭像（已抽到的員工）"
              className="flex min-w-0 flex-1 items-center gap-2 text-left sm:gap-2.5">
              <span
                className="relative block h-[40px] w-[40px] shrink-0 overflow-hidden border-2 border-[#14101f] sm:h-[64px] sm:w-[64px]"
                style={{ borderRadius: 12, background: "radial-gradient(circle at 50% 38%, #f6e7c8 0%, #e8cf9f 58%, #cfa96f 100%)" }}
                aria-hidden="true"
              >
                {/* 頭像框不變、人物裁切放大：臉佔滿框框，身分證大頭照佔比 */}
                <SpriteImg sprite={staffIdleSrc(s.avatarStaffId ?? "owner")}
                  className="absolute"
                  style={{
                    // 等比例裁切置中（E4KAY6 大頭貼被拉長）：員工圖固定
                    // 360×288，只定高度、寬度依原圖寬高比推得，不可另定
                    // 寬度百分比，否則人物縱向拉長。身分證大頭照比例：
                    // 頭頂近框頂、頭佔框高約八成。
                    height: "230%", width: "auto", aspectRatio: "360 / 288",
                    maxWidth: "none",
                    left: "50%", top: "-9%",
                    transform: "translateX(-50%)",
                  }} />
                <span className="absolute bottom-0 right-0 flex h-4 w-4 items-center justify-center bg-[var(--accent)] text-[var(--on-accent)]" style={{ borderTopLeftRadius: 6 }} aria-hidden="true">
                  <Sparkles size={10} />
                </span>
              </span>
              <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 leading-tight sm:gap-1">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className={`min-w-0 flex-1 truncate text-[15px] font-black sm:max-w-[120px] sm:flex-none ${s.nightKing ? "text-[#f0c94e]" : ""}`}>{s.nightKing && <Crown size={14} className="mr-0.5 inline text-[#f0c94e]" aria-hidden="true" />}{s.stallName}</span>
                  <span className="shrink-0 rounded-md bg-[var(--accent)]/20 px-1.5 py-px text-[11px] font-black text-[var(--accent)]">Lv.{s.stallLevel}</span>
                </span>
                <span className="flex min-w-0 items-center gap-1 text-[11px] font-bold text-[var(--dim)] tabular-nums sm:gap-1.5 sm:text-[12px]">
                  <span className="text-[var(--dim)]">{"週日週一週二週三週四週五週六".slice(new Date().getDay() * 2, new Date().getDay() * 2 + 2)}</span>
                  <CrowdIcon hint={data.tonight.demandHint} />
                  <span className="flex min-w-0 flex-1 items-center gap-1" role="img"
                    aria-label={`今晚狀況：${u.tutorial ? "教學夜" : data.tonight.title}`}
                    title="今晚狀況">
                    <Sparkles size={13} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate sm:max-w-[96px] sm:flex-none">{u.tutorial ? "教學夜" : data.tonight.title}</span>
                  </span>
                </span>
              </span>
            </button>
            <span className="flex shrink-0 flex-col justify-center gap-0.5 border-l border-white/10 pl-2 sm:gap-1 sm:pl-2.5">
            <span
              className="flex items-center justify-end gap-1 text-[14px] font-black tabular-nums"
              aria-label={phase === "serving" || phase === "dilemma"
                ? `目前 ${fmt(moneyBase + liveRevenue)} 元，今晚已賺 ${fmt(liveRevenue)} 元`
                : `目前 ${fmt(s.money)} 元`}
            >
              <Coins size={15} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span className="sm:hidden">{fmtCompact(moneyBase + ((phase === "serving" || phase === "dilemma") ? liveRevenue : 0))}</span>
              <span className="hidden sm:inline">{fmt(moneyBase + ((phase === "serving" || phase === "dilemma") ? liveRevenue : 0))}元</span>
              {(phase === "serving" || phase === "dilemma") && liveRevenue > 0 && (
                <span className="text-[11px] font-black text-[var(--mint)]">+<span className="sm:hidden">{fmtCompact(liveRevenue)}</span><span className="hidden sm:inline">{fmt(liveRevenue)}</span></span>
              )}
            </span>
            <button
              type="button"
              onClick={() => goTab("reputation")}
              aria-label={`口碑 ${s.reputation}，${stars} 顆星，查詢口碑歷程`}
              title="查詢口碑歷程"
              className="flex items-center justify-end gap-0.5 text-[13px] tabular-nums"
            >
              <Star size={14} className="fill-[#e3c98f] text-[#e3c98f] min-[520px]:hidden" aria-hidden="true" />
              <span className="hidden items-center gap-0.5 min-[520px]:flex" aria-hidden="true">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} size={12} className={i < stars ? "fill-[#e3c98f] text-[#e3c98f]" : "text-[var(--dim)]"} />
                ))}
              </span>
              <span className="ml-0.5 font-bold">{s.reputation}</span>
              <History size={12} className="hidden text-[var(--dim)] sm:block" aria-hidden="true" />
            </button>
            </span>
          </div>
          {/* 小卡第二列：今晚目標，所有分頁/階段常駐，老闆卡高度內容一致 */}
          {showGoal && (
            <div className="mt-0.5 flex min-h-[20px] w-full items-center border-t border-[var(--wood)]/40 pt-0.5 text-[11px] font-black tabular-nums sm:mt-1.5 sm:min-h-[27px] sm:pt-1.5 sm:text-[12px]">
              <span className="flex min-w-0 flex-1 items-center overflow-hidden">
                <GoalLine night={u.night} goal={goal} compact hud />
              </span>
              {(() => {
                const c = data.catalog.counties.find((x) => x.id === s.countyId);
                if (!c) return null;
                const g = countyGrade(c, s.countyStats[c.id]);
                return (
                  <button type="button" onClick={() => goTab("map")}
                    aria-label={`目前進駐第 ${c.order} 站 ${c.name} ${c.market}${g ? `，評級 ${g}` : ""}，開啟台灣地圖挑戰`}
                    className="pixel-chip ml-1.5 flex shrink-0 items-center gap-1 bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-black">
                    <MapPin size={11} className="text-[var(--accent)]" aria-hidden="true" />
                    {c.name}{g && <span className={g === "S" ? "text-[#f0c94e]" : "text-[var(--accent)]"}>{g}</span>}
                  </button>
                );
              })()}
            </div>
          )}
          {/* 手機版時間條併入老闆卡：營業中第三列，桌面維持場景時間面板 */}
          {(phase === "serving" || phase === "dilemma") && (
            <div className="mt-1 flex w-full items-center gap-2 border-t border-white/10 pt-1 sm:hidden"
              role="img" aria-label={`營業時間 ${clockInfo.label}，${clockInfo.phase}，已接待 ${clockInfo.served}${clockInfo.arrivals ? `/${clockInfo.arrivals}` : ""} 位`}>
              <span className="pixel-title shrink-0 text-[15px] leading-none text-[#f6ecd4] tabular-nums">{clockInfo.label}</span>
              <span className="relative h-2.5 min-w-0 flex-1 overflow-hidden border-2 border-[#2a2733]" aria-hidden="true">
                <span className="absolute inset-y-0 left-0" style={{ width: "33.3%", background: "rgba(227,201,143,.28)" }} />
                <span className="absolute inset-y-0" style={{ left: "33.3%", width: "33.4%", background: "rgba(255,122,89,.38)" }} />
                <span className="absolute inset-y-0" style={{ left: "66.7%", width: "33.3%", background: "rgba(140,130,200,.32)" }} />
                <span className="absolute inset-y-0 left-0" style={{ width: `${clockInfo.progress * 100}%`, background: "linear-gradient(90deg,#e3c98f,#ff7a59,#e56bb1)" }} />
              </span>
              <span className="flex shrink-0 items-center gap-1 text-[12px] font-black tabular-nums">
                <Users size={13} className="text-[#8fb8a4]" aria-hidden="true" />
                {clockInfo.served}{clockInfo.arrivals ? `/${clockInfo.arrivals}` : ""}
              </span>
            </div>
          )}
         </div>
        <div className="ml-auto flex items-center gap-1.5 max-sm:w-full">
          {/* 主選單按鈕：不放「開攤」——右下「調整備料」就能叫出開攤設定；
              其他分頁再點一次或關閉視窗即回攤位。手機第二列，寬螢幕靠右 */}
          <nav className={`flex shrink-0 items-center gap-1.5 max-sm:w-full max-sm:gap-1 ${(phase === "serving" || phase === "dilemma") ? "max-sm:hidden" : ""}`} aria-label="主選單">
            {([
              { id: "growth", label: "成長", icon: TrendingUp },
              { id: "staff", label: "員工", icon: Users },
              { id: "menu", label: "菜單", icon: UtensilsCrossed },
              { id: "decor", label: "佈置", icon: Armchair },
              { id: "map", label: "地圖", icon: MapIcon },
            ] as const).map(({ id, label, icon: Icon }) => {
              const locked = !tabUnlocked(u, id);
              const unlockNight = TAB_UNLOCK_NIGHT[id];
              return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (locked) { setMenuOpen(false); setToast(`「${label}」第 ${unlockNight} 晚解鎖，先完成今晚目標吧`); }
                  else if (tab === id) setTab("stall");
                  else goTab(id);
                }}
                aria-pressed={tab === id}
                title={locked ? `${label}，第 ${unlockNight} 晚解鎖` : label}
                aria-label={locked ? `${label}，第 ${unlockNight} 晚解鎖` : label}
                className={`pixel-btn relative flex h-11 shrink-0 items-center justify-center gap-1 px-2.5 py-0 leading-none font-black max-sm:min-w-0 max-sm:flex-1 max-sm:px-1 sm:px-3 ${
                  locked
                    ? "bg-[var(--surface)]/70 text-[var(--dim)] opacity-70"
                    : tab === id ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)]/95 text-[var(--text)]"
                }`}
              >
                <span className="relative">
                  <Icon size={17} className={`h-[17px] w-[17px] ${locked ? "opacity-50" : ""}`} aria-hidden="true" />
                  {locked && <Lock size={11} className="absolute -right-2 -top-1 text-[var(--dim)]" aria-hidden="true" />}
                </span>
                <span className="text-[11px] font-black leading-none">{label}</span>
                {locked && (
                  <span className="text-[9px] font-black leading-none text-[var(--dim)] max-sm:hidden">
                    第{unlockNight}晚
                  </span>
                )}
              </button>
              );
            })}
          </nav>
          <div className="relative shrink-0 max-sm:absolute max-sm:right-2 max-sm:top-1.5">
            <button
              type="button"
              onClick={() => { setMenuOpen((v) => !v); setConfirmReset(false); }}
              aria-expanded={menuOpen}
              aria-haspopup="true"
              aria-label={menuOpen ? "收合更多功能選單" : `展開更多功能選單（${data.isGuest ? "訪客遊玩中" : `帳號 ${session.username}`}，音樂${musicOn ? "開" : "關"}）`}
              className={`pixel-btn flex h-11 w-11 items-center justify-center ${
                menuOpen ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)]/95 text-[var(--text)]"
              }`}
            >
              <Settings size={19} aria-hidden="true" className={menuOpen ? "rotate-45 transition-transform" : "transition-transform"} />
            </button>
          </div>
          {menuOpen && (
            <section
              aria-label="更多功能"
              className="anim-pop-in pixel-panel pointer-events-auto absolute right-0 top-[calc(100%+6px)] z-[150] max-h-[calc(100dvh-118px)] w-[min(330px,calc(100vw-16px))] overflow-y-auto bg-[var(--bg-deep)]/98 px-3 py-2.5 text-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 font-black">
                    {data.isGuest
                      ? <><Ghost size={18} className="shrink-0 text-[var(--mint)]" /> 訪客遊玩中</>
                      : <><CircleUserRound size={18} className="shrink-0 text-[var(--pink)]" /> <span className="truncate">{session.username}</span></>}
                  </p>
                  <p className="mt-0.5 text-[12px] font-bold leading-snug text-[var(--dim)] tabular-nums">
                    登入狀態：{data.isGuest ? "訪客（進度存在這台裝置）" : "正式帳號"}
                    <span className="block">
                      「{s.stallName}」Lv.{s.stallLevel} {levelInfo?.name}・第 {s.nightCount + 1} 晚
                      {s.streak > 1 ? `・連續 ${s.streak} 天` : ""}
                    </span>
                  </p>
                </div>
                <button type="button" onClick={() => setMenuOpen(false)} aria-label="關閉更多功能選單"
                  className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--surface)]">
                  <X size={17} aria-hidden="true" />
                </button>
              </div>

              {confirmHome ? (
                <div className="mt-2.5">
                  <p className="text-[12px] font-bold leading-snug text-[var(--dim)]">
                    {data.isGuest
                      ? "訪客沒有帳號密碼，回到主畫面後這個攤位就找不回來了。想保留進度，先轉成正式帳號。"
                      : "回到主畫面會登出目前帳號，可切換其他帳號登入；進度都存在伺服器，不會不見。"}
                  </p>
                  <div className="mt-1.5 flex gap-1.5">
                    <button type="button"
                      onClick={async () => {
                        try { await api.logout({ ...auth! }); } catch { /* 已登出也照樣回主畫面 */ }
                        setConfirmHome(false);
                        setMenuOpen(false);
                        setSession(null);
                        resetPrepSettings();
                        setTab("stall");
                        setPhase("prep");
                        setSettlement(null);
                        setScript(null);
                        setSessionKey((k) => k + 1);
                      }}
                      className="pixel-btn flex flex-1 items-center justify-center gap-1.5 bg-[var(--danger)] px-2.5 py-2 font-black text-white">
                      <House size={16} aria-hidden="true" /> 確定回主畫面
                    </button>
                    <button type="button" onClick={() => setConfirmHome(false)}
                      className="pixel-btn flex-1 bg-[var(--surface)] px-2.5 py-2 font-black">
                      取消
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirmHome(true)}
                  aria-label="回到主畫面切換帳號"
                  className="pixel-btn mt-2.5 flex w-full items-center justify-center gap-1.5 bg-[var(--accent)] px-2.5 py-2 font-black text-[var(--on-accent)]">
                  <House size={16} aria-hidden="true" /> 回到主畫面／切換帳號
                </button>
              )}

              <p className="mt-2.5 text-[11px] font-black tracking-widest text-[var(--dim)]">顯示與聲音</p>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                <button type="button" aria-pressed={musicOn}
                  aria-label={musicOn ? "關閉台味背景音樂" : "開啟台味背景音樂"}
                  onClick={() => nightMarketMusic.setEnabled(!musicOn)}
                  className="pixel-btn flex items-center justify-between gap-1 bg-[var(--surface)] px-2.5 py-2 font-black">
                  <span className="flex items-center gap-1.5">
                    {musicOn ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />} 音樂
                  </span>
                  <span className={musicOn ? "text-[var(--mint)]" : "text-[var(--dim)]"}>{musicOn ? "開" : "關"}</span>
                </button>
                <button type="button" aria-pressed={sfxOn}
                  aria-label={sfxOn ? "關閉音效（點餐、售完、翻牌、結算）" : "開啟音效（點餐、售完、翻牌、結算）"}
                  onClick={() => sfx.setEnabled(!sfxOn)}
                  className="pixel-btn flex items-center justify-between gap-1 bg-[var(--surface)] px-2.5 py-2 font-black">
                  <span className="flex items-center gap-1.5">
                    {sfxOn ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />} 音效
                  </span>
                  <span className={sfxOn ? "text-[var(--mint)]" : "text-[var(--dim)]"}>{sfxOn ? "開" : "關"}</span>
                </button>
                <button type="button" aria-pressed={showStock}
                  aria-label={showStock ? "隱藏左側即時存量欄" : "顯示左側即時存量欄"}
                  onClick={toggleStock}
                  className="pixel-btn flex items-center justify-between gap-1 bg-[var(--surface)] px-2.5 py-2 font-black">
                  <span className="flex items-center gap-1.5"><Layers size={16} aria-hidden="true" /> 存量欄</span>
                  <span className={showStock ? "text-[var(--mint)]" : "text-[var(--dim)]"}>{showStock ? "開" : "關"}</span>
                </button>
                <button type="button" aria-pressed={showGoal}
                  aria-label={showGoal ? "隱藏今晚目標列" : "顯示今晚目標列"}
                  onClick={toggleGoal}
                  className="pixel-btn flex items-center justify-between gap-1 bg-[var(--surface)] px-2.5 py-2 font-black">
                  <span className="flex items-center gap-1.5"><Trophy size={16} aria-hidden="true" /> 目標列</span>
                  <span className={showGoal ? "text-[var(--mint)]" : "text-[var(--dim)]"}>{showGoal ? "開" : "關"}</span>
                </button>
                <div className="pixel-chip col-span-2 flex items-center justify-between gap-1 bg-[var(--surface)] px-2.5 py-2 font-black"
                  aria-label={`今日任務完成 ${tasksDoneCount} / ${data.dailyTasks.length}`}>
                  <span className="flex items-center gap-1.5"><CalendarCheck size={16} className="text-[var(--accent)]" aria-hidden="true" /> 今日任務</span>
                  <span className="tabular-nums">{tasksDoneCount}/{data.dailyTasks.length}</span>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-black"><Gauge size={16} aria-hidden="true" /> 營業速度</span>
                <span className="pixel-chip flex overflow-hidden bg-[var(--surface)]" role="group" aria-label="預設營業速度">
                  {speedOptions(s.nightCount).map((v) => (
                    <button key={v} type="button" onClick={() => setSpeed(v)}
                      aria-pressed={speed === v} aria-label={`預設 ${v} 倍速`}
                      className={`px-3 py-1.5 text-[13px] font-black tabular-nums ${speed === v ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)]"}`}>
                      {v}x
                    </button>
                  ))}
                </span>
              </div>

              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-black"><Sparkles size={16} aria-hidden="true" /> 畫質</span>
                <span className="pixel-chip flex overflow-hidden bg-[var(--surface)]" role="group" aria-label="畫質設定">
                  {([["auto", "自動"], ["high", "高"], ["medium", "中"], ["low", "低"]] as const).map(([v, label]) => (
                    <button key={v} type="button" onClick={() => changeQuality(v)}
                      aria-pressed={qualityMode === v} aria-label={`畫質${label}`}
                      className={`px-2.5 py-1.5 text-[13px] font-black ${qualityMode === v ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)]"}`}>
                      {label}
                    </button>
                  ))}
                </span>
              </div>

              <button type="button" aria-pressed={debugMode}
                aria-label={debugMode ? "關閉偵錯模式，隱藏擷取按鈕" : "開啟偵錯模式，顯示擷取按鈕（修 bug 用）"}
                onClick={toggleDebugMode}
                className="pixel-btn mt-2 flex w-full items-center justify-between gap-1 bg-[var(--surface)] px-2.5 py-2 font-black">
                <span className="flex items-center gap-1.5"><Bug size={16} aria-hidden="true" /> 偵錯模式</span>
                <span className={debugMode ? "text-[var(--mint)]" : "text-[var(--dim)]"}>{debugMode ? "開（擷取鈕顯示中）" : "關"}</span>
              </button>
              <button type="button" aria-pressed={showDiag}
                aria-label={showDiag ? "隱藏顯示診斷" : "顯示顯示診斷（人物不見時截圖給開發者）"}
                onClick={() => setShowDiag((v) => !v)}
                className="pixel-btn mt-2 flex w-full items-center justify-between gap-1 bg-[var(--surface)] px-2.5 py-2 font-black">
                <span className="flex items-center gap-1.5"><Gauge size={16} aria-hidden="true" /> 顯示診斷</span>
                <span className={showDiag ? "text-[var(--mint)]" : "text-[var(--dim)]"}>{showDiag ? "開" : "關"}</span>
              </button>
              {showDiag && (
                <pre className="mt-1.5 max-h-44 overflow-auto whitespace-pre-wrap break-all rounded bg-black/40 px-2 py-1.5 text-[10px] leading-snug text-[var(--dim)]">
                  {JSON.stringify(
                    (window as unknown as { __hdDiag?: unknown }).__hdDiag ?? { status: "尚無資料，等一秒再開" },
                    null, 1)}
                </pre>
              )}
              {debugMode && (
              <button type="button" disabled={captureBusy}
                aria-label="擷取畫面回報問題，截圖加診斷一起存起來拿編號"
                onClick={() => void captureForReport()}
                className="pixel-btn mt-2 flex w-full items-center justify-between gap-1 bg-[var(--surface)] px-2.5 py-2 font-black disabled:opacity-50">
                <span className="flex items-center gap-1.5"><Camera size={16} aria-hidden="true" /> 擷取畫面回報</span>
                <span className="text-[12px] text-[var(--dim)]">{captureBusy ? "擷取中…" : "拿編號給白金之星"}</span>
              </button>
              )}

              <p className="mt-2 flex items-start gap-1.5 text-[12px] font-bold leading-snug text-[var(--dim)]">
                <Coins size={15} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span>
                  離線收益：你不在時攤位也會賣，每小時約 {fmt(18 + s.stallLevel * 22 + Math.round(s.reputation * 0.6) + Math.max(0, duty.length - 1) * 30)} 元
                  （上限 16 小時），回來自動入帳。升級攤位、拉口碑、加人手都能提高。
                </span>
              </p>

              <p className="mt-2.5 border-t-2 border-[#211e29]/50 pt-2 text-[11px] font-black tracking-widest text-[var(--dim)]">帳號與紀錄</p>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                <button type="button" onClick={() => goTab("reputation")}
                  className="pixel-btn flex items-center gap-1.5 bg-[var(--surface)] px-2.5 py-2 text-left font-black">
                  <Star size={16} className="fill-[#e3c98f] text-[#e3c98f]" aria-hidden="true" /> 口碑歷程
                </button>
                <button type="button" onClick={() => goTab("account")}
                  className="pixel-btn flex items-center gap-1.5 bg-[var(--surface)] px-2.5 py-2 text-left font-black">
                  <KeyRound size={16} aria-hidden="true" /> {data.isGuest ? "轉正式帳號" : "帳號設定"}
                </button>
                <button type="button"
                  onClick={() => {
                    if (tabUnlocked(u, "growth")) goTab("growth");
                    else { setMenuOpen(false); setToast("客人收藏卡第 5 晚解鎖"); }
                  }}
                  className="pixel-btn flex items-center gap-1.5 bg-[var(--surface)] px-2.5 py-2 text-left font-black">
                  <BookOpen size={16} aria-hidden="true" /> 客人收藏卡
                </button>
                <button type="button" onClick={() => goTab("ranking")}
                  className="pixel-btn flex items-center gap-1.5 bg-[var(--surface)] px-2.5 py-2 text-left font-black">
                  <Medal size={16} aria-hidden="true" /> 排名
                </button>
                <button type="button"
                  onClick={() => {
                    if (tabUnlocked(u, "milestones")) goTab("milestones");
                    else { setMenuOpen(false); setToast("里程碑第 6 晚解鎖"); }
                  }}
                  className="pixel-btn relative flex items-center gap-1.5 bg-[var(--surface)] px-2.5 py-2 text-left font-black">
                  <Trophy size={16} aria-hidden="true" /> 里程碑
                  {claimable > 0 && (
                    <span className="ml-auto border-2 border-[#14101f] bg-[var(--accent)] px-1 text-[11px] font-black text-[var(--on-accent)]" style={{ borderRadius: 5 }}>
                      {claimable} 可領
                    </span>
                  )}
                </button>
                <button type="button" onClick={() => goTab("donate")}
                  aria-label="支持老闆，贊助說明"
                  className="pixel-btn flex items-center gap-1.5 bg-[#4a3a20] px-2.5 py-2 text-left font-black text-[#ffe9a8]">
                  <Heart size={16} aria-hidden="true" /> 支持老闆
                </button>
                <button type="button" onClick={() => goTab("launch")}
                  aria-label="隱私、條款與公開上線準備"
                  className="pixel-btn flex items-center gap-1.5 bg-[var(--surface)] px-2.5 py-2 text-left font-black">
                  <ShieldCheck size={16} className="text-[var(--mint)]" aria-hidden="true" /> 隱私與上線
                </button>
                <button type="button" onClick={() => {
                  setMenuOpen(false);
                  if (phase === "serving" || phase === "dilemma") setToast("營業中先專心顧攤，結算後再看引導");
                  else setShowOnboarding(true);
                }}
                  className="pixel-btn flex items-center gap-1.5 bg-[var(--surface)] px-2.5 py-2 text-left font-black">
                  <Sparkles size={16} className="text-[var(--accent)]" aria-hidden="true" /> 重看新手引導
                </button>
              </div>

              <div className="mt-3 pixel-panel border-[#a85a52] bg-[#3a2a2e] px-2.5 py-2">
                <p className="mb-1.5 text-[11px] font-black tracking-widest text-[#d9a79c]">⚠ 危險區</p>
                {confirmReset ? (
                  <>
                    <p className="text-[13px] font-black leading-snug text-[#d9a79c]" role="alert">
                      確定要重置進度嗎？金錢、菜單、員工、佈置、收藏卡與紀錄都會消失，
                      只保留招牌名稱，回到第 1 晚重新開始，無法復原。
                    </p>
                    <div className="mt-2 flex gap-1.5">
                      <button type="button" disabled={resetProgress.isPending}
                        onClick={() => resetProgress.mutate()}
                        className="pixel-btn min-h-[44px] flex-1 bg-[var(--danger)] px-2 py-2 font-black text-white sm:min-h-0">
                        {resetProgress.isPending ? "重置中…" : "確定重置"}
                      </button>
                      <button type="button" disabled={resetProgress.isPending}
                        onClick={() => setConfirmReset(false)}
                        className="pixel-btn min-h-[44px] flex-1 bg-[var(--surface)] px-2 py-2 font-black sm:min-h-0">
                        取消
                      </button>
                    </div>
                  </>
                ) : (
                  <button type="button"
                    onClick={() => {
                      if (phase === "serving" || phase === "dilemma") {
                        setMenuOpen(false);
                        setToast("營業中不能重置，結算後再來");
                      } else setConfirmReset(true);
                    }}
                    aria-label="重置進度，回到第 1 晚重新開始"
                    className="pixel-btn flex min-h-[44px] w-full items-center gap-1.5 bg-[var(--surface)] px-2.5 py-2 text-left font-black text-[#d9a79c] sm:min-h-0">
                    <RotateCcw size={16} aria-hidden="true" /> 進度重置（回到第 1 晚）
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
        </div>

        {avatarOpen && (
          <div className="absolute inset-0 z-[170] flex items-center justify-center bg-black/55 px-4"
            role="dialog" aria-modal="true" aria-label="設定頭像"
            onClick={() => setAvatarOpen(false)}>
            <div className="anim-pop-in pixel-panel max-h-[86%] w-full max-w-md overflow-y-auto bg-[var(--surface)] px-4 py-4"
              onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="pixel-title text-lg text-[var(--accent)]">設定頭像</h2>
                <button type="button" onClick={() => setAvatarOpen(false)} aria-label="關閉頭像設定"
                  className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--surface-2)]"><X size={19} aria-hidden="true" /></button>
              </div>
              <p className="mt-1 text-[13px] font-bold text-[var(--dim)]">選老闆或已抽到的員工當小卡頭像。</p>
              <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-5">
                {["owner", ...s.staffRoster.map((r) => r.cardId)].map((id) => {
                  const card = staffCardOf(data, id);
                  const selected = (s.avatarStaffId ?? "owner") === id;
                  return (
                    <button key={id} type="button" disabled={setAvatar.isPending}
                      onClick={() => setAvatar.mutate(id)}
                      aria-pressed={selected}
                      aria-label={`頭像換成${card?.name ?? id}${selected ? "（目前）" : ""}`}
                      className={`relative overflow-hidden border-2 px-1 pb-1 pt-1.5 ${selected ? "border-[var(--accent)] bg-[var(--accent)]/15" : "border-[#211e29] bg-[var(--surface-2)]"}`}
                      style={{ borderRadius: 10 }}>
                      <SpriteImg sprite={staffIdleSrc(id)}
                        className="mx-auto h-16" style={{ aspectRatio: "360 / 288" }} />
                      <span className="mt-0.5 block truncate text-center text-[12px] font-black">
                        {id === "owner" ? "老闆" : card?.name ?? id}
                      </span>
                      {selected && (
                        <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center bg-[var(--accent)] text-[var(--on-accent)]" style={{ borderRadius: 999 }} aria-hidden="true">
                          <Check size={13} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {s.staffRoster.length === 0 && (
                <p className="mt-3 text-[13px] font-bold text-[var(--dim)]">還沒抽到員工，先用老闆頭像；抽到員工後就能換。</p>
              )}
            </div>
          </div>
        )}

        {notice.length > 0 && tab === "stall" && phase === "prep" && (
          <div className="absolute inset-0 z-[160] flex items-center justify-center bg-black/45 px-4"
            role="dialog" aria-modal="true" aria-label="每日獎勵與通知"
            onClick={() => setNotice([])}>
            <div className="anim-pop-in pixel-panel w-full max-w-sm bg-[var(--surface)] px-5 py-5 text-center text-sm"
              onClick={(e) => e.stopPropagation()}>
              {notice.map((line) => (
                <p key={line} className="flex items-center justify-center gap-2 py-0.5 text-[15px] font-black">
                  <Sparkles size={17} className="shrink-0 text-[var(--accent)]" /> {line}
                </p>
              ))}
              <button type="button" onClick={() => setNotice([])} autoFocus
                className="pixel-btn mt-4 bg-[var(--accent)] px-8 py-2.5 text-[15px] font-black text-[var(--on-accent)]">
                知道了
              </button>
            </div>
          </div>
        )}

        {/* command window: tonight's settings live inside the scene */}
        {tab === "stall" && phase === "prep" && (
          <div className={`anim-pop-in pixel-panel absolute inset-x-0 bottom-0 z-[135] flex flex-col bg-[var(--bg-deep)]/97 px-2.5 pb-2 pt-1.5 sm:inset-x-auto sm:right-3 sm:z-[145] sm:block sm:px-3.5 sm:pb-0 sm:pt-0 ${
            prepCollapsed
              ? "sm:top-auto sm:bottom-3 sm:w-[min(520px,calc(100%-24px))]"
              : "sm:top-2 sm:bottom-2 sm:overflow-y-auto sm:w-[400px] lg:w-[520px] xl:w-[560px]"
          } ${prepOpenMobile ? "h-[38%] sm:h-auto" : ""}`}>
            {!prepCollapsed && (
              <div className="sticky top-0 z-20 -mx-3.5 mb-2 hidden items-center justify-between border-b border-white/5 bg-[var(--bg-deep)] px-3.5 pb-2 pt-3 sm:flex">
                <h2 className="pixel-title flex items-center gap-1.5 text-lg text-[var(--accent)]">
                  <Moon size={18} aria-hidden="true" /> 開攤營業設定
                </h2>
                <button type="button" onClick={() => setPrepCollapsed(true)}
                  aria-label="收合開攤營業設定，露出主選單"
                  className="pixel-btn flex min-h-[44px] shrink-0 items-center gap-0.5 bg-[var(--surface)] px-3 py-1.5 text-[13px] font-black">
                  <ChevronDown size={15} aria-hidden="true" /> 收合
                </button>
              </div>
            )}
            {/* 第 1 晚指引泡泡：小朋友不用猜下一步，箭頭指著開攤鈕 */}
            {u.tutorial && prepCollapsed && (
              <div className="anim-bob pointer-events-none absolute -top-14 right-2 z-20 sm:right-3" role="status">
                <p className="pixel-chip bg-[var(--accent)] px-3 py-2 text-[15px] font-black text-[var(--on-accent)]">
                  點紅色的「開攤」，客人就來了！
                </p>
                <p className="mr-8 text-right text-xl leading-none text-[var(--accent)]" aria-hidden="true">▼</p>
              </div>
            )}
            {/* 摘要列：手機常駐（場景為主）；桌面只在收合時出現，
                留備料摘要、調整與開攤，主選單同時露出 */}
            <div className={`shrink-0 ${prepCollapsed ? "sm:pt-2" : "sm:hidden"}`}>
              {(prepWarning || error) && (
                <p className="pb-1 text-[12px] font-black leading-tight text-[#d9a79c]" role="alert">
                  {error || prepWarning}
                </p>
              )}
              <div className="flex items-center gap-1.5 pb-1.5">
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="flex items-center gap-1 truncate text-[11px] font-bold tabular-nums text-[var(--dim)]">
                    備料 {prepTotal} 份・<Coins size={12} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />約 {fmt(prepCostTotal)} 元
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (prepCollapsed) { setPrepCollapsed(false); if (window.innerWidth < 640) setPrepExpanded(true); }
                    else setPrepExpanded((v) => !v);
                  }}
                  aria-expanded={prepCollapsed ? false : prepOpenMobile}
                  aria-label={prepOpenMobile ? "收合備料面板" : "展開備料面板調整份數與定價"}
                  className="pixel-btn flex min-h-[48px] shrink-0 items-center gap-0.5 bg-[var(--surface)] px-3 py-2 text-[14px] font-black"
                >
                  {prepOpenMobile
                    ? <><ChevronDown size={15} aria-hidden="true" /> 收合</>
                    : <><ChevronUp size={15} aria-hidden="true" /> 調整備料</>}
                </button>
                <button
                  type="button"
                  disabled={prepStartBlocked}
                  onClick={startNight}
                  aria-label="開攤營業"
                  className={`pixel-btn flex min-h-[52px] shrink-0 items-center gap-1 ui-cta px-4 py-2 text-[16px] font-black text-white disabled:opacity-40 ${u.tutorial ? "anim-tactic-ready" : ""}`}
                >
                  <Play size={16} className="fill-white" aria-hidden="true" /> 開攤
                </button>
              </div>
            </div>
            <div className={prepCollapsed
              ? (prepOpenMobile ? "min-h-0 flex-1 overflow-y-auto pb-1 sm:hidden" : "hidden")
              : (prepOpenMobile
                ? "min-h-0 flex-1 overflow-y-auto pb-1 sm:contents"
                : "hidden sm:contents")}>
            <PrepPanel
              data={data}
              ownedMenu={ownedMenu}
              prepByDish={prepByDish} setPrepByDish={setPrepByDish}
              prepTotal={prepTotal}
              pricePcts={pricePcts} setPricePcts={setPricePcts}
              focus={focus} setFocus={setFocus}
              prepCost={prepCostTotal}
              money={s.money}
              fixedCost={(data.tonight.forecast.rentEstimate || levelInfo?.rent || 0) + (u.staff ? teamSummary(data).wages : 0)}
              startBlocked={noDuty ? prepWarning : ""}
              error={error}
              onStart={startNight}
              unlockNote={unlockNote}
              onDismissUnlockNote={() => {
                if (session) markFlag(`night-market-unlock-${session.accountId}-${u.night}`);
                setGuideTick((n) => n + 1);
              }}
              pricingUnlocked={u.pricing}
              tutorial={u.tutorial}
            />
            </div>
          </div>
        )}

        {/* 營業底部功能列：固定格線、不可左右滑動（touch-none + overflow-hidden），
            補給一顆按鈕常駐，文字只留數字與短標籤 */}
        {tab === "stall" && phase === "serving" && (
          <div className="pixel-panel absolute inset-x-0 bottom-0 z-[135] touch-none overflow-hidden bg-[var(--bg-deep)]/96 px-2 pb-2 pt-1.5 sm:inset-x-auto sm:bottom-3 sm:left-1/2 sm:w-[min(580px,calc(100%-24px))] sm:-translate-x-1/2 sm:px-3 sm:pb-2.5 sm:pt-2">
            {/* 第 1 晚營業提示：講明不用按任何東西＋賣出進度，
                小朋友不用乾等猜下一步；太慢可按下方 2x */}
            {u.tutorial && (
              <div className="mb-1.5" role="status" aria-label={`客人買東西中，已賣出 ${liveSold} 份，目標 12 份`}>
                <p className="text-center text-[15px] font-black leading-tight">
                  客人來了！不用按，看他們買東西就好
                  <span className="ml-1.5 tabular-nums text-[var(--accent)]">賣出 {Math.min(liveSold, 12)}/12 份</span>
                </p>
                <span className="mt-1 block h-2.5 overflow-hidden border border-[#211e29] bg-black/30" style={{ borderRadius: 3 }} aria-hidden="true">
                  <span className="block h-full bg-[var(--mint)] transition-[width] duration-300"
                    style={{ width: `${Math.min(100, (liveSold / 12) * 100)}%` }} />
                </span>
                <p className="mt-0.5 text-center text-[12px] font-bold text-[var(--dim)]">覺得太慢？按下面的 2x 就會變快</p>
              </div>
            )}
            {/* 叫賣即時回饋：每一波喊到/沒喊到與原因、招來的人買到，
                都在按鈕正上方明示，不用猜叫賣有沒有用（2027-01-02） */}
            {u.shout && shoutFeedback && (
              <p className={`anim-pop-in mb-1.5 flex items-center justify-center gap-1.5 text-center text-[13px] font-black leading-tight ${
                shoutFeedback.good ? "text-[var(--mint)]" : "text-[var(--accent)]"}`}
                role="status" aria-live="polite">
                <Megaphone size={15} aria-hidden="true" className="shrink-0" />
                {shoutFeedback.text}
              </p>
            )}
            {/* 拇指區（手機）：叫賣按住蓄力 + 補給，兩顆大鈕落在拇指自然範圍；
                桌面維持補給整列、叫賣點畫面 */}
            <div className="flex items-stretch gap-2">
            {u.shout && (
              <button type="button"
                aria-label="叫賣：按住蓄力，維持 90% 以上把路人喊成客人"
                onPointerDown={(e) => {
                  e.preventDefault();
                  shoutHoldRef.current = true;
                  setShoutHolding(true);
                  setShoutEnergy(shoutEnergyRef.current + 4);
                }}
                onPointerUp={() => { shoutHoldRef.current = false; setShoutHolding(false); }}
                onPointerCancel={() => { shoutHoldRef.current = false; setShoutHolding(false); }}
                onPointerLeave={() => { shoutHoldRef.current = false; setShoutHolding(false); }}
                onContextMenu={(e) => e.preventDefault()}
                className={`pixel-btn relative order-2 min-h-[64px] min-w-0 flex-1 touch-none select-none px-2 py-1.5 font-black leading-tight sm:min-h-[60px] sm:px-3 ${
                  shoutEnergy >= 90 ? "anim-tactic-ready ui-cta"
                  : shoutHolding ? "bg-[var(--surface-2)]"
                  : "bg-[var(--surface)]"}`}>
                <span className="flex items-center justify-center gap-1.5 whitespace-nowrap sm:gap-2">
                  <Megaphone size={20} className="shrink-0" aria-hidden="true" />
                  <span className="text-[15px]">按住叫賣</span>
                  <span className="text-[11px] tabular-nums opacity-85">{Math.round(shoutEnergy)}%</span>
                </span>
                <span className="mt-1.5 block h-2 overflow-hidden border border-[#211e29] bg-black/25" style={{ borderRadius: 3 }} aria-hidden="true">
                  <span className={`block h-full ${shoutEnergy >= 90 ? "bg-white" : "bg-[var(--accent)]"}`}
                    style={{ width: `${Math.min(100, shoutEnergy)}%` }} />
                </span>
              </button>
            )}
            {u.shout && (
              <button type="button" disabled={!supplyReady || !!currentFlip}
                aria-label={boosts.supply > 0
                  ? `補給生效中：全員速度 +200%，剩 ${Math.ceil(boosts.supply)} 秒，冷卻 ${Math.ceil(boosts.cooldown)} 秒後可再用`
                  : supplyReady
                    ? "補給：點一下全員體力 +10、全員速度 +200% 15 秒，花 50 元，冷卻 45 秒"
                    : `補給冷卻中，${Math.ceil(boosts.cooldown)} 秒後可再用`}
                title="補給：全員體力 +10・速度 +200% 15 秒・花 50 元・冷卻 45 秒"
                onClick={useSupply}
                className={`pixel-btn relative order-1 min-h-[64px] min-w-0 flex-1 px-2 py-1.5 font-black leading-tight sm:min-h-[60px] sm:px-3 ${
                  boosts.supply > 0 ? "bg-[var(--mint)] text-[#1d2b24]"
                  : supplyReady ? "anim-tactic-ready bg-[var(--accent)] text-[var(--on-accent)]"
                  : "bg-[var(--surface)] text-[var(--dim)]"}`}>
                {/* 補給內容簡化（2026-12-29）：只留名稱＋花費/狀態，
                    效果說明在 aria-label 與教學 */}
                <span className="flex items-center justify-center gap-1.5 whitespace-nowrap sm:gap-2">
                  <Package size={20} className="shrink-0" aria-hidden="true" />
                  <span className="text-[16px]">補給</span>
                  {boosts.supply > 0 ? (
                    <span className="text-[13px] tabular-nums sm:text-[14px]">加速中 {Math.ceil(boosts.supply)}s</span>
                  ) : !supplyReady ? (
                    <span className="text-[13px] tabular-nums sm:text-[14px]">冷卻 {Math.ceil(boosts.cooldown)}s</span>
                  ) : (
                    <span className="flex items-center gap-0.5 text-[13px] tabular-nums opacity-85">
                      <Coins size={13} aria-hidden="true" />50
                    </span>
                  )}
                </span>
                {(boosts.supply > 0 || !supplyReady) && (
                  <span className="mt-1.5 block h-2 overflow-hidden border border-[#211e29] bg-black/25" style={{ borderRadius: 3 }} aria-hidden="true">
                    <span className={`block h-full transition-[width] duration-200 ${boosts.supply > 0 ? "bg-[#1d2b24]" : "bg-[var(--accent)]"}`}
                      style={{ width: `${Math.round((boosts.supply > 0 ? boosts.supply / 15 : 1 - boosts.cooldown / 45) * 100)}%` }} />
                  </span>
                )}
              </button>
            )}
            </div>
            <div className="mt-1.5 flex flex-nowrap items-center gap-1.5 overflow-hidden">
              <span className="flex shrink-0 items-center gap-1.5 text-[11px] font-black tabular-nums text-[var(--dim)]"
                role="img" aria-label={`叫賣連續成功熱度 ${combo}/3，已招來 ${shoutSuccess} 位客人，其中 ${shoutBought} 位已買到`}>
                <Flame size={14} className={combo > 0 ? "text-[#e08a6a]" : undefined} aria-hidden="true" />
                {combo}/3
                <Users size={13} aria-hidden="true" />
                招來 {shoutSuccess}・買到 {shoutBought}
              </span>
              <div className="pixel-chip ml-auto flex shrink-0 overflow-hidden bg-[var(--surface)]" role="group" aria-label="營業速度">
                {speedOptions(s.nightCount).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setSpeed(v)}
                    aria-pressed={speed === v}
                    aria-label={`${v} 倍速`}
                    className={`min-h-[44px] px-2.5 py-2 text-[13px] font-black tabular-nums sm:min-h-0 sm:px-3 sm:py-1.5 sm:text-sm ${
                      speed === v ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)]"
                    }`}
                  >
                    {v}x
                  </button>
                ))}
              </div>
              {!script ? (
                <button
                  type="button"
                  disabled={playNight.isPending}
                  onClick={cancelNight}
                  aria-label="取消開攤，回去調整備料"
                  title="取消開攤"
                  className="pixel-btn flex min-h-[44px] shrink-0 items-center bg-[var(--surface)] px-2.5 py-2 disabled:opacity-40 sm:min-h-0 sm:py-1.5"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              ) : skipUnlocked(s.nightCount) ? (
                <button
                  type="button"
                  onClick={() => {
                    // 跳過會放棄剩下的叫賣/翻牌機會，按兩次才執行
                    if (!confirmSkip) {
                      setConfirmSkip(true);
                      setTimeout(() => setConfirmSkip(false), 3500);
                      return;
                    }
                    setConfirmSkip(false);
                    setSkipSignal((n) => n + 1);
                  }}
                  aria-label={confirmSkip ? "確定跳到結算（放棄剩下的叫賣與翻牌）" : "跳到結算"}
                  title={confirmSkip ? "再按一次確定跳過" : "跳到結算"}
                  className={`pixel-btn flex min-h-[44px] shrink-0 items-center gap-0.5 px-2.5 py-2 text-sm font-black sm:min-h-0 sm:py-1.5 ${
                    confirmSkip ? "bg-[var(--danger)] text-white" : "bg-[var(--surface)]"
                  }`}
                >
                  <FastForward size={16} aria-hidden="true" />
                  {confirmSkip && <span aria-hidden="true">?</span>}
                </button>
              ) : null}
            </div>
          </div>
        )}

        {tab === "growth" && tabUnlocked(u, "growth") && (
          <div className="pixel-panel absolute inset-x-0 bottom-0 top-[calc(var(--hud-bottom,148px)+8px)] z-[145] overflow-y-auto bg-[var(--bg)] px-3 pb-6 sm:inset-x-auto sm:bottom-2 sm:right-3 sm:top-2 sm:w-[460px]">
            <div className="sticky top-0 z-20 -mx-3 mb-3 flex items-center justify-between border-b border-white/5 bg-[var(--bg)] px-3 pb-2 pt-3">
              <h2 className="pixel-title flex items-center gap-2 text-xl text-[var(--accent)]">
                <TrendingUp size={20} aria-hidden="true" /> 攤位成長
              </h2>
              <button type="button" onClick={() => setTab("stall")} aria-label="關閉成長面板" className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--surface)]">
                <X size={20} />
              </button>
            </div>
            <GrowthPanel
              data={data}
              auth={auth!}
              today={today}
              buying={buy.isPending}
              onBuy={(kind, id) => buy.mutate({ kind, id })}
              expandUnlocked={u.milestones}
              onRenamed={invalidate}
              setToast={setToast}
            />
          </div>
        )}

        {tab === "staff" && tabUnlocked(u, "staff") && (
          <div className="anim-pop-in pixel-panel absolute inset-x-0 bottom-0 top-[calc(var(--hud-bottom,148px)+8px)] z-[145] overflow-y-auto bg-[var(--bg)]/98 px-3 pb-6 sm:inset-x-auto sm:bottom-2 sm:right-3 sm:top-2 sm:w-[460px]">
            <div className="sticky top-0 z-20 -mx-3 mb-3 flex items-center justify-between border-b border-white/5 bg-[var(--bg)] px-3 pb-2 pt-3">
              <h2 className="pixel-title flex items-center gap-2 text-xl text-[var(--accent)]">
                <Users size={20} aria-hidden="true" /> 員工
              </h2>
              <button type="button" onClick={() => setTab("stall")} aria-label="關閉員工面板" className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--surface)]">
                <X size={20} />
              </button>
            </div>
            <StaffPanel
              data={data}
              auth={auth!}
              onChanged={invalidate}
              setToast={setToast}
            />
          </div>
        )}

        {tab === "menu" && tabUnlocked(u, "menu") && (
          <div className="anim-pop-in pixel-panel absolute inset-x-0 bottom-0 top-[calc(var(--hud-bottom,148px)+8px)] z-[145] overflow-y-auto bg-[var(--bg)]/98 px-3 pb-6 sm:inset-x-auto sm:bottom-2 sm:right-3 sm:top-2 sm:w-[460px]">
            <div className="sticky top-0 z-20 -mx-3 mb-3 flex items-center justify-between border-b border-white/5 bg-[var(--bg)] px-3 pb-2 pt-3">
              <h2 className="pixel-title flex items-center gap-2 text-xl text-[var(--accent)]">
                <UtensilsCrossed size={20} aria-hidden="true" /> 菜單研發
              </h2>
              <button type="button" onClick={() => setTab("stall")} aria-label="關閉菜單面板" className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--surface)]">
                <X size={20} />
              </button>
            </div>
            <MenuPanel
              data={data}
              buying={buy.isPending}
              onBuy={(id) => buy.mutate({ kind: "menu", id })}
            />
          </div>
        )}

        {tab === "decor" && tabUnlocked(u, "decor") && (
          <div className="anim-pop-in pixel-panel absolute inset-x-0 bottom-0 top-[57%] z-[145] overflow-y-auto bg-[var(--bg)]/98 px-3 pb-6 sm:inset-x-auto sm:bottom-2 sm:right-3 sm:top-2 sm:w-[460px]">
            <div className="sticky top-0 z-20 -mx-3 mb-3 flex items-center justify-between border-b border-white/5 bg-[var(--bg)] px-3 pb-2 pt-3">
              <h2 className="pixel-title flex items-center gap-2 text-xl text-[var(--accent)]">
                <Armchair size={20} aria-hidden="true" /> 攤位佈置
              </h2>
              <button type="button" onClick={() => setTab("stall")} aria-label="關閉佈置面板" className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--surface)]">
                <X size={20} />
              </button>
            </div>
            <DecorPanel
              data={data}
              buying={buy.isPending}
              onBuy={(id) => buy.mutate({ kind: "decor", id })}
              onBuyTheme={(id, decorId) => buy.mutate({ kind: "frontTheme", id, decorId })}
              onOpenDonate={() => goTab("donate")}
            />
          </div>
        )}

        {tab === "milestones" && tabUnlocked(u, "milestones") && (
          <div className="anim-pop-in pixel-panel absolute inset-x-0 bottom-0 top-[calc(var(--hud-bottom,148px)+8px)] z-[145] overflow-y-auto bg-[var(--bg)]/98 px-3 pb-6 sm:inset-x-auto sm:bottom-2 sm:right-3 sm:top-2 sm:w-[460px]">
            <div className="sticky top-0 z-20 -mx-3 mb-3 flex items-center justify-between border-b border-white/5 bg-[var(--bg)] px-3 pb-2 pt-3">
              <h2 className="pixel-title text-xl text-[var(--accent)]">里程碑</h2>
              <button type="button" onClick={() => setTab("stall")} aria-label="關閉里程碑面板" className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--surface)]">
                <X size={20} />
              </button>
            </div>
            <MilestonesPanel
              data={data}
              auth={auth!}
              claiming={claim.isPending}
              onClaim={(id) => claim.mutate(id)}
              onReset={afterReset}
            />
          </div>
        )}
        {tab === "map" && (
          <div className="anim-pop-in pixel-panel absolute inset-x-0 bottom-0 top-[calc(var(--hud-bottom,148px)+8px)] z-[145] overflow-y-auto bg-[var(--bg)]/98 px-3 pb-6 sm:inset-x-auto sm:bottom-2 sm:right-3 sm:top-2 sm:w-[460px]">
            <div className="sticky top-0 z-20 -mx-3 mb-3 flex items-center justify-between border-b border-white/5 bg-[var(--bg)] px-3 pb-2 pt-3">
              <h2 className="pixel-title flex items-center gap-2 text-xl text-[var(--accent)]">
                <MapIcon size={20} aria-hidden="true" /> 台灣夜市地圖挑戰
              </h2>
              <button type="button" onClick={() => setTab("stall")} aria-label="關閉地圖面板" className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--surface)]">
                <X size={20} />
              </button>
            </div>
            <CountyMapPanel
              data={data}
              switching={switchCounty.isPending}
              onSwitch={(id) => switchCounty.mutate(id)}
            />
          </div>
        )}
        {tab === "ranking" && (
          <div className="anim-pop-in pixel-panel absolute inset-x-0 bottom-0 top-[calc(var(--hud-bottom,148px)+8px)] z-[145] overflow-y-auto bg-[var(--bg)]/98 px-3 pb-6 sm:inset-x-auto sm:bottom-2 sm:right-3 sm:top-2 sm:w-[460px]">
            <div className="sticky top-0 z-20 -mx-3 mb-3 flex items-center justify-between border-b border-white/5 bg-[var(--bg)] px-3 pb-2 pt-3">
              <h2 className="pixel-title flex items-center gap-2 text-xl text-[var(--accent)]">
                <Medal size={20} aria-hidden="true" /> 排名
              </h2>
              <button type="button" onClick={() => setTab("stall")} aria-label="關閉排名面板" className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--surface)]">
                <X size={20} />
              </button>
            </div>
            <RankingPanel
              auth={auth!}
              today={today}
              isGuest={data.isGuest}
              levelName={levelInfo?.name ?? ""}
              cardsTotal={GUEST_CARDS.length}
              state={{
                stallName: s.stallName,
                nightCount: s.nightCount,
                reputation: s.reputation,
                totalCustomers: s.totalCustomers,
                totalProfit: s.totalProfit,
                bestProfit: s.bestProfit,
                bestProfitStreak: s.bestProfitStreak,
                totalTips: s.totalTips,
                streak: s.streak,
                stallLevel: s.stallLevel,
                menuCount: s.menu.length,
                staffCount: s.staffRoster.length,
                cardsCollected: Object.values(s.guestCards as Record<string, number>).filter((n) => n > 0).length,
                regulars: Object.values(s.guestCards as Record<string, number>).filter((n) => n >= 5).length,
              }}
              onConvert={() => goTab("account")}
              setToast={setToast}
              season={data.season}
              onSeasonChanged={invalidate}
            />
          </div>
        )}
        {tab === "account" && (
          <div className="anim-pop-in pixel-panel absolute inset-x-0 bottom-0 top-[calc(var(--hud-bottom,148px)+8px)] z-[145] overflow-y-auto bg-[var(--bg)]/98 px-3 pb-6 sm:inset-x-auto sm:bottom-2 sm:right-3 sm:top-2 sm:w-[460px]">
            <div className="sticky top-0 z-20 -mx-3 mb-3 flex items-center justify-between border-b border-white/5 bg-[var(--bg)] px-3 pb-2 pt-3">
              <h2 className="pixel-title text-xl text-[var(--accent)]">帳號設定</h2>
              <button type="button" onClick={() => setTab("stall")} aria-label="關閉帳號設定" className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--surface)]">
                <X size={20} />
              </button>
            </div>
            <AccountPanel
              key={s.stallName}
              data={data}
              auth={auth!}
              username={session.username}
              isGuest={data.isGuest}
              onConverted={(username) => {
                setSession({ ...session, username, guest: false });
                invalidate();
              }}
              onRenamed={invalidate}
              setToast={setToast}
              onPasswordChanged={(token) => setSession({ ...session, token })}
              onDeleted={() => {
                setSession(null);
                resetPrepSettings();
                setTab("stall");
                setPhase("prep");
                setSettlement(null);
                setScript(null);
                setSessionKey((k) => k + 1);
              }}
              onLogout={() => {
                setSession(null);
                resetPrepSettings();
                setTab("stall");
                setPhase("prep");
                setSettlement(null);
                setScript(null);
                setSessionKey((k) => k + 1);
              }}
            />
          </div>
        )}
        {tab === "reputation" && (
          <div className="anim-pop-in pixel-panel absolute inset-x-0 bottom-0 top-[calc(var(--hud-bottom,148px)+8px)] z-[145] overflow-y-auto bg-[var(--bg)]/98 px-3 pb-6 sm:inset-x-auto sm:bottom-2 sm:right-3 sm:top-2 sm:w-[460px]">
            <div className="sticky top-0 z-20 -mx-3 mb-3 flex items-center justify-between border-b border-white/5 bg-[var(--bg)] px-3 pb-2 pt-3">
              <h2 className="pixel-title flex items-center gap-2 text-xl text-[var(--accent)]">
                <Star size={20} className="fill-[#e3c98f] text-[#e3c98f]" aria-hidden="true" /> 口碑歷程
              </h2>
              <button type="button" onClick={() => setTab("stall")} aria-label="關閉口碑歷程" className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--surface)]">
                <X size={20} />
              </button>
            </div>
            <ReputationPanel data={data} />
          </div>
        )}
        {tab === "donate" && (
          <div className="anim-pop-in pixel-panel absolute inset-x-0 bottom-0 top-[calc(var(--hud-bottom,148px)+8px)] z-[145] overflow-y-auto bg-[var(--bg)]/98 px-3 pb-6 sm:inset-x-auto sm:bottom-2 sm:right-3 sm:top-2 sm:w-[460px]">
            <div className="sticky top-0 z-20 -mx-3 mb-3 flex items-center justify-between border-b border-white/5 bg-[var(--bg)] px-3 pb-2 pt-3">
              <h2 className="pixel-title flex items-center gap-2 text-xl text-[#ffe9a8]">
                <Heart size={20} aria-hidden="true" /> 支持老闆
              </h2>
              <button type="button" onClick={() => setTab("stall")} aria-label="關閉支持老闆面板" className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--surface)]">
                <X size={20} />
              </button>
            </div>
            <DonatePanel setToast={setToast} />
          </div>
        )}
        {tab === "launch" && (
          <div className="anim-pop-in pixel-panel absolute inset-x-0 bottom-0 top-[calc(var(--hud-bottom,148px)+8px)] z-[145] overflow-y-auto bg-[var(--bg)]/98 px-3 pb-6 sm:inset-x-auto sm:bottom-2 sm:right-3 sm:top-2 sm:w-[460px]">
            <div className="sticky top-0 z-20 -mx-3 mb-3 flex items-center justify-between border-b border-white/5 bg-[var(--bg)] px-3 pb-2 pt-3">
              <h2 className="pixel-title flex items-center gap-2 text-xl text-[var(--mint)]">
                <ShieldCheck size={20} aria-hidden="true" /> 隱私與上線
              </h2>
              <button type="button" onClick={() => setTab("stall")} aria-label="關閉隱私與上線面板" className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--surface)]">
                <X size={20} />
              </button>
            </div>
            <LaunchPanel setToast={setToast} />
          </div>
        )}
      </OneScreen.Fill>


      {/* event cards: pick one of three; each trades off 人流 / 出餐速度 / 評價 */}
      {phase === "dilemma" && (
        <div className="absolute inset-0 z-[200] flex flex-col overflow-y-auto bg-[#1c1a23]/70 p-2 sm:p-3" role="dialog" aria-modal="true" aria-label="今晚事件卡牌">
          <div className="anim-pop-in mx-auto mt-auto w-full max-w-2xl px-1 py-2 sm:my-auto">
            <div className="text-center">
              <p className="pixel-chip inline-flex items-center gap-1.5 bg-[var(--accent)] px-2.5 py-1 text-[13px] font-black text-[var(--on-accent)]">
                <Zap size={15} /> 隨機事件！
              </p>
              <h2 className="pixel-title mt-2 text-[22px] text-[var(--accent)] sm:mt-2.5 sm:text-3xl">{data.tonight.title}</h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-[var(--text)] sm:text-base">
                {data.tonight.dilemma.prompt}
              </p>
              <p className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[12px] font-black tabular-nums"
                role="img"
                aria-label={`今晚狀況：備料 ${prepTotal} 份，資金 ${fmt(moneyBase + liveRevenue)} 元，口碑 ${s.reputation}，排隊 ${liveStats.queue} 人，${data.tonight.demandHint}`}>
                <span className="pixel-chip flex items-center gap-1 bg-[var(--surface)] px-2 py-1" title="今晚備料">
                  <Package size={13} className="text-[var(--mint)]" aria-hidden="true" />{prepTotal} 份
                </span>
                <span className="pixel-chip flex items-center gap-1 bg-[var(--surface)] px-2 py-1" title="目前資金">
                  <Coins size={13} className="text-[var(--accent)]" aria-hidden="true" />{fmt(moneyBase + liveRevenue)}
                </span>
                <span className="pixel-chip flex items-center gap-1 bg-[var(--surface)] px-2 py-1" title="口碑">
                  <Star size={13} className="fill-[#e3c98f] text-[#e3c98f]" aria-hidden="true" />{s.reputation}
                </span>
                <span className="pixel-chip flex items-center gap-1 bg-[var(--surface)] px-2 py-1" title="目前排隊">
                  <Users size={13} className="text-[#7fb3c8]" aria-hidden="true" />{liveStats.queue}
                </span>
                <span className="pixel-chip flex items-center bg-[var(--surface)] px-2 py-1"><CrowdIcon hint={data.tonight.demandHint} /></span>
              </p>
            </div>
            <div className="mt-3 grid grid-cols-1 items-stretch gap-2 sm:mt-4 sm:grid-cols-3 sm:gap-4" role="group" aria-label="事件卡牌三選一">
              {data.tonight.dilemma.options.map((opt, i) => (
                <EventCard
                  key={opt.label}
                  opt={opt}
                  art={EVENT_ART[`${data.tonight.eventId}-${i}`]}
                  tilt={[-2.5, 0, 2.5][i] ?? 0}
                  disabled={playNight.isPending || mistapGuard}
                  onPick={() => chooseOption(i as 0 | 1 | 2)}
                />
              ))}
            </div>
            <div className="mt-3 text-center">
              <button
                type="button"
                disabled={playNight.isPending || mistapGuard}
                onClick={cancelNight}
                className="pixel-btn bg-[var(--surface)] px-5 py-2.5 text-sm font-black disabled:opacity-40"
              >
                回去調整備料
              </button>
              {playNight.isPending && (
                <p className="mt-2 text-sm font-black text-[var(--accent)]" role="status">結算中，請稍候…</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 翻牌：達成條件觸發，三張全翻開讓玩家自選一張 */}
      {phase === "serving" && currentFlip && (
        <div className="absolute inset-0 z-[205] overflow-y-auto bg-[#1c1a23]/88" role="dialog" aria-modal="true" aria-label="翻牌時刻">
          {/* 手機底部預留補給/叫賣操作列高度（128px）：卡片與效果
              chips 永遠排在操作列上方，不重疊、不截斷 */}
          <div className="anim-pop-in mx-auto flex min-h-full w-full max-w-xl flex-col justify-center px-2 py-3 pb-[140px] sm:px-3 sm:pb-3">
            <div className="text-center">
              <p className="pixel-chip inline-flex items-center gap-1.5 bg-[var(--accent)] px-2.5 py-1 text-[13px] font-black text-[var(--on-accent)]">
                <Layers size={15} /> 翻牌時刻！
              </p>
              <h2 className="pixel-title mt-2 text-[22px] leading-tight text-[var(--accent)] sm:mt-2.5 sm:text-3xl">{currentFlip.reason}</h2>
            </div>
            <div className="mt-3 grid grid-cols-3 items-stretch gap-2 px-1 sm:mt-4 sm:gap-4" role="group" aria-label="三張牌全開，選一張">
              {currentFlip.cards.map((card, i) => (
                <FlipCardView
                  key={card.id}
                  card={card}
                  selected={currentFlip.picked === i}
                  dimmed={currentFlip.picked !== null && currentFlip.picked !== i}
                  guard={mistapGuard}
                  delay={i * 150}
                  onPick={() => pickFlipCard(i)}
                />
              ))}
            </div>
            {/* 選牌後自動回到營業，不需二次確認 */}
          </div>
        </div>
      )}

      {/* settlement popup card */}
      {phase === "settlement" && settlement && (
        <div className="absolute inset-0 z-[200] flex items-end justify-center bg-[#1c1a23]/70 p-2 sm:items-center sm:p-3" role="dialog" aria-modal="true" aria-label="今晚結算">
          <div ref={settlementPanelRef} className="anim-pop-in pixel-panel max-h-full w-full max-w-lg overflow-y-auto bg-[var(--surface)] px-3.5 pb-0 pt-3.5 [overflow-anchor:none] sm:px-4 sm:pb-0 sm:pt-4">
            <SettlementPanel
              settlement={settlement}
              goal={nightGoal(settlement.night, {
                sold: settlement.itemsSold,
                shout: settlement.bonusShoutSuccess,
                roster: s.staffRoster.length,
                pricingUsed: pricingUsedRef.current,
                flips: settlement.bonusFlips,
                claimed: s.claimedMilestones.length,
                stallLevel: s.stallLevel,
              })}
              tomorrowUnlock={s.veteran ? null : UNLOCK_BY_NIGHT[settlement.night + 1] ?? null}
              showCards={u.night5}
              nextAction={(() => {
                if (s.veteran) return { label: "去升級攤位", tab: "growth" as Tab };
                const next = settlement.night + 1;
                if (next === 3) return { label: "去招募員工", tab: "staff" as Tab };
                if (next === 5) return { label: "去研發菜單", tab: "menu" as Tab };
                if (next === 6) return { label: "去看里程碑", tab: "milestones" as Tab };
                if (next > 6) return { label: "去升級攤位", tab: "growth" as Tab };
                return null;
              })()}
              onShare={() => {
                void shareStatsCard({
                  stallName: s.stallName,
                  levelName: `Lv.${s.stallLevel} ${levelInfo?.name ?? ""}`,
                  night: settlement.night,
                  reputation: s.reputation,
                  totalCustomers: s.totalCustomers,
                  totalProfit: s.totalProfit,
                  bestProfit: s.bestProfit,
                  cardsCollected: Object.values(s.guestCards as Record<string, number>).filter((n) => n > 0).length,
                  cardsTotal: GUEST_CARDS.length,
                  tonightProfit: settlement.profit + settlement.taskBonus,
                }).then((r) => {
                  if (r === "downloaded") setToast("戰績圖已下載，分享給朋友看看吧");
                  else if (r === "shared") setToast("戰績圖分享出去了");
                }).catch(() => setToast("戰績圖產生失敗，請再試一次"));
              }}
              onContinue={() => { clearPendingSettlement(); setPrepCollapsed(true); setPrepExpanded(false); setPhase("prep"); }}
              onGoTab={(t) => { clearPendingSettlement(); setPhase("prep"); setTab(t); }}
            />
          </div>
        </div>
      )}

      {showNightTip && data && (
        <div className="absolute inset-0 z-[215] flex items-end justify-center bg-[#1c1a23]/70 p-2 sm:items-center sm:p-3"
          role="dialog" aria-modal="true" aria-label="今晚提示">
          <div className="anim-pop-in pixel-panel w-full max-w-sm bg-[var(--surface)] px-4 py-4 text-center">
            <p className="pixel-chip inline-flex items-center gap-1.5 bg-[var(--accent)] px-2.5 py-1 text-[13px] font-black text-[var(--on-accent)]">
              <Sparkles size={15} aria-hidden="true" /> 第{data.state.nightCount + 1}晚提示
            </p>
            <h2 className="pixel-title mt-2.5 text-xl text-[var(--accent)]">
              {data.tonight.title}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">
              {data.tonight.desc}
            </p>
            {data.tonight.theme && (
              <p className="ui-banner-wood pixel-panel mt-3 px-3 py-2.5 text-sm font-black leading-relaxed">
                ★ {data.tonight.theme.name}：{data.tonight.theme.tip}
                <span className="mt-0.5 block text-[13px] font-bold opacity-80">
                  {data.tonight.theme.desc}
                </span>
              </p>
            )}
            <p className="mt-2.5 text-xs font-bold text-[var(--dim)]">
              只提示這一次，記下來今晚自己拿捏。
            </p>
            <button
              type="button"
              autoFocus
              onClick={() => {
                if (session) {
                  markFlag(`night-market-night-tip-${session.accountId}-${data.state.nightCount + 1}`);
                }
                setShowNightTip(false);
              }}
              className="pixel-btn ui-cta mt-3 w-full py-3 text-lg font-black"
            >
              知道了，記住了
            </button>
          </div>
        </div>
      )}

      {showOnboarding && (
        <div className="absolute inset-0 z-[220] flex items-end justify-center bg-[#1c1a23]/75 p-2 sm:items-center sm:p-3"
          role="dialog" aria-modal="true" aria-label="新手引導">
          <div className="anim-pop-in pixel-panel flex max-h-full w-full max-w-md flex-col bg-[var(--surface)] px-4 py-4">
            <div className="min-h-0 overflow-y-auto">
            <h2 className="pixel-title text-center text-xl text-[var(--accent)]">夜市攤位，開張啦！</h2>
            <p className="mt-1 text-center text-sm font-bold text-[var(--dim)]">
              今晚只要做一件事：按紅色的「開攤」！
            </p>
            <ol className="mt-3 space-y-2">
              {([
                { icon: UtensilsCrossed, title: "1. 食物準備好了", desc: "不用自己選，已經幫你準備好今晚要賣的食物。" },
                { icon: Play, title: "2. 按紅色的「開攤」", desc: "在畫面右下角，按下去客人就會來買東西！" },
                { icon: Megaphone, title: "3. 看客人買東西", desc: "賣出 12 份就成功！太慢的話可以按 2x 變快，明晚再學叫賣。" },
              ] as const).map(({ icon: Icon, title, desc }) => (
                <li key={title} className="flex items-center gap-3 pixel-panel bg-[var(--bg-deep)] px-3 py-2.5">
                  <span className="pixel-chip flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--accent)] text-[var(--on-accent)]">
                    <Icon size={22} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-black">{title}</span>
                    <span className="block text-[13px] leading-snug text-[var(--dim)]">{desc}</span>
                  </span>
                </li>
              ))}
            </ol>
            </div>
            <button
              type="button"
              onClick={() => {
                if (session) markFlag(`night-market-onboarded-${session.accountId}`);
                setShowOnboarding(false);
              }}
              className="pixel-btn ui-cta mt-4 w-full shrink-0 py-3 text-lg font-black"
            >
              開始第 1 晚
            </button>
          </div>
        </div>
      )}

    </OneScreen>
    {bootOverlay}
    {captureLayer}
    </>
  );
}

// ------------------------------------------------------------------ prep

function ChoiceGroup<T extends string>({
  title, hint, value, onChange, options,
}: {
  title: string;
  hint?: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; desc: string }[];
}) {
  return (
    <div className="min-w-0">
      <p className="mb-1 flex items-baseline gap-1.5">
        <span className="text-sm font-black">{title}</span>
        {hint && <span className="truncate text-[10px] text-[var(--dim)]">{hint}</span>}
      </p>
      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={title}>
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={value === opt.value}
            className={`pixel-btn px-1 py-1.5 text-center sm:py-0.5 ${
              value === opt.value
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "bg-[var(--surface)] text-[var(--text)]"
            }`}
          >
            <span className="block text-[15px] font-black leading-[1.15] sm:text-sm">{opt.label}</span>
            <span className={`hidden truncate text-[9px] leading-tight sm:block ${value === opt.value ? "opacity-80" : "text-[var(--dim)]"}`}>
              {opt.desc}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** 備料份數輸入：可以清空重打，不會一刪就跳回 0；失焦時夾回 0–60 */
function PrepQtyInput({ label, qty, onCommit }: {
  label: string; qty: number; onCommit: (v: number) => void;
}) {
  const [text, setText] = useState<string | null>(null);
  return (
    <input
      type="number"
      inputMode="numeric"
      min={0}
      max={60}
      value={text ?? qty}
      aria-label={label}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        setText(e.target.value);
        if (e.target.value.trim() !== "") onCommit(Number(e.target.value));
      }}
      onBlur={() => {
        if (text !== null && text.trim() === "") onCommit(0);
        setText(null);
      }}
      className="h-9 w-[44px] border-2 border-[#211e29] bg-[var(--bg-deep)] text-center text-[13px] font-black tabular-nums outline-none focus:ring-2 focus:ring-[var(--accent)] sm:h-7 sm:w-[46px]"
      style={{ borderRadius: 6 }}
    />
  );
}

function PrepPanel(props: {
  data: GameData;
  ownedMenu: GameData["catalog"]["menu"];
  prepByDish: Record<string, number>;
  setPrepByDish: (v: Record<string, number>) => void;
  prepTotal: number;
  pricePcts: Record<string, number>;
  setPricePcts: (v: Record<string, number>) => void;
  focus: Focus; setFocus: (v: Focus) => void;
  prepCost: number;
  money: number;
  fixedCost: number;
  startBlocked?: string;
  error: string;
  onStart: () => void;
  unlockNote: { title: string; hint: string } | null;
  onDismissUnlockNote: () => void;
  pricingUnlocked: boolean;
  tutorial: boolean;
}) {
  const { data } = props;
  const tasksDone = data.dailyTasks.filter((t) => t.done).length;
  const forecast = data.tonight.forecast;
  const suggested = forecast.suggestedPrep || 34;
  const prepCap = forecast.prepCap || 140;
  const clampPrep = (v: number) => Math.max(10, Math.min(prepCap, Math.round(v)));
  // 備料滑桿：保守（少備少浪費）↔ 衝量（賭人潮），中點=建議量
  const prepMin = props.tutorial ? 16 : clampPrep(suggested * 0.8);
  const prepMax = props.tutorial ? 32 : clampPrep(suggested * 1.25);
  const prepMid = props.tutorial ? 24 : clampPrep(suggested);
  const anyPriceChanged = props.ownedMenu.some((m) => (props.pricePcts[m.id] ?? 0) !== 0);
  // 漲價口碑預估（與伺服器同公式）：平均定價每 +5% 約扣 1 點口碑
  const avgPricePct = props.ownedMenu.length > 0
    ? props.ownedMenu.reduce((a, m) => a + (props.pricePcts[m.id] ?? 0), 0) / props.ownedMenu.length
    : 0;
  const priceRepPenalty = avgPricePct > 0 ? Math.round(avgPricePct / 5) : 0;
  return (
    <section aria-label="今晚準備">
      {props.unlockNote && (
        <div className="anim-pop-in ui-banner-wood mb-2 pixel-panel px-3 py-2">
          <p className="flex items-center gap-1.5 font-black">
            <Sparkles size={16} className="shrink-0" /> 新解鎖：{props.unlockNote.title}
          </p>
          <p className="mt-0.5 text-[13px] leading-snug">{props.unlockNote.hint}</p>
          <button type="button" onClick={props.onDismissUnlockNote}
            className="pixel-chip mt-1.5 bg-[var(--bg-deep)] px-3 py-1 text-[12px] font-black text-[var(--accent)]">
            知道了
          </button>
        </div>
      )}
      <div className="pixel-panel bg-[var(--surface)] px-2.5 py-1.5 sm:px-3 sm:py-2">
        {/* 今晚目標常駐老闆卡，開攤面板不重複；今日任務顯示在開攤內容裡。 */}
        <p>
          <span className="pixel-title text-[15px] text-[var(--accent)] sm:text-base">
            {props.tutorial ? "教學夜：備料開攤" : `今晚：${data.tonight.title}`}
          </span>
        </p>
        <details open className="mt-1 border-t-2 border-[#211e29]/40 pt-1">
        <summary className="flex cursor-pointer items-center gap-2 py-0.5 text-[13px] font-black sm:py-0 sm:text-sm" style={{ minHeight: 24 }}>
          <CalendarCheck size={16} className="text-[var(--accent)]" />
          今日任務（{tasksDone}/{data.dailyTasks.length}）
          <span className="pixel-chip bg-[var(--bg-deep)] px-2 py-0.5 text-[11px] font-black tabular-nums"
            aria-label={`今日已開攤 ${Math.min(data.retention.dailyNightCount, 10)} / 10 晚，玩滿 10 晚領 500 元`}>
            今日 {Math.min(data.retention.dailyNightCount, 10)}/10 晚
          </span>
        </summary>
        <ul className="mt-1.5 space-y-1 text-sm">
          {data.dailyTasks.map((t) => (
            <li key={t.id} className={`flex items-center justify-between ${t.done ? "text-[var(--dim)] line-through" : ""}`}>
              <span className="flex items-center gap-1.5">
                {t.done && <Check size={14} className="text-[var(--mint)]" />}
                {t.title}
              </span>
              <span className="tabular-nums text-[var(--dim)]">+{t.reward} 元</span>
            </li>
          ))}
        </ul>
        </details>
      </div>

      {/* 備料 + 定價整合：每道菜一列，份數與售價一起調整 */}
      <div className="mt-1.5 pixel-panel bg-[var(--surface)] px-2.5 py-1.5 sm:mt-2 sm:px-3 sm:py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-black">
            {props.pricingUnlocked ? "備料與定價（逐項）" : "備料（逐項）"}
            <button type="button"
              aria-label="一鍵複製昨晚的備料與定價"
              className="pixel-chip ml-2 bg-[var(--bg-deep)] px-2 py-0.5 text-[11px] font-black text-[var(--accent)]"
              onClick={() => {
                const saved = readJson<{ prepByDish?: Record<string, number>; pricePcts?: Record<string, number> }>("night-market-last-prep-current");
                if (!saved) return;
                const ownedIds = new Set<string>(props.ownedMenu.map((m: any) => m.id));
                props.setPrepByDish(readNumberMap(saved.prepByDish, ownedIds));
                props.setPricePcts(readNumberMap(saved.pricePcts, ownedIds, -50, 100));
              }}>
              複製昨晚
            </button>
            {!props.pricingUnlocked && (
              <span className="ml-1.5 inline-flex items-center gap-0.5 text-[11px] font-black text-[var(--dim)]">
                <Lock size={11} /> 定價第4晚
              </span>
            )}
            <span className="ml-1.5 hidden items-center gap-1 text-[12px] font-bold tabular-nums text-[var(--dim)] sm:inline-flex"
              title="備料總成本" aria-label={`共 ${props.prepTotal} 份，備料成本約 ${fmt(props.prepCost)} 元`}>
              共 {props.prepTotal} 份・<Coins size={13} className="text-[var(--accent)]" aria-hidden="true" />約 {fmt(props.prepCost)} 元
            </span>
          </p>
          <div className="flex items-center gap-1.5">
            {props.pricingUnlocked && (
              <span className="flex items-center gap-1" role="group" aria-label="全部品項一起調整定價百分比">
                <Tag size={15} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
                {[-5, -1, 1, 5].map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-label={`全部品項定價${d > 0 ? "調漲" : "調降"} ${Math.abs(d)}%`}
                    title={`全部定價${d > 0 ? "+" : ""}${d}%`}
                    onClick={() => props.setPricePcts(Object.fromEntries(
                      props.ownedMenu.map((m) => [m.id, Math.max(-30, Math.min(40, (props.pricePcts[m.id] ?? 0) + d))])))}
                    className="pixel-chip flex items-center gap-px bg-[#5f7268] px-1.5 py-1.5 text-[12px] font-black tabular-nums text-white sm:py-1"
                  >
                    {d > 0 ? <Plus size={11} aria-hidden="true" /> : <Minus size={11} aria-hidden="true" />}{Math.abs(d)}%
                  </button>
                ))}
              </span>
            )}
            {props.pricingUnlocked && anyPriceChanged && (
              <button
                type="button"
                onClick={() => props.setPricePcts({})}
                className="pixel-chip bg-[var(--surface-2)] px-2 py-1.5 text-[13px] font-black text-[var(--dim)] sm:px-2 sm:py-1 sm:text-[12px]"
              >
                全部原價
              </button>
            )}
          </div>
        </div>
        {props.pricingUnlocked && priceRepPenalty > 0 && (
          <p className="mt-1 flex items-center gap-1 text-[12px] font-black text-[#d9a79c] tabular-nums"
            role="status" aria-label={`平均定價上調 ${Math.round(avgPricePct)}%，預估今晚口碑漲價扣 ${priceRepPenalty} 點`}>
            <Tag size={13} aria-hidden="true" />
            平均漲價 +{Math.round(avgPricePct)}%：預估口碑 −{priceRepPenalty}（好評與走掉另計，結算會拆給你看）
          </p>
        )}
        <div className="mt-1.5 flex items-center gap-2" role="group" aria-label="備料量滑桿：保守到衝量">
          <Package size={16} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <span className="shrink-0 text-[12px] font-black text-[var(--dim)]">保守 {prepMin}</span>
          <input
            type="range"
            min={prepMin}
            max={prepMax}
            step={1}
            value={Math.max(prepMin, Math.min(prepMax, props.prepTotal))}
            aria-label={`備料總量，建議 ${prepMid} 份，目前 ${props.prepTotal} 份`}
            onChange={(e) => props.setPrepByDish(allocatePrep(props.ownedMenu, Number(e.target.value)))}
            className="h-8 min-w-0 flex-1 cursor-pointer accent-[#e3c98f]"
          />
          <span className="shrink-0 text-[12px] font-black text-[var(--dim)]">衝量 {prepMax}</span>
          <span className="pixel-chip shrink-0 bg-[var(--accent)] px-2 py-1 text-[13px] font-black tabular-nums text-[var(--on-accent)]">
            {props.prepTotal} 份
          </span>
        </div>
        {!props.tutorial && forecast.demandHigh > 0 && (
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] font-black tabular-nums"
            role="status"
            aria-label={`今晚預測：人潮約 ${forecast.demandLow} 到 ${forecast.demandHigh} 位，團隊產能約 ${forecast.capacity} 位，建議備料 ${forecast.suggestedPrep} 份`}>
            <span className="pixel-chip flex items-center gap-1 bg-[var(--bg-deep)] px-1.5 py-0.5">
              <Users size={12} className="text-[var(--accent)]" aria-hidden="true" />
              人潮 {forecast.demandLow}–{forecast.demandHigh}
            </span>
            <span className="pixel-chip flex items-center gap-1 bg-[var(--bg-deep)] px-1.5 py-0.5">
              <ChefHat size={12} className="text-[var(--accent)]" aria-hidden="true" />
              產能 {forecast.capacity}
            </span>
            <span className="pixel-chip flex items-center gap-1 bg-[#5f7268] px-1.5 py-0.5 text-white">
              <Package size={12} aria-hidden="true" />
              建議備 {forecast.suggestedPrep} 份
            </span>
            {props.prepTotal > forecast.suggestedPrep * 1.35 && (
              <span className="text-[#e3c98f]">備得比建議多很多，賣不完會浪費</span>
            )}
            {props.prepTotal < forecast.suggestedPrep * 0.65 && (
              <span className="text-[#e3c98f]">備得比建議少，可能太早售完</span>
            )}
          </p>
        )}
        <ul className="mt-0.5 max-h-[264px] overflow-y-auto pr-0.5 sm:mt-1 sm:max-h-[340px] lg:max-h-[430px]">
          {props.ownedMenu.map((m) => {
            const qty = props.prepByDish[m.id] ?? 0;
            const pct = props.pricePcts[m.id] ?? 0;
            const adjusted = Math.round(m.price * (1 + pct / 100));
            const marketPct = data.tonight.market.find((x) => x.dishId === m.id)?.costPct ?? 0;
            const tonightCost = Math.round(m.cost * (1 + marketPct / 100));
            const setQty = (v: number) => props.setPrepByDish({
              ...props.prepByDish,
              [m.id]: Math.max(0, Math.min(60, Math.round(v) || 0)),
            });
            const setPct = (v: number) =>
              props.setPricePcts({ ...props.pricePcts, [m.id]: Math.max(-30, Math.min(40, v)) });
            const profitPer = adjusted - tonightCost;
            return (
              <li key={m.id} className="my-1.5 rounded-lg border border-[#211e29]/70 bg-black/25 px-2 py-2 sm:px-2.5">
                <div className="flex items-center gap-2">
                  <span className="pixel-chip flex h-11 w-11 shrink-0 items-center justify-center bg-[var(--surface-2)]">
                    <DishIcon id={m.id} size={34} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-black leading-tight">
                      {m.name}
                      {m.county && (
                        <span className="ml-1.5 align-middle text-[11px] font-black text-[var(--accent)]">
                          {data.catalog.counties.find((c) => c.id === m.county)?.name ?? ""}在地
                        </span>
                      )}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-1 text-[12px] font-black tabular-nums">
                      <span className="pixel-chip flex items-center gap-1 bg-[var(--bg-deep)] px-1.5 py-0.5 text-[var(--dim)]"
                        title="每份成本" aria-label={`${m.name}每份成本 ${tonightCost} 元`}>
                        <Coins size={12} className="text-[var(--accent)]" aria-hidden="true" />{tonightCost}
                      </span>
                      <span className={`pixel-chip flex items-center gap-1 bg-[var(--bg-deep)] px-1.5 py-0.5 ${profitPer >= 0 ? "text-[var(--mint)]" : "text-[#d9a79c]"}`}
                        title="每份利潤" aria-label={`${m.name}每份利潤 ${profitPer} 元`}>
                        {profitPer >= 0 ? <TrendingUp size={12} aria-hidden="true" /> : <TrendingDown size={12} aria-hidden="true" />}{profitPer}/份
                      </span>
                      {marketPct !== 0 && (
                        <span className={`pixel-chip flex items-center gap-0.5 bg-[var(--bg-deep)] px-1.5 py-0.5 ${marketPct > 0 ? "text-[#d9a79c]" : "text-[var(--mint)]"}`}
                          title="今晚食材行情" aria-label={`${m.name}成本行情 ${marketPct > 0 ? "+" : ""}${marketPct}%`}>
                          {marketPct > 0 ? <TrendingUp size={12} aria-hidden="true" /> : <TrendingDown size={12} aria-hidden="true" />}{marketPct > 0 ? `+${marketPct}%` : `${marketPct}%`}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className={`block text-[18px] font-black leading-tight ${pct > 0 ? "text-[#d9a79c]" : pct < 0 ? "text-[var(--mint)]" : "text-[var(--accent)]"}`}>
                      {adjusted} 元
                    </span>
                    <span className="block text-[11px] font-bold text-[var(--dim)]">
                      {pct !== 0 ? <><span className="line-through">{m.price}</span> {pct > 0 ? "+" : ""}{pct}%</> : "原價"}
                    </span>
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1" role="group" aria-label={`${m.name}備料份數調整`}>
                    <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[12px] font-black text-[var(--dim)]"><Package size={13} className="text-[var(--accent)]" aria-hidden="true" />備料</span>
                    <button
                      type="button"
                      aria-label={`${m.name}備料減少`}
                      disabled={qty <= 0}
                      onClick={() => setQty(qty - 1)}
                      className="pixel-btn flex h-9 w-9 items-center justify-center bg-[var(--surface-2)] disabled:opacity-40 sm:h-7 sm:w-7"
                    >
                      <Minus size={14} />
                    </button>
                    <PrepQtyInput label={`${m.name}備料份數`} qty={qty} onCommit={setQty} />
                    <button
                      type="button"
                      aria-label={`${m.name}備料增加`}
                      disabled={qty >= 60}
                      onClick={() => setQty(qty + 1)}
                      className="pixel-btn flex h-9 w-9 items-center justify-center bg-[var(--surface-2)] disabled:opacity-40 sm:h-7 sm:w-7"
                    >
                      <Plus size={14} />
                    </button>
                    <span className="hidden text-[12px] font-bold text-[var(--dim)] sm:inline">份</span>
                  </span>
                  {props.pricingUnlocked && (
                  <span className="flex items-center gap-1" role="group" aria-label={`${m.name}定價調整`}>
                    <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[12px] font-black text-[var(--dim)]"><Tag size={13} className="text-[var(--accent)]" aria-hidden="true" />定價</span>
                    <button
                      type="button"
                      aria-label={`${m.name}降價`}
                      disabled={pct <= -30}
                      onClick={() => setPct(pct - 5)}
                      className="pixel-btn flex h-9 w-9 items-center justify-center bg-[var(--surface-2)] disabled:opacity-40 sm:h-7 sm:w-7"
                    >
                      <Minus size={14} />
                    </button>
                    <span className={`w-[40px] text-center text-[12px] font-black tabular-nums sm:w-[42px] ${
                      pct > 0 ? "text-[#d9a79c]" : pct < 0 ? "text-[var(--mint)]" : "text-[var(--dim)]"
                    }`}>
                      {pct === 0 ? "原價" : `${pct > 0 ? "+" : ""}${pct}%`}
                    </span>
                    <button
                      type="button"
                      aria-label={`${m.name}漲價`}
                      disabled={pct >= 40}
                      onClick={() => setPct(pct + 5)}
                      className="pixel-btn flex h-9 w-9 items-center justify-center bg-[var(--surface-2)] disabled:opacity-40 sm:h-7 sm:w-7"
                    >
                      <Plus size={14} />
                    </button>
                  </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {(props.prepTotal < 10 || props.prepTotal > prepCap) && (
          <p className="mt-1 text-[12px] font-bold text-[#d9a79c]">
            備料總份數要在 10–{prepCap} 份之間（目前 {props.prepTotal} 份，上限隨攤位等級放大）
          </p>
        )}
        {props.prepCost > props.money + 1000 ? (
          <p className="mt-1 text-[12px] font-black text-[#d9a79c]" role="alert">
            備料成本約 {fmt(props.prepCost)} 元，超過目前資金 {fmt(props.money)} 元加賒帳額度 1,000 元，請減少備料再開攤。
          </p>
        ) : props.prepCost > props.money ? (
          <p className="mt-1 text-[12px] font-black text-[#e3c98f]" role="alert">
            備料成本約 {fmt(props.prepCost)} 元已超過目前資金 {fmt(props.money)} 元，今晚會透支（另有租金薪水約 {fmt(props.fixedCost)} 元），賣不好會虧更多。
          </p>
        ) : null}
      </div>

      {/* 專注：品質 / 速度 / 均衡，直接關係出餐品質與評價（第 4 晚解鎖） */}
      <div className="mt-1.5 sm:mt-2">
        {props.pricingUnlocked ? (
        <ChoiceGroup
          title="專注"
          value={props.focus}
          onChange={props.setFocus}
          options={[
            { value: "quality", label: "品質", desc: "品質最高" },
            { value: "balanced", label: "均衡", desc: "兼顧" },
            { value: "speed", label: "速度", desc: "衝量" },
          ]}
        />
        ) : (
          <p className="flex items-center gap-1.5 pixel-panel bg-[var(--surface)] px-2.5 py-1.5 text-[13px] font-black text-[var(--dim)] sm:px-3 sm:py-2">
            <Lock size={14} className="shrink-0" />
            專注（品質／均衡／速度）第 4 晚解鎖
          </p>
        )}
      </div>

      {props.startBlocked && (
        <p className="mt-2 flex items-center gap-1.5 pixel-panel bg-[#5d403c] px-2.5 py-1.5 text-[13px] font-black text-white" role="alert">
          <Armchair size={15} className="shrink-0" aria-hidden="true" /> {props.startBlocked}
        </p>
      )}
      {props.error && <p className="mt-2 hidden text-center text-sm font-bold text-[#d9a79c] sm:block">{props.error}</p>}
      <div className="sticky bottom-0 z-10 -mx-3.5 mt-2 hidden items-center gap-2.5 border-t border-white/10 bg-[var(--bg-deep)] px-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-2.5 sm:flex">
        <p className="shrink-0 text-[11px] font-bold leading-tight text-[var(--dim)] tabular-nums sm:text-xs">
          <span className="flex items-center gap-1">{props.prepTotal} 份・<Coins size={12} className="text-[var(--accent)]" aria-hidden="true" />約 {fmt(props.prepCost)} 元</span>
          <span className="hidden sm:block">租金薪水約 {fmt(props.fixedCost)} 元</span>
        </p>
        <button
          type="button"
          disabled={!!props.startBlocked || props.prepTotal < 10 || props.prepTotal > prepCap
            || props.prepCost > props.money + 1000}
          onClick={props.onStart}
          className={`pixel-btn ui-cta flex flex-1 items-center justify-center gap-1.5 py-1.5 text-base font-black disabled:opacity-40 sm:gap-2 sm:text-lg ${props.tutorial ? "anim-tactic-ready" : ""}`}
        >
          <Play size={20} className="h-[18px] w-[18px] fill-white sm:h-5 sm:w-5" /> 開攤營業
        </button>
      </div>
    </section>
  );
}


/** 人潮預估 icon：Users + 五格量條，高低一眼看懂，不佔文字寬度。 */
function CrowdIcon({ hint }: { hint: string }) {
  const level = hint.includes("爆滿") ? 5 : hint.includes("熱鬧") ? 4
    : hint.includes("不錯") ? 3 : hint.includes("普通") ? 2
    : hint.includes("偏冷清") ? 1 : 0;
  const color = level >= 4 ? "#e3c98f" : level >= 2 ? "#8fb8a4" : "#9aa3b8";
  return (
    <span className="inline-flex shrink-0 items-end gap-1" role="img" aria-label={hint} title={hint}>
      <Users size={15} style={{ color }} aria-hidden="true" />
      <span className="flex items-end gap-[2px]" aria-hidden="true">
        {[5, 8, 11, 14, 17].map((h, i) => (
          <span key={h} className="w-[3.5px] rounded-sm"
            style={{ height: h, background: i < level ? color : "rgba(255,255,255,.18)" }} />
        ))}
      </span>
    </span>
  );
}

// ------------------------------------------------------------ flip cards
// 營業中達成條件（叫賣連續成功 / 尖峰 / 接待達標 / 危機）觸發翻牌：
// 三張全翻開讓玩家自選一張，效果今晚立刻生效並併入結算。

type FlipCard = {
  id: string;
  title: string;
  desc: string;
  money: number;
  rep: number;
  extra: number;
  prepBonus: number;
  speedMult: number;
};

// 每張翻牌都有代價、沒有全面勝出的牌：人潮吃評價、口碑花錢、
// 紅包傷口碑、補給要付錢、速度犧牲品質——值不值看當下缺什麼。
const FLIP_POOL: FlipCard[] = [
  { id: "crowd", title: "人潮卡", desc: "額外 5 位客人慕名而來，但人多評價 -2", money: 0, rep: -2, extra: 5, prepBonus: 0, speedMult: 1 },
  { id: "rep", title: "口碑卡", desc: "請客人拍照打卡，評價 +5，但花 150 元招待", money: -150, rep: 5, extra: 0, prepBonus: 0, speedMult: 1 },
  { id: "redpacket", title: "紅包卡", desc: "老顧客塞了個紅包 +450 元，但被看到評價 -2", money: 450, rep: -2, extra: 0, prepBonus: 0, speedMult: 1 },
  { id: "supply", title: "補給卡", desc: "隔壁攤支援食材，備料 +18 份，但要付 200 元", money: -200, rep: 0, extra: 0, prepBonus: 18, speedMult: 1 },
  { id: "speed", title: "速度卡", desc: "全員衝刺，出餐 +30%、多接 2 位，但品質評價 -2", money: 0, rep: -2, extra: 2, prepBonus: 0, speedMult: 1.3 },
  { id: "quality", title: "品質卡", desc: "火候神準評價 +4、多接 1 位，但好食材花 100 元", money: -100, rep: 4, extra: 1, prepBonus: 0, speedMult: 1 },
  { id: "lucky", title: "幸運卡", desc: "大獎 +300 元，但慶祝試吃耗掉備料 10 份", money: 300, rep: 0, extra: 0, prepBonus: -10, speedMult: 1 },
  { id: "regular", title: "熟客卡", desc: "熟客帶朋友來，額外 3 位、評價 +2，但招待花 120 元", money: -120, rep: 2, extra: 3, prepBonus: 0, speedMult: 1 },
  { id: "signature", title: "招牌卡", desc: "招牌被分享，+260 元、額外 2 位，但其他客人評價 -2", money: 260, rep: -2, extra: 2, prepBonus: 0, speedMult: 1 },
  { id: "bond", title: "默契卡", desc: "默契爆發，出餐 +22%、評價 +2，但加菜花 150 元", money: -150, rep: 2, extra: 0, prepBonus: 0, speedMult: 1.22 },
];

function drawFlipCards(): FlipCard[] {
  const pool = [...FLIP_POOL];
  const drawn: FlipCard[] = [];
  while (drawn.length < 3 && pool.length > 0) {
    const i = Math.floor(Math.random() * pool.length);
    drawn.push(pool.splice(i, 1)[0]!);
  }
  return drawn;
}


/** 翻牌插畫：每張牌一張專屬靜態插畫（生成圖），不拼湊現成角色圖。 */
const FLIP_ART: Record<string, string> = {
  crowd: flipCrowdImg, rep: flipRepImg, redpacket: flipRedpacketImg,
  supply: flipSupplyImg, speed: flipSpeedImg, quality: flipQualityImg,
  lucky: flipLuckyImg, regular: flipRegularImg, signature: flipSignatureImg,
  bond: flipBondImg,
};

function FlipArt({ id }: { id: string }) {
  return (
    <img src={FLIP_ART[id] ?? flipCrowdImg} alt="" draggable={false}
      className="h-[78px] w-full shrink-0 object-cover object-[50%_38%] sm:h-[148px]"
      style={{ borderRadius: 10, border: "2px solid rgba(0,0,0,.35)" }} aria-hidden="true" />
  );
}

/** 翻牌效果清單：只列增加/減少什麼（客人/評價/金錢/備料/速度）。 */
function flipEffects(card: FlipCard): { icon: typeof Users; label: string; value: string; good: boolean }[] {
  const signed = (n: number) => `${n > 0 ? "+" : ""}${n}`;
  const out: { icon: typeof Users; label: string; value: string; good: boolean }[] = [];
  if (card.extra !== 0) out.push({ icon: Users, label: "客人", value: signed(card.extra), good: card.extra > 0 });
  if (card.rep !== 0) out.push({ icon: Star, label: "評價", value: signed(card.rep), good: card.rep > 0 });
  if (card.money !== 0) out.push({ icon: Coins, label: "金錢", value: `${card.money > 0 ? "+" : "-"}${fmt(Math.abs(card.money))}`, good: card.money > 0 });
  if (card.prepBonus !== 0) out.push({ icon: Package, label: "備料", value: signed(card.prepBonus), good: card.prepBonus > 0 });
  if (card.speedMult !== 1) out.push({ icon: Gauge, label: "出餐速度", value: `${signed(Math.round((card.speedMult - 1) * 100))}%`, good: card.speedMult > 1 });
  return out;
}

function FlipCardView({ card, selected, dimmed, guard, delay, onPick }: {
  card: FlipCard;
  selected: boolean;
  dimmed: boolean;
  guard?: boolean;
  delay: number;
  onPick: () => void;
}) {
  // 三張依序翻入（delay 錯開），全開後玩家自選，不再盲抽。
  // 卡面用正常流版面（不用絕對定位 3D 雙面）：iPhone Safari 上
  // preserve-3d + absolute inset-0 的卡面高度會塌成只包住插圖，
  // 標題與效果 chips 落在框外（G4PG7J）。正常流讓框框範圍
  // 永遠正確包住插圖＋標題＋chips。
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={selected || dimmed || !!guard}
      aria-label={selected ? `已選擇${card.title}：${card.desc}` : `選擇${card.title}：${card.desc}`}
      aria-pressed={selected}
      className={`anim-flip-in pixel-panel relative flex min-h-[216px] w-full flex-col items-center justify-start gap-1.5 px-1.5 pb-2 pt-1.5 text-center transition-transform duration-200 motion-reduce:transition-none sm:min-h-[308px] sm:px-2 sm:pb-2.5 sm:pt-2 ${
        selected ? "bg-[#57492a]" : "bg-[var(--surface)]"
      } ${dimmed ? "opacity-45" : ""} ${selected ? "scale-[1.04]" : "active:scale-[0.97]"}`}
      style={{
        animationDelay: `${delay}ms`,
        ...(selected ? { borderColor: "var(--accent)" } : {}),
      }}
    >
      {selected && (
        <span className="absolute -right-2 -top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#211e29] bg-[var(--accent)] text-[var(--on-accent)]" aria-hidden="true">
          <Check size={16} strokeWidth={3.5} />
        </span>
      )}
      <FlipArt id={card.id} />
      <span className="pixel-title text-[17px] leading-tight text-[var(--accent)] sm:text-lg">{card.title}</span>
      {/* 只顯示增減：圖示＋數字，綠漲紅跌，不寫長句 */}
      <span className="mt-0.5 flex max-w-full flex-wrap justify-center gap-1 sm:gap-1.5">
        {flipEffects(card).map((e) => (
          <span key={e.label} title={e.label}
            className={`pixel-chip flex shrink-0 items-center gap-1 whitespace-nowrap px-1.5 py-0.5 text-[13px] font-black tabular-nums sm:px-2 sm:py-1 sm:text-[15px] ${
              e.good ? "bg-[#2e4a3e] text-[#a8d8bf]" : "bg-[#54383a] text-[#eec0b4]"
            }`}>
            <e.icon size={16} className="h-[14px] w-[14px] shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />{e.value}
          </span>
        ))}
      </span>
    </button>
  );
}

// ------------------------------------------------------------ event cards

type EventOption = GameData["tonight"]["dilemma"]["options"][number];

/** 一張事件卡：專屬插畫 + 一句標題 + 圖示效果，一眼看懂。
 *  每張都有利有弊——人流/速度/評價/錢/備料互相取捨，沒有明顯最優解。
 *  效果只顯示圖示與數字（綠漲紅跌），完整說明保留在 aria-label。 */
function EventCard({ opt, art, tilt, disabled, onPick }: {
  opt: EventOption;
  art: string | undefined;
  tilt: number;
  disabled: boolean;
  onPick: () => void;
}) {
  const pct = (m: number) => Math.round((m - 1) * 100);
  const signed = (n: number) => `${n > 0 ? "+" : ""}${n}`;
  const effects: { icon: typeof Users; label: string; value: string; good: boolean }[] = [];
  if (pct(opt.demandMult) !== 0) effects.push({
    icon: Users, label: "人流", value: `${signed(pct(opt.demandMult))}%`, good: opt.demandMult > 1,
  });
  if (pct(opt.speedMult) !== 0) effects.push({
    icon: Gauge, label: "出餐速度", value: `${signed(pct(opt.speedMult))}%`, good: opt.speedMult > 1,
  });
  if (opt.rep !== 0) effects.push({
    icon: Star, label: "評價", value: signed(opt.rep), good: opt.rep > 0,
  });
  if (opt.money !== 0) effects.push({
    icon: Coins, label: opt.money > 0 ? "收入" : "花費",
    value: `${opt.money > 0 ? "+" : "-"}${fmt(Math.abs(opt.money))}`, good: opt.money > 0,
  });
  if (opt.prepDelta !== 0) effects.push({
    icon: Package, label: "備料", value: signed(opt.prepDelta), good: opt.prepDelta > 0,
  });
  // 卡片主色跟最強項走，整手牌掃一眼就分得出類型
  const accent = opt.money >= 200 ? "#c9a94e"
    : opt.speedMult >= 1.15 ? "#c0786a"
    : opt.demandMult >= 1.12 ? "#8fb8a4"
    : opt.rep >= 2 ? "#e3c98f"
    : "#8a8296";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onPick}
      aria-label={`選擇「${opt.label}」：${opt.hint}。${effects.map((e) => `${e.label} ${e.value}`).join("、")}`}
      className="pixel-panel group relative flex flex-row overflow-hidden bg-[var(--surface)] p-0 text-left transition-transform duration-150 disabled:opacity-50 sm:min-h-[300px] sm:flex-col sm:[transform:rotate(var(--tilt))] sm:hover:[transform:translateY(-10px)_rotate(0deg)] sm:focus-visible:[transform:translateY(-10px)_rotate(0deg)]"
      style={{ "--tilt": `${tilt}deg` } as CSSProperties}
    >
      <span className="absolute inset-y-0 left-0 z-10 w-1.5 sm:inset-x-0 sm:inset-y-auto sm:top-0 sm:h-1.5 sm:w-auto"
        style={{ background: accent }} aria-hidden="true" />
      {art && (
        <img src={art} alt="" draggable={false} aria-hidden="true"
          className="w-24 shrink-0 self-stretch object-cover object-[50%_42%] sm:h-[138px] sm:w-full" />
      )}
      <span className="flex min-h-0 min-w-0 flex-1 flex-col px-3 py-2.5 sm:px-3 sm:pb-3 sm:pt-2">
        <span className="block text-[16px] font-black leading-snug sm:text-[17px]">{opt.label}</span>
        <span className="mt-2 flex flex-wrap gap-1.5">
          {effects.map((e) => (
            <span key={e.label} title={e.label}
              className={`pixel-chip flex items-center gap-1 px-2 py-1 text-[16px] font-black tabular-nums ${
                e.good ? "bg-[#2e4a3e] text-[#a8d8bf]" : "bg-[#54383a] text-[#eec0b4]"
              }`}>
              <e.icon size={17} aria-hidden="true" />{e.value}
            </span>
          ))}
        </span>
      </span>
    </button>
  );
}

// ------------------------------------------------------------ settlement

// 口碑歸因三格：好評／走掉／漲價（+其他），總和 = 今晚口碑增減。
// 主結算直接顯示，不用展開明細就看得懂口碑為什麼變、明天先修哪項。
function RepAttribution({ settlement }: { settlement: Settlement }) {
  const s = settlement;
  const sum = s.repGood + s.repWalkout + s.repPrice + s.repOther;
  // 舊結算沒有歸因欄位（全 0 且對不上總和）就不顯示，避免假數字
  if (sum !== s.repDelta) return null;
  const signed = (v: number) => `${v > 0 ? "+" : ""}${v}`;
  const worstRating = Math.min(s.ratingSpeed, s.ratingQuality, s.ratingPrice);
  const worstLabel = worstRating === s.ratingSpeed ? "出餐速度"
    : worstRating === s.ratingQuality ? "出餐品質" : "價格符合客群";
  // 最大扣分項先比實際負值（走掉 -2、漲價 -4 時不能說走掉最大）
  const biggestDrag = Math.min(s.repGood, s.repWalkout, s.repPrice);
  const hint =
    biggestDrag <= -2 && s.repWalkout === biggestDrag
      ? `走掉是最大扣分（${s.walkouts} 位沒買到）：加製作人手、選速度專注，或塞住時點「補給」全員加速；售完就多備料。`
      : biggestDrag < 0 && s.repPrice === biggestDrag
        ? `漲價是最大扣分（平均 +${s.repPricePct}%）：降回原價附近，或只漲上班族／觀光客愛的品項，學生與長輩品項別漲。`
        : s.repWalkout < 0 && s.repWalkout <= s.repPrice
          ? `還有 ${s.walkouts} 位走掉在扣口碑：加製作人手、選速度專注，或塞住時點「補給」全員加速；售完就多備料。`
          : s.repPrice < 0
            ? `漲價在扣口碑（平均 +${s.repPricePct}%）：降回原價附近，或只漲上班族／觀光客愛的品項，學生與長輩品項別漲。`
            : s.repGood <= 0
          ? `好評沒拉起來：先修最低項「${worstLabel}」（${worstRating}），速度、品質、價格符合三項都好才有好評。`
          : s.walkouts > 0
            ? `好評有拉住口碑，但還有 ${s.walkouts} 位走掉：產能再補一點，口碑會更穩。`
            : s.repPricePct > 0
              ? "漲價幅度還在客人能接受的範圍，口碑守住了。"
              : "三項都守住了，維持這個節奏。";
  const cells = [
    {
      icon: Star, label: "好評", value: s.repGood,
      sub: `好評 ${s.ratingGood}・差評 ${s.ratingBad}`,
    },
    {
      icon: Users, label: "走掉", value: s.repWalkout,
      sub: `${s.walkouts} 位沒買到`,
    },
    {
      icon: Tag, label: "漲價", value: s.repPrice,
      sub: s.repPricePct > 0 ? `平均 +${s.repPricePct}%`
        : s.repPricePct < 0 ? `平均 ${s.repPricePct}%（降價）` : "原價",
    },
  ] as const;
  return (
    <div className="mt-2 pixel-panel bg-[var(--bg-deep)] px-3 py-2.5"
      aria-label={`口碑歸因：好評 ${signed(s.repGood)}，走掉 ${signed(s.repWalkout)}，漲價 ${signed(s.repPrice)}${s.repOther !== 0 ? `，其他 ${signed(s.repOther)}` : ""}，合計 ${signed(s.repDelta)}`}>
      <p className="flex flex-wrap items-center gap-x-2 text-sm font-black">
        <Star size={16} className="fill-[#e3c98f] text-[#e3c98f]" aria-hidden="true" />
        口碑 {signed(s.repDelta)} 怎麼來的
        {s.repOther !== 0 && (
          <span className="text-[12px] font-bold text-[var(--dim)] tabular-nums">
            （其他 {signed(s.repOther)}：事件／翻牌等）
          </span>
        )}
      </p>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {cells.map((c) => (
          <div key={c.label}
            className={`pixel-chip px-2 py-1.5 text-center ${
              c.value > 0 ? "bg-[#5f7268] text-white"
              : c.value < 0 ? "bg-[#a85a52] text-white"
              : "bg-[var(--surface-2)] text-[var(--dim)]"}`}>
            <p className="flex items-center justify-center gap-1 text-[12px] font-black">
              <c.icon size={13} aria-hidden="true" />{c.label}
            </p>
            <p className="text-lg font-black leading-tight tabular-nums">{signed(c.value)}</p>
            <p className="text-[11px] font-bold opacity-90 tabular-nums">{c.sub}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[13px] font-bold leading-snug text-[var(--dim)]">
        提示：{hint}
      </p>
    </div>
  );
}

function SettlementPanel({
  settlement, goal, tomorrowUnlock, showCards, nextAction, onShare, onContinue, onGoTab,
}: {
  settlement: Settlement;
  goal: { text: string; done: boolean; progress: string };
  tomorrowUnlock: string | null;
  showCards: boolean;
  nextAction: { label: string; tab: Tab } | null;
  onShare: () => void;
  onContinue: () => void;
  onGoTab: (tab: Tab) => void;
}) {
  const net = settlement.profit + settlement.taskBonus;
  const rows: [string, number][] = [
    ["營業收入", settlement.revenue],
    ["食材成本", -settlement.ingredientCost],
    ["攤位租金", -settlement.rent],
  ];
  if (settlement.wages > 0) rows.push(["幫手薪水", -settlement.wages]);
  if (settlement.otherCost > 0) rows.push(["其他支出", -settlement.otherCost]);
  if (settlement.optionMoney !== 0) rows.push(["事件選擇", settlement.optionMoney]);
  if (settlement.tipMoney > 0) rows.push(["熟客小費", settlement.tipMoney]);
  if (settlement.bonusCardMoney > 0) rows.push(["翻牌獎勵", settlement.bonusCardMoney]);
  if (settlement.taskBonus > 0) rows.push(["今日任務獎勵", settlement.taskBonus]);

  // 一句話講清：最大問題 + 明日建議（明細收合，想看再展開）
  const wasteRatio = settlement.prep > 0 ? settlement.waste / settlement.prep : 0;
  const worstRating = Math.min(settlement.ratingSpeed, settlement.ratingQuality, settlement.ratingPrice);
  const { problem, advice } =
    settlement.soldOut && settlement.walkouts >= 4
      ? { problem: `太早售完，${settlement.walkouts} 位客人空手離開`, advice: "明天多備 20–30% 的料，或叫賣留到尖峰再喊" }
      : wasteRatio > 0.3
        ? { problem: `剩 ${settlement.waste} 份沒賣掉，食材浪費吃掉利潤`, advice: "明天少備一點，或降價把人潮拉進來" }
        : settlement.walkouts >= 5
          ? { problem: `${settlement.walkouts} 位客人排太久離開，出餐跟不上人潮`, advice: "招製作員工、選速度專注，或塞住時點「補給」全員加速" }
          : net < 0
            ? { problem: "今晚虧本，收入蓋不過食材＋租金＋薪水", advice: "檢查看看：備料是不是太多、定價是不是太低" }
            : settlement.ratingBad >= 3 && worstRating === settlement.ratingPrice
              ? { problem: "差評主因是價格不符合今晚客群", advice: "學生/長輩多就降價，上班族/觀光客多可小漲" }
              : settlement.ratingBad >= 3 && worstRating === settlement.ratingQuality
                ? { problem: "差評主因是品質沒跟上", advice: "選品質專注，或招品質高的製作員工" }
                : settlement.ratingBad >= 3
                  ? { problem: "差評主因是出餐太慢", advice: "加製作人手或選速度專注" }
                  : { problem: "今晚沒有大問題，節奏抓得不錯", advice: tomorrowUnlock ? `明天解鎖「${tomorrowUnlock}」，記得去試` : "維持這個節奏，挑戰更高口碑與稀有卡" };

  return (
    <section aria-label="今晚結算">
      <h2 className="pixel-title text-xl text-[var(--accent)]">
        第 {settlement.night} 晚結算・{settlement.eventTitle}
        {settlement.themeName && <span className="ml-1.5 text-sm text-[var(--mint)]">（{settlement.themeName}）</span>}
      </h2>
      {/* 先講結論：賺賠 + 最大問題 + 明日建議 */}
      <div className={`mt-2 pixel-panel px-3 py-3 ${net >= 0 ? "bg-[#43554c]" : "bg-[#5d403c]"} text-white`}>
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-2xl font-black tabular-nums">
            {net >= 0 ? "▲ 賺" : "▼ 賠"} {fmt(Math.abs(net))} 元
          </span>
          <span className="text-sm font-bold tabular-nums">
            接待 {settlement.served}/{settlement.demand} 位・賣 {settlement.itemsSold} 樣・口碑 {settlement.repDelta >= 0 ? "+" : ""}{settlement.repDelta}
          </span>
        </p>
        <p className="mt-1.5 text-sm font-black">最大問題：{problem}</p>
        <p className="text-sm font-bold text-white/90">明日建議：{advice}</p>
      </div>
      <RepAttribution settlement={settlement} />
      <div className={`mt-2 pixel-panel px-3 py-2 ${goal.done ? "bg-[#5f7268] text-white" : "bg-[var(--bg-deep)]"}`}>
        <GoalLine night={settlement.night} goal={goal} />
        <p className={`mt-0.5 text-[13px] font-bold ${goal.done ? "text-white/90" : "text-[var(--dim)]"}`}>
          {goal.done ? "目標達成，做得好！" : `目標未達成（${goal.progress}），明天繼續加油。`}
          {tomorrowUnlock && ` 明天解鎖：${tomorrowUnlock}。`}
        </p>
      </div>
      {settlement.staminaChanges.length > 0 && (
        <p className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[12px] font-black"
          aria-label="今晚體力變化">
          <Zap size={15} className="text-[var(--accent)]" aria-hidden="true" /> 體力
          {settlement.staminaChanges
            .filter((c) => c.role !== "rest" || c.delta > 0)
            .map((c) => (
              <span key={c.id}
                className={`pixel-chip px-2 py-0.5 tabular-nums ${
                  c.role === "rest" ? "bg-[#5f7268] text-white"
                  : c.after < 30 ? "bg-[#a85a52] text-white"
                  : c.after < 60 ? "bg-[#e3c98f] text-[#3d2f16]"
                  : "bg-[var(--surface-2)]"}`}
                title={c.role === "rest" ? `${c.name}休息回復` : `${c.name}上崗消耗`}>
                {c.name} {c.before}→{c.after}
                {c.role === "rest" ? " 休"
                  : c.after <= 0 ? (c.id === "owner" ? "・效率50%" : "・強制休息")
                  : c.after < 30 ? "・疲勞警告" : ""}
              </span>
            ))}
        </p>
      )}
      {settlement.tasksDone.length > 0 && (
        <p className="mt-2.5 flex items-center gap-2 text-sm font-bold text-[var(--accent)]">
          <CalendarCheck size={16} /> 完成今日任務：{settlement.tasksDone.join("、")}
        </p>
      )}
      {showCards && settlement.newCards.length > 0 && (
        <p className="mt-2.5 flex flex-wrap items-center gap-1.5 text-sm font-black">
          <Layers size={16} className="text-[var(--accent)]" /> 新收藏卡
          {settlement.newCards.map((id) => {
            const card = GUEST_CARDS.find((c) => c.id === id);
            if (!card) return null;
            const m = RARITY_META[card.rarity];
            return (
              <span key={id} className="pixel-chip px-2 py-0.5 text-[12px] font-black"
                style={{ background: m.chipBg, color: m.chipText }}>
                {m.label}・{card.name}
              </span>
            );
          })}
        </p>
      )}

      <details className="mt-3 pixel-panel bg-[var(--bg-deep)] px-3 py-2.5">
        <summary className="cursor-pointer text-sm font-black text-[var(--accent)]">
          展開明細（評價・賣了什麼・收支・加成來源）
        </summary>
        {settlement.cardLabel && (
          <p className="mt-2 text-sm font-bold text-[var(--dim)]">
            今晚的選擇：「{settlement.cardLabel}」
            {settlement.speedMult !== 1 && (
              <span className={settlement.speedMult > 1 ? "text-[var(--mint)]" : "text-[#d9a79c]"}>
                （出餐速度 {settlement.speedMult > 1 ? "+" : ""}{Math.round((settlement.speedMult - 1) * 100)}%）
              </span>
            )}
          </p>
        )}
        {(settlement.ratingGood + settlement.ratingOk + settlement.ratingBad) > 0 && (
          <div className="mt-2.5">
            <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
              顧客評價
              <span className="pixel-chip bg-[#5f7268] px-2 py-0.5 text-[12px] font-black text-white tabular-nums">▲ 好評 {settlement.ratingGood}</span>
              <span className="pixel-chip bg-[var(--surface-2)] px-2 py-0.5 text-[12px] font-black tabular-nums">● 普通 {settlement.ratingOk}</span>
              <span className="pixel-chip bg-[#a85a52] px-2 py-0.5 text-[12px] font-black text-white tabular-nums">▼ 差評 {settlement.ratingBad}</span>
            </p>
            <div className="mt-2 space-y-1.5">
              {([
                ["出餐速度", settlement.ratingSpeed],
                ["出餐品質", settlement.ratingQuality],
                ["價格符合客群", settlement.ratingPrice],
              ] as const).map(([label, value]) => (
                <div key={label} className="flex items-center gap-2 text-[13px] font-bold">
                  <span className="w-[84px] shrink-0 text-[var(--dim)]">{label}</span>
                  <span className="h-2.5 min-w-0 flex-1 overflow-hidden pixel-chip bg-white/10">
                    <span className="block h-full pixel-chip"
                      style={{
                        width: `${value}%`,
                        background: value >= 75 ? "var(--mint)" : value >= 55 ? "var(--accent)" : "var(--danger)",
                      }} />
                  </span>
                  <span className="w-10 shrink-0 text-right tabular-nums">{value >= 75 ? "▲" : value >= 55 ? "●" : "▼"}{value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {(settlement.regularVisits > 0
          || settlement.bondNames.length > 0) && (
          <p className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[12px] font-black">
            {settlement.regularVisits > 0 && (
              <span className="pixel-chip flex items-center gap-1 bg-[#5f7268] px-2 py-0.5 text-white tabular-nums">
                <Heart size={12} /> 熟客回訪 {settlement.regularVisits} 位・小費 {fmt(settlement.tipMoney)} 元
              </span>
            )}
            {settlement.bondNames.map((name) => (
              <span key={name} className="pixel-chip flex items-center gap-1 bg-[var(--accent)] px-2 py-0.5 font-black text-[var(--on-accent)]">
                <Sparkles size={12} /> 羈絆「{name}」
              </span>
            ))}
          </p>
        )}
        {(settlement.bonusShoutSuccess > 0 || settlement.bonusFlips > 0 || settlement.bonusTacticServed > 0) && (
          <p className="mt-2.5 flex flex-wrap items-center gap-1.5 text-sm font-bold text-[var(--accent)]">
            <Megaphone size={16} className="shrink-0" />
            你的互動貢獻：叫賣招來 {settlement.bonusShoutSuccess} 位
            {settlement.bonusShoutServed > 0 && `（實際接待 ${settlement.bonusShoutServed} 位）`}
            {settlement.bonusTacticServed > 0 && `・補給加速多接 ${settlement.bonusTacticServed} 位`}
            {settlement.bonusExtraServed > 0 && `・共額外接待 ${settlement.bonusExtraServed} 位`}
            {settlement.bonusFlips > 0 && `，翻牌 ${settlement.bonusFlips} 次`}
            {settlement.bonusCardMoney > 0 && `，卡牌獎勵 ${fmt(settlement.bonusCardMoney)} 元`}
          </p>
        )}
        {settlement.walkouts > 0 && (
          <p className="mt-2.5 flex items-center gap-2 text-sm text-[#e8c4b8]">
            <MoodFace mood={settlement.soldOut ? "sad" : "angry"} size={18} />
            {settlement.soldOut
              ? `有 ${settlement.walkouts} 位客人看到「今日售完」失望離開`
              : `有 ${settlement.walkouts} 位客人排太久，生氣離開了`}
          </p>
        )}
        {(settlement.rushedServed > 0 || settlement.rushedLost > 0) && (
          <p className="mt-2 flex items-center gap-2 text-sm font-bold text-[#e8c4b8]">
            <Zap size={16} className="shrink-0" />
            紅框急性子 {settlement.rushedServed + settlement.rushedLost} 位：
            {settlement.rushedServed} 位買到、{settlement.rushedLost} 位等不了離開。
          </p>
        )}
        {settlement.salesBreakdown.length > 0 && (
          <div className="mt-3">
            <p className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-bold">
              今晚賣了什麼
              <span className="text-xs font-normal text-[var(--dim)] tabular-nums">
                每位客人平均買 {settlement.avgBasket} 樣
              </span>
            </p>
            <ul className="mt-2 space-y-1.5">
              {settlement.salesBreakdown.map((row) => {
                const max = settlement.salesBreakdown[0]?.qty ?? 1;
                return (
                  <li key={row.dishId} className="flex items-center gap-2 text-sm">
                    <span title={row.name}><DishIcon id={row.dishId} size={24} /></span>
                    <span className="w-[68px] shrink-0 truncate sm:w-20">{row.name}</span>
                    <span className="h-2.5 min-w-0 flex-1 overflow-hidden pixel-chip bg-white/10">
                      <span className="block h-full pixel-chip bg-[var(--accent)]" style={{ width: `${Math.round((row.qty / max) * 100)}%` }} />
                    </span>
                    <span className="shrink-0 tabular-nums text-[var(--dim)]">×{row.qty}</span>
                    <span className="w-[58px] shrink-0 text-right tabular-nums sm:w-16">{fmt(row.amount)} 元</span>
                  </li>
                );
              })}
            </ul>
            {settlement.customerMix.length > 0 && (
              <p className="mt-2.5 flex flex-wrap gap-1.5 text-[12px]">
                {settlement.customerMix.map((m) => (
                  <span key={m.label} className="pixel-chip bg-[var(--surface-2)] px-2 py-0.5 tabular-nums">
                    {m.label} {m.count} 位
                  </span>
                ))}
              </p>
            )}
            {settlement.addOnCounts.length > 0 && (
              <p className="mt-1.5 text-[12px] text-[var(--dim)]">
                客人要求：{settlement.addOnCounts.map((a) => `${a.label} ×${a.count}`).join("、")}
              </p>
            )}
          </div>
        )}
        <dl className="mt-3 space-y-1.5 text-sm tabular-nums">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between">
              <dt className="text-[var(--dim)]">{label}</dt>
              <dd className={value < 0 ? "text-[#d9a79c]" : ""}>
                {value < 0 ? "−" : "+"}{fmt(Math.abs(value))} 元
              </dd>
            </div>
          ))}
          <div className="flex justify-between border-t border-[var(--border)] pt-2 text-base font-bold">
            <dt>今晚淨利</dt>
            <dd className={net >= 0 ? "text-[var(--mint)]" : "text-[#d9a79c]"}>
              {net >= 0 ? "+" : "−"}{fmt(Math.abs(net))} 元
            </dd>
          </div>
        </dl>
        {settlement.attribution.length > 0 && (
          <div className="mt-3">
            <p className="text-sm font-black">加成來源（為什麼是這個數字）</p>
            <ul className="mt-1 space-y-0.5 text-[13px] font-bold text-[var(--dim)]">
              {settlement.attribution.map((a) => <li key={a}>・{a}</li>)}
            </ul>
          </div>
        )}
        <ul className="mt-3 space-y-1 text-sm leading-relaxed text-[var(--dim)]">
          {settlement.notes.map((n) => <li key={n}>・{n}</li>)}
        </ul>
        <p className="mt-3 pixel-panel bg-[var(--surface)] px-3 py-2.5 text-sm italic">
          {settlement.quote}
        </p>
      </details>

      <div className={`sticky bottom-0 mt-4 grid gap-2 border-t border-white/5 bg-[var(--surface)] pb-3.5 pt-2 ${nextAction ? "grid-cols-3" : "grid-cols-2"}`}>
        <button
          type="button"
          onClick={onShare}
          aria-label="分享今晚戰績圖"
          className="pixel-btn flex items-center justify-center gap-1.5 bg-[var(--surface-2)] py-3 font-black"
        >
          <Share2 size={17} className="text-[var(--accent)]" /> 戰績圖
        </button>
        {nextAction && (
        <button
          type="button"
          onClick={() => onGoTab(nextAction.tab)}
          className="pixel-btn flex items-center justify-center gap-1.5 bg-[var(--surface-2)] py-3 font-black text-[var(--accent)]"
        >
          <ChefHat size={17} /> {nextAction.label}
        </button>
        )}
        <button
          type="button"
          onClick={onContinue}
          className="pixel-btn ui-cta flex items-center justify-center gap-1.5 py-3 font-black"
        >
          <Moon size={17} /> 下一晚
        </button>
      </div>
    </section>
  );
}

const RARITY_ORDER: CardRarity[] = ["white", "green", "blue", "purple", "gold", "darkgold"];

/** 每位客人的穿著風格背景：依基礎造型配場景色與紋樣，
 *  換色版（b/c）用色相偏移讓每張卡都有自己的配色。 */
const CARD_BACKDROPS: Record<string, { bg: string; pattern: string; size: string; halo: string }> = {
  // 蕾絲洋裝：玫瑰粉＋蕾絲圓點
  c1: { bg: "linear-gradient(180deg,#f7d9e0 0 55%,#e8a7b8 55% 78%,#c97f96 78%)",
    pattern: "radial-gradient(circle at 8px 8px, rgba(255,255,255,.75) 3px, transparent 4px)",
    size: "26px 26px", halo: "rgba(255,240,245,.85)" },
  // 雙馬尾連帽學生：天空藍＋星星點
  c2: { bg: "linear-gradient(180deg,#bfe0f2 0 55%,#8fc3e4 55% 78%,#5f97bd 78%)",
    pattern: "radial-gradient(circle at 6px 6px, rgba(255,255,255,.9) 2px, transparent 3px), radial-gradient(circle at 20px 18px, rgba(255,233,168,.9) 2.5px, transparent 3.5px)",
    size: "34px 34px", halo: "rgba(255,255,255,.8)" },
  // 黑連帽工裝：石板灰＋斜紋
  c3: { bg: "linear-gradient(180deg,#4a4f5c 0 55%,#363b47 55% 78%,#262a33 78%)",
    pattern: "repeating-linear-gradient(45deg, rgba(255,255,255,.07) 0 6px, transparent 6px 14px)",
    size: "auto", halo: "rgba(190,205,230,.5)" },
  // 眼鏡針織：暖棕＋針織人字紋
  c4: { bg: "linear-gradient(180deg,#e8d3ae 0 55%,#cfa96f 55% 78%,#a87f45 78%)",
    pattern: "repeating-linear-gradient(135deg, rgba(120,80,30,.16) 0 5px, transparent 5px 12px), repeating-linear-gradient(45deg, rgba(120,80,30,.12) 0 5px, transparent 5px 12px)",
    size: "auto", halo: "rgba(255,246,220,.85)" },
  // 貝雷帽觀光客：薰衣草＋圓點
  c5: { bg: "linear-gradient(180deg,#ddd2f2 0 55%,#b3a1dd 55% 78%,#8573b8 78%)",
    pattern: "radial-gradient(circle at 10px 10px, rgba(255,255,255,.55) 4px, transparent 5px)",
    size: "38px 38px", halo: "rgba(246,240,255,.85)" },
  // 襯衫領帶上班族：深藍細條紋
  c6: { bg: "linear-gradient(180deg,#33415e 0 55%,#26334d 55% 78%,#1a2438 78%)",
    pattern: "repeating-linear-gradient(90deg, rgba(200,220,255,.13) 0 2px, transparent 2px 14px)",
    size: "auto", halo: "rgba(180,205,255,.45)" },
  // 花衫奶奶：奶油底＋花簇點
  c7: { bg: "linear-gradient(180deg,#f6ecd2 0 55%,#ecd9ac 55% 78%,#cdb077 78%)",
    pattern: "radial-gradient(circle at 8px 8px, rgba(201,120,106,.65) 3.5px, transparent 4.5px), radial-gradient(circle at 24px 24px, rgba(111,143,110,.6) 3px, transparent 4px)",
    size: "36px 36px", halo: "rgba(255,252,238,.9)" },
  // 背心爺爺：青綠＋棋盤格
  c8: { bg: "linear-gradient(180deg,#bfe0d4 0 55%,#8fc3ae 55% 78%,#5f937b 78%)",
    pattern: "repeating-conic-gradient(rgba(255,255,255,.22) 0% 25%, transparent 0% 50%)",
    size: "30px 30px", halo: "rgba(240,255,248,.85)" },
  // 龐克少女：黑粉格紋
  c9: { bg: "linear-gradient(180deg,#3a2438 0 55%,#2c1a2e 55% 78%,#1e1220 78%)",
    pattern: "repeating-linear-gradient(90deg, rgba(232,120,180,.28) 0 7px, transparent 7px 26px), repeating-linear-gradient(0deg, rgba(232,120,180,.22) 0 7px, transparent 7px 26px)",
    size: "auto", halo: "rgba(255,180,220,.5)" },
  // 籃球少年：球場橘＋中圈
  c10: { bg: "linear-gradient(180deg,#f2c184 0 55%,#e09a52 55% 78%,#b87334 78%)",
    pattern: "radial-gradient(circle at 50% 42%, transparent 52px, rgba(255,255,255,.55) 53px, rgba(255,255,255,.55) 56px, transparent 57px), repeating-linear-gradient(0deg, rgba(140,80,30,.14) 0 3px, transparent 3px 18px)",
    size: "auto", halo: "rgba(255,240,214,.8)" },
  // 西裝OL：梅紫＋金色直紋
  c11: { bg: "linear-gradient(180deg,#5c4468 0 55%,#483354 55% 78%,#33233d 78%)",
    pattern: "repeating-linear-gradient(90deg, rgba(240,212,136,.16) 0 2px, transparent 2px 18px)",
    size: "auto", halo: "rgba(240,220,255,.5)" },
  // 外送員：綠＋道路虛線
  c12: { bg: "linear-gradient(180deg,#c4e4c8 0 55%,#8fc79a 55% 78%,#5f9a6e 78%)",
    pattern: "repeating-linear-gradient(0deg, rgba(255,255,255,.5) 0 10px, transparent 10px 24px)",
    size: "auto", halo: "rgba(245,255,245,.85)" },
  // 護理師：薄荷＋十字紋
  c13: { bg: "linear-gradient(180deg,#d8f2ec 0 55%,#a9ddd2 55% 78%,#74b3a4 78%)",
    pattern: "radial-gradient(circle at 12px 12px, rgba(90,160,145,.35) 3px, transparent 4px)",
    size: "32px 32px", halo: "rgba(255,255,255,.9)" },
  // 工地師傅：琥珀＋警戒斜紋
  c14: { bg: "linear-gradient(180deg,#f2d492 0 55%,#e0b45c 55% 78%,#b88a34 78%)",
    pattern: "repeating-linear-gradient(45deg, rgba(90,60,10,.16) 0 9px, transparent 9px 22px)",
    size: "auto", halo: "rgba(255,248,220,.85)" },
  // 旗袍阿姨：青紅＋菱格窗櫺
  c15: { bg: "linear-gradient(180deg,#7fb5ad 0 55%,#5c968e 55% 78%,#3f7169 78%)",
    pattern: "repeating-linear-gradient(45deg, rgba(255,240,210,.2) 0 2px, transparent 2px 20px), repeating-linear-gradient(-45deg, rgba(255,240,210,.2) 0 2px, transparent 2px 20px)",
    size: "auto", halo: "rgba(255,246,224,.75)" },
  // 夏威夷觀光客：夕陽＋放射光
  c16: { bg: "linear-gradient(180deg,#f7c98b 0 40%,#ef9a7a 55%,#c96a7a 78%,#96505e 100%)",
    pattern: "repeating-conic-gradient(from 0deg at 50% 38%, rgba(255,244,200,.22) 0deg 7deg, transparent 7deg 16deg)",
    size: "auto", halo: "rgba(255,236,190,.9)" },
  // 神秘客：暗金夜空＋星點
  mystery: { bg: "linear-gradient(180deg,#241a10 0 55%,#171008 55% 78%,#0d0904 78%)",
    pattern: "radial-gradient(circle at 7px 9px, rgba(240,212,136,.95) 1.8px, transparent 2.6px), radial-gradient(circle at 26px 22px, rgba(240,212,136,.7) 1.4px, transparent 2.2px)",
    size: "44px 44px", halo: "rgba(240,212,136,.55)" },
};

function cardBackdrop(id: string) {
  const base = id === "mystery" ? "mystery" : id.replace(/([0-9])[bc]$/, "$1");
  const bd = CARD_BACKDROPS[base] ?? CARD_BACKDROPS.c1!;
  // 換色版背景跟著換色：b 偏暖、c 偏冷，每張卡配色都不同
  const hue = id.endsWith("b") ? "hue-rotate(38deg) saturate(1.08)"
    : id.endsWith("c") ? "hue-rotate(-38deg) saturate(1.05)" : undefined;
  return { ...bd, hue };
}

/** 人物卡動作：預設待機，點圖片下方小 icon 按鈕切換（不自動輪播） */
function usePose(key: string | null, count: number) {
  const [pose, setPose] = useState(0);
  useEffect(() => { setPose(0); }, [key]);
  return { pose: Math.min(pose, Math.max(0, count - 1)), pick: setPose };
}

const POSE_ICONS: Record<string, typeof PersonStanding> = {
  "待機": PersonStanding,
  "走路": Footprints,
  "點餐": Hand,
  "聊天": MessageCircle,
  "享用": UtensilsCrossed,
  "取餐": ShoppingBag,
  "不耐煩": Timer,
  "製作": ChefHat,
  "給餐": HandPlatter,
  "招呼": Waves,
};
// 員工「點餐」是收銀崗位，跟客人舉手點餐不同 icon
const STAFF_POSE_ICONS: Record<string, typeof PersonStanding> = {
  ...POSE_ICONS, "點餐": Coins,
};

/** 動作小鈕列：放在人物圖片下方（2026-12-30 使用者要求），
 *  右側直欄改留給員工崗位切換（點餐/製作/給餐/休息）。 */
function PoseRow({ poses, pose, onPick, icons }: {
  poses: PoseSrc[]; pose: number; onPick: (i: number) => void;
  icons: Record<string, typeof PersonStanding>;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5 px-2 pt-2" role="group" aria-label="人物動作">
      {poses.map((p, i) => {
        const Icon = icons[p.label] ?? PersonStanding;
        return (
          <button
            key={p.label}
            type="button"
            aria-pressed={pose === i}
            aria-label={`動作：${p.label}`}
            title={p.label}
            onClick={() => onPick(i)}
            className={`pixel-btn flex h-9 w-9 items-center justify-center ${
              pose === i
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "bg-[var(--surface-2)] text-white/85"
            }`}
            style={{ borderRadius: 999 }}
          >
            <Icon size={16} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------- 台灣地圖挑戰面板
// 22 縣市依夜市規模由小到大 1–22；底圖為粗顆粒像素夜市風台灣島
// 插圖（夜海＋燈籠暖光），節點位置對應插圖島形手工校準，
// 節點像夜市燈籠招牌：S 金燈＋專屬徽章、已解鎖亮燈、未解鎖暗色。
const COUNTY_SHORT: Record<string, string> = {
  lienchiang: "連江", penghu: "澎湖", kinmen: "金門", taitung: "台東",
  hualien: "花蓮", nantou: "南投", miaoli: "苗栗", yunlin: "雲林",
  yilan: "宜蘭", keelung: "基隆", "chiayi-county": "嘉縣",
  "hsinchu-county": "竹縣", changhua: "彰化", pingtung: "屏東",
  "chiayi-city": "嘉市", "hsinchu-city": "竹市", taoyuan: "桃園",
  newtaipei: "新北", tainan: "台南", kaohsiung: "高雄",
  taichung: "台中", taipei: "台北",
};
const COUNTY_PIN: Record<string, { x: number; y: number }> = {
  lienchiang: { x: 19, y: 13.3 }, penghu: { x: 25, y: 88.5 },
  kinmen: { x: 8, y: 47 }, taitung: { x: 67, y: 60 },
  hualien: { x: 80, y: 40.5 }, nantou: { x: 54, y: 44.4 },
  miaoli: { x: 47, y: 27.6 }, yunlin: { x: 35, y: 50.9 },
  yilan: { x: 87, y: 21.1 }, keelung: { x: 86, y: 5.5 },
  "chiayi-county": { x: 27, y: 57.4 }, "hsinchu-county": { x: 52, y: 20.5 },
  changhua: { x: 39, y: 41.8 }, pingtung: { x: 45, y: 79.4 },
  "chiayi-city": { x: 41, y: 58.7 }, "hsinchu-city": { x: 58, y: 16.5 },
  taoyuan: { x: 62, y: 12 }, newtaipei: { x: 70, y: 6.8 },
  tainan: { x: 29, y: 66.5 }, kaohsiung: { x: 35, y: 74.2 },
  taichung: { x: 44, y: 35.4 }, taipei: { x: 78, y: 10.7 },
};
// S 級專屬像素徽章（22 枚縣市特色徽章，未 S 不顯示）
const COUNTY_BADGE_IMG: Record<string, string> = { lienchiang: badge01Img, penghu: badge02Img, kinmen: badge03Img, taitung: badge04Img, hualien: badge05Img, nantou: badge06Img, miaoli: badge07Img, yunlin: badge08Img, yilan: badge09Img, keelung: badge10Img, "chiayi-county": badge11Img, "hsinchu-county": badge12Img, changhua: badge13Img, pingtung: badge14Img, "chiayi-city": badge15Img, "hsinchu-city": badge16Img, taoyuan: badge17Img, newtaipei: badge18Img, tainan: badge19Img, kaohsiung: badge20Img, taichung: badge21Img, taipei: badge22Img };
function CountyMapPanel({ data, switching, onSwitch }: {
  data: GameData;
  switching: boolean;
  onSwitch: (countyId: string) => void;
}) {
  const s = data.state;
  const counties = data.catalog.counties;
  const [selectedId, setSelectedId] = useState(s.countyId);
  const [confirmSwitch, setConfirmSwitch] = useState(false);
  const selected = counties.find((c) => c.id === selectedId) ?? counties[0]!;
  const selStat = s.countyStats[selected.id];
  const selGrade = countyGrade(selected, selStat);
  const selLocked = selected.tier > s.countyUnlocked;
  const selCurrent = selected.id === s.countyId;
  const sCount = counties.filter((c) => countyGrade(c, s.countyStats[c.id]) === "S").length;
  const nextGrade = ["C", "B", "A", "S"].find((g) =>
    !selGrade || "CBAS".indexOf(g) > "CBAS".indexOf(selGrade));
  const req = nextGrade ? selected.reqs[nextGrade] : undefined;
  const progressRow = (label: string, cur: number, target: number, unit: string) => (
    <div key={label} className="flex items-center gap-2 text-[12px] font-bold tabular-nums">
      <span className="w-16 shrink-0 text-[var(--dim)]">{label}</span>
      <span className="h-2 min-w-0 flex-1 overflow-hidden border border-[#211e29] bg-black/30" style={{ borderRadius: 3 }} aria-hidden="true">
        <span className="block h-full bg-[var(--accent)]"
          style={{ width: `${Math.min(100, target > 0 ? (cur / target) * 100 : 100)}%` }} />
      </span>
      <span className="shrink-0">{fmt(cur)}/{fmt(target)}{unit}</span>
    </div>
  );
  return (
    <div>
      <p className="text-[13px] font-bold leading-snug text-[var(--dim)]">
        依夜市規模分級挑戰：同難度縣市任選進駐，任一縣市拿到 <span className="text-[#f0c94e]">S 級</span>開放下一難度全部縣市，
        22 縣市全 S 成為<span className="text-[#f0c94e]">台灣夜市王</span>（金招牌）。
        切換縣市等同重新開始，員工與客人收藏保留。
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] font-black tabular-nums">
        <span className="pixel-chip bg-[var(--surface)] px-2 py-1">S 級 {sCount}/22</span>
        <span className="pixel-chip bg-[var(--surface)] px-2 py-1">已解鎖難度 {s.countyUnlocked}/5</span>
        {s.nightKing && (
          <span className="pixel-chip flex items-center gap-1 bg-[#f0c94e] px-2 py-1 text-[#3d2f16]">
            <Crown size={13} aria-hidden="true" /> 台灣夜市王
          </span>
        )}
      </div>

      {/* 地圖：像素夜市風台灣島＋燈籠招牌節點 */}
      <div className="pixel-panel relative mt-2.5 overflow-hidden bg-[#10182e]"
        style={{ aspectRatio: "720 / 988" }}>
        <img src={taiwanMapImg} alt="像素風台灣夜市地圖，22 個縣市挑戰燈籠節點" draggable={false}
          className="absolute inset-0 h-full w-full object-cover" />
        {counties.map((c) => {
          const g = countyGrade(c, s.countyStats[c.id]);
          const locked = c.tier > s.countyUnlocked;
          const current = c.id === s.countyId;
          const pos = COUNTY_PIN[c.id] ?? { x: 50, y: 50 };
          return (
            <button key={c.id} type="button"
              onClick={() => { setSelectedId(c.id); setConfirmSwitch(false); }}
              aria-pressed={selectedId === c.id}
              aria-label={`${c.name} ${c.market}，難度 ${c.tier}${locked ? "，未解鎖" : g ? `，評級 ${g}` : ""}${g === "S" ? `，已獲得${c.badge}` : ""}${current ? "，目前進駐" : ""}`}
              className={`absolute flex h-[26px] -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-0.5 whitespace-nowrap border-2 px-1.5 text-[11px] font-black tracking-wide ${
                g === "S"
                  ? "border-[#8a6a1c] bg-[#f0c94e] text-[#3d2f16] shadow-[0_0_14px_4px_rgba(240,201,78,0.65)]"
                  : current
                    ? "border-[#f0c94e] bg-[#e8a04c] text-[#3d2f16] shadow-[0_0_12px_3px_rgba(232,160,76,0.7)]"
                    : locked
                      ? "border-[#211e29]/70 bg-[#26242f]/80 text-[#6f6a7d]"
                      : "border-[#211e29] bg-[#f6d9a0] text-[#3d2f16] shadow-[0_0_10px_2px_rgba(246,217,160,0.55)]"
              } ${selectedId === c.id ? "z-10 scale-125" : ""}`}
              style={{ left: `${pos.x}%`, top: `${pos.y}%`, borderRadius: 8, minWidth: 0, minHeight: 26 }}>
              {current && (
                <span className="absolute -top-4 left-1/2 flex -translate-x-1/2 items-center justify-center border border-[#211e29] bg-[var(--accent)] px-0.5 text-[var(--on-accent)]"
                  style={{ borderRadius: 4 }} aria-hidden="true">
                  <Store size={11} />
                </span>
              )}
              {g === "S" && (
                <img src={COUNTY_BADGE_IMG[c.id]} alt="" draggable={false}
                  className="pointer-events-none h-[20px] w-[20px] max-w-none object-contain [image-rendering:pixelated]" />
              )}
              {locked && <Lock size={10} aria-hidden="true" />}
              <span>{COUNTY_SHORT[c.id] ?? c.name}</span>
              {g && g !== "S" && <span className="text-[10px] opacity-80">{g}</span>}
            </button>
          );
        })}
      </div>

      {/* 選取縣市詳情：代表夜市、難度、係數、門檻進度、徽章 */}
      <section aria-label={`${selected.name}詳情`} className="pixel-panel mt-2.5 bg-[var(--surface)] px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <h3 className="pixel-title text-base">
            {selected.name}・{selected.market}
          </h3>
          <span className="pixel-chip bg-[var(--bg-deep)] px-1.5 py-0.5 text-[11px] font-black">難度 {selected.tier}</span>
          {selGrade && (
            <span className={`pixel-chip px-1.5 py-0.5 text-[11px] font-black ${selGrade === "S" ? "bg-[#f0c94e] text-[#3d2f16]" : "bg-[var(--accent)] text-[var(--on-accent)]"}`}>
              評級 {selGrade}
            </span>
          )}
          {selCurrent && <span className="pixel-chip bg-[var(--mint)] px-1.5 py-0.5 text-[11px] font-black text-[#1d2b24]">目前進駐</span>}
          {selLocked && <span className="pixel-chip bg-[var(--bg-deep)] px-1.5 py-0.5 text-[11px] font-black text-[var(--dim)]">未解鎖</span>}
        </div>
        <p className="mt-1 text-[12px] font-bold tabular-nums text-[var(--dim)]">
          人潮 ×{selected.crowd.toFixed(2)}・租金 ×{selected.rent.toFixed(2)}・價格容忍 ×{selected.priceTol.toFixed(2)}

        </p>
        {/* 縣市專屬背景預覽：22 縣市各一張，進駐後攤位後方就是這片街景；
            預覽同時把圖暖進快取，切換進駐換圖不閃爍 */}
        <figure className="relative mt-2 overflow-hidden border-2 border-[#211e29]" style={{ borderRadius: 8 }}>
          <img src={countyBackground(selected.id)}
            alt={`${selected.name}・${selected.market}進駐背景：${COUNTY_BACKGROUND_LANDMARK[selected.id] ?? ""}`}
            draggable={false}
            className="aspect-[16/9] w-full object-cover" />
          <figcaption className="absolute bottom-1.5 left-1.5 bg-[#14101f]/80 px-1.5 py-0.5 text-[11px] font-black text-[#f6d9a0]"
            style={{ borderRadius: 5 }}>
            進駐背景・{COUNTY_BACKGROUND_LANDMARK[selected.id] ?? selected.market}
          </figcaption>
        </figure>
        {selLocked ? (
          <p className="mt-1.5 text-[13px] font-bold text-[var(--dim)]">
            把任一難度 {selected.tier - 1} 縣市挑戰到 S 級，即可解鎖難度 {selected.tier} 全部縣市。
          </p>
        ) : req && nextGrade ? (
          <div className="mt-1.5 space-y-1" aria-label={`下一評級 ${nextGrade} 門檻進度`}>
            <p className="text-[12px] font-black">下一評級 {nextGrade} 門檻</p>
            {progressRow("攤位等級", selStat?.bestLevel ?? 1, req.level, " 級")}
            {progressRow("累計營業額", selStat?.revenue ?? 0, req.revenue, " 元")}
            {progressRow("最高口碑", selStat?.bestRep ?? 0, req.rep, "")}
          </div>
        ) : (
          <div className="mt-2 flex items-center gap-2.5">
            <img src={COUNTY_BADGE_IMG[selected.id]} alt={`${selected.name} S 級徽章`}
              draggable={false}
              className="h-16 w-16 shrink-0 object-contain drop-shadow-[0_0_10px_rgba(240,201,78,0.65)] [image-rendering:pixelated]" />
            <span>
              <span className="block text-[14px] font-black text-[#f0c94e]">S 級制霸！「{selected.badge}」</span>
              <span className="block text-[12px] font-bold text-[var(--dim)]">
                {selStat?.sAt ? `取得日期 ${selStat.sAt}` : "取得日期：舊紀錄未保存"}
              </span>
            </span>
          </div>
        )}
        {!selCurrent && !selLocked && (
          confirmSwitch ? (
            <div className="mt-2.5">
              <p className="text-[12px] font-bold leading-snug text-[var(--dim)]">
                切換到{selected.name}等同重新開始：攤位等級、錢、菜單、佈置與口碑重置；
                員工與客人收藏保留。確定嗎？
              </p>
              <div className="mt-1.5 flex gap-1.5">
                <button type="button" disabled={switching}
                  onClick={() => { setConfirmSwitch(false); onSwitch(selected.id); }}
                  className="pixel-btn ui-cta flex-1 px-3 py-2 font-black disabled:opacity-40">
                  確定切換進駐
                </button>
                <button type="button" onClick={() => setConfirmSwitch(false)}
                  className="pixel-btn bg-[var(--surface-2)] px-3 py-2 font-black">
                  取消
                </button>
              </div>
            </div>
          ) : (
            <button type="button" disabled={switching} onClick={() => setConfirmSwitch(true)}
              className="pixel-btn mt-2.5 w-full bg-[var(--accent)] px-3 py-2 font-black text-[var(--on-accent)] disabled:opacity-40">
              切換進駐{selected.name}（重新開始）
            </button>
          )
        )}
      </section>

      {/* 清單 1–22：順序編號、評級、鎖定、目前進駐 */}
      <ol className="mt-2.5 space-y-1" aria-label="22 縣市挑戰順序清單">
        {counties.map((c) => {
          const g = countyGrade(c, s.countyStats[c.id]);
          const locked = c.tier > s.countyUnlocked;
          const current = c.id === s.countyId;
          return (
            <li key={c.id}>
              <button type="button"
                onClick={() => { setSelectedId(c.id); setConfirmSwitch(false); }}
                aria-pressed={selectedId === c.id}
                aria-label={`第 ${c.order} 站 ${c.name} ${c.market}${locked ? "，未解鎖" : g ? `，評級 ${g}` : ""}${current ? "，目前進駐" : ""}`}
                className={`flex w-full items-center gap-2 border-2 px-2.5 py-1.5 text-left text-[13px] font-black tabular-nums ${
                  selectedId === c.id ? "border-[var(--accent)] bg-[var(--surface-2)]"
                  : "border-[#211e29] bg-[var(--surface)]"
                } ${locked ? "opacity-55" : ""}`}
                style={{ borderRadius: 9 }}>
                <img src={countyBackground(c.id)} alt="" draggable={false} loading="lazy"
                  className="h-8 w-14 shrink-0 border border-[#211e29] object-cover" style={{ borderRadius: 5 }} />
                <span className="min-w-0 flex-1 truncate">{c.name}・{c.market}</span>
                <span className="shrink-0 text-[11px] text-[var(--dim)]">難度 {c.tier}</span>
                {current && <MapPin size={13} className="shrink-0 text-[var(--mint)]" aria-hidden="true" />}
                {locked
                  ? <Lock size={13} className="shrink-0 text-[var(--dim)]" aria-hidden="true" />
                  : g
                    ? <span className={`flex shrink-0 items-center gap-1 ${g === "S" ? "text-[#f0c94e]" : "text-[var(--accent)]"}`}>
                        {g === "S" && <img src={COUNTY_BADGE_IMG[c.id]} alt="" draggable={false} className="h-5 w-5 object-contain [image-rendering:pixelated]" />}
                        {g} 級
                      </span>
                    : <span className="shrink-0 text-[11px] text-[var(--dim)]">未評級</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function GuestCollection({ collected, guestCounty, counties }: {
  collected: Record<string, number>;
  guestCounty: Record<string, string>;
  counties: CountyInfo[];
}) {
  // 大圖不常駐佔畫面：點小卡才彈出大卡，點背景或 X 關閉
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState<CardRarity | "all">("all");
  const guestPoses = openId ? guestPoseSrcs(openId) : [];
  const { pose: guestPose, pick: pickGuestPose } = usePose(openId, guestPoses.length);
  const cards = [...GUEST_CARDS].sort((a, b) =>
    RARITY_META[a.rarity].rank - RARITY_META[b.rarity].rank
    || a.id.localeCompare(b.id));
  const ownedCount = GUEST_CARDS.filter((c) => (collected[c.id] ?? 0) > 0).length;
  const visible = filter === "all" ? cards : cards.filter((c) => c.rarity === filter);
  // 未收集一律剪影＋問號（比照稀有客人）：成功交易後才亮起彩色與名字，
  // 不顯示接待次數。
  const imgFilter = (id: string) => {
    const n = collected[id] ?? 0;
    if (n === 0) return "brightness(0) opacity(.82)";
    return undefined;
  };
  const openIndex = openId ? visible.findIndex((c) => c.id === openId) : -1;
  const current = openIndex >= 0 ? visible[openIndex]! : null;
  const stepCard = (dir: 1 | -1) => {
    if (openIndex < 0 || visible.length === 0) return;
    const next = visible[(openIndex + dir + visible.length) % visible.length]!;
    setOpenId(next.id);
  };
  return (
    <div className="pixel-panel mb-3 overflow-hidden bg-[var(--surface)]">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-3 pt-3 sm:px-4">
        <Layers size={18} className="shrink-0 text-[var(--accent)]" />
        <h3 className="pixel-title whitespace-nowrap text-base">客人收藏卡</h3>
        <span className="pixel-chip bg-[var(--bg-deep)] px-2 py-0.5 text-[11px] font-black tabular-nums">
          已收集 {ownedCount}/{GUEST_CARDS.length}
        </span>
        <span className="text-[11px] font-bold text-[var(--dim)]">成功交易後亮起・常來升級銅／銀／金框・集滿 20/35/51 張人潮 +2%/+4%/+6%</span>
      </div>
      {/* 稀有度篩選：白 / 綠 / 藍 / 紫 / 金 / 暗金 */}
      <div className="flex flex-wrap gap-1.5 px-3 pt-2 sm:px-4" role="group" aria-label="依稀有度篩選收藏卡">
        <button
          type="button"
          aria-pressed={filter === "all"}
          onClick={() => setFilter("all")}
          className={`pixel-chip px-2.5 py-1.5 text-[12px] font-black sm:px-2 sm:py-0.5 sm:text-[11px] ${
            filter === "all" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface-2)] text-[var(--dim)]"
          }`}
        >
          全部
        </button>
        {RARITY_ORDER.map((r) => {
          const m = RARITY_META[r];
          const owned = GUEST_CARDS.filter(
            (c) => c.rarity === r && (collected[c.id] ?? 0) > 0).length;
          const total = GUEST_CARDS.filter((c) => c.rarity === r).length;
          return (
            <button
              key={r}
              type="button"
              aria-pressed={filter === r}
              aria-label={`${m.label}，已收集 ${owned}/${total}`}
              onClick={() => setFilter(filter === r ? "all" : r)}
              className="pixel-chip px-2.5 py-1.5 text-[12px] font-black tabular-nums sm:px-2 sm:py-0.5 sm:text-[11px]"
              style={{
                background: m.chipBg, color: m.chipText,
                outline: filter === r ? "2px solid var(--text)" : undefined,
                outlineOffset: 1,
              }}
            >
              {m.label} {owned}/{total}
            </button>
          );
        })}
      </div>

      {/* 卡冊格：每張小卡都有對應穿著風格的背景，點了才彈大圖 */}
      <div className="grid grid-cols-4 gap-2 px-3 pb-3.5 pt-2.5 sm:grid-cols-6 sm:gap-1.5 sm:px-4" role="group" aria-label="客人收藏卡，點卡看大圖">
        {visible.map((c) => {
          const m = RARITY_META[c.rarity];
          const n = collected[c.id] ?? 0;
          const locked = n === 0;
          // 熟客框：常來的客人卡框升級（不顯示次數，只看框）
          const tier = n >= 30 ? { label: "金框", color: "#f0c94e" }
            : n >= 15 ? { label: "銀框", color: "#d8dde6" }
            : n >= 5 ? { label: "銅框", color: "#d99a63" } : null;
          const bd = cardBackdrop(c.id);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setOpenId(c.id)}
              aria-label={`看大圖：${m.label} ${locked ? "未收集客人" : c.name}，${locked ? "成功交易後亮起" : tier ? `已收集，${tier.label}熟客` : "已收集"}`}
              className="relative border-2 border-[#211e29] p-[3px]"
              style={{
                background: m.frame, borderRadius: 9,
                boxShadow: tier
                  ? `0 0 0 2px ${tier.color}, 0 2px 8px rgba(0,0,0,.4)`
                  : "0 2px 6px rgba(0,0,0,.35)",
              }}
            >
              <span className="relative block overflow-hidden" style={{ aspectRatio: "3 / 4", borderRadius: 6 }}>
                <span className="absolute inset-0" aria-hidden="true"
                  style={{ background: bd.bg, filter: bd.hue }} />
                <span className="absolute inset-0" aria-hidden="true"
                  style={{ backgroundImage: bd.pattern, backgroundSize: bd.size, filter: bd.hue }} />
                <span className="absolute left-1/2 top-[42%] h-[62%] w-[78%] -translate-x-1/2 -translate-y-1/2 rounded-full" aria-hidden="true"
                  style={{ background: `radial-gradient(circle, ${bd.halo} 0%, transparent 68%)` }} />
                <SpriteImg
                  sprite={c.src}
                  className="absolute left-1/2 top-1/2"
                  style={{
                    width: "97%", aspectRatio: "225 / 288",
                    transform: "translate(-50%,-50%)",
                                        filter: imgFilter(c.id),
                  }}
                />
                {tier && (
                  <span className="absolute right-0.5 top-0.5 px-1 text-[9px] font-black text-[#211e29]"
                    style={{ background: tier.color, borderRadius: 4, border: "1px solid #211e29" }}
                    aria-hidden="true">{tier.label}</span>
                )}
                {locked && (
                  <span className="absolute left-1/2 top-[34%] -translate-x-1/2 text-lg font-black text-[#f0d488]"
                    style={{ textShadow: "1px 1px 0 #211e29" }} aria-hidden="true">?</span>
                )}
                {/* 名字條：收集後顯示名字（含稀有客人），未收集是？？？ */}
                <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-[rgba(20,16,28,.88)] via-[rgba(20,16,28,.55)] to-transparent px-0.5 pb-0.5 pt-2.5 text-center text-[10px] font-black leading-tight text-white"
                  aria-hidden="true">
                  {locked ? "？？？" : c.name}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* 大卡彈窗：點小卡才出現，背景依穿著風格配好 */}
      {current && (() => {
        const meta = RARITY_META[current.rarity];
        const count = collected[current.id] ?? 0;
        const isMystery = current.id === "mystery";
        const locked = count === 0;
        const bd = cardBackdrop(current.id);
        return portalToGame(
          <div
            className="absolute inset-0 z-[260] flex items-center justify-center bg-[#14121a]/80 p-3"
            role="dialog" aria-modal="true"
            aria-label={`${locked ? "未收集客人" : current.name}收藏卡大圖`}
            onClick={() => setOpenId(null)}
          >
            <div className="anim-pop-in relative flex items-stretch gap-2"
              onClick={(e) => e.stopPropagation()}>
              <div style={{ width: "min(340px, calc(92vw - 24px), calc((100dvh - 300px) * 0.75))" }}>
              <div
                className="border-[3px] border-[#211e29] p-[7px]"
                style={{
                  background: meta.frame, borderRadius: 16,
                  boxShadow: `0 14px 34px rgba(0,0,0,.55), 0 0 24px ${meta.glow}`,
                }}
              >
                <div className="overflow-hidden bg-[#2c2936]" style={{ borderRadius: 11 }}>
                  <div className="relative" style={{ aspectRatio: "3 / 4" }}>
                    <span className="absolute inset-0" aria-hidden="true"
                      style={{ background: bd.bg, filter: bd.hue }} />
                    <span className="absolute inset-0" aria-hidden="true"
                      style={{ backgroundImage: bd.pattern, backgroundSize: bd.size, filter: bd.hue }} />
                    <span className="absolute left-1/2 top-[42%] h-[66%] w-[82%] -translate-x-1/2 -translate-y-1/2 rounded-full" aria-hidden="true"
                      style={{ background: `radial-gradient(circle, ${bd.halo} 0%, transparent 68%)` }} />
                    <SpriteImg
                      sprite={locked ? current.src : (guestPoses[guestPose]?.src ?? current.src)}
                      alt={locked ? "未收集客人剪影" : `${current.name}收藏卡・${guestPoses[guestPose]?.label ?? ""}動作`}
                      className="absolute left-1/2 top-1/2"
                      style={{
                        width: "97%", aspectRatio: "225 / 288",
                        transform: "translate(-50%,-50%)",
                                                filter: imgFilter(current.id),
                      }}
                    />
                    {count > 0 && (
                      <span className="absolute left-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#211e29] bg-[#8fb8a4] text-[#211e29]"
                        role="img" aria-label="已收集">
                        <Check size={16} strokeWidth={3.5} aria-hidden="true" />
                      </span>
                    )}
                    {locked && (
                      <span className="pixel-title absolute left-1/2 top-[38%] -translate-x-1/2 text-4xl text-[#f0d488]"
                        style={{ textShadow: "0 0 14px rgba(240,212,136,.8), 2px 2px 0 #211e29" }}
                        aria-hidden="true">
                        ?
                      </span>
                    )}
                  </div>
                  {!locked && (
                    <PoseRow poses={guestPoses} pose={guestPose} onPick={pickGuestPose} icons={POSE_ICONS} />
                  )}
                  <div className="px-3 py-2.5 text-center">
                    <p className="text-[15px] font-black leading-tight">
                      {locked ? "？？？" : current.name}
                      <span className="ml-1.5 text-[11px] font-bold text-[var(--dim)]">
                        {isMystery ? "稀有客人" : current.gender === "female" ? "女生" : "男生"}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[12px] leading-snug text-[var(--dim)]">
                      {locked
                        ? isMystery
                          ? "極少數夜晚才會出現的稀有客人，成功交易後才會亮起並揭開面具。"
                          : "來訪並成功交易後才會亮起，名字也會揭曉。"
                        : current.desc}
                    </p>
                    <p className="mt-1 flex items-center justify-center gap-1 text-[12px] font-black text-[var(--accent)]">
                      <MapPin size={12} aria-hidden="true" />
                      出沒：{(() => {
                        const cid = guestCounty[current.id];
                        const c = cid ? counties.find((x) => x.id === cid) : undefined;
                        return c ? `${c.name}・${c.market}` : "全台夜市";
                      })()}
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-2.5 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => stepCard(-1)}
                  aria-label="上一張收藏卡"
                  className="pixel-btn flex h-11 w-11 items-center justify-center bg-[var(--surface)] text-[var(--accent)]"
                  style={{ borderRadius: 999 }}
                >
                  <ChevronDown size={20} className="rotate-90" aria-hidden="true" />
                </button>
                <span className="text-[12px] font-black tabular-nums text-white/85">
                  {openIndex + 1} / {visible.length}
                </span>
                <button
                  type="button"
                  onClick={() => stepCard(1)}
                  aria-label="下一張收藏卡"
                  className="pixel-btn flex h-11 w-11 items-center justify-center bg-[var(--surface)] text-[var(--accent)]"
                  style={{ borderRadius: 999 }}
                >
                  <ChevronDown size={20} className="-rotate-90" aria-hidden="true" />
                </button>
              </div>
              </div>
              <button
                type="button"
                onClick={() => setOpenId(null)}
                aria-label="關閉大圖"
                className="pixel-btn absolute -right-2 -top-2 flex h-11 w-11 items-center justify-center bg-[var(--surface)] text-[var(--text)]"
                style={{ borderRadius: 999 }}
              >
                <X size={19} aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

// ------------------------------------------------------------ staff gacha
// 員工抽卡 + 分工：點餐 1 人、給餐 1 人、製作多人，老闆與員工都可休息。
// 數值：速度（製作出餐）、魅力（買氣，站前台最有效）、品質、服務（點餐/給餐快慢）。
// 體力：上崗消耗、休息回復 60，低於 60 效率分段下降（數值已含體力修正）；
// 低於 30 疲勞警告，歸零強制休息（老闆歸零效率 35%），員工餐可立即回復。

const RARITY_STYLE: Record<string, { bg: string; label: string; cardBg: string; halo: string }> = {
  SSR: {
    bg: "linear-gradient(135deg,#e3c98f,#c98a2c)", label: "SSR",
    cardBg: "linear-gradient(180deg,#6b5322 0%,#4a3a1e 55%,#33291a 100%)",
    halo: "rgba(227,201,143,.55)",
  },
  SR: {
    bg: "linear-gradient(135deg,#b48ec9,#7d5ba6)", label: "SR",
    cardBg: "linear-gradient(180deg,#4d3a63 0%,#3a2c4e 55%,#2a2138 100%)",
    halo: "rgba(180,142,201,.5)",
  },
  R: {
    bg: "linear-gradient(135deg,#8fb8d9,#5b7fa6)", label: "R",
    cardBg: "linear-gradient(180deg,#33506b 0%,#283e54 55%,#1f2f40 100%)",
    halo: "rgba(143,184,217,.45)",
  },
  N: {
    bg: "linear-gradient(135deg,#9a958c,#6e6a62)", label: "N",
    cardBg: "linear-gradient(180deg,#4a4740 0%,#3a3833 55%,#2c2a26 100%)",
    halo: "rgba(190,182,170,.4)",
  },
};

function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <span className="flex items-center gap-1.5 text-[11px] font-bold">
      <span className="min-w-3.5 shrink-0 whitespace-nowrap text-[var(--dim)]">{label}</span>
      <span className="h-2 min-w-0 flex-1 overflow-hidden bg-white/10" style={{ borderRadius: 3 }}>
        <span className="block h-full" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
      </span>
      <span className="w-6 shrink-0 text-right tabular-nums">{value}</span>
    </span>
  );
}

type DrawResult = {
  cardId: string; rarity: string; isNew: boolean; level: number; decomposed?: number;
};
const DECOMPOSE_VALUE: Record<string, number> = { N: 80, R: 150, SR: 300, SSR: 600 };

function StaffPanel(props: {
  data: GameData;
  auth: { accountId: string; token: string };
  onChanged: () => void;
  setToast: (msg: string) => void;
}) {
  const { data } = props;
  const s = data.state;
  const [results, setResults] = useState<DrawResult[] | null>(null);
  const [confirmTen, setConfirmTen] = useState(false);
  // 員工牌點按彈大卡：list 是可左右切換的同組牌（名冊／未招募／抽卡結果）
  const [openStaff, setOpenStaff] = useState<{ id: string; list: string[] } | null>(null);
  const staffPoses = openStaff ? staffPoseSrcs(openStaff.id) : [];
  const { pose: staffPose, pick: pickStaffPose } = usePose(openStaff?.id ?? null, staffPoses.length);
  const team = teamSummary(data);
  const cap = [2, 4, 5, 6, 7, 8][s.stallLevel - 1] ?? 3;
  const gacha = data.catalog.gacha;
  const pityLeft = Math.max(0, gacha.pitySsr - s.gachaPity);
  const allMaxed = data.catalog.staffCards.every((c) =>
    s.staffRoster.some((r) => r.cardId === c.id) && staffLevelOf(data, c.id) >= 5);
  // 一鍵輪休建議：體力<30 的上崗者改休息，體力>=60 的休息者遞補專長崗
  const [rotating, setRotating] = useState(false);
  const tiredDuty = team.duty.filter((d) => d.stamina < 30);
  const freshRest = ["owner", ...s.staffRoster.map((r) => r.cardId)].filter((id) =>
    roleOfMember(data, id) === "rest" && !isForcedRest(data, id)
    && staminaOf(data, id) >= 60);
  const rotateSuggestion = async () => {
    if (rotating) return;
    setRotating(true);
    try {
      const capNow = cap;
      let dutyCount = team.duty.length;
      const takenRoles = new Set<StaffRole>(team.duty
        .filter((d) => d.stamina >= 30).map((d) => d.role));
      for (const d of tiredDuty) {
        await api.assignStaffRole({ ...props.auth, memberId: d.id, role: "rest" });
        dutyCount -= 1;
      }
      for (const id of freshRest) {
        if (dutyCount >= capNow) break;
        const specialty = (staffCardOf(data, id)?.specialty ?? "cook") as StaffRole;
        const role: StaffRole = specialty !== "cook" && takenRoles.has(specialty)
          ? "cook" : specialty;
        const res = await api.assignStaffRole({ ...props.auth, memberId: id, role });
        if (res.ok) { dutyCount += 1; takenRoles.add(role); }
      }
      props.setToast(tiredDuty.length > 0
        ? `已安排 ${tiredDuty.length} 位疲勞員工休息，體力充足的遞補上崗`
        : "已安排體力充足的員工遞補上崗");
      props.onChanged();
    } catch {
      props.setToast("輪休安排失敗，請再試一次");
    } finally {
      setRotating(false);
    }
  };
  const decompose = useMutation({
    mutationFn: (memberId: string) => api.decomposeStaff({ ...props.auth, memberId }),
    onSuccess: (res) => { props.setToast(res.message); if (res.ok) props.onChanged(); },
    onError: () => props.setToast("分解失敗，請再試一次"),
  });

  const draw = useMutation({
    mutationFn: (count: 1 | 10) => api.drawStaff({ ...props.auth, count }),
    onSuccess: (res) => {
      if (!res.ok) { props.setToast(res.message); return; }
      setResults(res.results);
      props.setToast(res.message);
      props.onChanged();
    },
    onError: () => props.setToast("抽卡失敗，請再試一次"),
  });
  const assign = useMutation({
    mutationFn: (args: { memberId: string; role: StaffRole }) =>
      api.assignStaffRole({ ...props.auth, ...args }),
    onSuccess: (res) => { props.setToast(res.message); if (res.ok) props.onChanged(); },
    onError: () => props.setToast("指派失敗，請再試一次"),
  });
  const meal = useMutation({
    mutationFn: (memberId: string) => api.buyStaffMeal({ ...props.auth, memberId }),
    onSuccess: (res) => { props.setToast(res.message); if (res.ok) props.onChanged(); },
    onError: () => props.setToast("買員工餐失敗，請再試一次"),
  });
  const train = useMutation({
    mutationFn: (memberId: string) => api.trainStaff({ ...props.auth, memberId }),
    onSuccess: (res) => { props.setToast(res.message); if (res.ok) props.onChanged(); },
    onError: () => props.setToast("訓練失敗，請再試一次"),
  });

  const memberIds = ["owner", ...s.staffRoster.map((r) => r.cardId)];
  const rarityRank: Record<string, number> = { SSR: 0, SR: 1, R: 2, N: 3 };
  const sortedMembers = [...memberIds].sort((a, b) => {
    if (a === "owner") return -1;
    if (b === "owner") return 1;
    return (rarityRank[staffCardOf(data, a)?.rarity ?? "N"] ?? 3)
      - (rarityRank[staffCardOf(data, b)?.rarity ?? "N"] ?? 3);
  });
  const unowned = data.catalog.staffCards.filter(
    (c) => !s.staffRoster.some((r) => r.cardId === c.id));

  const slotName = (role: "cashier" | "server") => {
    const m = team.duty.find((d) => d.role === role);
    return m ? staffCardOf(data, m.id)?.name ?? m.id : "其他人遞補";
  };

  const activeBonds = data.catalog.bonds.filter((bond) =>
    bond.members.every((id) => team.duty.some((d) => d.id === id)));
  return (
    <section aria-label="員工招募與分工">
      {/* 抽卡：一列搞定，不佔畫面 */}
      <div className="pixel-panel bg-[var(--surface)] px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="flex items-center gap-1 text-sm font-black">
            <Dices size={16} className="text-[var(--accent)]" aria-hidden="true" /> 抽卡
          </span>
          <span className="pixel-chip bg-[var(--bg-deep)] px-1.5 py-0.5 text-[11px] font-black tabular-nums">
            {s.staffRoster.length}/{data.catalog.staffCards.length} 位
          </span>
          <span className="pixel-chip px-1.5 py-0.5 text-[10px] font-black text-[#3d2f16]" style={{ background: RARITY_STYLE.SSR!.bg }}
            title={`SSR ${Math.round(gacha.ssrRate * 100)}%，保底再 ${pityLeft} 抽必出`}>
            SSR {Math.round(gacha.ssrRate * 100)}%・保底 {pityLeft}
          </span>
          <span className="pixel-chip px-1.5 py-0.5 text-[10px] font-black text-white" style={{ background: RARITY_STYLE.SR!.bg }}>
            SR {Math.round(gacha.srRate * 100)}%
          </span>
          <span className="pixel-chip px-1.5 py-0.5 text-[10px] font-black text-white" style={{ background: RARITY_STYLE.R!.bg }}>
            R {Math.round(gacha.rRate * 100)}%
          </span>
          <span className="pixel-chip bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px] font-black text-[var(--dim)]">
            N {100 - Math.round((gacha.ssrRate + gacha.srRate + gacha.rRate) * 100)}%・30 抽保底 SSR
          </span>
          <span className="ml-auto flex gap-1.5">
            <button
              type="button"
              disabled={draw.isPending || s.money < gacha.singleCost}
              onClick={() => { setConfirmTen(false); draw.mutate(1); }}
              aria-label={`單抽員工，${gacha.singleCost} 元。重複抽到同一人升星，數值 +4%`}
              className="pixel-btn flex min-h-[44px] items-center gap-1 bg-[var(--accent)] px-3 py-2 text-sm font-black text-[var(--on-accent)] tabular-nums disabled:opacity-45 sm:min-h-0 sm:py-1.5"
            >
              <Dices size={15} aria-hidden="true" /> 單抽 {fmt(gacha.singleCost)}
            </button>
            <button
              type="button"
              disabled={draw.isPending || s.money < gacha.tenCost}
              onClick={() => {
                if (!confirmTen) {
                  setConfirmTen(true);
                  setTimeout(() => setConfirmTen(false), 4000);
                  return;
                }
                setConfirmTen(false);
                draw.mutate(10);
              }}
              aria-label={confirmTen
                ? `確定十連抽員工，扣 ${gacha.tenCost} 元`
                : `十連抽員工，${gacha.tenCost} 元，保底 SR 以上`}
              className="pixel-btn ui-cta flex min-h-[44px] items-center gap-1 px-3 py-2 text-sm font-black tabular-nums disabled:opacity-45 sm:min-h-0 sm:py-1.5"
            >
              <Sparkles size={15} aria-hidden="true" /> {confirmTen ? `確定 ${fmt(gacha.tenCost)}？` : `十連 ${fmt(gacha.tenCost)}`}
            </button>
          </span>
        </div>
        {(allMaxed || s.money < gacha.singleCost) && (
          <p className="mt-1 text-[11px] font-bold text-[var(--dim)]" role="status">
            {allMaxed
              ? "全員滿星：再抽到的重複卡自動分解兌換（N80／R150／SR300／SSR600 元）"
              : `錢不夠抽卡（目前 ${fmt(s.money)} 元）`}
          </p>
        )}
        {results && (
          <div className="mt-2" role="status" aria-label="抽卡結果">
            <div className={`grid gap-1.5 ${results.length > 1 ? "grid-cols-5" : "grid-cols-1 justify-items-center"}`}>
              {results.map((r, i) => {
                const card = staffCardOf(data, r.cardId);
                return (
                  <button
                    key={`${r.cardId}-${i}`}
                    type="button"
                    onClick={() => setOpenStaff({
                      id: r.cardId,
                      list: [...new Set(results.map((x) => x.cardId))],
                    })}
                    aria-label={`看大圖：${r.rarity} ${card?.name ?? r.cardId}`}
                    className={`anim-pop-in pixel-panel flex flex-col items-center px-1 pb-1.5 pt-1 ${results.length > 1 ? "w-full" : "w-[220px]"}`}
                    style={{
                      animationDelay: `${i * 90}ms`,
                      background: RARITY_STYLE[r.rarity]?.cardBg,
                    }}
                  >
                    <span className="pixel-chip px-1.5 py-px text-[10px] font-black text-white"
                      style={{ background: RARITY_STYLE[r.rarity]?.bg }}>
                      {r.rarity}
                    </span>
                    <SpriteImg
                      sprite={staffIdleSrc(r.cardId)}
                      className={`mx-auto max-w-full ${results.length > 1 ? "h-[60px]" : "h-[132px]"}`}
                      style={{ aspectRatio: "360 / 288" }}
                    />
                    <span className="w-full truncate text-center text-[11px] font-black leading-tight">
                      {card?.name}
                    </span>
                    <span className={`text-[10px] font-black ${r.isNew ? "text-[var(--mint)]" : "text-[var(--accent)]"}`}>
                      {r.isNew ? "NEW!"
                        : (r.decomposed ?? 0) > 0 ? `分解 +${r.decomposed} 元`
                        : `升星 Lv.${r.level}`}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setResults(null)}
              className="pixel-chip mx-auto mt-1.5 block bg-[var(--surface-2)] px-5 py-2 text-[13px] font-black sm:py-1 sm:text-xs"
            >
              收下
            </button>
          </div>
        )}
      </div>

      {/* 分工總覽：一條看完 */}
      <div className="mt-2 pixel-panel bg-[var(--surface)] px-3 py-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-black tabular-nums">
          <span className="flex items-center gap-1">
            <Users size={14} className="text-[var(--accent)]" aria-hidden="true" />
            上崗 {team.duty.length}/{cap}
          </span>
          <span className="pixel-chip flex items-center gap-1 bg-[var(--bg-deep)] px-1.5 py-0.5" title="點餐（限 1 人）">
            <Coins size={12} className="text-[var(--accent)]" aria-hidden="true" />{slotName("cashier")}
          </span>
          <span className="pixel-chip flex items-center gap-1 bg-[var(--bg-deep)] px-1.5 py-0.5" title={`製作 ${team.cooks.length} 人`}>
            <ChefHat size={12} className="text-[var(--accent)]" aria-hidden="true" />
            {team.cooks.map((d) => staffCardOf(data, d.id)?.name).join("、") || "遞補"}
          </span>
          <span className="pixel-chip flex items-center gap-1 bg-[var(--bg-deep)] px-1.5 py-0.5" title="給餐（限 1 人）">
            <HandPlatter size={12} className="text-[var(--accent)]" aria-hidden="true" />{slotName("server")}
          </span>
          <span className="ml-auto text-[11px] font-bold text-[var(--dim)]"
            title="買氣／產能／品質／薪水">
            買氣 {team.demandPct >= 0 ? "+" : ""}{team.demandPct}%・產能 {team.capacity}・品質 {team.cookQuality}・薪 {fmt(team.wages)}
          </span>
        </div>
        {team.duty.length === 0 ? (
          <p className="mt-1 flex items-center gap-1 text-[11px] font-black text-[#d9a79c]" role="alert">
            <Armchair size={13} aria-hidden="true" />
            {memberIds.some((id) => isForcedRest(data, id))
              ? "有人體力歸零強制休息中——買員工餐回復，或讓老闆上崗，今晚才開得了攤"
              : "全員休息中，今晚開不了攤，至少指派一位上崗"}
          </p>
        ) : (!team.cashier || !team.server || team.cooks.length === 0) && (
          <p className="mt-1 text-[11px] font-bold text-[#e3c98f]">
            {team.duty.length <= 1
              ? "一人三崗輪流跑，會比較忙、體力消耗也更高"
              : "缺崗由其他人移動遞補，速度較慢"}
          </p>
        )}
        <p className="mt-1 flex items-center gap-1 text-[11px] font-bold text-[var(--dim)]">
          <Zap size={12} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
          上崗消耗體力（製作最累），休息回復 {STAMINA_REST_RECOVER}；低於 30 疲勞警告，歸零強制休息（老闆歸零效率 35%）；員工餐 {STAMINA_MEAL_COST} 元回復 {STAMINA_MEAL_RECOVER}，每人每晚一次
        </p>
        {(tiredDuty.length > 0 || (team.duty.length < cap && freshRest.length > 0)) && (
          <button
            type="button"
            disabled={rotating}
            onClick={() => void rotateSuggestion()}
            aria-label={tiredDuty.length > 0
              ? `一鍵輪休：${tiredDuty.length} 位體力低於 30 的上崗員工改休息，體力充足的遞補`
              : "一鍵補位：安排體力充足的休息員工上崗"}
            className="pixel-btn mt-1.5 flex w-full items-center justify-center gap-1.5 bg-[var(--accent)] px-3 py-2 text-[13px] font-black text-[var(--on-accent)] disabled:opacity-50"
          >
            <Armchair size={15} aria-hidden="true" />
            {rotating ? "安排中…"
              : tiredDuty.length > 0
                ? `一鍵輪休（${tiredDuty.length} 位疲勞）`
                : "一鍵補位上崗"}
          </button>
        )}
        {/* 羈絆：收合，只標觸發中數量，展開才看細節 */}
        <details className="mt-1.5">
          <summary className="flex cursor-pointer items-center gap-1.5 text-[12px] font-black"
            aria-label={`員工羈絆，觸發中 ${activeBonds.length} 組，點開看全部`}>
            <Sparkles size={13} className="text-[var(--accent)]" aria-hidden="true" />
            羈絆
            <span className={`pixel-chip px-1.5 py-px text-[10px] tabular-nums ${activeBonds.length > 0 ? "bg-[#5f7268] text-white" : "bg-[var(--bg-deep)] text-[var(--dim)]"}`}>
              觸發中 {activeBonds.length}/{data.catalog.bonds.length}
            </span>
            {activeBonds.map((b) => (
              <span key={b.id} className="pixel-chip bg-[#5f7268] px-1.5 py-px text-[10px] text-white">{b.name}</span>
            ))}
          </summary>
          <ul className="mt-1.5 space-y-1">
            {data.catalog.bonds.map((bond) => {
              const active = activeBonds.some((b) => b.id === bond.id);
              const names = bond.members
                .map((id) => staffCardOf(data, id)?.name ?? id).join(" × ");
              return (
                <li key={bond.id}
                  className={`flex flex-wrap items-center gap-x-2 pixel-chip px-2 py-1 text-[11px] font-bold ${
                    active ? "bg-[#5f7268] text-white" : "bg-[var(--bg-deep)] text-[var(--dim)]"
                  }`}>
                  <span className="font-black">{bond.name}</span>
                  <span className="min-w-0 truncate">{names}</span>
                  <span className="ml-auto shrink-0 tabular-nums">{bond.desc}</span>
                </li>
              );
            })}
          </ul>
        </details>
      </div>

      {/* 員工清單：圖片＋名字一次列出（老闆＋已招募＋未招募），
          已指派工作用 icon 標記；能力與指派點開明細才呈現 */}
      <p className="mt-2.5 flex items-center gap-1.5 text-[12px] font-black">
        <Users size={14} className="text-[var(--accent)]" aria-hidden="true" />
        員工清單
        <span className="text-[11px] font-bold text-[var(--dim)]">
          點牌看能力・指派工作
        </span>
        <span className="ml-auto flex items-center gap-1.5 text-[10px] font-bold text-[var(--dim)]">
          <span className="flex items-center gap-0.5"><Coins size={11} className="text-[var(--accent)]" aria-hidden="true" />點餐</span>
          <span className="flex items-center gap-0.5"><ChefHat size={11} className="text-[var(--accent)]" aria-hidden="true" />製作</span>
          <span className="flex items-center gap-0.5"><HandPlatter size={11} className="text-[var(--accent)]" aria-hidden="true" />給餐</span>
        </span>
      </p>
      <ul className="mt-1.5 grid grid-cols-4 gap-1.5 sm:grid-cols-6">
        {[...sortedMembers, ...unowned.map((c) => c.id)].map((id) => {
          const owned = id === "owner" || s.staffRoster.some((r) => r.cardId === id);
          const stats = staffStatsOf(data, id);
          const card = stats.card;
          const role = owned ? roleOfMember(data, id) : "rest";
          const rarity = RARITY_STYLE[card.rarity] ?? RARITY_STYLE.N!;
          const forced = owned && isForcedRest(data, id);
          const RoleIcon = role === "cashier" ? Coins
            : role === "cook" ? ChefHat
            : role === "server" ? HandPlatter : null;
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => setOpenStaff({
                  id,
                  list: [...sortedMembers, ...unowned.map((c) => c.id)],
                })}
                aria-label={owned
                  ? `${card.rarity} ${card.name}，${forced ? "強制休息中" : role === "rest" ? "今晚休息" : `已指派${ROLE_LABEL[role]}`}，體力 ${Math.round(stats.stamina)}。點開看能力並指派工作`
                  : `${card.rarity} ${card.name}，未招募。點開看能力`}
                className="relative block w-full overflow-hidden border-2 border-[#211e29]"
                style={{ aspectRatio: "4 / 5", borderRadius: 10, background: rarity.cardBg }}
              >
                <span className="absolute left-1/2 top-[46%] h-[72%] w-[92%] -translate-x-1/2 -translate-y-1/2 rounded-full" aria-hidden="true"
                  style={{ background: `radial-gradient(circle, ${rarity.halo} 0%, transparent 68%)` }} />
                <SpriteImg
                  sprite={staffIdleSrc(id)}
                  className={`absolute left-1/2 top-1/2 max-w-[98%] ${owned ? "" : "opacity-45 grayscale"}`}
                  style={{
                    transform: "translate(-50%,-50%)",
                    aspectRatio: "360 / 288",
                    height: "63%",
                  }}
                />
                {owned && RoleIcon && (
                  <span className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#211e29] bg-[var(--accent)] text-[var(--on-accent)]"
                    title={`已指派${ROLE_LABEL[role]}`} aria-hidden="true">
                    <RoleIcon size={13} />
                  </span>
                )}
                {forced && (
                  <span className="pixel-chip absolute right-1 top-1 bg-[#a83a2e] px-1 py-px text-[8px] font-black leading-none text-white">
                    強制休息
                  </span>
                )}
                {owned && (
                  <span className="absolute inset-x-1 bottom-[22px] block h-[5px] overflow-hidden rounded-full bg-[rgba(20,16,28,.55)]" aria-hidden="true">
                    <span className="block h-full rounded-full"
                      style={{
                        width: `${Math.max(0, Math.min(100, stats.stamina))}%`,
                        background: stats.stamina < 30 ? "#d96a5a" : stats.stamina < 60 ? "#e3c98f" : "#8fb8a4",
                      }} />
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 truncate bg-[rgba(24,20,32,.72)] px-0.5 py-0.5 text-center text-[10px] font-black leading-tight text-white">
                  {card.name}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {/* 員工大卡彈窗：點名冊／未招募／抽卡結果的牌才出現 */}
      {openStaff && (() => {
        const idx = openStaff.list.indexOf(openStaff.id);
        const stats = staffStatsOf(data, openStaff.id);
        const card = stats.card;
        const rarity = RARITY_STYLE[card.rarity] ?? RARITY_STYLE.N!;
        const owned = openStaff.id === "owner"
          || s.staffRoster.some((r) => r.cardId === openStaff.id);
        const role = roleOfMember(data, openStaff.id);
        const step = (dir: 1 | -1) => {
          const next = openStaff.list[(idx + dir + openStaff.list.length) % openStaff.list.length];
          if (next) setOpenStaff({ id: next, list: openStaff.list });
        };
        return portalToGame(
          <div
            className="absolute inset-0 z-[260] flex items-center justify-center bg-[#14121a]/80 p-3"
            role="dialog" aria-modal="true"
            aria-label={`${card.name}員工卡大圖`}
            onClick={() => setOpenStaff(null)}
          >
            <div className="anim-pop-in relative flex items-stretch gap-2"
              onClick={(e) => e.stopPropagation()}>
              <div style={{ width: owned
                ? "min(324px, calc(92vw - 96px), calc((100dvh - 440px) * 0.75))"
                : "min(340px, calc(92vw - 24px), calc((100dvh - 340px) * 0.75))" }}>
              <div
                className="border-[3px] border-[#211e29] p-[7px]"
                style={{
                  background: rarity.bg, borderRadius: 16,
                  boxShadow: "0 14px 34px rgba(0,0,0,.55)",
                }}
              >
                <div className="overflow-hidden bg-[#2c2936]" style={{ borderRadius: 11 }}>
                  <div className="relative" style={{ aspectRatio: "3 / 4", background: rarity.cardBg }}>
                    <span className="absolute left-1/2 top-[46%] h-[72%] w-[92%] -translate-x-1/2 -translate-y-1/2 rounded-full" aria-hidden="true"
                      style={{ background: `radial-gradient(circle, ${rarity.halo} 0%, transparent 68%)` }} />
                    <SpriteImg
                      sprite={staffPoses[staffPose]?.src ?? staffIdleSrc(openStaff.id)}
                      alt={`${card.name}員工卡・${staffPoses[staffPose]?.label ?? ""}動作`}
                      className="absolute left-1/2 top-1/2 max-w-[99%]"
                      style={{
                        transform: "translate(-50%,-50%)",
                        aspectRatio: "360 / 288",
                        height: "59%",
                        filter: owned ? undefined : "grayscale(.45) opacity(.85)",
                      }}
                    />
                    <span className="absolute right-2 top-2 border-2 border-[#211e29] bg-[rgba(38,34,46,.92)] px-1.5 py-0.5 text-[11px] font-black tabular-nums text-white"
                      style={{ borderRadius: 6 }}>
                      {owned
                        ? `${"★".repeat(stats.level)}${"☆".repeat(5 - stats.level)}`
                        : "未招募"}
                    </span>
                  </div>
                  <PoseRow poses={staffPoses} pose={staffPose} onPick={pickStaffPose} icons={STAFF_POSE_ICONS} />
                  <div className="px-3 py-2.5">
                    <p className="text-center text-[16px] font-black leading-tight">
                      {card.name}
                      <span className="ml-1.5 text-[11px] font-bold text-[var(--dim)]">
                        {ROLE_LABEL[card.specialty as StaffRole] ?? card.specialty}專長
                        {owned && `・目前${ROLE_LABEL[role]}`}
                        ・{openStaff.id === "owner" ? "免薪" : `薪 ${fmt(stats.wage)}`}
                      </span>
                    </p>
                    <p className="mt-0.5 text-center text-[12px] leading-snug text-[var(--dim)]">
                      {card.desc}
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5">
                      <StatBar label="速度" value={stats.speed} color="#c98a6a" />
                      <StatBar label="魅力" value={stats.charm} color="#d98ab0" />
                      <StatBar label="品質" value={stats.quality} color="#8fb8a4" />
                      <StatBar label="服務" value={stats.service} color="#8fb8d9" />
                    </div>
                    {owned && (
                      <div className="mt-2">
                        <StaminaBar value={stats.stamina} />
                        <p className="mt-0.5 text-center text-[11px] font-bold text-[var(--dim)]">
                          {isForcedRest(data, openStaff.id)
                            ? "體力歸零強制休息中，休息一晚或買員工餐回復後才能上崗"
                            : openStaff.id === "owner" && stats.stamina <= 0
                              ? "老闆體力歸零，硬撐效率只剩 35%"
                              : role === "rest"
                                ? `今晚休息，體力回復 ${STAMINA_REST_RECOVER}`
                                : stats.stamina < 30
                                  ? `疲勞警告，效率 ${Math.round(stats.staminaFactor * 100)}%`
                                  : stats.stamina < 60
                                    ? `體力不足，效率 ${Math.round(stats.staminaFactor * 100)}%`
                                    : "體力充足，今晚全效"}
                        </p>
                      </div>
                    )}
                    {owned && (() => {
                      const ateMeal = s.staffMealNight[openStaff.id] === s.nightCount;
                      const mealBlocked = meal.isPending || stats.stamina >= 100
                        || ateMeal || s.money < STAMINA_MEAL_COST;
                      const copies = s.staffRoster.find((r) => r.cardId === openStaff.id)?.copies ?? 0;
                      return (
                        <div className="mt-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              disabled={mealBlocked}
                              onClick={() => meal.mutate(openStaff.id)}
                              aria-label={`買員工餐給${card.name}：${STAMINA_MEAL_COST} 元，體力立即回復 ${STAMINA_MEAL_RECOVER}，每人每晚限一次${ateMeal ? "。今晚已吃過" : stats.stamina >= 100 ? "。體力全滿" : s.money < STAMINA_MEAL_COST ? "。錢不夠" : ""}`}
                              className="pixel-chip flex flex-1 items-center justify-center gap-1 bg-[var(--surface)] px-2 py-2 text-[12px] font-black text-[var(--text)] tabular-nums disabled:opacity-40"
                            >
                              <UtensilsCrossed size={13} aria-hidden="true" />
                              {ateMeal ? "已吃餐" : `員工餐 ${STAMINA_MEAL_COST}・+${STAMINA_MEAL_RECOVER}`}
                            </button>
                            <button
                              type="button"
                              disabled={train.isPending || stats.trainLevel >= 20
                                || s.money < (stats.trainLevel < 10 ? 800 * (stats.trainLevel + 1) : 8000 + 2400 * (stats.trainLevel - 9))}
                              onClick={() => train.mutate(openStaff.id)}
                              aria-label={stats.trainLevel >= 20
                                ? `${card.name}已訓練滿級`
                                : `訓練${card.name}：${(stats.trainLevel < 10 ? 800 * (stats.trainLevel + 1) : 8000 + 2400 * (stats.trainLevel - 9))} 元，四項數值各 +2，目前訓練 Lv.${stats.trainLevel}`}
                              className="pixel-chip flex flex-1 items-center justify-center gap-1 bg-[var(--surface)] px-2 py-2 text-[12px] font-black text-[var(--accent)] tabular-nums disabled:opacity-40"
                            >
                              {stats.trainLevel >= 20
                                ? "訓練滿級"
                                : `訓練 Lv.${stats.trainLevel}・${fmt((stats.trainLevel < 10 ? 800 * (stats.trainLevel + 1) : 8000 + 2400 * (stats.trainLevel - 9)))}`}
                            </button>
                            {openStaff.id !== "owner" && copies > 5 && (
                              <button
                                type="button"
                                disabled={decompose.isPending}
                                onClick={() => decompose.mutate(openStaff.id)}
                                aria-label={`分解${card.name}多餘重複卡兌換金錢`}
                                className="pixel-chip flex flex-1 items-center justify-center gap-1 bg-[var(--surface)] px-2 py-2 text-[12px] font-black text-[var(--text)] tabular-nums disabled:opacity-40"
                              >
                                分解 +{fmt((copies - 5) * (DECOMPOSE_VALUE[card.rarity] ?? 80))} 元
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>
              {openStaff.list.length > 1 && (
                <div className="mt-2.5 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => step(-1)}
                    aria-label="上一張員工卡"
                    className="pixel-btn flex h-11 w-11 items-center justify-center bg-[var(--surface)] text-[var(--accent)]"
                    style={{ borderRadius: 999 }}
                  >
                    <ChevronDown size={20} className="rotate-90" aria-hidden="true" />
                  </button>
                  <span className="text-[12px] font-black tabular-nums text-white/85">
                    {idx + 1} / {openStaff.list.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => step(1)}
                    aria-label="下一張員工卡"
                    className="pixel-btn flex h-11 w-11 items-center justify-center bg-[var(--surface)] text-[var(--accent)]"
                    style={{ borderRadius: 999 }}
                  >
                    <ChevronDown size={20} className="-rotate-90" aria-hidden="true" />
                  </button>
                </div>
              )}
              </div>
                            {owned && (
                <div className="flex shrink-0 flex-col justify-center gap-1.5" role="group" aria-label={`${card.name}的崗位`}>
                  <p className="text-center text-[11px] font-black text-white/85">指定工作</p>
                  {(["cashier", "cook", "server", "rest"] as StaffRole[]).map((r) => {
                    const RIcon = r === "cashier" ? Coins
                      : r === "cook" ? ChefHat
                      : r === "server" ? HandPlatter : Armchair;
                    const forced = isForcedRest(data, openStaff.id);
                    return (
                      <button
                        key={r}
                        type="button"
                        disabled={assign.isPending || role === r || (forced && r !== "rest")}
                        aria-pressed={role === r}
                        aria-label={forced && r !== "rest"
                          ? `${card.name}體力歸零強制休息中，不能指派${ROLE_LABEL[r]}`
                          : `指派${card.name}負責${ROLE_LABEL[r]}`}
                        onClick={() => assign.mutate({ memberId: openStaff.id, role: r })}
                        className={`pixel-btn flex min-h-[58px] w-[62px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[13px] font-black disabled:opacity-35 ${
                          role === r
                            ? "bg-[var(--accent)] text-[var(--on-accent)]"
                            : "bg-[rgba(53,50,63,.95)] text-white/90"
                        }`}
                      >
                        <RIcon size={18} aria-hidden="true" />
                        {ROLE_LABEL[r]}
                      </button>
                    );
                  })}
                </div>
              )}
              <button
                type="button"
                onClick={() => setOpenStaff(null)}
                aria-label="關閉大圖"
                className="pixel-btn absolute -right-2 -top-2 flex h-11 w-11 items-center justify-center bg-[var(--surface)] text-[var(--text)]"
                style={{ borderRadius: 999 }}
              >
                <X size={19} aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })()}
    </section>
  );
}

// ---------------------------------------------------------------- growth
// 成長：招牌名稱 + 攤位規模（擴建整合在同一張卡顯示）。
// 員工/菜單/佈置各自獨立成底部選單按鈕，不再塞在這裡。

/** 每級攤位的裝潢（與場景 Hd2dStage 的逐級換裝對應，擴建前先看得到） */
const LEVEL_DECOR: Record<number, string[]> = {
  1: ["褪色補丁棚", "紙板招牌（微歪）", "一顆裸燈泡", "木箱櫃檯", "前景座位 2 桌"],
  2: ["全新紅白條紋棚", "奶油漆面招牌", "整排燈泡", "展示櫃燈條", "前景植栽旗幟"],
  3: ["深紅金邊棚", "漆面金字招牌", "三角旗串", "紅漆立柱", "前景燈籠柱・座位 4 桌"],
  4: ["黑金條紋棚", "黑底金字招牌", "金框立柱", "金邊櫃檯", "前景拱門・霓虹地貼"],
  5: ["深紅金邊棚（加寬）", "黑底金字招牌", "金框立柱", "前景噴泉・拍照牆"],
  6: ["黑金條紋棚（最寬）", "黑底金字招牌", "金框立柱", "前景舞台燈・煙火台"],
};

/** 長線目標：每日 10 晚 / 週任務 / 連續登入 / 本月晚數——每天回來玩的理由 */
function RetentionPanel(props: {
  data: GameData;
  auth: { accountId: string; token: string };
  today: string;
  setToast: (msg: string) => void;
  onChanged: () => void;
}) {
  const r = props.data.retention;
  const claim = useMutation({
    mutationFn: async ({ kind, key }: {
      kind: "weekly" | "checkin" | "seasonNights"; key: string | number;
    }) =>
      kind === "weekly"
        ? await api.claimWeekly({ ...props.auth, today: props.today, id: String(key) })
        : kind === "checkin"
          ? await api.claimCheckin({ ...props.auth, days: Number(key) })
          : await api.claimSeasonNights({ ...props.auth, today: props.today, tier: Number(key) }),
    onSuccess: (res) => { props.setToast(res.message); if (res.ok) props.onChanged(); },
    onError: () => props.setToast("領取失敗，請再試一次"),
  });
  const daily = Math.min(r.dailyNightCount, 10);
  const row = (
    label: string, progress: string, reward: string,
    state: "claimed" | "ready" | "locked", onClaim: () => void, aria: string,
  ) => (
    <li key={aria} className="flex items-center gap-2 py-1">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-black">{label}</span>
        <span className="block text-[11px] font-bold tabular-nums text-[var(--dim)]">
          {progress}・獎勵 {reward}
        </span>
      </span>
      {state === "claimed" ? (
        <span className="pixel-chip flex shrink-0 items-center gap-1 bg-[var(--surface-2)] px-2 py-1 text-[11px] font-black text-[var(--mint)]">
          <Check size={12} aria-hidden="true" /> 已領
        </span>
      ) : (
        <button
          type="button"
          disabled={state === "locked" || claim.isPending}
          onClick={onClaim}
          aria-label={aria}
          className={`pixel-chip shrink-0 px-2.5 py-1 text-[11px] font-black disabled:opacity-40 ${
            state === "ready"
              ? "bg-[var(--accent)] text-[var(--on-accent)]"
              : "bg-[var(--surface-2)] text-[var(--dim)]"}`}
        >
          領取
        </button>
      )}
    </li>
  );
  const weeklyValue = (metric: string) =>
    metric === "nights" ? r.weekly.nights
      : metric === "profit" ? r.weekly.profit : r.weekly.served;
  return (
    <div className="pixel-panel mb-3 bg-[var(--surface)] px-3 py-3 sm:px-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <CalendarCheck size={18} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
        <h3 className="pixel-title text-base">長線目標</h3>
        <span className="text-[11px] font-bold text-[var(--dim)]">每天 10 晚・持續一個月</span>
      </div>

      <p className="mt-2.5 flex items-center justify-between text-[13px] font-black">
        今日開攤
        <span className="tabular-nums" aria-label={`今日已開攤 ${daily} / 10 晚`}>{daily}/10 晚</span>
      </p>
      <div className="mt-1 flex gap-1" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className="h-2.5 flex-1 border border-[#211e29]"
            style={{
              borderRadius: 3,
              background: i < daily ? "var(--accent)" : "var(--bg-deep)",
            }} />
        ))}
      </div>
      <p className="mt-1 text-[11px] font-bold tabular-nums text-[var(--dim)]">
        {r.dailyNightTiers.map((t) =>
          `${t.nights} 晚 +${t.rewardMoney} 元${t.rewardRep ? `・口碑 +${t.rewardRep}` : ""}`).join("　")}
        （結算自動發）
      </p>

      <p className="mt-3 text-[13px] font-black">週任務（每週重置）</p>
      <ul className="divide-y divide-[var(--border)]/50">
        {r.weekly.tasks.map((t) => {
          const v = weeklyValue(t.metric);
          const claimed = r.weekly.claimed.includes(t.id);
          return row(
            t.title, `${fmt(Math.min(v, t.target))} / ${fmt(t.target)}`,
            `${fmt(t.rewardMoney)} 元・口碑 +${t.rewardRep}`,
            claimed ? "claimed" : v >= t.target ? "ready" : "locked",
            () => claim.mutate({ kind: "weekly", key: t.id }),
            `領取週任務「${t.title}」獎勵`,
          );
        })}
      </ul>

      <p className="mt-3 text-[13px] font-black">
        連續登入 <span className="tabular-nums text-[var(--accent)]">{r.checkin.streak} 天</span>
      </p>
      <ul className="divide-y divide-[var(--border)]/50">
        {r.checkin.tiers.map((t) => {
          const claimed = r.checkin.claimed.includes(t.days);
          return row(
            `連續登入 ${t.days} 天`, `${Math.min(r.checkin.streak, t.days)} / ${t.days} 天`,
            `${fmt(t.rewardMoney)} 元${t.rewardRep ? `・口碑 +${t.rewardRep}` : ""}`,
            claimed ? "claimed" : r.checkin.streak >= t.days ? "ready" : "locked",
            () => claim.mutate({ kind: "checkin", key: t.days }),
            `領取連續登入 ${t.days} 天獎勵`,
          );
        })}
      </ul>

      <p className="mt-3 text-[13px] font-black">
        本月開攤 <span className="tabular-nums text-[var(--accent)]">{r.seasonNights.nights} 晚</span>
        {r.challengeStreak > 1 && (
          <span className="ml-2 text-[11px] font-bold text-[var(--dim)]">
            每日挑戰連勝 {r.challengeStreak} 天（獎勵加成中）
          </span>
        )}
      </p>
      <ul className="divide-y divide-[var(--border)]/50">
        {r.seasonNights.tiers.map((t, i) => {
          const claimed = r.seasonNights.claimed.includes(i);
          return row(
            `本月滿 ${t.nights} 晚`, `${Math.min(r.seasonNights.nights, t.nights)} / ${t.nights} 晚`,
            `${fmt(t.rewardMoney)} 元・口碑 +${t.rewardRep}`,
            claimed ? "claimed" : r.seasonNights.nights >= t.nights ? "ready" : "locked",
            () => claim.mutate({ kind: "seasonNights", key: i }),
            `領取本月滿 ${t.nights} 晚獎勵`,
          );
        })}
      </ul>
    </div>
  );
}

const stallPreviewCache = new Map<string, string>();

function GrowthPanel(props: {
  data: GameData;
  auth: { accountId: string; token: string };
  today: string;
  buying: boolean;
  onBuy: (kind: "menu" | "decor" | "stall", id: string) => void;
  expandUnlocked: boolean;
  onRenamed: () => void;
  setToast: (msg: string) => void;
}) {
  const { data } = props;
  const s = data.state;
  const [name, setName] = useState(s.stallName);
  const [confirmExpand, setConfirmExpand] = useState(false);
  // 外觀預覽預設停在下一級：一進來就看到擴建後的樣子
  const [previewLevel, setPreviewLevel] = useState(
    () => Math.min(4, data.state.stallLevel + 1),
  );
  // 預覽圖由主場景同一個 renderer 離屏渲染成靜態圖（不建第二個
  // WebGL context，雙開在內顯上會把瀏覽器打崩）；面板開啟時主
  // 迴圈已暫停，這裡只在切等級時截一張。
  // 預覽小圖快取（模組層，關面板不釋放）：同等級＋同佈置/主題/招牌
  // 直接用快取，開啟面板不再離屏渲染；佈置變更 key 不同自然重抓。
  const previewKey = `v2|${previewLevel}|${s.decor.join(",")}|${s.frontTheme}|${s.stallName}`;
  const [previewImg, setPreviewImg] = useState<string | null>(
    () => stallPreviewCache.get(previewKey) ?? null,
  );
  useEffect(() => {
    const hit = stallPreviewCache.get(previewKey);
    if (hit) { setPreviewImg(hit); return; }
    setPreviewImg(null);
    let tries = 0;
    let timer = 0;
    const grab = () => {
      const url = captureStallPreview(previewLevel);
      if (url) {
        if (stallPreviewCache.size > 24) stallPreviewCache.clear();
        stallPreviewCache.set(previewKey, url);
        setPreviewImg(url);
        return;
      }
      tries += 1;
      if (tries < 6) timer = window.setTimeout(grab, 350);
    };
    // 先讓面板畫出來，下一幀再離屏渲染預覽，開啟不卡
    timer = window.setTimeout(grab, 60);
    return () => window.clearTimeout(timer);
  }, [previewLevel, previewKey]);
  const rename = useMutation({
    mutationFn: (n: string) => api.renameStall({ ...props.auth, name: n }),
    onSuccess: () => { props.setToast("招牌換好了！"); props.onRenamed(); },
    onError: () => props.setToast("改名失敗"),
  });
  const levelInfo = data.catalog.stallLevels[s.stallLevel - 1];
  const nextLevel = data.catalog.stallLevels[s.stallLevel];
  const cap = [2, 4, 5, 6, 7, 8][s.stallLevel - 1] ?? 2;
  const nextCap = nextLevel ? [2, 4, 5, 6, 7, 8][nextLevel.level - 1] ?? cap : cap;
  const canExpand = !!nextLevel
    && s.money >= nextLevel.upgradeCost
    && s.totalCustomers >= nextLevel.needCustomers
    && s.reputation >= nextLevel.needRep;

  return (
    <section aria-label="攤位成長">
      {/* 招牌名稱 */}
      <div className="pixel-panel bg-[var(--surface)] px-4 py-3.5">
        <label htmlFor="stall-name" className="flex items-center gap-2 text-sm font-black">
          <Store size={16} className="text-[var(--accent)]" aria-hidden="true" /> 招牌名稱
        </label>
        <div className="mt-2 flex gap-2">
          <input
            {...FIELDS.renameStall.name}
            id="stall-name"
            aria-label="招牌名稱"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-w-0 flex-1 pixel-panel bg-[var(--bg-deep)] px-3 py-2 text-base outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
          <button
            type="button"
            disabled={!name.trim() || name.trim() === s.stallName || rename.isPending}
            onClick={() => rename.mutate(name.trim())}
            className="pixel-btn min-h-[44px] shrink-0 bg-[var(--accent)] px-4 py-2 font-black text-[var(--on-accent)] disabled:opacity-40 sm:min-h-0"
          >
            換招牌
          </button>
        </div>
        <p className="mt-1.5 text-xs font-bold text-[var(--dim)]">
          目前招牌「{s.stallName}」，換了立刻掛上攤位。
        </p>
      </div>

      {/* 攤位規模 + 擴建整合顯示 */}
      <div className="mt-3 pixel-panel bg-[var(--surface)] px-4 py-3.5">
        <p className="flex flex-wrap items-center gap-2 pixel-title text-lg font-bold">
          <Store size={19} className="text-[var(--accent)]" aria-hidden="true" />
          攤位規模 Lv.{s.stallLevel}「{levelInfo?.name}」
          {nextLevel && (
            <span className="pixel-chip bg-[var(--bg-deep)] px-2 py-0.5 text-[11px] font-black tabular-nums">
              下一級 Lv.{nextLevel.level}「{nextLevel.name}」
            </span>
          )}
        </p>

        {/* 各規模外觀預覽：Lv1–Lv4 都看得到，擴建前先看到成品 */}
        <div className="mt-2.5 grid grid-cols-3 gap-1.5 sm:grid-cols-6" role="tablist" aria-label="攤位規模外觀預覽">
          {data.catalog.stallLevels.map((lv) => (
            <button
              key={lv.level}
              type="button"
              role="tab"
              aria-selected={previewLevel === lv.level}
              aria-label={`預覽 Lv.${lv.level}「${lv.name}」外觀${lv.level === s.stallLevel ? "，目前規模" : lv.level === s.stallLevel + 1 ? "，下一級" : ""}`}
              onClick={() => setPreviewLevel(lv.level)}
              className={`pixel-btn px-1 py-1.5 text-[12px] font-black leading-tight ${
                previewLevel === lv.level
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : lv.level <= s.stallLevel
                    ? "bg-[var(--surface-2)] text-[var(--text)]"
                    : "bg-[var(--bg-deep)] text-[var(--dim)]"
              }`}
            >
              Lv.{lv.level}
              <span className="block text-[11px] font-bold">{lv.name}</span>
            </button>
          ))}
        </div>
        {(() => {
          const pv = data.catalog.stallLevels[previewLevel - 1];
          if (!pv) return null;
          const pvCap = [2, 4, 5, 6, 7, 8][previewLevel - 1] ?? 2;
          return (
            <div className="relative mt-2 overflow-hidden pixel-panel bg-[#26242f]">
              {/* 即時 3D 預覽：與場景同一套 Hd2dStage 渲染，
                  預覽等級的外觀就是擴建後實際看到的樣子 */}
              <div className="pointer-events-none aspect-[4/3] w-full" aria-hidden="true">
                {previewImg
                  ? <img src={previewImg} alt="" className="h-full w-full object-cover" />
                  : <div className="flex h-full w-full items-center justify-center text-[13px] font-black text-[var(--dim)]">預覽產生中…</div>}
              </div>
              <span className={`pixel-chip absolute left-2 top-2 px-2 py-0.5 text-[12px] font-black ${
                previewLevel === s.stallLevel
                  ? "bg-[var(--mint)] text-[#17352a]"
                  : previewLevel === s.stallLevel + 1
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : previewLevel < s.stallLevel
                      ? "bg-[var(--surface)] text-[var(--dim)]"
                      : "bg-[var(--accent)] text-[var(--on-accent)]"
              }`}>
                {previewLevel === s.stallLevel ? "目前規模"
                  : previewLevel === s.stallLevel + 1 ? "下一級・擴建後"
                  : previewLevel < s.stallLevel ? "已走過的規模"
                  : "未來目標"}
              </span>
              <span className="pixel-chip absolute bottom-2 right-2 bg-[#1c1a23]/85 px-2 py-0.5 text-[12px] font-black tabular-nums text-white">
                上崗 {pvCap} 人・租金 {fmt(pv.rent)}/晚
                {previewLevel > s.stallLevel && `・${previewLevel > s.stallLevel + 1 ? "該級" : ""}擴建費 ${fmt(pv.upgradeCost)}`}
              </span>
              <div className="absolute inset-x-3 bottom-2 flex items-end gap-1" aria-hidden="true">
                {data.catalog.stallLevels.map((lv) => (
                  <span key={lv.level}
                    className="h-2 w-10 border border-[#211e29]"
                    style={{
                      background: lv.level <= s.stallLevel
                        ? "repeating-linear-gradient(90deg,#b06a5e 0 8px,#fff3e0 8px 16px)"
                        : lv.level === previewLevel
                          ? "var(--accent)"
                          : "rgba(255,255,255,.25)",
                    }}
                  />
                ))}
              </div>
            </div>
          );
        })()}

        <p className="mt-2 flex flex-wrap items-center gap-1 text-[12px] font-bold text-[var(--dim)]">
          Lv.{previewLevel} 裝潢
          {(LEVEL_DECOR[previewLevel] ?? []).map((d) => (
            <span key={d} className="pixel-chip bg-[var(--bg-deep)] px-1.5 py-0.5 text-[11px] font-black text-[var(--text)]">
              {d}
            </span>
          ))}
        </p>

        <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-[12px] font-bold tabular-nums">
          <div className="pixel-chip bg-[var(--bg-deep)] px-1 py-1.5">
            上崗人數<span className="block text-[14px] font-black">{teamSummary(data).duty.length}/{cap} 人</span>
          </div>
          <div className="pixel-chip bg-[var(--bg-deep)] px-1 py-1.5">
            今晚租金<span className="block text-[14px] font-black">{fmt(data.tonight.forecast.rentEstimate || levelInfo?.rent || 0)} 元</span>
          </div>
          <div className="pixel-chip bg-[var(--bg-deep)] px-1 py-1.5">
            累計客人<span className="block text-[14px] font-black">{fmt(s.totalCustomers)} 位</span>
          </div>
        </div>

        {nextLevel ? (
          <div className="mt-3 border-t-2 border-dashed border-[var(--border)] pt-3">
            <p className="text-sm font-black">
              擴建為「{nextLevel.name}」Lv.{nextLevel.level}
              <span className="ml-1.5 text-[12px] font-bold text-[var(--dim)]">
                攤位大幅變寬、同時上崗上限 {cap} → {nextCap} 人、解鎖更多菜單與佈置
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-1 text-[12px] font-bold text-[var(--dim)]">
                裝潢換新
                {(LEVEL_DECOR[nextLevel.level] ?? []).map((d) => (
                  <span key={d} className="pixel-chip bg-[var(--accent)]/20 px-1.5 py-0.5 text-[11px] font-black text-[var(--accent)]">
                    {d}
                  </span>
                ))}
              </span>
            </p>
            <ul className="mt-1.5 space-y-0.5 text-sm text-[var(--dim)] tabular-nums">
              <li className={s.totalCustomers >= nextLevel.needCustomers ? "text-[var(--mint)]" : undefined}>
                {s.totalCustomers >= nextLevel.needCustomers ? "✓" : "・"} 累計客人 {fmt(s.totalCustomers)} / {fmt(nextLevel.needCustomers)}
              </li>
              {nextLevel.needRep > 0 && (
                <li className={s.reputation >= nextLevel.needRep ? "text-[var(--mint)]" : undefined}>
                  {s.reputation >= nextLevel.needRep ? "✓" : "・"} 口碑 {s.reputation} / {nextLevel.needRep}
                </li>
              )}
              <li className={s.money >= nextLevel.upgradeCost ? "text-[var(--mint)]" : undefined}>
                {s.money >= nextLevel.upgradeCost ? "✓" : "・"} 擴建費 {fmt(nextLevel.upgradeCost)} 元（目前 {fmt(s.money)} 元），之後每晚租金 {fmt(nextLevel.rent)} 元
              </li>
            </ul>
            <button
              type="button"
              disabled={props.buying || !props.expandUnlocked || !canExpand}
              onClick={() => {
                // 擴建是大額且不可逆，按兩次確認防誤觸
                if (!confirmExpand) {
                  setConfirmExpand(true);
                  setTimeout(() => setConfirmExpand(false), 4000);
                  return;
                }
                setConfirmExpand(false);
                props.onBuy("stall", String(nextLevel.level));
              }}
              aria-label={!props.expandUnlocked
                ? "擴建攤位，第 6 晚解鎖"
                : !canExpand
                  ? `擴建攤位為${nextLevel.name}，條件尚未達成`
                  : confirmExpand
                    ? `確定擴建為${nextLevel.name}，扣 ${fmt(nextLevel.upgradeCost)} 元`
                    : `擴建攤位為${nextLevel.name}，${fmt(nextLevel.upgradeCost)} 元`}
              className={`pixel-btn mt-2.5 flex w-full items-center justify-center gap-1.5 py-3 font-black disabled:opacity-50 ${
                canExpand && props.expandUnlocked ? "ui-cta" : "bg-[var(--surface-2)] text-[var(--dim)]"
              }`}
            >
              {!props.expandUnlocked
                ? <><Lock size={15} /> 擴建第 6 晚解鎖</>
                : !canExpand
                  ? "條件未達成（見上方清單）"
                  : confirmExpand
                    ? `確定擴建？扣 ${fmt(nextLevel.upgradeCost)} 元`
                    : `擴建攤位（${fmt(nextLevel.upgradeCost)} 元）`}
            </button>
          </div>
        ) : (
          <p className="mt-3 text-center font-bold text-[var(--accent)]">
            已經是「{levelInfo?.name}」了，整條街都認識你。
          </p>
        )}
      </div>

      <RetentionPanel data={data} auth={props.auth} today={props.today}
        setToast={props.setToast} onChanged={props.onRenamed} />

      <GuestCollection collected={s.guestCards}
        guestCounty={data.catalog.guestCounty} counties={data.catalog.counties} />
    </section>
  );
}

// ------------------------------------------------------------ menu / decor

/** 菜單/佈置共用的購買卡：左邊示意圖、右邊名稱說明與購買按鈕 */
function ShopItemCard(props: {
  title: string; desc: string; meta: string;
  owned: boolean; lockedLevel: number; stallLevel: number; cost: number;
  money: number;
  buying: boolean; onBuy: () => void; buyLabel: string;
  art: ReactNode;
  /** 卡片下方全寬附加區（例如佈置的換色更換） */
  extra?: ReactNode;
}) {
  const locked = props.stallLevel < props.lockedLevel;
  const afford = props.money >= props.cost;
  const [confirmBuy, setConfirmBuy] = useState(false);
  return (
    <li className="pixel-panel bg-[var(--surface)] px-2.5 py-2.5 sm:px-3 sm:py-3">
      <div className="flex items-center gap-2.5 sm:gap-3">
      <div className={`relative h-[54px] w-[62px] shrink-0 overflow-hidden pixel-chip bg-[#33304a] sm:h-[62px] sm:w-[88px] ${locked ? "opacity-45 grayscale" : ""}`}
        aria-hidden="true">
        {props.art}
        {props.owned && (
          <span className="absolute right-1 top-1 flex items-center gap-0.5 bg-[var(--mint)] px-1.5 py-px text-[10px] font-black text-[#17352a]"
            style={{ borderRadius: 5, border: "1.5px solid #211e29" }}>
            <Check size={11} aria-hidden="true" /> 已有
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-bold leading-tight">{props.title}</p>
        <p className="line-clamp-2 text-[13px] leading-snug text-[var(--dim)] sm:text-sm">{props.desc}</p>
        <p className="text-xs font-bold text-[var(--dim)] tabular-nums">{props.meta}</p>
      </div>
      {props.owned ? (
        <span className="flex shrink-0 items-center gap-1 pixel-chip bg-[var(--surface-2)] px-2.5 py-2 text-sm font-bold text-[var(--mint)] sm:px-3 sm:py-1.5">
          <Check size={15} aria-hidden="true" /> 已擁有
        </span>
      ) : locked ? (
        <span className="flex shrink-0 items-center gap-1 pixel-chip bg-[var(--surface-2)] px-2.5 py-2 text-sm text-[var(--dim)] sm:px-3 sm:py-1.5">
          <Lock size={14} aria-hidden="true" /> Lv.{props.lockedLevel}
        </span>
      ) : (
        <button
          type="button"
          disabled={props.buying || !afford}
          onClick={() => {
            // 千元以上的研發/佈置按兩次確認，防誤觸扣款
            if (props.cost >= 1000 && !confirmBuy) {
              setConfirmBuy(true);
              setTimeout(() => setConfirmBuy(false), 4000);
              return;
            }
            setConfirmBuy(false);
            props.onBuy();
          }}
          aria-label={!afford
            ? `${props.title}需要 ${fmt(props.cost)} 元，目前錢不夠`
            : confirmBuy
              ? `確定${props.buyLabel} ${props.title}，扣 ${fmt(props.cost)} 元`
              : `${props.buyLabel} ${props.title}，${fmt(props.cost)} 元`}
          className={`pixel-btn min-h-[44px] shrink-0 px-3 py-2.5 text-sm font-black tabular-nums disabled:opacity-50 sm:min-h-0 sm:px-3.5 sm:py-2 ${
            confirmBuy
              ? "ui-cta"
              : "bg-[var(--accent)] text-[var(--on-accent)]"
          }`}
        >
          {!afford ? `錢不夠 ${fmt(props.cost)}`
            : confirmBuy ? `確定扣 ${fmt(props.cost)}？`
            : `${props.buyLabel} ${fmt(props.cost)}`}
        </button>
      )}
      </div>
      {props.extra}
    </li>
  );
}

function MenuPanel(props: {
  data: GameData;
  buying: boolean;
  onBuy: (id: string) => void;
}) {
  const { data } = props;
  const s = data.state;
  const owned = data.catalog.menu.filter((m) => s.menu.includes(m.id));
  const county = data.catalog.counties.find((c) => c.id === s.countyId);
  // 只列一般菜單＋目前進駐縣市的在地菜（其他縣市的進駐後才出現）
  const visible = data.catalog.menu.filter((m) => !m.county || m.county === s.countyId);
  return (
    <section aria-label="菜單研發">
      <div className="pixel-panel bg-[var(--surface)] px-4 py-3">
        <p className="flex flex-wrap items-center gap-2 text-sm font-black tabular-nums">
          目前販售 {owned.length} 道
          {county && <span className="text-[var(--accent)]">・{county.name}在地菜已解鎖</span>}
          <span className="flex items-center gap-1" aria-hidden="true">
            {owned.map((m) => <DishIcon key={m.id} id={m.id} size={26} />)}
          </span>
        </p>
        <p className="mt-1 text-xs font-bold text-[var(--dim)]">
          研發新菜色讓客人有更多選擇，備料與定價在開攤前設定。
          {county ? `${county.name}在地小吃進駐即解鎖，在地客人特別愛點；換縣市會換成當地菜單。` : ""}
        </p>
      </div>
      <ul className="mt-3 space-y-2">
        {visible.map((m) => (
          <ShopItemCard
            key={m.id}
            title={m.name}
            desc={m.desc}
            meta={`${m.county ? `${county?.name ?? ""}在地・` : ""}定價 ${m.price} 元・每份利潤 ${m.price - m.cost} 元${m.county ? "・人氣高" : ""}`}
            owned={s.menu.includes(m.id)}
            lockedLevel={m.level}
            stallLevel={s.stallLevel}
            cost={m.research}
            money={s.money}
            buying={props.buying}
            onBuy={() => props.onBuy(m.id)}
            buyLabel="研發"
            art={(
              <span className="flex h-full w-full items-center justify-center"
                style={{ background: "radial-gradient(circle at 50% 42%, #4a4560, #33304a 72%)" }}>
                <DishIcon id={m.id} size={52} />
              </span>
            )}
          />
        ))}
      </ul>
    </section>
  );
}

function FrontThemePicker(props: {
  data: GameData;
  buying: boolean;
  decorId: string;
  decorName: string;
  decorOwned: boolean;
  onBuyTheme: (id: string, decorId: string) => void;
  onOpenDonate: () => void;
}) {
  const { data } = props;
  const s = data.state;
  const currentId = s.decorColors?.[props.decorId]
    ?? (props.decorId === "seats" ? s.frontTheme : "night-red");
  const current = data.catalog.frontThemes.find((t) => t.id === currentId);
  // 色塊選色（2027-01-02 使用者：色塊就好、省空間）：一排色塊點了
  // 直接套用，未擁有的色塊下方標價格、點了購買並套用。
  return (
    <div className="mt-2 border-t-2 border-dashed border-[var(--border)] pt-2">
      <p className="text-[13px] font-black">
        {props.decorName}配色
        <span className="ml-1.5 text-xs font-bold text-[var(--dim)]">
          目前「{current?.name ?? "夜市紅"}」
          {!props.decorOwned && "・佈置後套用"}
        </span>
      </p>
      <ul className="mt-1.5 flex flex-wrap gap-2" aria-label={`${props.decorName}配色色塊`}>
        {data.catalog.frontThemes.map((t) => {
          const art = FRONT_THEME_ART[t.id] ?? FRONT_THEME_ART["night-red"]!;
          const ownedTheme = s.frontThemes.includes(t.id);
          const active = currentId === t.id;
          const afford = s.money >= t.cost;
          const label = active
            ? `${props.decorName}目前配色${t.name}`
            : ownedTheme
              ? `${props.decorName}換上${t.name}`
              : t.donateOnly
                ? `${t.name}是支持老闆專屬換色，看贊助說明`
                : afford
                  ? `購買換色${t.name}換到${props.decorName}，${fmt(t.cost)} 元`
                  : `${t.name}需要 ${fmt(t.cost)} 元，目前錢不夠`;
          return (
            <li key={t.id} className="flex w-[52px] flex-col items-center gap-0.5">
              <button
                type="button"
                disabled={props.buying || active || (!ownedTheme && !t.donateOnly && !afford)}
                onClick={() => (t.donateOnly && !ownedTheme
                  ? props.onOpenDonate()
                  : props.onBuyTheme(t.id, props.decorId))}
                aria-label={label}
                aria-pressed={active}
                title={t.name}
                className={`relative flex h-11 w-11 items-center justify-center overflow-hidden disabled:opacity-100 ${
                  active ? "ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface)]" : ""
                } ${!ownedTheme && !t.donateOnly && !afford ? "opacity-45" : ""}`}
                style={{
                  borderRadius: 10,
                  border: "2.5px solid #211e29",
                  background: `linear-gradient(135deg, ${art.chair} 0 55%, ${art.flagB} 55% 82%, ${art.accent} 82% 100%)`,
                }}
              >
                {active && (
                  <Check size={20} aria-hidden="true" className="text-white"
                    style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,.8))" }} />
                )}
                {t.donateOnly && !ownedTheme && (
                  <Heart size={16} aria-hidden="true" className="text-white"
                    style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,.8))" }} />
                )}
              </button>
              <span className={`text-center text-[11px] font-bold leading-tight ${
                active ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}>
                {t.name}
                {!ownedTheme && !t.donateOnly && (
                  <span className="block tabular-nums">{fmt(t.cost)}</span>
                )}
                {t.donateOnly && !ownedTheme && <span className="block">贊助</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function DecorPanel(props: {
  data: GameData;
  buying: boolean;
  onBuy: (id: string) => void;
  onBuyTheme: (id: string, decorId: string) => void;
  onOpenDonate: () => void;
}) {
  const { data } = props;
  const s = data.state;
  const owned = data.catalog.decor.filter((m) => s.decor.includes(m.id));
  const themeDemand = data.catalog.frontThemes
    .filter((t) => s.frontThemes.includes(t.id))
    .reduce((a, t) => a + t.demand, 0);
  const demandTotal = owned.reduce((a, m) => a + m.demand, 0) + themeDemand;
  // 換色整合到各項目（2026-12-30 使用者）：每個擺設下方「更換」
  // 展開配色選擇，不再有獨立的換色區；同時只展開一個項目。
  const [themeOpenFor, setThemeOpenFor] = useState<string | null>(null);
  const themeNameOf = (decorId: string) => {
    const id = s.decorColors?.[decorId]
      ?? (decorId === "seats" ? s.frontTheme : "night-red");
    return data.catalog.frontThemes.find((t) => t.id === id)?.name ?? "夜市紅";
  };
  return (
    <section aria-label="攤位佈置">
      <div className="pixel-panel bg-[var(--surface)] px-4 py-3">
        <p className="text-sm font-black tabular-nums">
          已佈置 {owned.length} / {data.catalog.decor.length} 項
          {demandTotal > 0 && <span className="text-[var(--mint)]">・吸引客人 +{demandTotal}</span>}
        </p>
        <p className="mt-1 text-xs font-bold text-[var(--dim)]">
          買了就直接出現在上面攤位上，佈置越漂亮客人越多。前景桌的客人會真的坐下來吃；每個項目下方「更換」可各自換顏色。
        </p>
      </div>

      <ul className="mt-3 space-y-2">
        {data.catalog.decor.map((m) => {
          const themeOpen = themeOpenFor === m.id;
          return (
            <ShopItemCard
              key={m.id}
              title={m.name}
              desc={m.desc}
              meta={`吸引客人 +${m.demand}`}
              owned={s.decor.includes(m.id)}
              lockedLevel={m.level}
              stallLevel={s.stallLevel}
              cost={m.cost}
              money={s.money}
              buying={props.buying}
              onBuy={() => props.onBuy(m.id)}
              buyLabel="佈置"
              art={(
                <span className="block h-full w-full"
                  style={s.decorColors?.[m.id] ? {
                    background: (FRONT_THEME_ART[s.decorColors[m.id]!] ?? FRONT_THEME_ART["night-red"]!).chair,
                    boxShadow: `inset 0 0 0 3px ${(FRONT_THEME_ART[s.decorColors[m.id]!] ?? FRONT_THEME_ART["night-red"]!).accent}`,
                  } : undefined}>
                  <DecorArt id={m.id} tint={s.decorColors?.[m.id]
                    ? (FRONT_THEME_ART[s.decorColors[m.id]!] ?? FRONT_THEME_ART["night-red"]!).chairDark
                    : undefined} />
                </span>
              )}
              extra={(
                <>
                  <button
                    type="button"
                    aria-expanded={themeOpen}
                    aria-label={`${m.name}更換配色，目前配色${themeNameOf(m.id)}`}
                    onClick={() => setThemeOpenFor(themeOpen ? null : m.id)}
                    className="pixel-btn mt-2.5 flex min-h-[44px] w-full items-center justify-center gap-1.5 bg-[var(--surface-2)] px-3 py-2 text-sm font-black"
                  >
                    <Palette size={16} className="text-[var(--accent)]" aria-hidden="true" />
                    更換
                    <span className="text-xs font-bold text-[var(--dim)]">
                      目前配色「{themeNameOf(m.id)}」
                    </span>
                    <ChevronDown size={16} aria-hidden="true"
                      className={themeOpen ? "rotate-180 transition-transform" : "transition-transform"} />
                  </button>
                  {themeOpen && (
                    <FrontThemePicker
                      data={data}
                      buying={props.buying}
                      decorId={m.id}
                      decorName={m.name}
                      decorOwned={s.decor.includes(m.id)}
                      onBuyTheme={props.onBuyTheme}
                      onOpenDonate={props.onOpenDonate}
                    />
                  )}
                </>
              )}
            />
          );
        })}
      </ul>
    </section>
  );
}

// ------------------------------------------------------------ donate
// 支持老闆（Donate 規劃，2026-12-30）：免費玩到底，贊助只換外觀與
// 感謝，不賣數值、不擋內容。連結由 Space 擁有者在面板下方設定
// （setDonate，伺服器驗 isOwner），設定前顯示「即將開放」。

const DONATE_TIERS = [
  { amount: 50, name: "請喝飲料", reward: "感謝牆留名" },
  { amount: 150, name: "加菜", reward: "感謝牆留名＋「贊助金」前景換色" },
  { amount: 300, name: "包攤", reward: "以上全部＋招牌旁小愛心徽章" },
  { amount: 1000, name: "夜市之神", reward: "以上全部＋名字進熟客收藏卡" },
] as const;


// ------------------------------------------------------------ 隱私/條款/公開上線
// 公開前準備：玩家在登入前與齒輪選單都看得到隱私與條款；擁有者另有
// 上線清單（支援聯絡、贊助連結、網域確認、備份確認、訪客清理）。

function supportHref(contact: string): string | null {
  if (!contact) return null;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) return `mailto:${contact}`;
  try {
    const url = new URL(contact);
    return url.protocol === "https:" ? contact : null;
  } catch {
    return null;
  }
}

function LegalPanel({ supportContact }: { supportContact: string }) {
  const href = supportHref(supportContact);
  const sections: [string, string[]][] = [
    ["我們保存什麼", [
      "正式帳號：帳號名稱、密碼的加鹽雜湊（不保存明文密碼）、攤位名稱與完整遊戲進度、每日挑戰成績。",
      "訪客遊玩：系統自動建立的訪客存檔與遊戲進度；登入憑證只以雜湊保存在伺服器，裝置上保存登入狀態、音樂/音效/畫質等偏好與上次備料設定。",
      "排行榜會向其他玩家顯示你的帳號名稱、攤位名稱與相關成績；取名前請不要使用真實姓名、電話或其他個人資料。",
    ]],
    ["我們不收集什麼", [
      "不要求 Email、手機、身分證、定位、通訊錄或付款卡資料，也不放廣告追蹤。",
      "贊助在外部平台完成，付款資料由該平台處理，本遊戲只保存擁有者手動維護的贊助連結、目標與已募金額。",
    ]],
    ["保存與刪除", [
      "正式帳號保存到你主動刪除為止；可在「帳號設定」匯出個人資料 JSON、更改密碼或永久刪除帳號與挑戰成績。",
      "訪客存檔若超過 90 天沒有遊玩，系統會自動清除；想長期保留請轉成正式帳號。",
      "因為不收集 Email，忘記密碼無法寄送重設信；請使用自己記得住、且不要與其他重要服務相同的密碼。",
    ]],
    ["使用條款", [
      "遊戲幣、員工卡、收藏卡與其他虛擬物品只供遊戲內使用，沒有現金價值，也不能兌換或轉讓。",
      "請勿利用漏洞刷取獎勵、干擾排行榜或冒用他人帳號；營運者可重置或刪除違規帳號的相關紀錄。",
      "贊助是自願支持，回饋以感謝與外觀為主，不保證勝率或排名；退款依贊助平台規則與相關法令處理。",
      "遊戲內容、平衡與服務可能調整或中斷；重大資料處理方式變更時，會先更新本頁說明。",
    ]],
  ];
  return (
    <section aria-label="隱私說明與使用條款">
      <div className="pixel-panel bg-[var(--surface)] px-4 py-3">
        <p className="text-sm font-black leading-relaxed">
          《老闆來一份》只保存玩遊戲需要的帳號與進度，不賣個資、不放廣告追蹤。
        </p>
        <p className="mt-1 text-xs font-bold text-[var(--dim)]">最後更新：2026-12-30</p>
        <p className="mt-2 flex items-start gap-1.5 text-[13px] font-bold leading-relaxed">
          <LifeBuoy size={16} className="mt-0.5 shrink-0 text-[var(--mint)]" aria-hidden="true" />
          {href ? (
            <span>
              支援聯絡：
              <a href={href} target={href.startsWith("https:") ? "_blank" : undefined}
                rel="noreferrer" className="break-all text-[var(--accent)] underline">
                {supportContact}
              </a>
            </span>
          ) : (
            <span className="text-[var(--dim)]">支援聯絡方式準備中，公開前會在這裡補上。</span>
          )}
        </p>
      </div>
      <div className="mt-3 space-y-2">
        {sections.map(([title, lines]) => (
          <article key={title} className="pixel-panel bg-[var(--surface)] px-4 py-3">
            <h3 className="text-sm font-black text-[var(--accent)]">{title}</h3>
            <ul className="mt-1.5 space-y-1.5 text-[13px] leading-relaxed text-[var(--dim)]">
              {lines.map((line) => <li key={line}>・{line}</li>)}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}

function LaunchPanel({ setToast }: { setToast: (msg: string) => void }) {
  const queryClient = useQueryClient();
  const launch = useQuery({
    queryKey: ["launch-info"],
    queryFn: () => api.getLaunchInfo({}),
  });
  const cfg = launch.data;
  const [supportContact, setSupportContact] = useState("");
  const [domainReady, setDomainReady] = useState(false);
  const [backupChecked, setBackupChecked] = useState(false);
  const [synced, setSynced] = useState(false);
  useEffect(() => {
    if (cfg && !synced) {
      setSupportContact(cfg.supportContact);
      setDomainReady(cfg.domainReady);
      setBackupChecked(cfg.backupChecked);
      setSynced(true);
    }
  }, [cfg, synced]);
  const save = useMutation({
    mutationFn: () => api.setLaunchInfo({
      supportContact: supportContact.trim(), domainReady, backupChecked,
    }),
    onSuccess: (res) => {
      setToast(res.message);
      if (res.ok) queryClient.invalidateQueries({ queryKey: ["launch-info"] });
    },
    onError: (e) => setToast(e instanceof Error ? e.message : "儲存失敗，請再試一次"),
  });
  const cleanup = useMutation({
    mutationFn: () => api.cleanupStaleGuests({}),
    onSuccess: (res) => {
      setToast(res.message);
      queryClient.invalidateQueries({ queryKey: ["launch-info"] });
    },
    onError: (e) => setToast(e instanceof Error ? e.message : "清理失敗，請再試一次"),
  });

  const checklist = cfg ? [
    { label: "隱私說明與使用條款已內建（登入前可看）", done: true },
    { label: "玩家可匯出資料、改密碼、刪除帳號", done: true },
    { label: "支援聯絡方式已設定", done: Boolean(cfg.supportContact) },
    { label: "贊助連結已設定（支持老闆面板）", done: cfg.donateConfigured },
    { label: "公開連結／自訂網域已在分享設定確認", done: cfg.domainReady },
    { label: "已下載資料備份並確認檔案可開啟", done: cfg.backupChecked },
  ] : [];
  const doneCount = checklist.filter((item) => item.done).length;

  return (
    <div>
      <LegalPanel supportContact={cfg?.supportContact ?? ""} />
      {launch.isPending && (
        <p className="mt-3 text-center text-sm font-bold text-[var(--dim)]">載入上線資訊中…</p>
      )}
      {cfg?.isOwner && (
        <section aria-label="擁有者公開上線清單"
          className="mt-4 pixel-panel border-[#8fb8a4] bg-[var(--surface)] px-4 py-3.5">
          <h3 className="flex items-center gap-2 text-base font-black text-[var(--mint)]">
            <ShieldCheck size={18} aria-hidden="true" /> 公開上線清單（只有你看得到）
          </h3>
          <p className="mt-1 text-sm font-bold text-[var(--dim)] tabular-nums">
            完成 {doneCount}/{checklist.length}・正式帳號 {cfg.formalAccounts}・訪客 {cfg.guestAccounts}
            ・久未遊玩訪客 {cfg.staleGuestAccounts}・挑戰成績 {cfg.challengeEntries} 筆
          </p>
          <ul className="mt-2.5 space-y-1.5">
            {checklist.map((item) => (
              <li key={item.label}
                className="flex items-center gap-2 text-[13px] font-bold leading-snug">
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center pixel-chip ${
                  item.done ? "bg-[#4e7d5a] text-white" : "bg-[var(--surface-2)] text-[var(--dim)]"}`}
                  aria-hidden="true">
                  {item.done ? <Check size={13} /> : <X size={13} />}
                </span>
                <span className={item.done ? "" : "text-[var(--dim)]"}>{item.label}</span>
              </li>
            ))}
          </ul>

          <label className="mt-3.5 block text-xs font-black" htmlFor="launch-support">
            支援聯絡（Email 或 https 網址）
          </label>
          <input id="launch-support" {...FIELDS.setLaunchInfo.supportContact}
            value={supportContact} onChange={(e) => setSupportContact(e.target.value)}
            placeholder="例如 support@example.com"
            className="pixel-chip mt-1 w-full bg-[var(--bg-deep)] px-2.5 py-2 text-sm" />
          <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-sm font-bold leading-snug">
            <input type="checkbox" checked={domainReady}
              onChange={(e) => setDomainReady(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[#8fb8a4]" />
            <span>公開連結／自訂網域已在 Muse 分享設定確認
              <span className="block text-xs font-normal text-[var(--dim)]">
                這裡只記錄確認狀態，不會自動公開或更改網域。
              </span>
            </span>
          </label>
          <label className="mt-2.5 flex cursor-pointer items-start gap-2.5 text-sm font-bold leading-snug">
            <input type="checkbox" checked={backupChecked}
              onChange={(e) => setBackupChecked(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[#8fb8a4]" />
            <span>已下載資料備份並確認檔案可開啟
              <span className="block text-xs font-normal text-[var(--dim)]">
                到「帳號設定」下載個人資料 JSON；公開前建議再另外保存一份。
              </span>
            </span>
          </label>
          <button type="button" disabled={save.isPending}
            onClick={() => save.mutate()}
            aria-label="儲存公開上線設定"
            className="pixel-btn mt-3 min-h-[44px] w-full bg-[var(--mint)] px-3 py-2.5 font-black text-[#24352c] disabled:opacity-50">
            {save.isPending ? "儲存中…" : "儲存上線設定"}
          </button>
          <button type="button" disabled={cleanup.isPending}
            onClick={() => cleanup.mutate()}
            aria-label="清除超過 90 天未遊玩的訪客存檔"
            className="pixel-btn mt-2 min-h-[44px] w-full bg-[var(--surface-2)] px-3 py-2.5 font-black disabled:opacity-50">
            {cleanup.isPending ? "清理中…" : `清除久未遊玩訪客（${cfg.staleGuestAccounts} 個）`}
          </button>
        </section>
      )}
    </div>
  );
}

function DonatePanel({ setToast }: { setToast: (msg: string) => void }) {
  const queryClient = useQueryClient();
  const donate = useQuery({
    queryKey: ["donate"],
    queryFn: () => api.getDonate({}),
  });
  const cfg = donate.data;
  const [url, setUrl] = useState("");
  const [goal, setGoal] = useState("");
  const [raised, setRaised] = useState("");
  const [note, setNote] = useState("");
  const [synced, setSynced] = useState(false);
  useEffect(() => {
    if (cfg && !synced) {
      setUrl(cfg.url);
      setGoal(cfg.goal ? String(cfg.goal) : "");
      setRaised(cfg.raised ? String(cfg.raised) : "");
      setNote(cfg.note);
      setSynced(true);
    }
  }, [cfg, synced]);
  const save = useMutation({
    mutationFn: () => api.setDonate({
      url: url.trim(),
      goal: Math.max(0, Math.floor(Number(goal) || 0)),
      raised: Math.max(0, Math.floor(Number(raised) || 0)),
      note: note.trim(),
    }),
    onSuccess: (res) => {
      setToast(res.message);
      if (res.ok) queryClient.invalidateQueries({ queryKey: ["donate"] });
    },
    onError: (e) => setToast(e instanceof Error ? e.message : "存檔失敗，請再試一次"),
  });
  const pct = cfg && cfg.goal > 0
    ? Math.min(100, Math.round((cfg.raised / cfg.goal) * 100)) : 0;

  return (
    <section aria-label="支持老闆">
      <div className="pixel-panel bg-[var(--surface)] px-4 py-3">
        <p className="text-sm font-black leading-relaxed">
          這攤免費玩到底，不賣數值、不擋內容。
          喜歡的話，請老闆喝杯飲料，讓夜市繼續熱鬧下去。
        </p>
        {cfg && cfg.goal > 0 && (
          <div className="mt-2.5">
            <p className="flex items-baseline justify-between text-xs font-black tabular-nums">
              <span>本月目標 {fmt(cfg.goal)} 元</span>
              <span className="text-[var(--mint)]">已募 {fmt(cfg.raised)} 元・{pct}%</span>
            </p>
            <div className="mt-1 h-3 overflow-hidden border-2 border-[#211e29] bg-[var(--bg-deep)]"
              role="img" aria-label={`募款進度 ${pct}%`}>
              <div className="h-full" style={{
                width: `${pct}%`,
                background: "linear-gradient(90deg,#e3c98f,#ff9a7a)",
              }} />
            </div>
            {cfg.note && (
              <p className="mt-1.5 text-xs font-bold text-[var(--dim)]">{cfg.note}</p>
            )}
          </div>
        )}
      </div>

      <ul className="mt-3 space-y-2">
        {DONATE_TIERS.map((t) => (
          <li key={t.amount}
            className="flex items-center gap-3 pixel-panel bg-[var(--surface)] px-3 py-2.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center pixel-chip bg-[#4a3a20] text-[#ffe9a8]"
              aria-hidden="true">
              <Heart size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-black leading-tight">
                {t.name}
                <span className="ml-2 tabular-nums text-[var(--accent)]">NT$ {fmt(t.amount)}</span>
              </p>
              <p className="text-[13px] leading-snug text-[var(--dim)]">{t.reward}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs font-bold leading-relaxed text-[var(--dim)]">
        單次贊助或每月小額都可以，月贊助隨時可取消。回饋都是外觀與感謝，
        不影響人潮、口碑與排名；贊助開通後依序發放。
      </p>

      {donate.isPending ? (
        <p className="mt-3 text-center text-sm font-bold text-[var(--dim)]">載入贊助設定中…</p>
      ) : cfg?.url ? (
        <a href={cfg.url} target="_blank" rel="noreferrer"
          aria-label="前往贊助頁面（新分頁開啟）"
          className="pixel-btn mt-3 flex min-h-[48px] items-center justify-center gap-2 bg-[#c9a24e] px-4 py-3 text-base font-black text-[#3d2f16]">
          <Heart size={19} aria-hidden="true" /> 前往贊助，請老闆喝飲料
        </a>
      ) : (
        <div className="mt-3">
          <button type="button" disabled
            aria-label="贊助即將開放，連結設定後開啟"
            className="pixel-btn flex min-h-[48px] w-full items-center justify-center gap-2 bg-[var(--surface-2)] px-4 py-3 text-base font-black text-[var(--dim)] opacity-70">
            <Heart size={19} aria-hidden="true" /> 贊助即將開放
          </button>
          <p className="mt-1.5 text-center text-xs font-bold text-[var(--dim)]">
            贊助管道準備中，先把攤位顧好，開通後這裡會出現連結。
          </p>
        </div>
      )}

      <h3 className="mt-5 text-sm font-black">贊助管道規劃</h3>
      <ul className="mt-2 space-y-2 text-[13px] leading-relaxed">
        {[
          ["綠界 ECPay", "台灣金流，信用卡/超商/ATM 都收；需商家審核，適合正式公開後當主力。"],
          ["Portaly", "創作者贊助平台，開通快、支援台灣付款方式，適合先上線試水溫。"],
          ["Buy Me a Coffee", "國際平台、美元收款，給海外玩家的備選管道。"],
        ].map(([name, desc]) => (
          <li key={name} className="pixel-panel bg-[var(--surface)] px-3 py-2.5">
            <span className="font-black">{name}</span>
            <span className="text-[var(--dim)]">：{desc}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs font-bold leading-relaxed text-[var(--dim)]">
        原則：先用一個管道開通驗證意願，金額與去向每月公開在上方進度條；
        不做抽獎、不做付費加速、不把贊助變成課金壓力。
      </p>

      {cfg?.isOwner && (
        <div className="mt-5 pixel-panel border-[#c9a24e] bg-[var(--surface)] px-3 py-3">
          <h3 className="text-sm font-black text-[#ffe9a8]">擁有者設定（只有你看得到）</h3>
          <p className="mt-1 text-xs font-bold leading-relaxed text-[var(--dim)]">
            貼上贊助頁連結（綠界/Portaly/Buy Me a Coffee 都行）就正式開通；
            留空 = 即將開放。目標與已募金額手動維護，玩家看到的就是上方進度條。
          </p>
          <label className="mt-2.5 block text-xs font-black" htmlFor="donate-url">贊助連結</label>
          <input id="donate-url" {...FIELDS.setDonate.url}
            value={url} onChange={(e) => setUrl(e.target.value)}
            placeholder="https://…"
            className="pixel-chip mt-1 w-full bg-[var(--bg-deep)] px-2.5 py-2 text-sm" />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-black" htmlFor="donate-goal">本月目標（元）</label>
              <input id="donate-goal" {...FIELDS.setDonate.goal}
                value={goal} onChange={(e) => setGoal(e.target.value)}
                placeholder="例如 3000"
                className="pixel-chip mt-1 w-full bg-[var(--bg-deep)] px-2.5 py-2 text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-black" htmlFor="donate-raised">已募金額（元）</label>
              <input id="donate-raised" {...FIELDS.setDonate.raised}
                value={raised} onChange={(e) => setRaised(e.target.value)}
                placeholder="0"
                className="pixel-chip mt-1 w-full bg-[var(--bg-deep)] px-2.5 py-2 text-sm tabular-nums" />
            </div>
          </div>
          <label className="mt-2 block text-xs font-black" htmlFor="donate-note">進度條下方的一句話</label>
          <input id="donate-note" {...FIELDS.setDonate.note}
            value={note} onChange={(e) => setNote(e.target.value)}
            placeholder="例如：這個月目標是伺服器費用，謝謝大家"
            className="pixel-chip mt-1 w-full bg-[var(--bg-deep)] px-2.5 py-2 text-sm" />
          <button type="button" disabled={save.isPending}
            onClick={() => save.mutate()}
            aria-label="儲存贊助設定"
            className="pixel-btn mt-3 min-h-[44px] w-full bg-[var(--accent)] px-3 py-2.5 font-black text-[var(--on-accent)] disabled:opacity-50">
            {save.isPending ? "儲存中…" : "儲存贊助設定"}
          </button>
          <a href="https://github.com/yu63957/night-market-game" target="_blank" rel="noreferrer"
            aria-label="開啟 GitHub 原始碼 Repo（新分頁開啟）"
            className="pixel-btn mt-2 flex min-h-[44px] items-center justify-center gap-2 bg-[var(--surface-2)] px-3 py-2.5 font-black text-[var(--text)]">
            <CodeXml size={18} aria-hidden="true" /> GitHub 原始碼 Repo
          </a>
          <p className="mt-1.5 text-xs font-bold leading-relaxed text-[var(--dim)]">
            yu63957/night-market-game：原始碼匯出包解壓後推上這裡，
            再用 Copilot 做整批審查與重構。
          </p>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------ reputation history
// 左上角星號點開：目前口碑/星數、下一顆星門檻、逐晚口碑增減與原因。

function ReputationPanel({ data }: { data: GameData }) {
  const s = data.state;
  const stars = Math.max(0, Math.min(5, Math.round(s.reputation / 20)));
  // 星數 = round(rep/20)：下一顆星在 rep 達到 stars*20+10 時亮起
  const nextStarAt = stars >= 5 ? null : stars * 20 + 10;
  const totalDelta = s.history.reduce((a, h) => a + h.repDelta, 0);
  return (
    <section aria-label="口碑歷程">
      <div className="pixel-panel bg-[var(--surface)] px-4 py-3.5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-1" role="img" aria-label={`目前 ${stars} 顆星（滿分 5 顆）`}>
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} size={22} aria-hidden="true"
                  className={i < stars ? "fill-[#e3c98f] text-[#e3c98f]" : "text-[var(--dim)]"} />
              ))}
            </p>
            <p className="mt-1 text-sm font-bold text-[var(--dim)]">
              {nextStarAt === null
                ? "已是五星口碑，繼續保持！"
                : `再 ${Math.max(0, nextStarAt - s.reputation)} 點口碑亮起第 ${stars + 1} 顆星（${nextStarAt} 點）`}
            </p>
          </div>
          <p className="shrink-0 text-right">
            <span className="block text-3xl font-black tabular-nums">{s.reputation}</span>
            <span className="text-xs font-bold text-[var(--dim)]">口碑點數</span>
          </p>
        </div>
        <div className="mt-2.5 h-2.5 overflow-hidden pixel-chip bg-[var(--bg-deep)]" role="img"
          aria-label={`口碑進度 ${s.reputation} / 100`}>
          <div className="h-full bg-[#e3c98f]" style={{ width: `${Math.max(0, Math.min(100, s.reputation))}%` }} />
        </div>
        <p className="mt-2 text-[13px] font-bold text-[var(--dim)] tabular-nums">
          已營業 {s.nightCount} 晚・累計客人 {fmt(s.totalCustomers)} 位
          {s.history.length > 0 && (
            <>・近 {s.history.length} 晚口碑淨變化{" "}
              <span className={totalDelta >= 0 ? "text-[var(--mint)]" : "text-[#d9a79c]"}>
                {totalDelta >= 0 ? "+" : ""}{totalDelta}
              </span>
            </>
          )}
        </p>
      </div>

      {s.history.length === 0 ? (
        <div className="mt-3 pixel-panel bg-[var(--surface)] px-4 py-5 text-center">
          <Star size={26} className="mx-auto text-[var(--dim)]" aria-hidden="true" />
          <p className="mt-2 font-black">還沒有口碑紀錄</p>
          <p className="mt-1 text-sm text-[var(--dim)]">開攤營業一晚後，每晚的口碑增減和原因都會記在這裡。</p>
        </div>
      ) : (
        <ul className="mt-3 space-y-2" aria-label="逐晚口碑增減">
          {s.history.map((h) => (
            <li key={h.night} className="pixel-panel bg-[var(--surface)] px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 truncate font-black">第 {h.night} 晚・{h.eventTitle}</p>
                <span className={`pixel-chip shrink-0 px-2 py-0.5 text-[13px] font-black tabular-nums ${
                  h.repDelta > 0 ? "bg-[#5f7268] text-white"
                  : h.repDelta < 0 ? "bg-[var(--danger)] text-white"
                  : "bg-[var(--surface-2)] text-[var(--dim)]"
                }`} aria-label={`口碑${h.repDelta > 0 ? `增加 ${h.repDelta}` : h.repDelta < 0 ? `減少 ${-h.repDelta}` : "不變"}`}>
                  口碑 {h.repDelta > 0 ? `+${h.repDelta}` : h.repDelta}
                </span>
              </div>
              <p className="mt-0.5 text-[13px] font-bold text-[var(--dim)] tabular-nums">
                接待 {h.served} 位{h.itemsSold > 0 ? `・賣 ${h.itemsSold} 樣` : ""}
                {h.ratingGood + h.ratingOk + h.ratingBad > 0
                  ? `・好評 ${h.ratingGood}／普通 ${h.ratingOk}／差評 ${h.ratingBad}` : ""}
                ・淨利 <span className={h.profit >= 0 ? "text-[var(--mint)]" : "text-[#d9a79c]"}>
                  {h.profit >= 0 ? "+" : ""}{fmt(h.profit)} 元
                </span>
              </p>
              {h.repGood + h.repWalkout + h.repPrice + h.repOther === h.repDelta && (
                <p className="mt-0.5 text-[13px] font-bold text-[var(--dim)] tabular-nums"
                  aria-label={`口碑歸因：好評 ${h.repGood}，走掉 ${h.repWalkout}，漲價 ${h.repPrice}${h.repOther !== 0 ? `，其他 ${h.repOther}` : ""}`}>
                  口碑歸因：好評 {h.repGood > 0 ? "+" : ""}{h.repGood}
                  ・走掉 {h.repWalkout > 0 ? "+" : ""}{h.repWalkout}（{h.walkouts} 位）
                  ・漲價 {h.repPrice > 0 ? "+" : ""}{h.repPrice}
                  {h.repPricePct !== 0 ? `（平均 ${h.repPricePct > 0 ? "+" : ""}${h.repPricePct}%）` : ""}
                  {h.repOther !== 0 ? `・其他 ${h.repOther > 0 ? "+" : ""}${h.repOther}` : ""}
                </p>
              )}
              {h.notes.length > 0 && (
                <ul className="mt-1 space-y-0.5 text-[13px] leading-snug text-[var(--dim)]">
                  {h.notes.slice(0, 3).map((n) => <li key={n}>・{n}</li>)}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[12px] font-bold leading-snug text-[var(--dim)]">
        口碑影響招牌星數與攤位擴建門檻；出餐速度、品質與價格符合客群，三項都好才容易拿到好評。
      </p>
    </section>
  );
}

// ------------------------------------------------------------ milestones

function MilestonesPanel(props: {
  data: GameData;
  auth: { accountId: string; token: string };
  claiming: boolean;
  onClaim: (id: string) => void;
  onReset: () => void;
}) {
  const { data } = props;
  const s = data.state;
  const [confirmReset, setConfirmReset] = useState(false);
  const reset = useMutation({
    mutationFn: () => api.resetGame({ ...props.auth }),
    onSuccess: props.onReset,
    onError: () => setConfirmReset(false),
  });

  const ladder = data.catalog.stallLevels;
  return (
    <section aria-label="里程碑">
      <div className="pixel-panel bg-[var(--surface)] px-4 py-3.5">
        <h2 className="pixel-title text-lg font-bold">攤位成長之路</h2>
        <ol className="mt-3 flex items-start">
          {ladder.map((lv, i) => {
            const reached = s.stallLevel >= lv.level;
            return (
              <li key={lv.level} className="relative flex flex-1 flex-col items-center text-center">
                {i > 0 && (
                  <span
                    className="absolute right-1/2 top-3.5 h-1 w-full rounded"
                    style={{ background: reached ? "var(--accent)" : "var(--border)" }}
                  />
                )}
                <span
                  className={`relative z-[1] flex h-7 w-7 items-center justify-center border-[3px] border-[#211e29] text-xs font-black ${
                    reached ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface-2)] text-[var(--dim)]"
                  }`}
                >
                  {lv.level}
                </span>
                <span className={`mt-1.5 text-xs font-bold ${reached ? "" : "text-[var(--dim)]"}`}>{lv.name}</span>
              </li>
            );
          })}
        </ol>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm tabular-nums">
          <div><p className="text-xs text-[var(--dim)]">營業晚數</p><p className="font-bold">{s.nightCount}</p></div>
          <div><p className="text-xs text-[var(--dim)]">累計客人</p><p className="font-bold">{fmt(s.totalCustomers)}</p></div>
          <div><p className="text-xs text-[var(--dim)]">累計淨利</p><p className="font-bold">{fmt(s.totalProfit)} 元</p></div>
        </div>
      </div>

      <ul className="mt-3 space-y-2">
        {data.catalog.milestones.map((m) => {
          const value = metricValue(data, m.metric);
          const done = value >= m.target;
          const claimed = s.claimedMilestones.includes(m.id);
          const pct = Math.max(0, Math.min(100, Math.round((value / Math.max(1, m.target)) * 100)));
          return (
            <li key={m.id} className="pixel-panel bg-[var(--surface)] px-4 py-3">
              <div className="flex items-center gap-3">
                <Trophy size={20} className={claimed ? "text-[var(--accent)]" : done ? "text-[var(--mint)]" : "text-[var(--dim)]"} />
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{m.title}</p>
                  <p className="text-sm text-[var(--dim)]">
                    {m.desc}・獎勵 {fmt(m.rewardMoney)} 元{m.rewardRep > 0 ? `＋口碑 ${m.rewardRep}` : ""}
                  </p>
                </div>
                {claimed ? (
                  <span className="flex shrink-0 items-center gap-1 text-sm font-bold text-[var(--dim)]">
                    <Check size={15} /> 已領取
                  </span>
                ) : done ? (
                  <button
                    type="button"
                    disabled={props.claiming}
                    onClick={() => props.onClaim(m.id)}
                    aria-label={`領取里程碑 ${m.title} 獎勵`}
                    className="pixel-btn min-h-[44px] shrink-0 bg-[var(--mint)] px-4 py-2 text-sm font-black text-[#24352c] sm:min-h-0"
                  >
                    領獎勵
                  </button>
                ) : (
                  <span className="shrink-0 text-sm tabular-nums text-[var(--dim)]">
                    {fmt(Math.min(value, m.target))} / {fmt(m.target)}
                  </span>
                )}
              </div>
              {!claimed && (
                <div className="mt-2 h-1.5 overflow-hidden pixel-chip bg-[var(--bg-deep)]">
                  <div className="h-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {s.history.length > 0 && (
        <section className="mt-6" aria-label="營業紀錄">
          <h3 className="pixel-title mb-2 text-base text-[var(--accent)]">最近營業紀錄</h3>
          <ul className="pixel-panel divide-y-2 divide-[#211e29]/40 bg-[var(--surface)] px-4">
            {s.history.slice(0, 5).map((h) => (
              <li key={h.night} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 py-2.5 text-sm">
                <span className="font-bold">第 {h.night} 晚・{h.eventTitle}</span>
                <span className="tabular-nums text-[var(--dim)]">接待 {h.served} 位{h.itemsSold > 0 ? `・賣 ${h.itemsSold} 樣` : ""}</span>
                <span className={`font-black tabular-nums ${h.profit >= 0 ? "text-[var(--mint)]" : "text-[#d9a79c]"}`}>
                  {h.profit >= 0 ? "+" : ""}{fmt(h.profit)} 元
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-4 pixel-panel bg-[var(--surface)] px-4 py-2 sm:mt-8 sm:py-3.5">
        {confirmReset ? (
          <>
          <p className="mt-3 text-sm font-black text-[#d9a79c]" role="alert">
            確定要全部重來嗎？金錢、菜單、員工、佈置、收藏卡與紀錄都會消失，
            只保留招牌名稱，無法復原。
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={reset.isPending}
              onClick={() => reset.mutate()}
              className="pixel-btn flex-1 bg-[var(--danger)] py-2.5 font-black text-white"
            >
              確定重置，全部重來
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="pixel-btn flex-1 bg-[var(--surface-2)] py-2.5 font-black"
            >
              取消
            </button>
          </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="mt-1 flex min-h-[44px] items-center gap-1.5 text-sm text-[var(--dim)] underline sm:mt-3 sm:min-h-0"
          >
            <RotateCcw size={14} /> 重置遊戲
          </button>
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- account

function LoginScreen({ onLogin }: { onLogin: (s: Session) => void }) {
  // 宿主底部導覽列預留區也鋪主視覺，不留深色空帶
  useEffect(() => {
    document.body.style.backgroundImage = `url(${keyVisualImg})`;
    document.body.style.backgroundPosition = "50% 100%";
    document.body.style.backgroundSize = "cover";
    document.body.style.backgroundRepeat = "no-repeat";
    document.documentElement.style.backgroundImage = `url(${keyVisualImg})`;
    document.documentElement.style.backgroundSize = "cover";
    document.documentElement.style.backgroundPosition = "50% 100%";
    return () => {
      document.body.style.backgroundImage = `url(${countyBackground(undefined)})`;
      document.body.style.backgroundSize = "cover";
      document.documentElement.style.backgroundImage = `url(${countyBackground(undefined)})`;
      document.documentElement.style.backgroundSize = "cover";
      document.documentElement.style.backgroundPosition = "50% 100%";
    };
  }, []);
  const status = useQuery({
    queryKey: ["auth-status"],
    queryFn: () => api.authStatus({}),
  });
  const [mode, setMode] = useState<"login" | "create">("create");
  const [modeTouched, setModeTouched] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [passwordAgain, setPasswordAgain] = useState("");
  const [stallName, setStallName] = useState("小郭鹽酥雞");
  const [stallNameTouched, setStallNameTouched] = useState(false);
  const [claimLegacy, setClaimLegacy] = useState(true);
  const [showAccount, setShowAccount] = useState(false);
  const [showLegal, setShowLegal] = useState(false);
  const [error, setError] = useState("");
  const launch = useQuery({
    queryKey: ["launch-info"],
    queryFn: () => api.getLaunchInfo({}),
  });

  const legacy = status.data?.legacyStallName ?? null;
  useEffect(() => {
    if (!status.data || modeTouched) return;
    setMode(status.data.accountCount > 0 ? "login" : "create");
    if (status.data.legacyStallName) setStallName(status.data.legacyStallName);
  }, [status.data, modeTouched]);

  const submit = useMutation({
    mutationFn: async () => (mode === "create"
      ? await api.createAccount({
          username: username.trim(), password,
          stallName: stallName.trim(), claimLegacy: claimLegacy && !!legacy,
        })
      : await api.login({ username: username.trim(), password })),
    onSuccess: (res) => {
      if (!res.ok) { setError(res.message); return; }
      onLogin({ accountId: res.accountId, token: res.token, username: res.username });
    },
    onError: () => setError("連線失敗，請再試一次"),
  });

  const guest = useMutation({
    mutationFn: () => api.guestPlay({
      stallName: stallNameTouched && stallName.trim() ? stallName.trim() : "訪客小攤",
    }),
    onSuccess: (res) => {
      if (!res.ok) { setError(res.message); return; }
      onLogin({ accountId: res.accountId, token: res.token, username: res.username, guest: true });
    },
    onError: () => setError("連線失敗，請再試一次"),
  });

  function handleSubmit() {
    if (!username.trim()) { setError("請輸入帳號"); return; }
    if (mode === "create" && username.trim().length < 2) { setError("帳號至少 2 個字"); return; }
    if (mode === "create" && /\s/.test(username.trim())) { setError("帳號不能有空白"); return; }
    if (!password) { setError("請輸入密碼"); return; }
    if (mode === "create" && password.length < 8) { setError("密碼至少 8 個字"); return; }
    if (mode === "create" && password !== passwordAgain) {
      setError("兩次輸入的密碼不一樣，請再確認一次"); return;
    }
    if (mode === "create" && !stallName.trim()) { setError("請幫攤位取個名字"); return; }
    setError("");
    submit.mutate();
  }

  return (
    <OneScreen maxWidth="100%" className="bg-[#17131f] text-[var(--text)]">
      <OneScreen.Fill className="relative min-h-0 overflow-hidden">
        {/* 主視覺標題畫面：登入前不跑即時場景，開場輕、人物不閃 */}
        <img
          src={keyVisualImg}
          alt="夜市鹽酥雞攤主視覺：老闆揮手招呼排隊的客人"
          className="absolute inset-0 h-full w-full object-cover object-[50%_42%]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(23,19,31,0.42)_0%,transparent_30%,transparent_55%,rgba(23,19,31,0.72)_100%)]" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[130] px-4 pt-[max(1.25rem,env(safe-area-inset-top))] text-center">
          <h1 className="pixel-title text-[42px] leading-none text-[var(--accent)] drop-shadow-[0_3px_0_rgba(24,20,32,0.9)] sm:text-6xl">
            老闆來一份
          </h1>
          <p className="mt-2 text-sm font-black tracking-[0.3em] text-[#f6f1e6] drop-shadow-[0_2px_0_rgba(24,20,32,0.9)] sm:text-base">
            從一人小攤・賣成夜市傳說
          </p>
        </div>
        <div className="absolute inset-0 z-[140] flex items-end justify-center overflow-y-auto max-sm:p-0 sm:p-4 sm:pb-8">
          <section
            aria-label={mode === "create" ? "建立帳號" : "登入"}
            className="anim-pop-in pixel-panel max-h-full w-full max-w-sm overflow-y-auto bg-[var(--bg-deep)]/97 px-4 py-4 max-sm:max-w-none max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 sm:px-5 sm:py-5"
          >
            <p className="text-sm font-bold text-[var(--dim)]">
              免註冊，點下去直接開攤。訪客進度存在這台裝置；建立帳號後手機、平板、電腦登入同一帳號即可跨裝置接著玩。
            </p>
            <button
              type="button"
              disabled={guest.isPending || submit.isPending}
              onClick={() => { setError(""); guest.mutate(); }}
              className="pixel-btn ui-cta mt-3 flex w-full items-center justify-center gap-2 py-4 text-xl font-black disabled:opacity-50"
            >
              <Ghost size={22} />
              {guest.isPending ? "開攤準備中…" : "▶ 直接開攤（訪客遊玩）"}
            </button>
            {error && !showAccount && <p role="alert" className="mt-2 text-sm font-black text-[#d9a79c]">{error}</p>}
            <button
              type="button"
              aria-expanded={showAccount}
              onClick={() => setShowAccount((v) => !v)}
              className="pixel-btn mt-2.5 flex w-full items-center justify-center gap-1.5 bg-[var(--surface)] py-2.5 text-sm font-black text-[var(--dim)]"
            >
              <KeyRound size={15} /> 已有帳號？登入／建立帳號（跨裝置保存）
              <ChevronDown size={15} className={showAccount ? "rotate-180" : undefined} />
            </button>
            <button
              type="button"
              aria-expanded={showLegal}
              onClick={() => setShowLegal((v) => !v)}
              className="pixel-btn mt-2 flex w-full items-center justify-center gap-1.5 bg-[var(--surface)] py-2.5 text-sm font-black text-[var(--dim)]"
            >
              <ShieldCheck size={15} /> 隱私說明與使用條款
              <ChevronDown size={15} className={showLegal ? "rotate-180" : undefined} />
            </button>
            {showLegal && (
              <div className="mt-3 text-left">
                <LegalPanel supportContact={launch.data?.supportContact ?? ""} />
              </div>
            )}
            {showAccount && (<>
            <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="登入或建立帳號">
              {([
                { id: "login", label: "登入" },
                { id: "create", label: "建立帳號" },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={mode === t.id}
                  onClick={() => { setMode(t.id); setModeTouched(true); setError(""); }}
                  className={`pixel-btn py-2.5 font-black sm:py-2 ${mode === t.id ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)]"}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <form
              className="mt-3 space-y-3 sm:mt-4"
              onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}
            >
              <div>
                <label htmlFor="account-username" className="text-sm font-black">帳號</label>
                {mode === "create" ? (
                  <input
                    {...FIELDS.createAccount.username}
                    id="account-username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    placeholder="輸入帳號"
                    className="pixel-panel mt-1 w-full bg-[var(--surface)] px-3 py-3 text-base outline-none focus:ring-2 focus:ring-[var(--accent)] sm:py-2.5"
                  />
                ) : (
                  <input
                    {...FIELDS.login.username}
                    id="account-username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    placeholder="輸入帳號"
                    className="pixel-panel mt-1 w-full bg-[var(--surface)] px-3 py-3 text-base outline-none focus:ring-2 focus:ring-[var(--accent)] sm:py-2.5"
                  />
                )}
              </div>
              <div>
                <label htmlFor="account-password" className="text-sm font-black">密碼</label>
                {mode === "create" ? (
                  <input
                    {...FIELDS.createAccount.password}
                    id="account-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="至少 8 個字"
                    className="pixel-panel mt-1 w-full bg-[var(--surface)] px-3 py-3 text-base outline-none focus:ring-2 focus:ring-[var(--accent)] sm:py-2.5"
                  />
                ) : (
                  <input
                    {...FIELDS.login.password}
                    id="account-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    placeholder="輸入密碼"
                    className="pixel-panel mt-1 w-full bg-[var(--surface)] px-3 py-3 text-base outline-none focus:ring-2 focus:ring-[var(--accent)] sm:py-2.5"
                  />
                )}
              </div>
              {mode === "create" && (
                <>
                  <div>
                    <label htmlFor="account-password-again" className="text-sm font-black">再輸入一次密碼</label>
                    <input
                      {...FIELDS.createAccount.password}
                      id="account-password-again"
                      type="password"
                      value={passwordAgain}
                      onChange={(e) => setPasswordAgain(e.target.value)}
                      autoComplete="new-password"
                      placeholder="確認密碼沒打錯"
                      className="pixel-panel mt-1 w-full bg-[var(--surface)] px-3 py-3 text-base outline-none focus:ring-2 focus:ring-[var(--accent)] sm:py-2.5"
                    />
                  </div>
                  <div>
                    <label htmlFor="account-stall-name" className="text-sm font-black">攤位名稱（招牌）</label>
                    <input
                      {...FIELDS.createAccount.stallName}
                      id="account-stall-name"
                      value={stallName}
                      onChange={(e) => { setStallName(e.target.value); setStallNameTouched(true); }}
                      placeholder="幫你的攤位取個名字"
                      className="pixel-panel mt-1 w-full bg-[var(--surface)] px-3 py-3 text-base outline-none focus:ring-2 focus:ring-[var(--accent)] sm:py-2.5"
                    />
                    <p className="mt-1 hidden text-xs font-bold text-[var(--dim)] sm:block">上面招牌會即時變成你取的名字，之後也能再改。</p>
                  </div>
                  {legacy && (
                    <label className="pixel-panel flex cursor-pointer items-start gap-2.5 bg-[var(--surface)] px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={claimLegacy}
                        onChange={(e) => setClaimLegacy(e.target.checked)}
                        className="mt-0.5 h-5 w-5 shrink-0 accent-[#e3c98f]"
                      />
                      <span className="text-sm font-bold leading-snug">
                        認領目前的攤位「{legacy}」
                        <span className="block text-xs font-normal text-[var(--dim)]">
                          已營業 {status.data?.legacyNights ?? 0} 晚的進度會搬進這個帳號，不會不見。
                        </span>
                      </span>
                    </label>
                  )}
                </>
              )}
              {error && <p role="alert" className="text-sm font-black text-[#d9a79c]">{error}</p>}
              <button
                type="submit"
                disabled={submit.isPending}
                className="pixel-btn ui-cta flex w-full items-center justify-center gap-2 py-3 text-lg font-black disabled:opacity-50"
              >
                <KeyRound size={19} />
                {submit.isPending ? "處理中…" : mode === "create" ? "建立帳號，開攤！" : "登入，開攤！"}
              </button>
            </form>
            </>)}
          </section>
        </div>
      </OneScreen.Fill>
    </OneScreen>
  );
}

function AccountPanel(props: {
  data: GameData;
  auth: { accountId: string; token: string };
  username: string;
  isGuest: boolean;
  onConverted: (username: string) => void;
  onRenamed: () => void;
  setToast: (msg: string) => void;
  onPasswordChanged: (token: string) => void;
  onDeleted: () => void;
  onLogout: () => void;
}) {
  const s = props.data.state;
  const [name, setName] = useState(s.stallName);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordAgain, setNewPasswordAgain] = useState("");
  const [convertError, setConvertError] = useState("");
  const convert = useMutation({
    mutationFn: () => api.convertGuest({
      ...props.auth, username: newUsername.trim(), password: newPassword,
    }),
    onSuccess: (res) => {
      if (!res.ok) { setConvertError(res.message); return; }
      props.setToast(res.message);
      props.onConverted(res.username);
    },
    onError: () => setConvertError("連線失敗，請再試一次"),
  });
  function handleConvert() {
    if (newUsername.trim().length < 2) { setConvertError("帳號至少 2 個字"); return; }
    if (/\s/.test(newUsername.trim())) { setConvertError("帳號不能有空白"); return; }
    if (newPassword.length < 8) { setConvertError("密碼至少 8 個字"); return; }
    if (newPassword !== newPasswordAgain) {
      setConvertError("兩次輸入的密碼不一樣，請再確認一次"); return;
    }
    setConvertError("");
    convert.mutate();
  }
  const rename = useMutation({
    mutationFn: (n: string) => api.renameStall({ ...props.auth, name: n }),
    onSuccess: () => { props.setToast("招牌換好了！"); props.onRenamed(); },
    onError: () => props.setToast("改名失敗"),
  });
  const logout = useMutation({
    mutationFn: () => api.logout({ ...props.auth }),
    onSettled: () => props.onLogout(),
  });
  const [currentPassword, setCurrentPassword] = useState("");
  const [changedPassword, setChangedPassword] = useState("");
  const [changedPasswordAgain, setChangedPasswordAgain] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const changePassword = useMutation({
    mutationFn: () => api.changePassword({
      ...props.auth, currentPassword, newPassword: changedPassword,
    }),
    onSuccess: (res) => {
      if (!res.ok) { setPasswordError(res.message); return; }
      setCurrentPassword("");
      setChangedPassword("");
      setChangedPasswordAgain("");
      setPasswordError("");
      props.onPasswordChanged(res.token);
      props.setToast(res.message);
    },
    onError: (e) => setPasswordError(e instanceof Error ? e.message : "更改密碼失敗，請再試一次"),
  });
  function handleChangePassword() {
    if (!currentPassword) { setPasswordError("請輸入目前密碼"); return; }
    if (changedPassword.length < 8) { setPasswordError("新密碼至少 8 個字"); return; }
    if (changedPassword !== changedPasswordAgain) {
      setPasswordError("兩次輸入的新密碼不一樣，請再確認一次"); return;
    }
    setPasswordError("");
    changePassword.mutate();
  }
  const exportData = useMutation({
    mutationFn: () => api.exportMyData({ ...props.auth }),
    onSuccess: (res) => {
      const blob = new Blob([res.content], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = res.filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      props.setToast("個人資料備份已下載");
    },
    onError: (e) => props.setToast(e instanceof Error ? e.message : "匯出失敗，請再試一次"),
  });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const deleteAccount = useMutation({
    mutationFn: () => api.deleteAccount({
      ...props.auth,
      password: deletePassword,
      confirmText: deleteConfirmText.trim(),
    }),
    onSuccess: (res) => {
      if (!res.ok) { setDeleteError(res.message); return; }
      props.setToast(res.message);
      props.onDeleted();
    },
    onError: (e) => setDeleteError(e instanceof Error ? e.message : "刪除失敗，請再試一次"),
  });

  return (
    <section aria-label="帳號設定">
      <div className="pixel-panel bg-[var(--surface)] px-4 py-3.5">
        <p className="flex items-center gap-2 text-base font-black">
          {props.isGuest
            ? <><Ghost size={20} className="text-[var(--mint)]" /> 訪客遊玩中</>
            : <><CircleUserRound size={20} className="text-[var(--pink)]" /> {props.username}</>}
        </p>
        <p className="mt-1 text-sm text-[var(--dim)] tabular-nums">
          攤位「{s.stallName}」・Lv.{s.stallLevel}・已營業 {s.nightCount} 晚・累計客人 {fmt(s.totalCustomers)} 位。
          {props.isGuest
            ? "訪客進度只存在這台裝置，轉成正式帳號就能跨裝置繼續玩。"
            : "換帳號登入就是另一攤，進度各自保存。同一帳號在另一台裝置登入時，這台會被登出。"}
        </p>
      </div>

      {props.isGuest && (
        <div className="mt-3 pixel-panel bg-[var(--surface)] px-4 py-3.5">
          <p className="flex items-center gap-2 text-base font-black">
            <KeyRound size={18} className="text-[var(--accent)]" /> 轉成正式帳號
          </p>
          <p className="mt-1 text-sm text-[var(--dim)]">
            設定帳號密碼，現在的攤位和進度完整保留，之後換手機也能登入繼續。
          </p>
          <form
            className="mt-3 space-y-3"
            onSubmit={(e) => { e.preventDefault(); handleConvert(); }}
          >
            <div>
              <label htmlFor="convert-username" className="text-sm font-black">新帳號</label>
              <input
                {...FIELDS.convertGuest.username}
                id="convert-username"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                autoComplete="username"
                placeholder="輸入帳號"
                className="pixel-panel mt-1 w-full bg-[var(--bg-deep)] px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
            <div>
              <label htmlFor="convert-password" className="text-sm font-black">新密碼</label>
              <input
                {...FIELDS.convertGuest.password}
                id="convert-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="至少 8 個字"
                className="pixel-panel mt-1 w-full bg-[var(--bg-deep)] px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
            <div>
              <label htmlFor="convert-password-again" className="text-sm font-black">再輸入一次新密碼</label>
              <input
                {...FIELDS.convertGuest.password}
                id="convert-password-again"
                type="password"
                value={newPasswordAgain}
                onChange={(e) => setNewPasswordAgain(e.target.value)}
                autoComplete="new-password"
                placeholder="確認密碼沒打錯"
                className="pixel-panel mt-1 w-full bg-[var(--bg-deep)] px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
            {convertError && <p role="alert" className="text-sm font-black text-[#d9a79c]">{convertError}</p>}
            <button
              type="submit"
              disabled={convert.isPending}
              className="pixel-btn ui-cta flex w-full items-center justify-center gap-2 py-3 font-black disabled:opacity-50"
            >
              <KeyRound size={17} /> {convert.isPending ? "轉換中…" : "轉成正式帳號"}
            </button>
          </form>
        </div>
      )}

      <div className="mt-3 pixel-panel bg-[var(--surface)] px-4 py-3.5">
        <label htmlFor="account-stall-name-edit" className="text-sm font-black">自訂攤位名稱</label>
        <div className="mt-1.5 flex gap-2">
          <input
            {...FIELDS.renameStall.name}
            id="account-stall-name-edit"
            aria-label="自訂攤位名稱"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-w-0 flex-1 pixel-panel bg-[var(--bg-deep)] px-3 py-2 text-base outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
          <button
            type="button"
            disabled={!name.trim() || name.trim() === s.stallName || rename.isPending}
            onClick={() => rename.mutate(name.trim())}
            className="pixel-btn min-h-[44px] shrink-0 bg-[var(--accent)] px-4 py-2 font-black text-[var(--on-accent)] disabled:opacity-40 sm:min-h-0"
          >
            換招牌
          </button>
        </div>
        <p className="mt-1.5 text-xs font-bold text-[var(--dim)]">招牌會立刻換上新名字，重置遊戲也會保留。</p>
      </div>

      <div className="mt-3 pixel-panel bg-[var(--surface)] px-4 py-3.5">
        <p className="flex items-center gap-2 text-base font-black">
          <Download size={18} className="text-[var(--mint)]" /> 資料備份
        </p>
        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
          下載帳號、攤位進度與每日挑戰成績的 JSON 備份，不含密碼或登入憑證。
          為避免竄改排行榜，備份檔是紀錄用途，不能直接匯入覆蓋進度。
        </p>
        <button type="button" disabled={exportData.isPending}
          onClick={() => exportData.mutate()}
          aria-label="下載個人資料備份 JSON"
          className="pixel-btn mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 bg-[var(--mint)] py-2.5 font-black text-[#24352c] disabled:opacity-50">
          <Download size={16} aria-hidden="true" />
          {exportData.isPending ? "準備備份中…" : "下載個人資料備份"}
        </button>
      </div>

      {!props.isGuest && (
        <div className="mt-3 pixel-panel bg-[var(--surface)] px-4 py-3.5">
          <p className="flex items-center gap-2 text-base font-black">
            <KeyRound size={18} className="text-[var(--accent)]" /> 更改密碼
          </p>
          <p className="mt-1 text-sm text-[var(--dim)]">
            更改後其他裝置會被登出，這台裝置會自動用新登入狀態繼續。
          </p>
          <form className="mt-3 space-y-3"
            onSubmit={(e) => { e.preventDefault(); handleChangePassword(); }}>
            <div>
              <label htmlFor="current-password" className="text-sm font-black">目前密碼</label>
              <input {...FIELDS.changePassword.currentPassword}
                id="current-password" type="password"
                value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password" placeholder="輸入目前密碼"
                className="pixel-panel mt-1 w-full bg-[var(--bg-deep)] px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-[var(--accent)]" />
            </div>
            <div>
              <label htmlFor="changed-password" className="text-sm font-black">新密碼</label>
              <input {...FIELDS.changePassword.newPassword}
                id="changed-password" type="password"
                value={changedPassword} onChange={(e) => setChangedPassword(e.target.value)}
                autoComplete="new-password" placeholder="至少 8 個字"
                className="pixel-panel mt-1 w-full bg-[var(--bg-deep)] px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-[var(--accent)]" />
            </div>
            <div>
              <label htmlFor="changed-password-again" className="text-sm font-black">再輸入一次新密碼</label>
              <input {...FIELDS.changePassword.newPassword}
                id="changed-password-again" type="password"
                value={changedPasswordAgain} onChange={(e) => setChangedPasswordAgain(e.target.value)}
                autoComplete="new-password" placeholder="確認新密碼沒打錯"
                className="pixel-panel mt-1 w-full bg-[var(--bg-deep)] px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-[var(--accent)]" />
            </div>
            {passwordError && <p role="alert" className="text-sm font-black text-[#d9a79c]">{passwordError}</p>}
            <button type="submit" disabled={changePassword.isPending}
              className="pixel-btn flex min-h-[44px] w-full items-center justify-center gap-1.5 bg-[var(--accent)] py-2.5 font-black text-[var(--on-accent)] disabled:opacity-50">
              <KeyRound size={16} aria-hidden="true" />
              {changePassword.isPending ? "更改中…" : "更改密碼"}
            </button>
          </form>
        </div>
      )}

      <div className="mt-3 pixel-panel bg-[var(--surface)] px-4 py-3.5">
        <p className="text-sm font-bold text-[var(--dim)]">
          {props.isGuest
            ? "注意：訪客沒有帳號密碼，登出後這個攤位就找不回來了。想保留進度，先在上面轉成正式帳號。"
            : "切換帳號會先登出目前帳號，再用另一個帳號登入；這個帳號的進度都存在伺服器，不會不見。"}
        </p>
        {confirmLogout ? (
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={logout.isPending}
              onClick={() => logout.mutate()}
              className="pixel-btn flex flex-1 items-center justify-center gap-1.5 bg-[var(--danger)] py-2.5 font-black text-white disabled:opacity-50"
            >
              <LogOut size={16} /> {props.isGuest ? "確定結束訪客遊玩" : "確定登出"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmLogout(false)}
              className="pixel-btn flex-1 bg-[var(--surface-2)] py-2.5 font-black"
            >
              取消
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmLogout(true)}
            className="pixel-btn mt-3 flex w-full items-center justify-center gap-1.5 bg-[var(--surface-2)] py-2.5 font-black"
          >
            <LogOut size={16} /> {props.isGuest ? "結束訪客遊玩" : "登出／切換帳號"}
          </button>
        )}
      </div>

      <div className="mt-3 pixel-panel border-[#a85a52] bg-[#3a2a2e] px-4 py-3.5">
        <p className="flex items-center gap-2 text-base font-black text-[#d9a79c]">
          <Trash2 size={18} aria-hidden="true" /> 刪除帳號
        </p>
        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
          永久刪除帳號、攤位進度與每日挑戰成績，無法復原。刪除前可先下載上方資料備份。
        </p>
        {confirmDelete ? (
          <form className="mt-3 space-y-3"
            onSubmit={(e) => { e.preventDefault(); setDeleteError(""); deleteAccount.mutate(); }}>
            {props.isGuest ? (
              <div>
                <label htmlFor="delete-confirm-text" className="text-sm font-black">
                  輸入「刪除帳號」確認
                </label>
                <input {...FIELDS.deleteAccount.confirmText}
                  id="delete-confirm-text"
                  value={deleteConfirmText} onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="刪除帳號"
                  className="pixel-panel mt-1 w-full bg-[var(--bg-deep)] px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-[#d9a79c]" />
              </div>
            ) : (
              <div>
                <label htmlFor="delete-password" className="text-sm font-black">
                  輸入密碼確認刪除
                </label>
                <input {...FIELDS.deleteAccount.password}
                  id="delete-password" type="password"
                  value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)}
                  autoComplete="current-password" placeholder="輸入目前密碼"
                  className="pixel-panel mt-1 w-full bg-[var(--bg-deep)] px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-[#d9a79c]" />
              </div>
            )}
            {deleteError && <p role="alert" className="text-sm font-black text-[#d9a79c]">{deleteError}</p>}
            <div className="flex gap-2">
              <button type="submit" disabled={deleteAccount.isPending}
                className="pixel-btn flex min-h-[44px] flex-1 items-center justify-center gap-1.5 bg-[var(--danger)] py-2.5 font-black text-white disabled:opacity-50">
                <Trash2 size={16} aria-hidden="true" />
                {deleteAccount.isPending ? "刪除中…" : "永久刪除"}
              </button>
              <button type="button" disabled={deleteAccount.isPending}
                onClick={() => { setConfirmDelete(false); setDeleteError(""); }}
                className="pixel-btn min-h-[44px] flex-1 bg-[var(--surface-2)] py-2.5 font-black disabled:opacity-50">
                取消
              </button>
            </div>
          </form>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)}
            aria-label="刪除帳號與全部遊戲資料"
            className="pixel-btn mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 bg-[var(--surface-2)] py-2.5 font-black text-[#d9a79c]">
            <Trash2 size={16} aria-hidden="true" /> 刪除帳號與全部資料
          </button>
        )}
      </div>
    </section>
  );
}
