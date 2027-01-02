// 夜市攤位場景：客人全程看得見的即時模擬，HD-2D 立體渲染
// （Three.js 3D 攤位 + 像素人物立牌，見 hd2d/Hd2dStage.tsx）。
// 客人從街口走進來 → 排隊（情緒看表情與肢體，耐心只剩低量警告條）→ 走到攤位前點餐 →
// 移到攤位左側取餐區等候 → 拿到餐後邊走邊吃、坐下吃或直接離開；
// 等太久的客人會生氣離開。攤位寬度、站台數隨等級擴大，幫手站在站台上出餐。

import { useEffect, useReducer, useRef, useState } from "react";
import {
  ChefHat, Coins, Coffee, Droplets, Flame, Footprints, HandPlatter, Megaphone, Pause, ShoppingBag, Sparkles, Users, Zap,
} from "lucide-react";
import {
  CUSTOMER_LOOK_IDS, DishIcon, EMOTES, GUEST_CARDS, RARITY_META,
  genderOf, pickLookId,
} from "./Character";
import {
  FRONT_TABLES, PERSON_H_WORLD, STALL_CX, STAFF_Z, frontSeatSpots, frontTableSim,
  projectToPct, stallSize, worldX, worldZ,
  type HdFrame, type ProjectionRef, type QualityMode,
} from "./hd2d/types";

import { Hd2dStage } from "./hd2d/Hd2dStage";

export { DishIcon };

export type SceneMode = "ambient" | "serving" | "paused" | "celebrate";
export type OrderPlan = {
  items: string[]; addOns: string[]; archetype: string; persona?: string;
  /** 客人收藏卡 id（造型）；mystery = 神秘客 */
  cardId?: string;
};
export type NightScript = {
  arrivals: number;
  served: number;
  walkouts: number;
  soldOut: boolean;
  prep: number;
  revenue: number;
  /** event-card 出餐速度 multiplier: >1 cooks faster on screen too */
  speedMult?: number;
  orderPlan: OrderPlan[];
  /** 逐品項備料（左側存量初始值，點餐逐份扣） */
  prepByDish?: { id: string; qty: number }[];
};

export const ARCHETYPE_LABEL: Record<string, string> = {
  student: "學生", office: "上班族", tourist: "觀光客", couple: "情侶組",
  family: "親子", elder: "長輩", foodie: "美食客", mystery: "神秘客",
  sport: "運動客", nightshift: "夜班族", trendy: "潮流客",
  bluecollar: "藍領客", health: "養生客", delivery: "外送員",
};
// 營業 17:00–23:00，人潮尖峰在 19:00–21:00（progress 1/3–2/3）。
function clockPhase(progress: number): string {
  if (progress < 1 / 3) return "開攤暖身";
  if (progress < 2 / 3) return "人潮尖峰";
  return "收尾時段";
}
// 每小時到場密度權重（17–18 / 18–19 / 19–20 / 20–21 / 21–22）：
// 19:00–21:00 最多（約六成客人），22:00 後不再有新客人進場。
const ARRIVAL_WEIGHTS = [0.65, 0.95, 1.8, 1.9, 1.0];
const ARRIVAL_WEIGHT_SUM = ARRIVAL_WEIGHTS.reduce((a, b) => a + b, 0);
/** 到 progress 為止應該已經到場的客人比例（累積分佈） */
function arrivalShare(progress: number): number {
  const hourFloat = clamp(progress, 0, 1) * 6;
  let acc = 0;
  for (let i = 0; i < ARRIVAL_WEIGHTS.length; i++) {
    acc += (ARRIVAL_WEIGHTS[i] ?? 0) * clamp(hourFloat - i, 0, 1);
  }
  return acc / ARRIVAL_WEIGHT_SUM;
}
function crowdDensity(progress: number): number {
  const hour = Math.floor(clamp(progress, 0, 0.999) * 6);
  return ARRIVAL_WEIGHTS[clamp(hour, 0, ARRIVAL_WEIGHTS.length - 1)] ?? 1;
}

type SceneProps = {
  stallName: string;
  level: number;
  /** 口碑 0-100：招牌星星與 HUD 同步，一律 5 顆 */
  reputation: number;
  /** 左側即時存量欄是否顯示（備料/營業中） */
  showInventory?: boolean;
  /** 叫賣能量 0-100：連按累積、慢慢消退，能量越高越招得到人 */
  shoutEnergy?: number;
  decor: string[];
  /** 前景換色 id（桌椅/旗幟/燈籠柱整組配色） */
  frontTheme?: string;
  /** 逐擺設配色 decorId -> themeId */
  decorColors?: Record<string, string>;
  /** 上崗員工與分工崗位（老闆休息就不在內）＋開攤前體力，頭上顯示體力條 */
  staffMembers: { id: string; role: "cashier" | "cook" | "server"; stamina: number }[];
  /** 點餐崗位服務速度倍率（無人點餐時 <1） */
  orderSpeedMult?: number;
  /** 給餐崗位服務速度倍率（無人給餐時 <1） */
  serveSpeedMult?: number;
  /** 前台魅力帶來的叫賣成功率加成 */
  shoutBonus?: number;
  menu: { id: string; name: string; price: number }[];
  mode: SceneMode;
  sessionKey: number;
  focus: "quality" | "speed" | "balanced";
  /** 定價調整百分比（原價 ±%） */
  pricePct: number;
  prepPortions: number;
  /** 逐品項備料份數（左側存量初始值） */
  prepByDish: Record<string, number>;
  script: NightScript | null;
  eventId: string;
  speed: number;
  skipSignal: number;
  /** 叫賣訊號：每次 +1 觸發一次叫賣 */
  shoutSignal: number;
  /** 翻牌速度卡的出餐倍率（整晚有效） */
  cardSpeedMult: number;
  /** 補給即時倍率（生效中全員 3 倍速）：直接乘在
   *  進行中的點餐/製作/給餐計時上，開了立刻有感，不只影響新訂單 */
  orderBoost?: number;
  cookBoost?: number;
  serveBoost?: number;
  /** 現場壅塞即時回報（排隊人數/待製作份數/等餐人數），戰術觸發條件用 */
  onLiveStats?: (s: { queue: number; cooking: number; pickup: number; disappointed: number }) => void;
  /** 營業時鐘回報（手機版時間條併入老闆卡用，變化才通知） */
  onClock?: (c: { progress: number; label: string; phase: string; served: number; arrivals: number }) => void;
  /** 翻牌補給卡加的備料份數 */
  prepBonus: number;
  onDilemmaReady: () => void;
  onDone: () => void;
  /** 今晚即時收入（整數變化時回報，左上角金額即時反應） */
  onLiveRevenue?: (n: number) => void;
  /** 今晚已賣出份數（目標進度用） */
  onLiveSold?: (n: number) => void;
  /** 已收藏的客人卡（cardId → 張數），沒收藏過的客人登場時給 NEW 提示 */
  collectedCards?: Record<string, number>;
  /** 未看過且今晚會成功買到的客人首次登場時通知上層（提示訊息）；
   *  沒被服務到的新客人不會觸發——成功交易才算收藏（2027-01-02） */
  onNewGuest?: (cardId: string) => void;
  /** 每一波叫賣的結果：喊到幾位；沒喊到時附原因，上層即時回饋玩家
   *  （2027-01-02 使用者：叫賣不知道到底有沒有用） */
  onShoutResult: (r: {
    converted: number;
    reason: "converted" | "missed" | "noPasser" | "noStock" | "cap";
  }) => void;
  /** 叫賣招來的路人真的買到餐（取餐完成）時通知上層 */
  onShoutServed?: () => void;
  onFlipTrigger: (reason: string) => void;
  /** 音效事件：點餐完成 / 售完（上層決定播不播） */
  onSfx?: (kind: "order" | "soldout") => void;
  qualityMode?: QualityMode;
  /** 暫停主場景渲染（成長面板開啟時） */
  paused?: boolean;
  /** 目前進駐縣市 id：背景依縣市換專屬地標圖 */
  countyId?: string;
};

type Mood = "curious" | "happy" | "neutral" | "impatient" | "angry" | "delighted" | "sad";
type CustState =
  | "enter" | "hover" | "queue" | "ordering" | "toPickup" | "waitPickup"
  | "collecting" | "eatWalk" | "leave" | "toSeat" | "sitting" | "walkout"
  | "pass" | "stopLook" | "chatStop";

interface Cust {
  id: number;
  idx: number;
  x: number; y: number;
  path: { x: number; y: number }[];
  speed: number;
  state: CustState;
  mood: Mood;
  patience: number;
  maxPatience: number;
  dishId: string;
  basket: string[];
  addOns: string[];
  archetype: string;
  orderNo: number;
  willServe: boolean;
  soldOutAtFront: boolean;
  orderReady: boolean;
  hasFood: boolean;
  timer: number;
  heartTimer: number;
  /** facing always equals movement direction while walking (snap flip) */
  facing: 1 | -1;
  /** distance travelled (drives walk-cycle phase) + smoothed speed */
  dist: number; curSpeed: number;
  /** back-lane passerby: same size, slightly muted */
  dim: boolean;
  /** 佔用的座位 key（decor-N 座位區 / front-T-S 前景桌），"" = 沒坐 */
  seatKey: string;
  /** 坐下時面向（前景桌面向桌心） */
  seatFacing: 1 | -1;
  photoPaused: boolean;
  // persona & street behaviour
  persona: string; // rushed | picky | chill | normal
  kind: "buyer" | "passer" | "partner";
  leaderId: number;
  behavior: string; // buy | chat | jog | stroll | phone | look
  pairId: number;
  destX: number;
  chatTimer: number;
  lookId: string;
  /** 叫賣招來的路人：跟一般客人一樣排隊，不插隊 */
  shoutBuyer: boolean;
  /** 神秘客（暗金卡稀有客人） */
  mystery: boolean;
  /** 加入排隊系統的先後序號：先到先排，後到不超車 */
  joinSeq: number;
  /** 朝向遲滯：新方向要持續一小段時間才轉身，避免左右翻轉 */
  faceTimer: number;
  pendingFacing: 1 | -1;
  /** 情侶夥伴朝向保持計時：轉身後至少保持一段時間，防快速左右擺動 */
  faceHold: number;
  /** 等候區固定位置編號（-1 = 不在等候區），不因別人入隊而跳位 */
  hoverIdx: number;
  /** 未看過的新客人（收藏卡還沒拿到）：登場給 NEW 標記與閃光提示 */
  isNewGuest: boolean;
  /** 新客人登場的 sim 時間（登場彈跳/光環計時） */
  newGuestAt: number;
  /** 最後一次真的位移的 sim 時間：走路幀依實際移動判定，
   *  不依 path 是否存在（夥伴跟隨/排隊微調 path 會瞬間清空，
   *  只看 path 會在移動中跳回正面站姿幀） */
  lastMovedAt: number;
}

interface Order { custId: number; dishId: string; basket: string[]; orderNo: number; }
interface Station { custId: number | null; progress: number; cookTime: number; dishId: string | null; basket: string[]; orderNo: number; }
interface Particle { id: number; x: number; y: number; kind: "heart" | "coin" | "steam" | "flash"; age: number; }

/** 店員在櫃檯後的即時站位：崗位缺人時由其他上崗人員左右移動遞補，
 *  只有一個人時三個崗位輪流跑（點餐右、製作中、給餐左）。 */
interface StaffVis {
  /** 櫃檯寬度 % 座標 */
  x: number;
  /** 目前實際在做的崗位（可能跟指派不同 = 遞補中） */
  role: "cashier" | "cook" | "server";
  action: string;
  busy: boolean;
  moving: boolean;
  facing: 1 | -1;
  /** 目前崗位的起始時間：崗位至少做滿一小段才換，避免左右奔波翻面 */
  roleSince: number;
  /** 製作時對應的站台（進度條用） */
  stationIdx: number;
}

interface Sim {
  customers: Cust[];
  queue: number[];
  pickupQueue: number[];
  orders: Order[];
  stations: Station[];
  particles: Particle[];
  elapsed: number;
  spawnTimer: number;
  spawned: number;
  ordered: number;
  servedCount: number;
  revenueLive: number;
  dilemmaFired: boolean;
  doneFired: boolean;
  scriptApplied: boolean;
  estimatedTotal: number;
  nextId: number;
  ambientTimer: number;
  /** 備料畫面前景桌常駐食客的補位計時 */
  sitterTimer: number;
  passerTimer: number;
  ambientSeeded: boolean;
  soldOutShown: boolean;
  orderedItems: number;
  progressPeak: number;
  /** always-advancing clock for character action animation */
  clock: number;
  /** 翻牌觸發旗標：尖峰 / 危機 / 好評里程碑 */
  peakFlipFired: boolean;
  crisisFlipFired: boolean;
  nextServedFlip: number;
  /** 叫賣喊話泡泡 */
  shoutText: string;
  shoutUntil: number;
  shoutConversions: number;
  shoutPresses: number;
  /** 各品項已賣出份數（點餐完成即扣存量） */
  orderedByDish: Record<string, number>;
  nextJoinSeq: number;
  /** 下一張訂單先從哪個製作站台開始找空位（讓每位製作都忙得到） */
  nextStation: number;
  /** 路人保底計時：街上快沒人時立刻補路人 */
  streetLifeTimer: number;
  /** 店員即時站位（遞補移動） */
  staffVis: Record<string, StaffVis>;
  /** 收尾開始的 sim 時間（-1 = 尚未收尾），收尾後短暫等待就結算 */
  closingSince: number;
  /** 上次回報的即時收入（避免每幀通知上層） */
  lastLiveRevenue: number;
  lastLiveSold: number;
  /** 上次回報的壅塞數字（避免每幀通知上層） */
  lastLiveStats: string;
  lastClockKey: string;
  /** 今晚已提示過的新客人 cardId（同造型只提示第一次登場） */
  newGuestSeen: Record<string, boolean>;
}

// 人物造型來自 Character.tsx 統一模板角色庫：8 位基礎角色 × 換色版，
// 全員同一比例同一畫風、完整幀圖、走路側面朝右。

function pick<T>(arr: readonly T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length] ?? arr[0]!;
}
function hash(n: number): number {
  let x = (n * 2654435761) >>> 0;
  x = (x ^ (x >> 13)) >>> 0;
  return x / 4294967296;
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// Stall geometry (% of scene width). Higher level = wider stall, more stations.
// The counter base sits at ~68% of scene height; every customer spot is in
// the foreground lane (feet at y>=82) IN FRONT of the counter, so expansion
// can never put a customer on top of the stall.
function stallGeom(level: number) {
  // 一人小攤起步，逐級明顯變寬（與下方視覺寬度同步，排隊/取餐點跟著拉開）
  const w = [36, 50, 64, 76][level - 1] ?? 36;
  const left = 40 - w / 2;
  return { left, w, right: left + w, orderX: left + w - 6, pickupX: left + 6 };
}
// One straight lane along the counter front (feet y=84): the order point
// is on the right, the pickup window on the left, and the pickup waiting
// line fills the lane between them. After ordering, a customer simply
// keeps walking left in the same lane to wait — no dip down and back up.
// When that waiting line is full it reaches the order point, so the next
// customer cannot finish ordering until someone collects: pickup crowding
// visibly backs up the ordering queue.
function queueSpots(level: number): { x: number; y: number }[] {
  const g = stallGeom(level);
  const spots: { x: number; y: number }[] = [{ x: g.orderX, y: 84 }];
  for (let x = g.orderX + 9; x <= 95 && spots.length < 4; x += 9) spots.push({ x, y: 84 });
  for (let x = 95; x >= 52 && spots.length < 9; x -= 9) spots.push({ x, y: 92 });
  return spots;
}
function pickupSpots(level: number): { x: number; y: number }[] {
  const g = stallGeom(level);
  const spots: { x: number; y: number }[] = [];
  for (let x = g.pickupX; x <= g.orderX - 8; x += 8) spots.push({ x, y: 84 });
  return spots.length > 0 ? spots : [{ x: g.pickupX, y: 84 }];
}
const SEAT_SPOTS = [{ x: 12, y: 93 }, { x: 26, y: 94 }, { x: 40, y: 93 }];

// ------------------------------------------------------------------ faces
// Cute pixel style: everything is drawn on a coarse grid with crisp edges.

export function MoodFace({ mood, size = 20 }: { mood: Mood; size?: number }) {
  return (
    <img
      src={EMOTES[mood] ?? EMOTES.happy}
      alt=""
      draggable={false}
      width={size}
      height={size}
      style={{ display: "block" }}
      aria-hidden="true"
    />
  );
}

/** 點餐籃圖示：同品項合併成一個圖示，右下角標 xN，不重複顯示 */
function BasketIcons({ basket, size }: { basket: string[]; size: number }) {
  const groups: { id: string; count: number }[] = [];
  for (const id of basket) {
    const row = groups.find((g) => g.id === id);
    if (row) row.count += 1;
    else groups.push({ id, count: 1 });
  }
  return (
    <span className="flex items-end gap-1.5">
      {groups.map((g) => (
        <span key={g.id} className="relative inline-block shrink-0" style={{ lineHeight: 0 }}>
          <DishIcon id={g.id} size={size} />
          {g.count > 1 && (
            <span
              className="absolute -bottom-1 -right-2 border border-white/70 bg-[#2a2733] px-[3px] text-[9px] font-black leading-[13px] text-white"
              style={{ borderRadius: 5 }}
              aria-hidden="true"
            >
              x{g.count}
            </span>
          )}
        </span>
      ))}
    </span>
  );
}

// ------------------------------------------------------------------ person
// Rendering lives in Character.tsx（統一模板完整幀圖）。These wrappers map sim state to it.

function personAction(c: Cust, walking: boolean): string {
  // 移動中一律用側面走路幀（面向 = 移動方向，絕不倒退走）；
  // 聊天/滑手機/邊走邊吃靠泡泡與餐點圖示表達，不換正面幀滑行。
  if (walking) {
    if (c.behavior === "jog") return "jog";
    if (c.state === "eatWalk") return "eatWalk";
    return "walk";
  }
  if (c.behavior === "phone") return "phone";
  if (c.state === "chatStop" || c.behavior === "chat") return "chat";
  if (c.state === "stopLook") return "look";
  if (c.state === "sitting") return "eat";
  if (c.kind === "partner") return "chat";
  // 不顯示心情泡泡：情緒全靠客人自己的表情幀與肢體——
  // 生氣/不耐煩抱胸跺腳（impatient 幀＋抖動）、難過垂頭（sad 下沉）、
  // 開心蹦跳聊天幀。點餐/取餐動作優先，但生氣時仍切不耐煩幀。
  if (c.mood === "angry") return "angry";
  if (c.mood === "impatient" && c.state !== "ordering" && c.state !== "collecting") return "impatient";
  switch (c.state) {
    case "ordering": return "order";
    case "collecting": return "collect";
    case "queue":
    case "waitPickup":
    case "hover":
    case "toPickup":
      if (c.mood === "sad") return "sad";
      if (c.mood === "delighted") return "delighted";
      return "wait";
    case "walkout": return "sad";
    default:
      if (c.mood === "delighted") return "delighted";
      if (c.mood === "sad") return "sad";
      return "idle";
  }
}

/** 全員同一個人物高度：客人、路人、情侶、小孩、長輩、店員都一樣高，
 *  深度只靠站位前後與明暗，不靠縮放，畫面才不亂。 */

// 各角色走路幀實測腿距（walk1/walk3 腳掌跨距平均，225px 畫布，
// 2026-12-28 逐一量測；人物比例重新設計後依身體寬度係數重新校準）。
// 步幅循環距離（腿距），HD 步行相位用，腳步跟地面同步不滑步
const LEG_SPAN: Record<string, number> = {
  c1: 103, c2: 100, c3: 186, c4: 185, c5: 107, c6: 116, c7: 114, c8: 124,
  c9: 122, c10: 134, c11: 112, c12: 113, c13: 95, c14: 115, c15: 122,
  c16: 128, mystery: 116,
};
const SKIRT_BASES = new Set(["c1", "c5", "c7", "c9", "c11", "c15", "mystery"]);
// 造型 id → 基礎角色（c1b/c1c → c1），快取避免每幀每位客人跑 regex
const lookBaseCache = new Map<string, string>();
function lookBase(lookId: string): string {
  let hit = lookBaseCache.get(lookId);
  if (!hit) {
    hit = lookId.replace(/([0-9])[bc]$/, "$1");
    lookBaseCache.set(lookId, hit);
  }
  return hit;
}

const BUBBLE_STYLE = {
  background: "rgba(255,255,255,.84)",
  border: "1px solid rgba(255,255,255,.7)",
  boxShadow: "0 2px 10px rgba(20,16,32,.22), inset 0 1px 0 rgba(255,255,255,.9)",
  backdropFilter: "blur(2px)",
  WebkitBackdropFilter: "blur(2px)",
} as const;
const BUBBLE_RUSHED_STYLE = {
  ...BUBBLE_STYLE,
  background: "rgba(255,236,230,.9)",
  border: "1px solid rgba(192,57,43,.35)",
} as const;

/** 店員頭上體力條：取代崗位標示，營業中隨進度即時下降；
 *  低於 30 紅條＋冒汗圖示疲勞警告。 */
function StaminaHeadBar({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const warn = v < 30;
  const color = v >= 60 ? "#8fb8a4" : v >= 30 ? "#e3c98f" : "#e05a4a";
  return (
    <span className="flex items-center gap-[3px] px-1.5 py-[3px]"
      style={{ ...BUBBLE_STYLE, borderRadius: 999 }}
      role="img" aria-label={`體力 ${v}/100${warn ? "，疲勞警告" : ""}`}
      title={`體力 ${v}/100${warn ? "（疲勞警告）" : ""}`}>
      {warn
        ? <Droplets size={11} className="text-[#7fb3c8]" aria-hidden="true" />
        : <Zap size={11} style={{ color }} aria-hidden="true" />}
      <span className="block h-[6px] w-[38px] overflow-hidden bg-black/15"
        style={{ borderRadius: 999 }} aria-hidden="true">
        <span className="block h-full" style={{ width: `${v}%`, background: color }} />
      </span>
    </span>
  );
}

/** 店員狀態圖示：頭上小泡泡顯示正在做什麼；
 *  製作餐點時顯示該品項圖示 + 小進度條。 */
function StaffStatusBubble({ action, dishId, basket, progress, remainingSec }: {
  action: string;
  dishId: string | null;
  basket?: string[];
  progress: number | null;
  remainingSec?: number | null;
}) {
  const icon = action === "pan" ? <Flame size={15} className="text-[#b06a5e]" aria-hidden="true" />
    : action === "chop" ? <ChefHat size={15} className="text-[#6e5236]" aria-hidden="true" />
    : action === "pack" ? <ShoppingBag size={15} className="text-[#6e5236]" aria-hidden="true" />
    : action === "cashier" ? <Coins size={15} className="text-[#a8842c]" aria-hidden="true" />
    : action === "serve" ? <HandPlatter size={15} className="text-[#5f7268]" aria-hidden="true" />
    : action === "move" ? <Footprints size={15} className="text-[#a85a52]" aria-hidden="true" />
    : action === "wave" ? <Users size={15} className="text-[#5f7268]" aria-hidden="true" />
    : <Coffee size={14} className="text-[#8a7f96]" aria-hidden="true" />;
  const cookingLabel = basket && basket.length > 0
    ? `製作餐點中，共 ${basket.length} 份`
    : "製作餐點中";
  const label = action === "pan" || action === "chop" ? cookingLabel
    : action === "pack" ? "打包中"
    : action === "cashier" ? "收費中"
    : action === "serve" ? "遞餐中"
    : action === "move" ? "趕往崗位遞補中"
    : action === "wave" ? "招呼客人中" : "待命中";
  return (
    <div
      className="flex flex-col items-center"
      role="img"
      aria-label={label}
      title={label}
    >
      <span className="flex items-center justify-center p-[4px]"
        style={{ ...BUBBLE_STYLE, borderRadius: 999, lineHeight: 0 }}>
        {basket && basket.length > 0
          ? <BasketIcons basket={basket} size={18} />
          : dishId ? <DishIcon id={dishId} size={20} /> : icon}
      </span>
      {progress !== null && (
        <>
          <span className="mt-[3px] block h-[5px] w-12 overflow-hidden bg-white/50" style={{ borderRadius: 999 }}>
            <span className="block h-full bg-[#8fb8a4]"
              style={{ width: `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%` }} />
          </span>
          {remainingSec != null && (
            <span className="mt-px text-[9px] font-black leading-none text-white"
              style={{ textShadow: "1px 1px 0 rgba(0,0,0,.8)" }}>
              {Math.max(1, Math.ceil(remainingSec))}s
            </span>
          )}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------- 攤位佈置圖層
// 佈置不是只有數值：買了就真的出現在場景背景上（串燈掛上攤位、
// 遮雨棚往兩側加寬、座位區擺出紅塑膠椅、打卡牆立在攤位旁、
// 木刻招牌換上木牌、霓虹燈招牌亮起燈管框）。

const BULB_COLORS = ["#ffd98a", "#ffb3c6", "#a8d8b9", "#ffe9a8", "#ffc98a"];

/** 兩道垂掛串燈（400x96 座標系），燈泡沿垂線排列、交替閃爍 */
function StringLightsGroup() {
  const swags: [number, number, number, number, number, number][] = [
    [4, 6, 100, 62, 200, 12],
    [200, 12, 300, 62, 396, 6],
  ];
  const bulbs: { x: number; y: number; c: string; d: number }[] = [];
  swags.forEach(([x0, y0, cx, cy, x1, y1], si) => {
    for (let i = 0; i < 9; i++) {
      const t = 0.07 + i * 0.1075;
      const mt = 1 - t;
      bulbs.push({
        x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
        y: mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
        c: BULB_COLORS[(i + si * 2) % BULB_COLORS.length]!,
        d: (i % 4) * 0.4 + si * 0.2,
      });
    }
  });
  return (
    <g>
      {swags.map(([x0, y0, cx, cy, x1, y1], i) => (
        <path key={i} d={`M${x0},${y0} Q${cx},${cy} ${x1},${y1}`}
          fill="none" stroke="#2a2733" strokeWidth="2.5" />
      ))}
      {bulbs.map((b, i) => (
        <g key={i}>
          <rect x={b.x - 1.2} y={b.y - 1} width="2.4" height="4" fill="#2a2733" />
          <circle cx={b.x} cy={b.y + 6} r="6" fill={b.c} opacity="0.26" className="anim-bulb"
            style={{ animationDelay: `${b.d}s` }} />
          <circle cx={b.x} cy={b.y + 6} r="3.1" fill={b.c} stroke="#8a6a2c" strokeWidth="0.8"
            className="anim-bulb" style={{ animationDelay: `${b.d}s` }} />
        </g>
      ))}
    </g>
  );
}

/** 加寬遮雨棚（400x150）：紅白條紋棚面往兩側延伸 + 支撐桿落地 */
function AwningGroup() {
  const stripes = Array.from({ length: 24 }, (_, i) => i);
  const sw = 400 / 24;
  return (
    <g>
      <rect x="10" y="40" width="5" height="108" fill="#4a4238" />
      <rect x="385" y="40" width="5" height="108" fill="#4a4238" />
      {/* 棚邊半圓飾先畫，棚面蓋住上半，只露出下半圓弧 */}
      {stripes.map((i) => (
        <circle key={i} cx={sw / 2 + i * sw} cy="45" r={sw / 2}
          fill={i % 2 === 0 ? "#b06a5e" : "#fff3e0"} stroke="#2a2733" strokeWidth="2" />
      ))}
      <clipPath id="awning-clip">
        <polygon points="26,6 374,6 398,46 2,46" />
      </clipPath>
      <g clipPath="url(#awning-clip)">
        {stripes.map((i) => (
          <rect key={i} x={i * sw} y="0" width={sw} height="50"
            fill={i % 2 === 0 ? "#b06a5e" : "#fff3e0"} />
        ))}
        <rect x="0" y="38" width="400" height="10" fill="rgba(60,30,20,.18)" />
      </g>
      <polygon points="26,6 374,6 398,46 2,46" fill="none" stroke="#2a2733" strokeWidth="3" />
    </g>
  );
}

/** 座位區一組（120x72）：小桌 + 紅塑膠椅 */
function SeatSetGroup() {
  const stool = (x: number) => (
    <g key={x}>
      <rect x={x} y="34" width="26" height="7" fill="#c0392b" stroke="#2a2733" strokeWidth="2.5" />
      <rect x={x + 3} y="41" width="5" height="24" fill="#a93226" stroke="#2a2733" strokeWidth="2" />
      <rect x={x + 18} y="41" width="5" height="24" fill="#a93226" stroke="#2a2733" strokeWidth="2" />
      <rect x={x + 3} y="52" width="20" height="4" fill="#a93226" />
    </g>
  );
  return (
    <g>
      {stool(2)}
      {stool(92)}
      <rect x="34" y="24" width="52" height="8" fill="#e8ddc8" stroke="#2a2733" strokeWidth="2.5" />
      <rect x="40" y="32" width="6" height="34" fill="#8a7a5c" stroke="#2a2733" strokeWidth="2" />
      <rect x="74" y="32" width="6" height="34" fill="#8a7a5c" stroke="#2a2733" strokeWidth="2" />
      <rect x="52" y="14" width="16" height="10" fill="#fff3e0" stroke="#2a2733" strokeWidth="2" />
      <rect x="56" y="10" width="8" height="5" fill="#e3c98f" stroke="#2a2733" strokeWidth="1.5" />
    </g>
  );
}

/** 打卡牆（150x200）：燈泡邊框 + 愛心星星牆面 */
function PhotoWallGroup() {
  const bulbs: { x: number; y: number }[] = [];
  for (let x = 12; x <= 138; x += 18) { bulbs.push({ x, y: 10 }); bulbs.push({ x, y: 190 }); }
  for (let y = 28; y <= 172; y += 18) { bulbs.push({ x: 10, y }); bulbs.push({ x: 140, y }); }
  const heart = (x: number, y: number, s: number, fill: string) => (
    <path key={`${x}-${y}`} transform={`translate(${x},${y}) scale(${s})`}
      d="M0,6 C-9,-4 -20,2 -12,12 L0,22 L12,12 C20,2 9,-4 0,6 Z"
      fill={fill} stroke="#2a2733" strokeWidth="2" />
  );
  return (
    <g>
      <rect x="4" y="4" width="142" height="192" fill="#4a3a52" stroke="#2a2733" strokeWidth="4" />
      <rect x="16" y="16" width="118" height="168" fill="#5d4a68" />
      {heart(48, 38, 1.15, "#e58aa5")}
      {heart(102, 52, 0.9, "#f0d488")}
      {heart(66, 92, 1.3, "#d96a8a")}
      {heart(112, 118, 0.8, "#a8d8b9")}
      {heart(40, 132, 0.85, "#f0d488")}
      <polygon points="75,150 80,163 94,163 83,171 87,185 75,177 63,185 67,171 56,163 70,163"
        fill="#ffe9a8" stroke="#2a2733" strokeWidth="2" />
      {bulbs.map((b, i) => (
        <circle key={i} cx={b.x} cy={b.y} r="4.4"
          fill={BULB_COLORS[i % BULB_COLORS.length]} stroke="#8a6a2c" strokeWidth="1"
          className="anim-bulb" style={{ animationDelay: `${(i % 4) * 0.4}s` }} />
      ))}
    </g>
  );
}

/** 佈置面板的示意圖：跟場景裡實際出現的樣子同一套圖 */
export function DecorArt({ id, tint }: { id: string; tint?: string }) {
  const bg = <rect x="0" y="0" width="120" height="84" fill={tint ?? "#33304a"} />;
  const ground = <rect x="0" y="66" width="120" height="18" fill="#454058" />;
  return (
    <svg viewBox="0 0 120 84" className="h-full w-full" role="img" aria-hidden="true">
      {bg}
      {ground}
      {id === "string-lights" && (
        <g transform="translate(2,6) scale(0.29)"><StringLightsGroup /></g>
      )}
      {id === "big-awning" && (
        <g transform="translate(2,4) scale(0.29)"><AwningGroup /></g>
      )}
      {id === "seats" && (
        <g transform="translate(6,14) scale(0.9)"><SeatSetGroup /></g>
      )}
      {id === "photo-wall" && (
        <g transform="translate(34,2) scale(0.4)"><PhotoWallGroup /></g>
      )}
      {id === "wood-sign" && (
        <g>
          <rect x="14" y="20" width="92" height="42" rx="5" fill="#8a5a33" stroke="#2a2733" strokeWidth="3" />
          <rect x="14" y="33" width="92" height="3" fill="#6e4525" />
          <rect x="14" y="47" width="92" height="3" fill="#6e4525" />
          <polygon points="60,28 64,38 75,38 66,44 69,55 60,48 51,55 54,44 45,38 56,38"
            fill="#f6ecd4" stroke="#5a3418" strokeWidth="2" />
          <rect x="22" y="12" width="5" height="10" fill="#4a4238" />
          <rect x="93" y="12" width="5" height="10" fill="#4a4238" />
        </g>
      )}
      {id === "neon" && (
        <g>
          <rect x="16" y="18" width="88" height="44" rx="10" fill="#2c2438"
            stroke="#ff8fab" strokeWidth="3.5" className="anim-neon"
            style={{ filter: "drop-shadow(0 0 6px #ff8fab)" }} />
          <path transform="translate(60,30) scale(1.1)"
            d="M0,6 C-9,-4 -20,2 -12,12 L0,22 L12,12 C20,2 9,-4 0,6 Z"
            fill="none" stroke="#ffd98a" strokeWidth="3" className="anim-neon"
            style={{ filter: "drop-shadow(0 0 5px #ffd98a)" }} />
        </g>
      )}
      {id === "lantern-towers" && (
        <g>
          {[30, 90].map((x) => (
            <g key={x}>
              <rect x={x - 3} y="18" width="6" height="50" fill="#5a4632" stroke="#2a2733" strokeWidth="2" />
              <rect x={x - 14} y="14" width="28" height="5" fill="#5a4632" stroke="#2a2733" strokeWidth="2" />
              {[x - 9, x + 9].map((lx) => (
                <g key={lx}>
                  <ellipse cx={lx} cy="30" rx="7" ry="9" fill="#e05a3a" stroke="#2a2733" strokeWidth="2" />
                  <rect x={lx - 3} y="20" width="6" height="3" fill="#c9a24e" />
                </g>
              ))}
              <ellipse cx={x} cy="48" rx="6" ry="8" fill="#e8a13a" stroke="#2a2733" strokeWidth="2" />
            </g>
          ))}
        </g>
      )}
      {id === "golden-sign" && (
        <g>
          <rect x="14" y="20" width="92" height="42" rx="6" fill="#c9a24e" stroke="#2a2733" strokeWidth="3" />
          <rect x="20" y="26" width="80" height="30" rx="4" fill="#e3c98f" stroke="#8a6a1e" strokeWidth="2" />
          <polygon points="60,30 65,40 76,40 67,47 70,58 60,51 50,58 53,47 44,40 55,40"
            fill="#fff3d0" stroke="#8a6a1e" strokeWidth="2" />
          {[24, 96].map((x) => <circle key={x} cx={x} cy="41" r="4" fill="#fff3d0" stroke="#8a6a1e" strokeWidth="2" />)}
        </g>
      )}
      {id === "stage" && (
        <g>
          <polygon points="16,26 60,10 104,26 96,32 60,20 24,32" fill="#c65a4e" stroke="#2a2733" strokeWidth="2.5" />
          <rect x="24" y="32" width="72" height="30" fill="#7a3a34" stroke="#2a2733" strokeWidth="2.5" />
          <rect x="32" y="38" width="56" height="18" fill="#f6ecd4" stroke="#2a2733" strokeWidth="2" />
          <circle cx="48" cy="45" r="5" fill="#e3c98f" stroke="#2a2733" strokeWidth="1.5" />
          <circle cx="72" cy="45" r="5" fill="#8fb8a4" stroke="#2a2733" strokeWidth="1.5" />
          <rect x="18" y="62" width="84" height="7" fill="#5a4632" stroke="#2a2733" strokeWidth="2" />
          {[28, 92].map((x) => <circle key={x} cx={x} cy="24" r="4" fill="#ffd98a" stroke="#2a2733" strokeWidth="1.5" />)}
        </g>
      )}
      {id === "ferris" && (
        <g>
          <circle cx="60" cy="36" r="26" fill="none" stroke="#8fb8d9" strokeWidth="3.5" />
          <circle cx="60" cy="36" r="4" fill="#ffd98a" stroke="#2a2733" strokeWidth="2" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const x = 60 + 26 * Math.cos(rad), y = 36 + 26 * Math.sin(rad);
            return (
              <g key={deg}>
                <line x1="60" y1="36" x2={x} y2={y} stroke="#8fb8d9" strokeWidth="1.5" />
                <rect x={x - 5} y={y - 1} width="10" height="8" rx="2"
                  fill={deg % 90 === 0 ? "#ff9db8" : "#ffd98a"} stroke="#2a2733" strokeWidth="1.5" />
              </g>
            );
          })}
          <polygon points="48,68 60,40 72,68" fill="none" stroke="#5a5468" strokeWidth="3.5" />
        </g>
      )}
      {id === "light-sea" && (
        <g>
          {[16, 30, 44].map((y, row) => (
            <g key={y}>
              <path d={`M4,${y - 8} Q60,${y + 8} 116,${y - 8}`} fill="none" stroke="#17141f" strokeWidth="2" />
              {[14, 32, 50, 68, 86, 104].map((x, i) => (
                <circle key={x} cx={x} cy={y + (i === 2 || i === 3 ? 3 : i === 1 || i === 4 ? 0 : -4)} r="4"
                  fill={["#ffd98a", "#ff9db8", "#7ad9c2"][(i + row) % 3]} stroke="#2a2733" strokeWidth="1.5" />
              ))}
            </g>
          ))}
        </g>
      )}
      {(id === "branch" || id === "plaza") && (
        <g>
          <rect x="30" y="34" width="60" height="32" fill="#444050" stroke="#2a2733" strokeWidth="2.5" />
          <polygon points="24,34 60,18 96,34" fill="#c65a4e" stroke="#2a2733" strokeWidth="2.5" />
          <rect x="52" y="48" width="16" height="18" fill="#ffd98a" stroke="#2a2733" strokeWidth="2" />
          {[38, 82].map((x) => <rect key={x} x={x - 5} y="44" width="10" height="10" fill="#a8d8ff" stroke="#2a2733" strokeWidth="1.5" />)}
          <circle cx="60" cy="26" r="4" fill="#ffd98a" stroke="#2a2733" strokeWidth="1.5" />
        </g>
      )}
    </svg>
  );
}

// ------------------------------------------------------------------ sim

function freshSim(stationCount: number): Sim {
  return {
    customers: [], queue: [], pickupQueue: [], orders: [],
    stations: Array.from({ length: Math.max(1, stationCount) }, () => ({ custId: null, progress: 0, cookTime: 2.6, dishId: null, basket: [], orderNo: 0 })),
    particles: [], elapsed: 0, spawnTimer: 0.4, spawned: 0, ordered: 0,
    servedCount: 0, revenueLive: 0, dilemmaFired: false, doneFired: false,
    scriptApplied: false, estimatedTotal: 210, nextId: 1, ambientTimer: 0.5, sitterTimer: 2, passerTimer: 4,
    ambientSeeded: false, soldOutShown: false, orderedItems: 0, progressPeak: 0, clock: 0,
    peakFlipFired: false, crisisFlipFired: false, nextServedFlip: 8,
    shoutText: "", shoutUntil: 0, shoutConversions: 0, shoutPresses: 0,
    orderedByDish: {}, nextJoinSeq: 1, nextStation: 0, streetLifeTimer: 0,
    staffVis: {}, closingSince: -1, lastLiveRevenue: 0, lastLiveSold: 0, lastLiveStats: "", lastClockKey: "", newGuestSeen: {},
  };
}

/** 把總備料份數分配到各品項（最大餘數法，總和精確等於 total） */
function allocateStock(total: number, menu: { id: string; price: number }[]): Record<string, number> {
  const out: Record<string, number> = {};
  if (menu.length === 0 || total <= 0) {
    for (const m of menu) out[m.id] = 0;
    return out;
  }
  const weights = menu.map((m) => Math.max(2, 14 - m.price / 9));
  const wSum = weights.reduce((a, b) => a + b, 0);
  const raw = menu.map((_, i) => (total * (weights[i] ?? 1)) / wSum);
  let assigned = 0;
  menu.forEach((m, i) => {
    out[m.id] = Math.floor(raw[i] ?? 0);
    assigned += out[m.id] ?? 0;
  });
  const order = menu.map((m, i) => ({ id: m.id, frac: (raw[i] ?? 0) % 1 }))
    .sort((a, b) => b.frac - a.frac);
  for (let i = 0; assigned < total && order.length > 0; i++) {
    const id = order[i % order.length]!.id;
    out[id] = (out[id] ?? 0) + 1;
    assigned += 1;
  }
  return out;
}

/** 各品項初始存量 = 玩家逐品項備料的份數（例如珍珠奶茶備 20 份就顯示 20），
 *  翻牌補給的額外份數再平均分配加上。點餐完成逐份扣，數字永遠對得起來。 */
function initialStockFor(
  menu: { id: string; price: number }[],
  prepByDish: Record<string, number>,
  prepPortions: number,
  script: NightScript | null,
  prepBonus: number,
): Record<string, number> {
  const initial: Record<string, number> = {};
  if (script?.prepByDish && script.prepByDish.length > 0) {
    for (const m of menu) {
      initial[m.id] = script.prepByDish.find((r) => r.id === m.id)?.qty ?? 0;
    }
  } else if (menu.some((m) => prepByDish[m.id] !== undefined)) {
    for (const m of menu) initial[m.id] = prepByDish[m.id] ?? 0;
  } else {
    Object.assign(initial, allocateStock(script ? script.prep : prepPortions, menu));
  }
  if (prepBonus > 0) {
    const extra = allocateStock(prepBonus, menu);
    for (const m of menu) initial[m.id] = (initial[m.id] ?? 0) + (extra[m.id] ?? 0);
  }
  return initial;
}

export function Scene(props: SceneProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [sceneSize, setSceneSize] = useState({ w: 0, h: 0 });
  // HD-2D：投影矩陣由 3D 舞台每幀寫入
  const projectionRef = useRef<ProjectionRef>({ matrix: null });
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setSceneSize((prev) => (Math.abs(prev.w - r.width) > 1 || Math.abs(prev.h - r.height) > 1
        ? { w: r.width, h: r.height } : prev));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const propsRef = useRef(props);
  propsRef.current = props;
  // 鏡頭特寫中的特殊客人 id（Hd2dStage 回報），頭上掛人名牌
  const [focusGuestId, setFocusGuestId] = useState<number | null>(null);
  const simRef = useRef<Sim>(freshSim(1));
  const [, force] = useReducer((n: number) => n + 1, 0);
  const lastSkip = useRef(props.skipSignal);

  const stationCount = Math.max(1, props.staffMembers.filter((m) => m.role === "cook").length);

  // Reset the night when a new session starts.
  useEffect(() => {
    simRef.current = freshSim(stationCount);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.sessionKey]);

  // Skip: finish immediately once the script is known.
  useEffect(() => {
    if (props.skipSignal !== lastSkip.current) {
      lastSkip.current = props.skipSignal;
      if (props.script && !simRef.current.doneFired) {
        simRef.current.doneFired = true;
        props.onDone();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.skipSignal]);

  // 叫賣：上層垂直量條按住蓄力，持續維持 90% 以上才送出一波訊號；
  // 每一波才有機會把本來不買的路人喊成客人。招來的路人排到隊尾，
  // 絕不插隊；排隊客人被喊話安撫。
  const lastShout = useRef(props.shoutSignal);
  useEffect(() => {
    if (props.shoutSignal === lastShout.current) return;
    lastShout.current = props.shoutSignal;
    const p = propsRef.current;
    const sim = simRef.current;
    if (p.mode !== "serving") return;
    sim.shoutPresses += 1;
    const phrases = [
      "來喔！熱騰騰鹽酥雞！", "九層塔香噴噴，來一份！",
      "現炸現賣，錯過可惜！", "帥哥美女，來看看喔！",
      "冬瓜茶配鹽酥雞，絕配！",
    ];
    sim.shoutText = phrases[sim.shoutPresses % phrases.length] ?? phrases[0]!;
    sim.shoutUntil = sim.clock + 1.1;
    // 訊號只在量條維持 90% 以上時送出（上層把關），這裡每一波
    // 對每位路人擲一次機會：一波最多招 2 位，維持越久波數越多。
    const chance = 0.42
      + (p.shoutBonus ?? 0)
      + (p.decor.includes("neon") || p.decor.includes("string-lights") ? 0.05 : 0)
      - p.pricePct * 0.004;
    const spots = queueSpots(p.level);
    // 叫賣客人只能點「扣掉劇本客人預留後還有剩」的品項，
    // 不能把別人預訂的珍珠奶茶搶走害存量變負數。
    const initial = initialStockFor(p.menu, p.prepByDish, p.prepPortions, p.script, p.prepBonus);
    const reserved: Record<string, number> = {};
    if (p.script) {
      for (const plan of p.script.orderPlan.slice(0, p.script.served)) {
        for (const id of plan.items) reserved[id] = (reserved[id] ?? 0) + 1;
      }
    }
    const surplusOf = (id: string) => (initial[id] ?? 0)
      - Math.max(reserved[id] ?? 0, sim.orderedByDish[id] ?? 0)
      - sim.customers.filter((o) => o.shoutBuyer && o.orderNo === 0
        && o.basket.includes(id)).length;
    let converted = 0;
    let eligiblePassers = 0;
    let stockBlocked = false;
    for (const c of sim.customers) {
      if (converted >= 2 || sim.shoutConversions >= 24) break;
      if (c.kind !== "passer" || c.behavior === "jog") continue;
      if (c.x < 8 || c.x > 94 || c.state === "chatStop") continue;
      eligiblePassers += 1;
      if (hash(c.id * 31 + sim.shoutPresses * 101 + sim.shoutConversions * 7) > chance) continue;
      const dishWithStock = p.menu.find((m) => surplusOf(m.id) > 0);
      if (!dishWithStock) { stockBlocked = true; break; } // 備料都被預訂完了，喊也沒東西賣
      // 轉成客人：排到隊尾（或等候區最後），先來後到不插隊
      c.kind = "buyer";
      c.behavior = "buy";
      c.shoutBuyer = true;
      c.mood = "delighted";
      c.dim = false;
      c.hasFood = false;
      c.dishId = dishWithStock.id;
      c.basket = [dishWithStock.id];
      c.willServe = true;
      c.soldOutAtFront = false;
      c.patience = c.maxPatience;
      c.joinSeq = sim.nextJoinSeq++;
      const hoverWaiting = sim.customers.some((o) => o !== c && o.state === "hover");
      if (sim.queue.length < spots.length && !hoverWaiting) {
        sim.queue.push(c.id);
        c.state = "queue";
        queueTarget(sim, c);
      } else {
        c.state = "hover";
        c.path = [hoverSpot(sim, c)];
      }
      converted += 1;
      sim.shoutConversions += 1;
      addParticle(c.x, c.y - 16, "heart");
    }
    // 排隊客人被喊話安撫，耐心小幅回補（連按不會無限補滿）
    for (const c of sim.customers) {
      if (c.kind === "buyer" && ["queue", "hover", "waitPickup"].includes(c.state)) {
        c.patience = Math.min(c.maxPatience, c.patience + 4);
      }
    }
    p.onShoutResult({
      converted,
      reason: converted > 0 ? "converted"
        : sim.shoutConversions >= 24 ? "cap"
        : eligiblePassers === 0 ? "noPasser"
        : stockBlocked ? "noStock"
        : "missed",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.shoutSignal]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let frameNo = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      // 鎖 60fps：桌面 144/240Hz 螢幕若照 rAF 全速 tick + React
      // 整棵重繪，CPU 會被打滿導致整機卡頓；sim 與 HUD 60fps 足夠。
      if (now - last < 15.2) return;
      // 上限放寬到 0.12：手機掉幀時 sim 時間仍跟得上真實時間，
      // 不會明明五分鐘到了、場上時鐘卻還沒走完。
      const dtRaw = Math.min(0.12, (now - last) / 1000);
      last = now;
      tick(dtRaw);
      frameNo += 1;
      // 非營業（環境/備料/結算氛圍）DOM 泡泡與 HUD 30fps 更新即可，
      // sim 與 3D 舞台維持 60fps，畫面流暢度不變、React 重繪減半。
      if (propsRef.current.mode === "serving" || frameNo % 2 === 0) force();
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyArchetypePace(c: Cust) {
    const r = (k: number) => hash(c.id * 71 + k * 37);
    if (c.archetype === "elder") c.speed = Math.min(c.speed, 7);
    if (c.persona === "rushed") {
      c.speed = 16 + r(9) * 3;
      c.maxPatience = Math.min(c.maxPatience, 48);
      c.patience = Math.min(c.patience, c.maxPatience);
    } else if (c.persona === "chill") {
      c.speed = 7 + r(11) * 1.6;
      c.maxPatience = Math.max(c.maxPatience, 150);
      c.patience = Math.max(c.patience, c.maxPatience * 0.9);
    } else if (c.persona === "picky") {
      c.speed = 10 + r(12) * 2;
    }
  }

  function makeCustomer(idx: number, ambient: boolean): Cust {
    const p = propsRef.current;
    const r = (k: number) => hash(idx * 97 + k * 131 + p.sessionKey * 17 + simRef.current.nextId * 13);
    const fromRight = ambient ? r(1) > 0.5 : true; // 客人一律從隊尾側進場，不穿越隊伍
    const menuIds = p.menu.map((m) => m.id);
    const archetypes = ["student", "office", "tourist", "couple", "family", "elder", "foodie",
      "sport", "nightshift", "trendy", "bluecollar", "health", "delivery"];
    const archetype = !ambient && idx === 1 ? "couple" : pick(archetypes, Math.floor(r(25) * archetypes.length));
    const basketSize = r(11) < 0.42 ? 1 : r(11) < 0.85 ? 2 : 3;
    const basket = Array.from({ length: basketSize }, (_, i) =>
      menuIds[Math.floor(r(20 + i) * menuIds.length)] ?? "salted-chicken");
    const personaRoll = r(40);
    const persona = ambient ? "normal"
      : personaRoll < 0.2 ? "rushed"
      : personaRoll < 0.34 ? "picky"
      : personaRoll > 0.88 ? "chill" : "normal";
    const baseSpeed = archetype === "elder" || archetype === "health" ? 6.5 + r(2) * 1.5
      : archetype === "family" ? 8 + r(2) * 2.5
      : archetype === "delivery" || archetype === "sport" ? 12.5 + r(2) * 3.5
      : archetype === "student" || archetype === "nightshift" ? 11 + r(2) * 3.5
      : 9 + r(2) * 4;
    const custId = simRef.current.nextId++;
    const cust: Cust = {
      id: custId,
      idx,
      x: fromRight ? 105 : -5,
      y: fromRight ? 86 : 91,
      path: [],
      speed: baseSpeed,
      state: ambient ? "pass" : "enter",
      mood: ambient ? "neutral" : "curious",
      patience: 75 + r(3) * 55,
      maxPatience: 75 + r(3) * 55,
      dishId: basket[0] ?? "salted-chicken",
      basket,
      addOns: r(24) > 0.62 ? [pick(["加辣", "九層塔多一點", "少冰", "大份"], idx)] : [],
      archetype,
      orderNo: 0,
      willServe: true,
      soldOutAtFront: false,
      orderReady: false,
      hasFood: false,
      timer: 0,
      heartTimer: r(5) * 2,
      facing: fromRight ? -1 : 1,
      dist: custId * 2.3,
      curSpeed: baseSpeed * 0.35, dim: false,
      seatKey: "",
      seatFacing: 1,
      photoPaused: false,
      persona,
      kind: ambient ? "passer" : "buyer",
      leaderId: 0,
      behavior: ambient ? "stroll" : "buy",
      pairId: 0,
      destX: fromRight ? -8 : 108,
      chatTimer: 0,
      lookId: "",
      shoutBuyer: false,
      mystery: false,
      joinSeq: 0,
      faceTimer: 0,
      pendingFacing: fromRight ? -1 : 1,
      faceHold: 0,
      hoverIdx: -1,
      isNewGuest: false,
      newGuestAt: 0,
      lastMovedAt: -9,
    };
    applyArchetypePace(cust);
    cust.lookId = dedupeLook(simRef.current, cust);
    return cust;
  }

  /** 同屏不撞衫：客群造型池挑一套，已被畫面上的人用掉就換沒人用的 */
  function dedupeLook(sim: Sim, cust: Cust, gender?: "female" | "male"): string {
    const seed = cust.id * 37 + cust.idx * 101;
    const candidate = cust.behavior === "jog"
      ? pickLookId("jog", seed, gender)
      : pickLookId(cust.archetype, seed, gender);
    const used = new Set(
      sim.customers.filter((o) => o.id !== cust.id).map((o) => o.lookId),
    );
    if (!used.has(candidate)) return candidate;
    const pool = CUSTOMER_LOOK_IDS;
    for (let k = 0; k < pool.length; k++) {
      const alt = pool[(cust.id * 7 + k) % pool.length]!;
      if (!used.has(alt) && (!gender || genderOf(alt) === gender)) return alt;
    }
    return candidate;
  }

  function spawnPasser(sim: Sim, forceBehavior?: string) {
    const roll = hash(sim.nextId * 29 + sim.elapsed);
    const behavior = forceBehavior ?? (roll < 0.3 ? "chat" : roll < 0.52 ? "jog" : roll < 0.72 ? "phone" : "stroll");
    const backLane = hash(sim.nextId * 7) > 0.55;
    const laneY = backLane ? 79.5 : 96.5;
    const fromRight = hash(sim.nextId * 11) > 0.5;
    const startX = fromRight ? 106 : -6;
    const destX = fromRight ? -8 : 108;
    const makeOne = (offsetX: number, pairId: number): Cust => {
      const c = makeCustomer(sim.nextId, true);
      c.kind = "passer";
      c.behavior = behavior;
      c.pairId = pairId;
      c.x = startX + offsetX;
      c.y = laneY + (pairId && offsetX !== 0 ? 1.6 : 0);
      c.destX = destX;
      c.facing = fromRight ? -1 : 1;
      c.pendingFacing = c.facing;
      c.dim = backLane;
      c.path = [{ x: destX, y: c.y }];
      c.hasFood = behavior === "stroll" && hash(c.id * 5) > 0.72;
      if (behavior === "jog") {
        c.speed = 19 + hash(c.id) * 4;
        c.mood = "delighted";
      } else if (behavior === "chat") {
        c.speed = 8.5 + hash(pairId || c.id) * 2;
        c.mood = "happy";
        c.chatTimer = 3.5 + hash(c.id * 9) * 4;
      } else if (behavior === "phone") {
        c.speed = 6.2 + hash(c.id) * 1.6;
        c.mood = "neutral";
      } else {
        c.speed = 7.5 + hash(c.id) * 3;
        c.mood = hash(c.id * 13) > 0.5 ? "happy" : "neutral";
      }
      c.lookId = dedupeLook(sim, c);
      return c;
    };
    if (behavior === "chat") {
      const pairId = sim.nextId;
      const a = makeOne(0, pairId);
      sim.customers.push(a);
      const b = makeOne(fromRight ? 4.5 : -4.5, pairId);
      if (genderOf(b.lookId) === genderOf(a.lookId)) {
        b.lookId = dedupeLook(sim, b, genderOf(a.lookId) === "female" ? "male" : "female");
      }
      b.speed = a.speed;
      b.chatTimer = a.chatTimer;
      if (b.lookId === a.lookId) b.lookId = dedupeLook(sim, b);
      sim.customers.push(b);
    } else {
      sim.customers.push(makeOne(0, 0));
    }
  }

  function addParticle(x: number, y: number, kind: Particle["kind"]) {
    const sim = simRef.current;
    sim.particles.push({ id: sim.nextId++, x, y, kind, age: 0 });
    if (sim.particles.length > 40) sim.particles.splice(0, sim.particles.length - 40);
  }

  /** 等候區站位：右側分散排開，不全部疊在同一點 */
  function hoverSpot(sim: Sim, cust: Cust): { x: number; y: number } {
    // 固定位置：進等候區時分配一個沒人用的編號，站到入隊為止；
    // 以前依排序即時算位置，別人一入隊全員跳位、左右來回走。
    if (cust.hoverIdx < 0) {
      const used = new Set(sim.customers
        .filter((c) => c.id !== cust.id && c.state === "hover")
        .map((c) => c.hoverIdx));
      let idx = 0;
      while (used.has(idx)) idx += 1;
      cust.hoverIdx = idx;
    }
    const spots = [
      { x: 96.5, y: 89 }, { x: 96.5, y: 94.5 }, { x: 89, y: 96.5 },
      { x: 81.5, y: 97 }, { x: 74, y: 97.5 }, { x: 66.5, y: 98 },
      { x: 59, y: 98 }, { x: 51.5, y: 97.5 },
    ];
    return spots[cust.hoverIdx % spots.length] ?? { x: 96, y: 93 };
  }

  function queueTarget(sim: Sim, cust: Cust) {
    const p = propsRef.current;
    const spots = queueSpots(p.level);
    const pos = sim.queue.indexOf(cust.id);
    const spot = spots[clamp(pos, 0, spots.length - 1)] ?? { x: 90, y: 71 };
    // 目標沒變就不重置路徑，避免排隊微調造成朝向抖動
    const cur = cust.path[0];
    if (cur && Math.abs(cur.x - spot.x) < 0.5 && Math.abs(cur.y - spot.y) < 0.5) return;
    if (!cur && Math.abs(cust.x - spot.x) < 0.5 && Math.abs(cust.y - spot.y) < 0.5) return;
    cust.path = [{ x: spot.x, y: spot.y }];
  }

  /** 離場移除：所有離場路徑終點都在 x=-8 / 108，舊版移除條件卻是
   *  x>-9 且 x<109——人走到出口就永遠留在場上，備料畫面食客不斷
   *  補位、舊食客在左側出口疊成一堆（9S25WB：場上 40 人）。
   *  改為：已到出口且路徑走完的離場者移除；進場中的人（出生點
   *  x=-10.5~110.5、路徑未走完）不受影響。 */
  function pruneExited(sim: Sim) {
    sim.customers = sim.customers.filter((c) => {
      if (c.x <= -11 || c.x >= 111) return false;
      const exited = c.path.length === 0
        && ["leave", "eatWalk", "walkout", "pass"].includes(c.state)
        && (c.x <= -7.9 || c.x >= 107.9);
      return !exited;
    });
  }

  function leaveQueue(sim: Sim, cust: Cust, angry: boolean) {
    sim.queue = sim.queue.filter((id) => id !== cust.id);
    cust.state = "walkout";
    cust.mood = angry ? "angry" : "sad";
    cust.speed = cust.persona === "rushed" ? 19 : angry ? 15 : cust.persona === "chill" ? 8 : 11;
    const exitX = cust.x > 55 ? 108 : -8;
    cust.path = [{ x: exitX, y: Math.max(cust.y, 88) }];
    if (angry) addParticle(cust.x, cust.y - 16, "steam");
    for (const id of sim.queue) {
      const other = sim.customers.find((c) => c.id === id);
      if (other && (other.state === "queue" || other.state === "enter")) queueTarget(sim, other);
    }
  }

  function ensurePartner(sim: Sim, leader: Cust) {
    if (sim.customers.some((c) => c.kind === "partner" && c.leaderId === leader.id)) return;
    const behindSide: 1 | -1 = leader.facing === 1 ? -1 : 1;
    const partner: Cust = {
      ...leader,
      id: sim.nextId++,
      // 出生就站在領隊身後（不是固定右邊），不用穿越領隊換邊
      x: leader.x + behindSide * 3.4,
      y: Math.min(97, leader.y + 1.3),
      path: [],
      state: leader.state,
      kind: "partner",
      leaderId: leader.id,
      archetype: "couple",
      dist: leader.dist,
      curSpeed: leader.speed, dim: false,
      dishId: leader.basket[1] ?? leader.dishId,
      lookId: "",
      shoutBuyer: false,
      mystery: false,
    };
    partner.pendingFacing = behindSide;
    partner.facing = leader.facing;
    partner.faceTimer = 0;
    partner.faceHold = 0;
    partner.isNewGuest = false;
    partner.lookId = dedupeLook(sim, partner,
      genderOf(leader.lookId) === "female" ? "male" : "female");
    sim.customers.push(partner);
  }

  function syncPartners(sim: Sim, dt: number) {
    for (const c of sim.customers) {
      if (c.kind !== "partner") continue;
      const leader = sim.customers.find((o) => o.id === c.leaderId);
      if (!leader) {
        c.state = "leave";
        if (c.path.length === 0) c.path = [{ x: c.x > 50 ? 108 : -8, y: Math.max(c.y, 90) }];
        moveCust(c, dt);
        continue;
      }
      c.mood = leader.mood;
      c.state = leader.state;
      c.hasFood = leader.hasFood;
      c.basket = leader.basket;
      c.dishId = leader.basket[1] ?? leader.dishId;
      // 夥伴站在領隊身後側（pendingFacing 借用存側邊）。
      // 換邊條件從嚴：領隊必須真的在走（有路徑且速度夠）且新方向
      // 持續 1.1 秒才換邊；領隊站定點餐/等餐時翻面（朝攤位、朝取餐窗）
      // 不觸發換邊，夥伴就留在原側，不穿越領隊左右跑。
      const leaderWalking = leader.path.length > 0 && leader.curSpeed > 1.2;
      const desiredSide: 1 | -1 = leader.facing === 1 ? -1 : 1;
      if (leaderWalking && desiredSide !== c.pendingFacing) {
        c.faceTimer += dt;
        if (c.faceTimer >= 1.1) {
          c.pendingFacing = desiredSide;
          c.faceTimer = 0;
        }
      } else if (desiredSide === c.pendingFacing) {
        c.faceTimer = 0;
      }
      const tx = leader.x + c.pendingFacing * 3.4;
      const ty = Math.min(97, leader.y + 1.3);
      const dxToTarget = tx - c.x;
      const distToTarget = Math.hypot(dxToTarget, ty - c.y);
      // 朝向遲滯（修後方夥伴快速左右擺動）：
      // - 站定/微調（離目標近）：跟領隊同方向；
      // - 明顯移動中：朝實際移動方向（不倒退走）；
      // - 每次轉身後鎖定 0.65 秒，期間不准再翻面，
      //   目標在左右微跳也只會保持原方向走完。
      c.faceHold = Math.max(0, c.faceHold - dt);
      const desiredFacing: 1 | -1 = distToTarget > 2.1 && Math.abs(dxToTarget) > 1.1
        ? (dxToTarget > 0 ? 1 : -1)
        : leader.facing;
      if (desiredFacing !== c.facing && c.faceHold <= 0) {
        c.facing = desiredFacing;
        c.faceHold = 0.65;
      }
      // 連續跟隨，不衝刺-停頓：速度跟領隊同步、落後才加速追，
      // 領隊在走就一直走（舊版固定比領隊快 18%+2.5 又以 0.95 為
      // 停步死區，夥伴衝到定位就停下切正面聊天幀、領隊走遠再衝，
      // 移動中正面/側面交替跳幀，就是影片裡綠帽走路奇怪的主因）。
      c.speed = leaderWalking
        ? Math.max(4, leader.curSpeed + clamp((distToTarget - 0.4) * 1.6, 0, 5))
        : clamp(distToTarget * 2.2, 3.5, 10);
      if (distToTarget > 0.35 || leaderWalking) {
        c.path = [{ x: tx, y: ty }];
        moveCust(c, dt, true);
      } else {
        c.path = [];
        c.curSpeed = 0;
      }
    }
  }

  function retargetPickup(sim: Sim) {
    const spots = pickupSpots(propsRef.current.level);
    sim.pickupQueue.forEach((id, i) => {
      const c = sim.customers.find((o) => o.id === id);
      if (!c || c.state === "collecting") return;
      const spot = spots[Math.min(i, spots.length - 1)] ?? { x: 8, y: 84 };
      if (Math.abs(c.x - spot.x) > 0.4 || Math.abs(c.y - spot.y) > 0.4) {
        c.state = "toPickup";
        c.path = [{ x: spot.x, y: spot.y }];
      } else if (c.state === "toPickup") {
        c.state = "waitPickup";
        c.path = [];
      }
    });
  }

  /** 備料畫面前景桌常駐食客：從街口走進來坐下吃，吃完離開再補位，
   *  前景桌在還沒開攤時就有人氣，換色效果也立刻看得到。 */
  function spawnAmbientSitter(sim: Sim, seatedAlready = false) {
    const p = propsRef.current;
    const taken = takenSeats(sim);
    const free = frontSeatSpots(p.level).filter((s) => !taken.has(s.key));
    if (free.length === 0) return;
    const spot = free[Math.floor(hash(sim.nextId * 41) * free.length)] ?? free[0]!;
    const c = makeCustomer(sim.nextId, true);
    c.kind = "passer";
    c.behavior = "stroll";
    c.hasFood = true;
    c.dishId = p.menu[Math.floor(hash(c.id * 3) * p.menu.length)]?.id ?? c.dishId;
    c.mood = "delighted";
    c.lookId = dedupeLook(sim, c);
    if (seatedAlready) {
      c.x = spot.x; c.y = spot.y;
      c.seatKey = spot.key;
      c.seatFacing = spot.facing;
      c.facing = spot.facing;
      c.pendingFacing = spot.facing;
      c.state = "sitting";
      c.timer = 12 + hash(c.id * 7) * 16;
      c.path = [];
    } else {
      const fromRight = spot.x > 50;
      c.x = fromRight ? 106 : -6;
      c.y = 96.5;
      c.facing = fromRight ? -1 : 1;
      c.pendingFacing = c.facing;
      sitAt(c, spot.key, spot.x, spot.y, spot.facing);
      c.speed = 9;
    }
    sim.customers.push(c);
  }

  function updatePasser(sim: Sim, c: Cust, dt: number) {
    const p = propsRef.current;
    const g = stallGeom(p.level);
    // 前景桌食客（備料常駐，開攤後也繼續吃完才走）
    if (c.state === "toSeat") {
      moveCust(c, dt);
      if (atTarget(c)) {
        c.state = "sitting";
        c.timer = 16 + hash(c.id * 7) * 14;
        c.facing = c.seatFacing;
        c.pendingFacing = c.seatFacing;
      }
      return;
    }
    if (c.state === "sitting") {
      c.timer -= dt;
      c.heartTimer -= dt;
      if (c.heartTimer <= 0) { c.heartTimer = 2.4; addParticle(c.x, c.y - 15, "heart"); }
      if (c.timer <= 0) leaveSeat(c);
      return;
    }
    if (c.state === "chatStop" || c.state === "stopLook") {
      c.timer -= dt;
      if (c.timer <= 0) {
        c.state = "pass";
        c.mood = "happy";
        c.path = [{ x: c.destX, y: c.y }];
        if (c.behavior === "chat") c.chatTimer = 6 + hash(c.id) * 5;
      }
      return;
    }
    if (c.behavior === "chat" && c.state === "pass") {
      c.chatTimer -= dt;
      if (c.chatTimer <= 0 && c.x > 14 && c.x < 86) {
        const partner = sim.customers.find((o) => o !== c && o.pairId === c.pairId && o.pairId !== 0);
        for (const person of partner ? [c, partner] : [c]) {
          person.state = "chatStop";
          person.timer = 2.4 + hash(person.id) * 1.4;
          person.path = [];
          person.mood = hash(person.id * 3) > 0.5 ? "delighted" : "happy";
        }
        if (partner) {
          c.facing = partner.x >= c.x ? 1 : -1;
          partner.facing = c.x >= partner.x ? 1 : -1;
          c.pendingFacing = c.facing;
          partner.pendingFacing = partner.facing;
        }
        return;
      }
    }
    moveCust(c, dt);
    if (c.behavior === "stroll" && c.state === "pass" && !c.photoPaused
      && Math.abs(c.x - (g.right + 4)) < 1.2 && hash(c.id * 3) > 0.4) {
      c.photoPaused = true;
      c.state = "stopLook";
      c.mood = "curious";
      c.timer = 2 + hash(c.id) * 1.6;
      c.facing = -1;
      c.pendingFacing = -1;
    }
  }

  /** 員工崗位遞補：點餐/製作/給餐都至少要有人。
   *  指派缺人時由其他上崗人員左右移動遞補；只有一個人時
   *  三個崗位輪流跑（有人點餐去右邊、餐好了去左邊、其餘時間在中間製作）。 */
  function updateStaffVis(sim: Sim, dt: number) {
    const p = propsRef.current;
    const members = p.staffMembers;
    const servingNow = p.mode === "serving";
    const cooks = members.filter((m) => m.role === "cook");
    const homeX = (m: { id: string; role: string }): number => {
      if (m.role === "server") return 15;
      if (m.role === "cashier") return 85;
      const i = cooks.findIndex((c) => c.id === m.id);
      return cooks.length <= 1 ? 50 : 34 + (Math.max(0, i) / (cooks.length - 1)) * 32;
    };
    const orderingNow = sim.customers.some((c) => c.state === "ordering");
    const collectingNow = sim.customers.some((c) => c.state === "collecting");
    const readyWaiting = sim.customers.some((c) => c.orderReady && c.state === "waitPickup");
    const cookingNow = sim.stations.some((st) => st.custId !== null);
    const need: Record<"cashier" | "cook" | "server", boolean> = {
      cashier: servingNow && (orderingNow || sim.queue.length > 0),
      server: servingNow && (collectingNow || readyWaiting),
      cook: servingNow && (cookingNow || sim.orders.length > 0
        || sim.customers.some((c) => c.state === "waitPickup" && !c.orderReady)),
    };
    // 員工定點後才改變客人狀態/開始計時（見 tick 的 staffAt 閘門），
    // 所以崗位優先序要避免死結：已在給餐/點餐的先做完，餐好了先給餐，
    // 有訂單在煮就先煮完，才去接下一位點餐——不然唯一員工會卡在點餐窗，
    // 取餐區塞滿、餐永遠煮不完。取餐區已滿時點餐也完成不了，先回去煮。
    const pickupFull = sim.pickupQueue.length >= pickupSpots(p.level).length;
    const ordersPending = cookingNow || sim.orders.length > 0;
    // 決定每個人現在實際做的崗位
    const acting = new Map<string, "cashier" | "cook" | "server">();
    for (const m of members) acting.set(m.id, m.role);
    if (servingNow && members.length === 1) {
      const only = members[0]!;
      acting.set(only.id,
        collectingNow ? "server"
        : orderingNow && !pickupFull ? "cashier"
        : readyWaiting ? "server"
        : ordersPending ? "cook"
        : need.cashier ? "cashier"
        : need.server ? "server"
        : "cook");
    } else if (servingNow && members.length > 1) {
      const filled = new Set(members.map((m) => m.role));
      // 缺人崗位的遞補順序：正在進行的互動（給餐/點餐）> 製作 > 排隊點餐/等餐給餐
      const roleOrder: ("cashier" | "cook" | "server")[] = [];
      const pushRole = (r: "cashier" | "cook" | "server") => {
        if (!roleOrder.includes(r)) roleOrder.push(r);
      };
      if (collectingNow) pushRole("server");
      if (orderingNow && !pickupFull) pushRole("cashier");
      if (ordersPending) pushRole("cook");
      pushRole("cashier"); pushRole("server"); pushRole("cook");
      for (const role of roleOrder) {
        if (filled.has(role) || !need[role]) continue;
        // 遞補人選：先挑自己崗位暫時沒事的人；製作有人接手才離開站台
        // （員工不在定點，製作進度會停），正在點餐/給餐的人不抽走。
        const targetX = role === "cashier" ? 85 : role === "server" ? 15 : 50;
        let best: { id: string; score: number } | null = null;
        for (const m of members) {
          if (acting.get(m.id) !== m.role) continue; // 已被派去遞補別處
          const actingCooks = members.filter((o) => acting.get(o.id) === "cook").length;
          let score = 0;
          if (!need[m.role]) score += 4;
          if (m.role === "cook") {
            score += actingCooks > 1 ? 3 : 0;
            if (ordersPending && actingCooks <= 1 && role !== "cook") score -= 6;
          }
          if (m.role === "cashier" && orderingNow) score -= 8;
          if (m.role === "server" && collectingNow) score -= 8;
          if (m.role !== "cook" && need[m.role]) score -= 3;
          const curX = sim.staffVis[m.id]?.x ?? homeX(m);
          score -= Math.abs(curX - targetX) / 200;
          if (!best || score > best.score) best = { id: m.id, score };
        }
        if (best) acting.set(best.id, role);
      }
    }
    const actingCooks = members.filter((m) => acting.get(m.id) === "cook");
    const seen = new Set<string>();
    for (const m of members) {
      seen.add(m.id);
      let role = acting.get(m.id) ?? m.role;
      const prevVis = sim.staffVis[m.id];
      // 崗位承諾：剛換崗 1 秒內不因需求旗標閃爍又換回去，
      // 避免員工在櫃檯後左右奔波、朝向快速翻轉。
      if (prevVis && prevVis.role !== role && sim.clock - prevVis.roleSince < 1.0) {
        role = prevVis.role;
      }
      const cookIdx = actingCooks.findIndex((c) => c.id === m.id);
      const targetX = role === "cashier" ? 85
        : role === "server" ? 15
        : actingCooks.length <= 1 ? 50
        : 34 + (Math.max(0, cookIdx) / (actingCooks.length - 1)) * 32;
      const prev = sim.staffVis[m.id];
      const curX = prev?.x ?? homeX(m);
      const dx = targetX - curX;
      // 補給也讓員工跑崗位變快，全員加速看得見
      const roleBoost = role === "cashier" ? (p.orderBoost ?? 1)
        : role === "server" ? (p.serveBoost ?? 1) : (p.cookBoost ?? 1);
      const step = 62 * dt * roleBoost;
      const moving = Math.abs(dx) > 1.2;
      const x = moving ? curX + Math.sign(dx) * Math.min(step, Math.abs(dx)) : targetX;
      const stationIdx = role === "cook"
        ? Math.max(0, Math.min(sim.stations.length - 1,
            m.role === "cook" ? cooks.findIndex((c) => c.id === m.id)
            : sim.stations.findIndex((st) => st.custId !== null)))
        : 0;
      const stationBusy = role === "cook"
        && (sim.stations[stationIdx]?.custId ?? null) !== null;
      const busy = !moving && servingNow && (
        (role === "cashier" && orderingNow)
        || (role === "server" && (collectingNow || readyWaiting))
        || (role === "cook" && stationBusy));
      sim.staffVis[m.id] = {
        x, role, moving,
        // 朝向遲滯：小位移不翻面，明確往一邊走才轉
        facing: moving && Math.abs(dx) > 4 ? (dx > 0 ? 1 : -1) : (prev?.facing ?? 1),
        roleSince: prev && prev.role === role ? prev.roleSince : sim.clock,
        busy,
        stationIdx,
        action: moving ? "move"
          : role === "cashier" ? (orderingNow && servingNow ? "cashier" : "wave")
          : role === "server" ? ((collectingNow || readyWaiting) && servingNow ? "serve" : "wave")
          : stationBusy && servingNow ? "pan" : "staff-idle",
      };
    }
    for (const id of Object.keys(sim.staffVis)) {
      if (!seen.has(id)) delete sim.staffVis[id];
    }
  }

  function tick(dtRaw: number) {
    const p = propsRef.current;
    const sim = simRef.current;
    if (p.mode === "paused") return;
    const dt = dtRaw * (p.mode === "serving" ? p.speed : 1);
    sim.clock += dt;
    const g = stallGeom(p.level);
    const spots = queueSpots(p.level);
    const pSpots = pickupSpots(p.level);

    for (const pt of sim.particles) pt.age += dt;
    sim.particles = sim.particles.filter((pt) => pt.age < 1.6);

    if (p.mode === "ambient" || p.mode === "celebrate") {
      for (const c of sim.customers) {
        if (c.kind === "buyer" && !["eatWalk", "leave", "walkout", "sitting"].includes(c.state)) {
          c.state = c.orderNo > 0 ? "eatWalk" : "leave";
          c.hasFood = c.orderNo > 0;
          c.mood = c.orderNo > 0 ? "delighted" : "happy";
          c.speed = c.persona === "rushed" ? 16 : 11;
          c.path = [{ x: c.x > 50 ? 108 : -8, y: Math.max(c.y, 90) }];
        }
      }
      sim.queue = [];
      sim.pickupQueue = [];
      sim.orders = [];
      for (const st of sim.stations) { st.custId = null; st.dishId = null; st.basket = []; st.progress = 0; }
      if (!sim.ambientSeeded) {
        sim.ambientSeeded = true;
        spawnPasser(sim, "chat");
        spawnPasser(sim, "jog");
        spawnPasser(sim, "stroll");
        const seeded = sim.customers.slice(-4);
        const seedSpots: [number, number, 1 | -1][] = [[58, 96.5, 1], [70, 98, 1], [82, 79.5, -1], [88, 96.5, -1]];
        seeded.forEach((c, i) => {
          const spot = seedSpots[i];
          if (!spot) return;
          c.x = spot[0]; c.y = spot[1]; c.facing = spot[2]; c.pendingFacing = spot[2];
          c.destX = spot[2] === 1 ? 108 : -8;
          c.path = [{ x: c.destX, y: c.y }];
          if (c.behavior === "chat") c.chatTimer = 5 + i;
        });
        // 前景桌先坐兩位食客，畫面下方一開始就有人氣
        spawnAmbientSitter(sim, true);
        spawnAmbientSitter(sim, true);
      }
      sim.ambientTimer -= dt;
      const passerCount = sim.customers.filter((c) => c.kind === "passer").length;
      if (sim.ambientTimer <= 0 && passerCount < 7) {
        sim.ambientTimer = 3.6 + hash(sim.nextId) * 3.6;
        spawnPasser(sim);
      }
      // 前景桌食客補位：維持 2 位（Lv3 四桌時 3 位），吃完離開再來新的
      sim.sitterTimer -= dt;
      if (sim.sitterTimer <= 0) {
        sim.sitterTimer = 3 + hash(sim.nextId * 3) * 3;
        const sitters = sim.customers.filter(
          (c) => c.kind === "passer" && (c.state === "sitting" || c.state === "toSeat")).length;
        const cap = Math.min(p.level >= 3 ? 3 : 2, frontSeatSpots(p.level).length);
        // 場上總人數上限：離場移除異常時也不會無限累積（9S25WB）
        if (sitters < cap && sim.customers.length < 16) spawnAmbientSitter(sim);
      }
      for (const c of sim.customers) {
        if (c.kind === "passer") { updatePasser(sim, c, dt); continue; }
        if (c.state === "sitting") {
          c.timer -= dt;
          if (c.timer <= 0) leaveSeat(c);
          continue;
        }
        moveCust(c, dt);
      }
      syncPartners(sim, dt);
      pruneExited(sim);
      updateStaffVis(sim, dt);
      return;
    }

    // ---- serving ----
    sim.elapsed += dt;
    sim.passerTimer -= dt;
    if (sim.passerTimer <= 0) {
      // 路人也跟著人潮走：19:00–21:00 尖峰時街上最熱鬧
      const density = crowdDensity(sim.elapsed / sim.estimatedTotal);
      sim.passerTimer = (4 + hash(sim.nextId * 17) * 3.5) / density;
      const passerCap = density >= 1.8 ? 9 : 7;
      if (sim.customers.filter((c) => c.kind === "passer").length < passerCap) spawnPasser(sim);
    }
    // 街上保底人氣：排隊/取餐全滿或客人暫時斷檔時，路人照樣來來往往，
    // 畫面不會有一段時間完全沒人。
    sim.streetLifeTimer -= dt;
    if (sim.streetLifeTimer <= 0) {
      sim.streetLifeTimer = 2.6;
      const onScreen = sim.customers.filter((c) => c.x > 2 && c.x < 98).length;
      if (onScreen < 5 && sim.customers.filter((c) => c.kind === "passer").length < 8) {
        spawnPasser(sim);
      }
    }
    const script = p.script;

    if (script && !sim.scriptApplied) {
      sim.scriptApplied = true;
      for (const c of sim.customers) if (c.kind === "buyer") applyScriptTo(sim, c, script);
      sim.estimatedTotal = 210; // 一晚 3.5 分鐘（2x 約 1 分 45 秒）
    }

    const targetArrivals = script ? script.arrivals : 7;
    // 到場節奏跟著時鐘走：17:00 後慢慢進場，19:00–21:00 人潮尖峰
    // （約六成客人在這兩小時到），21:00 後漸漸收尾。
    // 劇本還沒定（事件卡未選）時先用預估 24 人排程，最多先招 7 位。
    const assumedTotal = script ? script.arrivals : 24;
    const progressNow = sim.elapsed / sim.estimatedTotal;
    let desiredSpawned = Math.min(
      targetArrivals, Math.ceil(assumedTotal * arrivalShare(progressNow)));
    if (sim.soldOutShown) desiredSpawned = targetArrivals;
    // 23:00 時間到就不再進新客人，場上的人處理完直接結算，
    // 不會一直有新客人冒出來拖住結算。
    if (sim.elapsed >= sim.estimatedTotal) desiredSpawned = sim.spawned;
    sim.spawnTimer -= dt;
    if (sim.spawnTimer <= 0 && sim.spawned < desiredSpawned) {
      // 隊伍全滿也不停招客人：先到右側等候區排著（分散站位不疊在一起），
      // 依先來後到入隊；停招只會造成一段時間完全沒人。
      const c = makeCustomer(sim.spawned, false);
      sim.spawned += 1;
      if (script) applyScriptTo(sim, c, script);
      c.joinSeq = sim.nextJoinSeq++;
      sim.customers.push(c);
      if (c.archetype === "couple") ensurePartner(sim, c);
      const hoverWaiting = sim.customers.some((o) => o !== c && o.state === "hover");
      if (sim.queue.length < spots.length && !hoverWaiting) {
        sim.queue.push(c.id);
        queueTarget(sim, c);
      } else {
        c.state = "hover";
        c.path = [hoverSpot(sim, c)];
      }
      sim.spawnTimer = sim.soldOutShown ? 1.2
        : Math.max(1.1, 3.2 / crowdDensity(progressNow));
    }

    if (!script && !sim.dilemmaFired && (sim.ordered >= 3 || sim.elapsed > 50)) {
      sim.dilemmaFired = true;
      p.onDilemmaReady();
    }

    // 員工先移動到位，才處理站台與客人計時：
    // 員工還在往崗位移動（準備過去）時，客人狀態不改變、計量條不停止也不開始；
    // 真的到定點（moving=false）觸碰到客人後才開始計算。
    updateStaffVis(sim, dt);
    const staffAt = (role: "cashier" | "cook" | "server") =>
      Object.values(sim.staffVis).some((v) => v.role === role && !v.moving);
    const cashierAt = staffAt("cashier");
    const serverAt = staffAt("server");
    const arrivedCooks = Object.values(sim.staffVis)
      .filter((v) => v.role === "cook" && !v.moving).length;

    // 製作時間與訂單量成正比：每份固定時間 ×（份數 + 種類加成）。
    // 種類越多越久（換鍋/換料）：每多一種品項多算 0.25 份的時間。
    // 例（均衡）：1 份 5.6 秒、2 份同品項 11.2 秒、3 份三種 19.5 秒。
    // 不加隨機噪聲，份數多寡的差距一眼看得出來；進度條就是
    // elapsed / cookTime，大單的條走得明顯比較慢。
    const perItemTime = ((p.focus === "speed" ? 6.5 : p.focus === "quality" ? 12 : 9)
      / ((p.script?.speedMult ?? 1) * p.cardSpeedMult)) * 0.62;
    let itemTime = perItemTime;
    if (script) {
      // 收尾趕工：整體等比例加速（訂單之間的比例不變），避免打烊還做不完
      const avgEffectiveItems = 1.85;
      const remainingOrders = Math.max(0, script.served - sim.servedCount);
      const timeLeft = Math.max(30, sim.estimatedTotal - sim.elapsed);
      const needed = (remainingOrders * perItemTime * avgEffectiveItems)
        / Math.max(1, sim.stations.length);
      if (needed > timeLeft) {
        itemTime = clamp(
          (timeLeft * sim.stations.length)
            / Math.max(1, remainingOrders * avgEffectiveItems),
          perItemTime * 0.35, perItemTime);
      }
    }

    let busyRank = 0;
    for (let si = 0; si < sim.stations.length; si++) {
      const st = sim.stations[(sim.nextStation + si) % sim.stations.length]!;
      if (st.custId === null) {
        const next = sim.orders.shift();
        if (next) {
          st.custId = next.custId; st.progress = 0;
          st.dishId = next.dishId; st.orderNo = next.orderNo;
          st.basket = next.basket;
          const distinct = new Set(next.basket).size;
          st.cookTime = itemTime
            * (next.basket.length + 0.25 * Math.max(0, distinct - 1));
          sim.nextStation = (sim.nextStation + si + 1) % sim.stations.length;
        }
      } else if (busyRank++ < arrivedCooks) {
        // 製作員工到站台定點後進度才推進；還在移動過來時進度停在原地
        // cookBoost（補給）直接加速進行中的這一鍋
        st.progress += (dt * (p.cookBoost ?? 1)) / st.cookTime;
        if (st.progress >= 1) {
          const cust = sim.customers.find((c) => c.id === st.custId);
          if (cust) {
            cust.orderReady = true;
            addParticle(g.pickupX, 66, "flash");
          }
          st.custId = null;
          st.dishId = null;
          st.basket = [];
          st.progress = 0;
        }
      }
    }

    // 等候區依先來後到依序入隊，誰都不插隊
    const hoverers = sim.customers
      .filter((c) => c.kind === "buyer" && c.state === "hover")
      .sort((a, b) => a.joinSeq - b.joinSeq);
    for (const c of hoverers) {
      if (sim.queue.length >= spots.length) break;
      sim.queue.push(c.id);
      c.state = "queue";
      c.hoverIdx = -1;
      queueTarget(sim, c);
    }

    for (const c of [...sim.customers]) {
      if (c.kind === "passer") { updatePasser(sim, c, dt); continue; }
      if (c.kind === "partner") continue;
      // 排隊/等餐全員同速前進：後面的人永遠追不上、越不過前面的人
      if (c.state === "enter" || c.state === "queue" || c.state === "hover") c.speed = 8;
      if (c.state === "toPickup") c.speed = 9;
      const ratio = c.patience / c.maxPatience;
      switch (c.state) {
        case "enter":
        case "queue": {
          const pos = sim.queue.indexOf(c.id);
          // 點餐員工到定點觸碰到客人，才從排隊變點餐；移動過來期間耐心條照扣
          if (pos === 0 && atTarget(c) && cashierAt) {
            c.state = "ordering";
            c.timer = (p.focus === "speed" ? 1.1 : 1.7) * (c.persona === "rushed" ? 0.7 : c.persona === "picky" ? 1.35 : 1)
              / (p.orderSpeedMult ?? 1);
            c.facing = -1;
            c.pendingFacing = -1;
            c.faceHold = 0.6;
            c.mood = "happy";
          } else {
            c.state = "queue";
            drainPatience(sim, c, dt, pos);
            if (c.state === "queue") {
              c.mood = ratio > 0.62 ? "happy" : ratio > 0.34 ? "neutral" : ratio > 0.12 ? "impatient" : "angry";
            }
          }
          break;
        }
        case "hover": {
          drainPatience(sim, c, dt, 6);
          c.mood = ratio > 0.4 ? "neutral" : "impatient";
          if (c.path.length === 0) {
            const spot = hoverSpot(sim, c);
            if (Math.abs(c.x - spot.x) > 1.2 || Math.abs(c.y - spot.y) > 1.2) {
              c.path = [spot];
            }
          }
          break;
        }
        case "ordering": {
          if (!cashierAt) {
            // 點餐員工離開定點：點餐計時暫停，耐心條恢復扣除
            drainPatience(sim, c, dt, 0);
            break;
          }
          // orderBoost（補給）直接加速正在點的這一位
          c.timer -= dt * (p.orderBoost ?? 1);
          if (c.timer <= 0) {
            const stockLeft = (script ? script.prep : p.prepPortions) + p.prepBonus - sim.orderedItems;
            if (c.shoutBuyer && c.orderNo === 0 && stockLeft <= 0) {
              sim.queue = sim.queue.filter((id) => id !== c.id);
              for (const id of sim.queue) {
                const other = sim.customers.find((o) => o.id === id);
                if (other && other.state === "queue") queueTarget(sim, other);
              }
              c.state = "walkout";
              c.mood = "sad";
              c.path = [{ x: 108, y: 90 }];
              c.speed = 11;
            } else if (!c.willServe && c.soldOutAtFront) {
              sim.queue = sim.queue.filter((id) => id !== c.id);
              for (const id of sim.queue) {
                const other = sim.customers.find((o) => o.id === id);
                if (other && other.state === "queue") queueTarget(sim, other);
              }
              c.state = "walkout";
              c.mood = c.persona === "rushed" ? "angry" : "sad";
              c.path = [{ x: -8, y: 86 }];
              c.speed = c.persona === "rushed" ? 19 : 11;
              if (c.persona === "rushed") addParticle(c.x, c.y - 16, "steam");
            } else {
              if (c.orderNo === 0) {
                if (c.shoutBuyer) {
                  c.orderNo = 1000 + c.id;
                } else {
                  sim.ordered += 1;
                  c.orderNo = sim.ordered;
                }
                sim.orders.push({ custId: c.id, dishId: c.dishId, basket: c.basket, orderNo: c.orderNo });
                sim.orderedItems += c.basket.length;
                for (const id of c.basket) {
                  sim.orderedByDish[id] = (sim.orderedByDish[id] ?? 0) + 1;
                }
                addParticle(c.x, c.y - 15, "coin");
                p.onSfx?.("order");
              }
              if (sim.pickupQueue.length >= pSpots.length) {
                c.timer = 0.45;
                c.mood = "impatient";
              } else {
                sim.queue = sim.queue.filter((id) => id !== c.id);
                for (const id of sim.queue) {
                  const other = sim.customers.find((o) => o.id === id);
                  if (other && other.state === "queue") queueTarget(sim, other);
                }
                sim.pickupQueue.push(c.id);
                c.state = "toPickup";
                c.mood = "happy";
                c.patience = Math.max(c.patience, c.maxPatience * 0.55);
                retargetPickup(sim);
              }
            }
          }
          break;
        }
        case "toPickup": {
          if (atTarget(c)) c.state = "waitPickup";
          break;
        }
        case "waitPickup": {
          // 給餐員工到定點觸碰到客人，才從等餐變給餐；
          // 員工準備過去的期間，等待耐心條不停、照樣扣除
          if (c.orderReady && sim.pickupQueue[0] === c.id && serverAt) {
            c.state = "collecting";
            c.timer = 1.2 / (p.serveSpeedMult ?? 1);
            c.path = [];
            c.facing = 1;
            c.pendingFacing = 1;
            c.faceHold = 0.6;
            c.mood = "delighted";
          } else {
            c.patience -= dt * (c.persona === "rushed" ? 1.5 : c.persona === "chill" ? 0.25 : 0.55);
            const r2 = c.patience / c.maxPatience;
            c.mood = r2 > 0.5 ? "happy" : r2 > 0.28 ? "neutral" : "impatient";
            if (c.patience < c.maxPatience * 0.14) c.patience = c.maxPatience * 0.14;
          }
          break;
        }
        case "collecting": {
          if (atTarget(c) && serverAt) {
            // serveBoost（補給）直接加速正在給的這一份
            c.timer -= dt * (p.serveBoost ?? 1);
            if (c.timer <= 0) {
              c.hasFood = true;
              c.mood = "delighted";
              if (!c.shoutBuyer) sim.servedCount += 1;
              const basketValue = c.basket.reduce(
                (a, id) => a + (p.menu.find((m) => m.id === id)?.price ?? 60), 0);
              if (c.shoutBuyer) {
                // 叫賣客人的收入在結算加成裡算，場上不重複計；
                // 但買到的當下要讓玩家看見叫賣真的有用（2027-01-02）
                addParticle(c.x, c.y - 19, "coin");
                p.onShoutServed?.();
              } else if (script && script.orderPlan.length > 0) {
                const totalValue = script.orderPlan.slice(0, script.served).reduce(
                  (a, plan) => a + plan.items.reduce(
                    (b, id) => b + (p.menu.find((m) => m.id === id)?.price ?? 60), 0), 0);
                sim.revenueLive += totalValue > 0
                  ? script.revenue * (basketValue / totalValue)
                  : script.revenue / Math.max(1, script.served);
              } else {
                sim.revenueLive += Math.round(basketValue);
              }
              addParticle(c.x, c.y - 16, "heart");
              if (c.persona === "rushed") addParticle(c.x + 2, c.y - 18, "heart");
              sim.pickupQueue = sim.pickupQueue.filter((id) => id !== c.id);
              decideExit(sim, c);
              retargetPickup(sim);
            }
          }
          break;
        }
        case "toSeat": {
          if (atTarget(c)) {
            c.state = "sitting";
            c.timer = 14 + hash(c.id * 7) * 10;
            c.mood = "delighted";
            c.facing = c.seatFacing;
            c.pendingFacing = c.seatFacing;
          }
          break;
        }
        case "sitting": {
          c.timer -= dt;
          c.heartTimer -= dt;
          if (c.heartTimer <= 0) { c.heartTimer = 1.8; addParticle(c.x, c.y - 15, "heart"); }
          if (c.timer <= 0) leaveSeat(c);
          break;
        }
        case "eatWalk": {
          c.heartTimer -= dt;
          if (c.heartTimer <= 0) { c.heartTimer = 2.1; addParticle(c.x, c.y - 16, "heart"); }
          if (p.decor.includes("photo-wall") && !c.photoPaused && Math.abs(c.x - 5) < 1) {
            c.photoPaused = true;
            c.timer = 1.4;
            addParticle(c.x, c.y - 18, "flash");
          }
          if (c.timer > 0) { c.timer -= dt; }
          break;
        }
        default:
          break;
      }
      if (!(c.state === "eatWalk" && c.timer > 0)) moveCust(c, dt);
    }
    syncPartners(sim, dt);
    pruneExited(sim);

    const prepLeft = (script ? script.prep : p.prepPortions) + p.prepBonus - sim.orderedItems;
    if (prepLeft <= 0 && !sim.soldOutShown) {
      sim.soldOutShown = true;
      if (script) p.onSfx?.("soldout");
    }

    // 即時收入回報：整數有變化才通知上層更新左上角金額
    const liveRounded = Math.round(sim.revenueLive);
    if (liveRounded !== sim.lastLiveRevenue) {
      sim.lastLiveRevenue = liveRounded;
      p.onLiveRevenue?.(liveRounded);
    }
    if (sim.orderedItems !== sim.lastLiveSold) {
      sim.lastLiveSold = sim.orderedItems;
      p.onLiveSold?.(sim.orderedItems);
    }
    // 現場壅塞回報（排隊/待製作/等餐），有變化才通知
    const liveQueue = sim.queue.length
      + sim.customers.filter((c) => c.kind === "buyer" && c.state === "hover").length;
    const liveCooking = sim.orders.reduce((a, o) => a + o.basket.length, 0)
      + sim.stations.reduce((a, st) => a + (st.custId !== null ? st.basket.length : 0), 0);
    const livePickup = sim.pickupQueue.length;
    // 失望客人（買不到想吃的/等太久生氣離開）：安撫按鈕的對象
    const liveDisappointed = sim.customers.filter(
      (c) => c.kind === "buyer" && (c.state === "walkout" || c.mood === "angry")).length;
    const liveStatsKey = `${liveQueue}/${liveCooking}/${livePickup}/${liveDisappointed}`;
    if (liveStatsKey !== sim.lastLiveStats) {
      sim.lastLiveStats = liveStatsKey;
      p.onLiveStats?.({ queue: liveQueue, cooking: liveCooking, pickup: livePickup, disappointed: liveDisappointed });
    }
    // 時鐘回報：進度每 1% 或接待數變化才通知，避免上層高頻重繪
    const clockPct = Math.round(sim.progressPeak * 100);
    const clockKey = `${clockPct}/${sim.servedCount}/${script?.arrivals ?? 0}`;
    if (clockKey !== sim.lastClockKey) {
      sim.lastClockKey = clockKey;
      const mins = Math.min(23 * 60, Math.round(17 * 60 + sim.progressPeak * 360));
      p.onClock?.({
        progress: sim.progressPeak,
        label: `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, "0")}`,
        phase: clockPhase(sim.progressPeak),
        served: sim.servedCount,
        arrivals: script?.arrivals ?? 0,
      });
    }

    const buyersNow = sim.customers.filter((c) => c.kind === "buyer");
    const resolvedStates = ["eatWalk", "leave", "walkout", "sitting"];
    const activeBuyers = buyersNow.filter((c) => !resolvedStates.includes(c.state));
    const allSpawned = script !== null
      && (sim.spawned >= script.arrivals || sim.elapsed >= sim.estimatedTotal);
    // 售完且場上沒客人了也算收尾：剩下還沒進場的人來了也只是看到
    // 「今日售完」離開，不讓玩家對著空街道等他們一個一個走完。
    const closing = activeBuyers.length === 0
      && (allSpawned || (script !== null && sim.soldOutShown && sim.queue.length === 0));
    if (closing && sim.closingSince < 0) sim.closingSince = sim.elapsed;
    if (!closing) sim.closingSince = -1;
    if (closing) {
      for (const c of buyersNow) {
        if (c.state === "sitting") c.timer = Math.min(c.timer, 0.6);
        else c.speed = Math.max(c.speed, 19);
      }
    }
    const timeRatio = sim.elapsed / sim.estimatedTotal;
    let rawProgress = timeRatio;
    if (closing) {
      rawProgress = Math.max(rawProgress, sim.progressPeak + dt / 9);
    }
    sim.progressPeak = Math.max(sim.progressPeak, clamp(rawProgress, 0, 0.99));

    if (script && !sim.peakFlipFired && sim.progressPeak >= 1 / 3) {
      sim.peakFlipFired = true;
      p.onFlipTrigger("19:00 人潮尖峰到了");
    }
    if (script && sim.servedCount >= sim.nextServedFlip) {
      sim.nextServedFlip += 8;
      p.onFlipTrigger(`已接待 ${sim.servedCount} 位客人，好評如潮`);
    }
    if (script && !sim.crisisFlipFired
      && (sim.soldOutShown || sim.queue.length >= spots.length)) {
      sim.crisisFlipFired = true;
      p.onFlipTrigger(sim.soldOutShown ? "備料見底了" : "隊伍排太長了");
    }

    if (script && !sim.doneFired) {
      let finished = false;
      // 結算保證（任一成立就結算，不讓玩家空等）：
      // 1. 收尾中（客人全到齊、沒人在排隊/等餐）超過 3.5 秒，
      //    不等最後幾位客人慢慢走出畫面。
      // 2. 時間到且場上沒有還在處理的客人。
      // 3. 硬上限：超過營業時間 15 秒一律結算。
      if (closing && sim.closingSince >= 0
        && sim.elapsed - sim.closingSince >= 3.5) finished = true;
      if (activeBuyers.length === 0 && sim.elapsed >= sim.estimatedTotal) finished = true;
      if (closing && buyersNow.length <= 1) finished = true;
      if (sim.elapsed >= sim.estimatedTotal + 15) finished = true;
      if (finished) {
        sim.doneFired = true;
        sim.progressPeak = 1;
        p.onDone();
      }
    }
  }

  function applyScriptTo(sim: Sim, c: Cust, script: NightScript) {
    if (c.shoutBuyer) return;
    const plan = script.orderPlan[c.idx];
    if (plan && plan.items.length > 0) {
      c.basket = plan.items;
      c.dishId = plan.items[0] ?? c.dishId;
      c.addOns = plan.addOns;
      const hasPartner = sim.customers.some((o) => o.kind === "partner" && o.leaderId === c.id);
      c.archetype = hasPartner ? "couple" : plan.archetype;
      c.persona = plan.persona ?? "normal";
      applyArchetypePace(c);
      // 同一客人全程造型一致：已在場（排隊/點餐中）的人造型鎖定，
      // 劇本套用不得換人（2026-12-29 回報點餐 A 人取餐變 B 人）。
      // 只有剛出生、還沒進場的人才套收藏卡造型。
      const alreadyOnStage = sim.customers.includes(c) && !!c.lookId;
      // 劇本定案前先進場的人：還在進場/等候、沒到櫃檯前，仍可換成收藏卡造型
      // 並標記新客人，否則新客人永遠沒登場特寫（2026-12-29 回報）
      const canRestyle = !alreadyOnStage || c.state === "enter" || c.state === "hover";
      if (!canRestyle) {
        // 造型不換，其餘劇本欄位照常套用
      } else if (plan.cardId) {
        c.lookId = plan.cardId;
        c.mystery = plan.cardId === "mystery";
        // 未看過的客人登場提示：收藏卡還沒拿到 → NEW 標記 + 閃光爆發，
        // 同一造型今晚只提示第一次登場的那位。
        // 只標今晚會成功買到的人（idx < served）：沒被服務到的新客人
        // 不給 NEW、不提示收藏——成功交易才算收藏（2027-01-02 使用者）。
        const p = propsRef.current;
        if (c.idx >= script.served) c.isNewGuest = false;
        if (c.idx < script.served && !c.isNewGuest && !sim.newGuestSeen[plan.cardId]
          && (p.collectedCards?.[plan.cardId] ?? 0) <= 0) {
          sim.newGuestSeen[plan.cardId] = true;
          c.isNewGuest = true;
          c.newGuestAt = sim.clock;
          for (let j = 0; j < 5; j++) {
            addParticle(c.x + (j - 2) * 2.2, c.y - 13 - (j % 3) * 3, "flash");
          }
          p.onNewGuest?.(plan.cardId);
        }
      } else {
        c.lookId = dedupeLook(sim, c);
      }
      if (c.archetype === "couple") ensurePartner(sim, c);
    }
    c.willServe = c.idx < script.served;
    if (!c.willServe) {
      c.soldOutAtFront = script.soldOut && c.idx % 2 === 0;
      if (!c.soldOutAtFront && (c.state === "queue" || c.state === "enter" || c.state === "hover")) {
        c.maxPatience = Math.min(c.maxPatience, (c.persona === "rushed" ? 14 : 26) + hash(c.id * 11) * 18);
        c.patience = Math.min(c.patience, c.maxPatience * (0.35 + hash(c.id * 13) * 0.4));
      }
    }
  }

  function drainPatience(sim: Sim, c: Cust, dt: number, queuePos: number) {
    const p = propsRef.current;
    if (!p.script) {
      c.patience = Math.max(c.maxPatience * 0.3, c.patience - dt * 0.4);
      return;
    }
    let rate = 1 + queuePos * 0.12;
    if (p.eventId === "rain") rate *= 1.25;
    if (c.persona === "rushed") rate *= 1.9;
    if (c.persona === "chill") rate *= 0.45;
    if (c.willServe) rate *= 0.32;
    c.patience -= dt * rate;
    if (c.patience <= 0) {
      if (c.willServe || c.shoutBuyer) c.patience = c.maxPatience * 0.08;
      else leaveQueue(sim, c, true);
    }
  }

  /** 目前被佔用的座位 key（坐著 + 正在走過去的都算） */
  function takenSeats(sim: Sim): Set<string> {
    return new Set(sim.customers
      .filter((o) => (o.state === "sitting" || o.state === "toSeat") && o.seatKey)
      .map((o) => o.seatKey));
  }
  function sitAt(c: Cust, key: string, x: number, y: number, facing: 1 | -1) {
    c.seatKey = key;
    c.seatFacing = facing;
    c.state = "toSeat";
    // 前景桌走中央走道（x=44，左右兩組桌子之間）再橫切入座：
    // 舊版垂直切入會穿過另一排桌子與座位區桌椅的碰撞橢圓，
    // 被兩邊推擠卡住。從取餐區來先走 y=90 上方通道，
    // 從前排車道來（備料常駐食客）沿 y=96.5 到走道口。
    // 座位區桌椅同理從 y=90 通道垂直入座，不斜穿鄰桌。
    c.path = key.startsWith("front-")
      ? [{ x: 44, y: c.y >= 95 ? 96.5 : 90 }, { x: 44, y }, { x, y }]
      : [{ x, y: 90 }, { x, y }];
    c.speed = 10;
  }
  /** 吃完離座：前景桌先退回前排車道再往街口走 */
  function leaveSeat(c: Cust) {
    c.state = "leave";
    c.mood = "happy";
    c.speed = 12;
    const exitX = c.x > 55 ? 108 : -8;
    // 離座原路走中央走道回 y=90 通道再離場，不垂直穿桌
    c.path = c.seatKey.startsWith("front-")
      ? [{ x: 44, y: c.y }, { x: 44, y: 90 }, { x: exitX, y: 90 }]
      : [{ x: c.x, y: 90 }, { x: -8, y: 90 }];
    // seatKey 不清：離座途中自己那桌仍不擋路（碰撞跳過），
    // 座位佔用只看 sitting/toSeat 狀態，不會卡住下一位客人。
  }

  function decideExit(sim: Sim, c: Cust) {
    const p = propsRef.current;
    const r = hash(c.id * 19);
    const taken = takenSeats(sim);
    const frontFree = frontSeatSpots(p.level).filter((s) => !taken.has(s.key));
    const decorFree = p.decor.includes("seats")
      ? SEAT_SPOTS.map((s, i) => ({ ...s, key: `decor-${i}` }))
        .filter((s) => !taken.has(s.key))
      : [];
    // 前景桌優先（畫面下方有人坐才有夜市感），座位區佈置其次；
    // 兩邊都滿就邊走邊吃。坐下總機率約五成。
    const pickFront = () => {
      const spot = frontFree[Math.floor(hash(c.id * 31) * frontFree.length)] ?? frontFree[0]!;
      sitAt(c, spot.key, spot.x, spot.y, spot.facing);
    };
    const pickDecor = () => {
      const spot = decorFree[Math.floor(hash(c.id * 37) * decorFree.length)] ?? decorFree[0]!;
      sitAt(c, spot.key, spot.x, spot.y, 1);
    };
    if (r < 0.34 && frontFree.length > 0) {
      pickFront();
    } else if (r < 0.52 && decorFree.length > 0) {
      pickDecor();
    } else if (r < 0.52 && frontFree.length > 0) {
      pickFront();
    } else if (r < 0.8) {
      c.state = "eatWalk";
      c.speed = c.persona === "rushed" ? 12 : c.persona === "chill" ? 6 : 7.5;
      c.path = [{ x: -8, y: 90 + hash(c.id) * 4 }];
    } else {
      c.state = "leave";
      c.mood = "happy";
      c.speed = c.persona === "rushed" ? 17.5 : c.persona === "chill" ? 9 : 13.5;
      c.path = [{ x: hash(c.id * 23) > 0.5 ? -8 : 108, y: 88 }];
    }
  }

  function atTarget(c: Cust): boolean {
    return c.path.length === 0;
  }

  function moveCust(c: Cust, dt: number, lockFacing = false) {
    const target = c.path[0];
    if (!target) return;
    c.curSpeed += (c.speed - c.curSpeed) * Math.min(1, dt * 5);
    const dx = target.x - c.x;
    const dy = (target.y - c.y) * 1.6;
    const dist = Math.hypot(dx, dy);
    const step = c.curSpeed * dt;
    if (dist > 0.01) c.lastMovedAt = simRef.current.clock;
    if (dist <= step || dist < 0.4) {
      c.dist += dist;
      c.x = target.x;
      c.y = target.y;
      c.path.shift();
      c.curSpeed = Math.min(c.curSpeed, c.speed * 0.45);
    } else {
      c.dist += step;
      c.x += (dx / dist) * step;
      c.y += (dy / dist) * step / 1.6;
      // 桌椅碰撞（2026-12-30 修卡人）：只擋桌心核心，不含椅子外緣。
      // 舊版橢圓含整組桌椅（座位區 rx6.4/ry3.9、前景桌 rx7.5/ry3.4），
      // 三張座位桌幾乎連成牆、又與前景桌橢圓重疊，前排車道與
      // 入座/離座的人被兩邊推擠困住不動。縮小後桌間留出走道，
      // 人只會繞開桌心，椅子是低矮前景、腳步擦過不穿桌。
      // 推擠時加切線滑繞：正對桌心走時沿橢圓邊滑過去，
      // 不在橢圓邊緣與移動方向互相抵銷卡死。
      // 自己座位那桌不擋（入座/離座）。
      if (c.state !== "sitting") {
        const vx = dx / dist;
        const vy = dy / dist / 1.6;
        const pushOut = (cx: number, cy: number, rx: number, ry: number) => {
          for (let iter = 0; iter < 2; iter++) {
            const ex = (c.x - cx) / rx;
            const ey = (c.y - cy) / ry;
            const q = ex * ex + ey * ey;
            if (q >= 1 || q <= 0.0001) break;
            const scale = 1 / Math.sqrt(q);
            c.x = cx + (c.x - cx) * scale;
            c.y = cy + (c.y - cy) * scale;
            const gx = (c.x - cx) / (rx * rx);
            const gy = (c.y - cy) / (ry * ry);
            const gl = Math.hypot(gx, gy) || 1;
            const nx = gx / gl;
            const ny = gy / gl;
            if (vx * nx + vy * ny < -0.12) {
              const tx = -ny;
              const ty = nx;
              const sign = ty * (c.y - cy) >= 0 ? 1 : -1;
              c.x += tx * sign * step * 0.95;
              c.y += ty * sign * step * 0.95;
            }
          }
        };
        if (propsRef.current.decor.includes("seats")) {
          for (let ti = 0; ti < SEAT_SPOTS.length; ti++) {
            if (c.seatKey === `decor-${ti}`) continue;
            const s = SEAT_SPOTS[ti]!;
            pushOut(s.x, s.y + 1.3, 3.6, 2.0);
          }
        }
        for (let ti = 0; ti < FRONT_TABLES.length; ti++) {
          const t = FRONT_TABLES[ti]!;
          if (propsRef.current.level < t.level) continue;
          if (c.seatKey.startsWith(`front-${ti}-`)) continue;
          const s = frontTableSim(t);
          pushOut(s.x, s.y + 0.8, 4.0, 2.1);
        }
      }
      // 朝向遲滯（防左右快速切換）：目標在正前方附近微調、排隊蛇行
      // 轉彎、被前方的人卡住時 dx 會正負跳動——小距離一律不轉身，
      // 新方向要夠遠且持續一小段時間才轉；只有明確往反方向走遠
      // （離場/進場）才立刻轉，避免倒退走。
      if (!lockFacing) c.faceHold = Math.max(0, c.faceHold - dt);
      if (!lockFacing && Math.abs(dx) > 2.4 && c.curSpeed > 1.6 && c.faceHold <= 0) {
        const desired: 1 | -1 = dx > 0 ? 1 : -1;
        if (desired === c.facing) {
          c.pendingFacing = desired;
          c.faceTimer = 0;
        } else if (Math.abs(dx) > 15) {
          c.facing = desired;
          c.pendingFacing = desired;
          c.faceTimer = 0;
          c.faceHold = 0.5;
        } else {
          if (c.pendingFacing !== desired) {
            c.pendingFacing = desired;
            c.faceTimer = 0;
          }
          c.faceTimer += dt;
          if (c.faceTimer >= 0.4) {
            c.facing = desired;
            c.faceTimer = 0;
            c.faceHold = 0.5;
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------- render
  const p = props;
  const sim = simRef.current;
  const raining = p.eventId === "rain";
  const serving = p.mode === "serving" || p.mode === "paused";
  const remainingArrivals = p.script ? Math.max(0, p.script.arrivals - sim.spawned) : null;
  const allArrived = p.script !== null && remainingArrivals === 0;
  const closingSoon = allArrived && sim.customers
    .filter((c) => c.kind === "buyer" && !c.shoutBuyer)
    .every((c) => ["eatWalk", "leave", "walkout", "sitting"].includes(c.state));
  const progress = serving ? sim.progressPeak : 0;
  const clockMin = Math.min(23 * 60, Math.round(17 * 60 + progress * 360));
  const clockLabel = `${Math.floor(clockMin / 60)}:${String(clockMin % 60).padStart(2, "0")}`;
  const phaseLabel = p.mode === "paused" ? "暫停"
    : closingSoon && sim.soldOutShown ? "售完收尾"
    : closingSoon ? "打烊收尾"
    : allArrived ? "最後一批"
    : clockPhase(progress);
  // 各品項即時存量：初始值 = 玩家逐品項備料的份數（備珍珠奶茶 20 份
  // 就顯示 20），客人點餐完成就逐份扣（點 x3 扣 3），左欄即時更新。
  const stockRows = (() => {
    if (!p.showInventory) return [];
    const initial = initialStockFor(
      p.menu, p.prepByDish, p.prepPortions, p.script, p.prepBonus);
    return p.menu.map((m) => {
      const init = initial[m.id] ?? 0;
      const sold = serving ? (sim.orderedByDish[m.id] ?? 0) : 0;
      return { id: m.id, name: m.name, initial: init, sold, left: Math.max(0, init - sold) };
    });
  })();
  const maxSlots = [2, 4, 5, 6, 7, 8][p.level - 1] ?? 2;
  // 分工站位：給餐在左側取餐窗、製作在中間站台、點餐在右側點餐窗。
  // 崗位缺人時由其他上崗人員移動遞補（updateStaffVis 維護即時站位），
  // 只有一個人時三個崗位輪流跑。
  const shoutActive = serving && !!sim.shoutText && sim.clock < sim.shoutUntil;
  type StaffSlot = {
    id: string; role: "cashier" | "cook" | "server";
    assignedRole: "cashier" | "cook" | "server"; x: number;
    busy: boolean; action: string; moving: boolean; facing: 1 | -1;
    station?: Station;
    /** 即時體力：營業中依進度預估下降，結算後以伺服器值為準 */
    stamina: number;
  };
  const homeXOf = (m: { id: string; role: "cashier" | "cook" | "server" }): number => {
    if (m.role === "server") return 15;
    if (m.role === "cashier") return 85;
    const cooks = p.staffMembers.filter((o) => o.role === "cook");
    const i = cooks.findIndex((c) => c.id === m.id);
    return cooks.length <= 1 ? 50 : 34 + (Math.max(0, i) / (cooks.length - 1)) * 32;
  };
  const staffSlots: StaffSlot[] = p.staffMembers.map((m) => {
    const vis = sim.staffVis[m.id];
    const role = vis?.role ?? m.role;
    return {
      id: m.id,
      role,
      assignedRole: m.role,
      x: vis?.x ?? homeXOf(m),
      busy: vis?.busy ?? false,
      action: vis?.action ?? "staff-idle",
      moving: vis?.moving ?? false,
      facing: vis?.facing ?? 1,
      station: role === "cook" ? sim.stations[vis?.stationIdx ?? 0] : undefined,
      stamina: Math.max(0, m.stamina - (serving
        ? sim.progressPeak * ((m.role === "cook" ? 30 : 24) + 8
            + (p.staffMembers.length === 1 ? 6 : 0))
        : 0)),
    };
  });
  // 攤位等級只改變寬度與精緻程度，高度大致固定、人永遠同一個大小：
  // Lv1 是窄而簡陋的小攤（紙板招牌、補丁帆布、裸燈泡、紙箱），
  // 不是把整攤連人一起等比例縮小。寬度逐級拉開，長寬比同步放寬，
  // 高度上限逐級 50/56/62/68cqh，Lv1 明顯矮窄、靠簡陋外觀表達小。
  // ---------------------------------------------------------- HD-2D 快照
  // 模擬狀態整理成一份快照交給 Three.js 舞台；泡泡/HUD 留 DOM，
  // 用相機投影矩陣把 3D 錨點換算回螢幕位置。
  const isWalking = (c: Cust) => c.state !== "sitting"
    && (sim.clock - c.lastMovedAt < 0.4
      || (c.path.length > 0 && c.curSpeed > 0.35 && !(c.state === "eatWalk" && c.timer > 0)));
  const stockById = new Map(stockRows.map((r) => [r.id, r]));
  const vh = typeof window !== "undefined" ? window.innerHeight : sceneSize.h;
  const personHpx = sceneSize.w > 0
    ? clamp(Math.min(0.175 * vh, 0.245 * sceneSize.h, 0.28 * sceneSize.w), 72, 156)
    : 110;
  const hdFrame: HdFrame = {
    clock: sim.clock,
    serving,
    level: p.level,
    stallName: p.stallName,
    reputation: p.reputation,
    decor: p.decor,
    frontTheme: p.frontTheme ?? "night-red",
    decorColors: p.decorColors ?? {},
    menu: p.menu.map((m) => {
      const row = stockById.get(m.id);
      return {
        ...m,
        soldOut: serving && row !== undefined && row.initial > 0 && row.left <= 0,
      };
    }),
    raining,
    soldOutShown: sim.soldOutShown,
    customers: sim.customers.map((c) => {
      const walking = isWalking(c);
      const base = lookBase(c.lookId);
      const span = LEG_SPAN[base] ?? 112;
      const action = personAction(c, walking);
      const stride = sceneSize.w > 0
        ? clamp((span / 225) * (personHpx * 300 / 384) / sceneSize.w * 100, 2.5, 13)
          * (action === "jog" ? 1.3 : 1)
        : 7;
      const popAge = sim.clock - c.newGuestAt;
      const pop = c.isNewGuest && serving && popAge < 1.4
        ? (popAge < 0.84 ? 0.82 + 0.22 * (popAge / 0.84) : 1.04 - 0.04 * ((popAge - 0.84) / 0.56))
        : 1;
      return {
        id: c.id, lookId: c.lookId, action,
        phase: (c.dist / stride) * Math.PI * 2,
        seed: c.id * 1.37, facing: c.facing, dim: c.dim, mood: c.mood,
        simX: c.x, simY: c.y, hasFood: c.hasFood, dishId: c.dishId,
        bobScale: SKIRT_BASES.has(base) ? 1.7 : 1,
        isNewGuest: c.isNewGuest && serving && popAge < 8
          && !["eatWalk", "leave", "walkout", "sitting"].includes(c.state),
        // 紫卡以上（含神秘客暗金）每次出場都拉鏡，已收藏也拉；
        // 藍/白/綠卡不拉（首次也不拉，2027-01-02 使用者定版）。
        // 劇本未定案前不拉：那時造型是隨機的，特寫人名會對不上；
        // 叫賣招來的人造型即本人，不受此限。
        focusGuest: serving && c.kind === "buyer"
          && (p.script !== null || c.shoutBuyer)
          && !["eatWalk", "leave", "walkout", "sitting"].includes(c.state)
          && (c.mystery || (() => {
            const card = GUEST_CARDS.find((g) => g.id === c.lookId);
            return !!card && RARITY_META[card.rarity].rank >= RARITY_META.purple.rank;
          })()),
        mystery: c.mystery, shoutBuyer: c.shoutBuyer,
        pop, sitting: c.state === "sitting",
      };
    }),
    staff: staffSlots.map((slot) => ({
      id: slot.id, role: slot.role, busy: slot.busy,
      cheering: shoutActive && slot.role !== "cook" && !slot.moving,
      xPct: slot.x, moving: slot.moving, facing: slot.facing,
      cooking: slot.role === "cook" && slot.busy && serving,
    })),
    particles: sim.particles.map((pt) => ({ id: pt.id, simX: pt.x, simY: pt.y, kind: pt.kind, age: pt.age })),
    readyDishIds: sim.customers
      .filter((c) => c.orderReady && (c.state === "waitPickup" || c.state === "collecting"))
      .slice(0, 4).map((c) => c.dishId),
    shoutActive,
  };
  const proj = (wx: number, wy: number, wz: number, fbLeft: number, fbTop: number) =>
    projectToPct(projectionRef.current, wx, wy, wz) ?? { left: fbLeft, top: fbTop };
  const stallWorldW = stallSize(p.level).w;

  return (
    <div
      ref={rootRef}
      className="pixel-scene relative h-full w-full overflow-hidden select-none"
      style={{ containerType: "size", background: "#26242f" }}
      role="img"
      aria-label={`${p.stallName}的夜市攤位，客人排隊買東西中`}
    >
      {/* HD-2D 立體舞台 */}
      <Hd2dStage
        key={p.qualityMode ?? "auto"}
        qualityMode={p.qualityMode}
        paused={p.paused}
        frame={hdFrame}
        projectionRef={projectionRef}
        onFallback={() => {}}
        onFocusGuest={setFocusGuestId}
        countyId={p.countyId}
      />

      {/* 員工狀態泡泡與體力條（投影到立牌頭上，不標崗位）；
          成長面板開啟（paused）時場景只是背景，標記全隱藏，
          不讓體力條浮在面板旁邊搶焦點 */}
      {!p.paused && staffSlots.map((slot) => {
        const cooking = slot.role === "cook" && slot.busy && serving;
        const wx = STALL_CX - stallWorldW / 2 + (slot.x / 100) * stallWorldW;
        const pos = proj(wx + 0.42, PERSON_H_WORLD + 0.5, STAFF_Z, 40, 30);
        return (
          <div key={slot.id} className="pointer-events-none absolute z-[95] flex flex-col items-center gap-1"
            style={{
              left: `${pos.left}%`, top: `${pos.top}%`,
              transform: "translate(-50%,-100%)",
            }}>
            <StaffStatusBubble
              action={slot.action}
              dishId={cooking ? slot.station?.dishId ?? null : null}
              basket={cooking ? slot.station?.basket ?? [] : []}
              progress={cooking ? slot.station?.progress ?? 0 : null}
              remainingSec={cooking && slot.station
                ? (1 - slot.station.progress) * slot.station.cookTime
                : null}
            />
            <StaminaHeadBar value={slot.stamina} />
          </div>
        );
      })}

      {/* 空缺崗位提示 */}
      {!p.paused && !serving && staffSlots.length < maxSlots && (() => {
        const pos = proj(STALL_CX + stallWorldW * 0.3, 1.5, STAFF_Z, 52, 44);
        return (
          <div className="pointer-events-none absolute z-[94] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
            style={{ left: `${pos.left}%`, top: `${pos.top}%`, opacity: 0.8 }} aria-hidden="true">
            <div className="flex items-center justify-center border-[3px] border-dashed border-[#f0dcba] text-[#f0dcba]"
              style={{ width: 24, height: 24, fontSize: 14, fontWeight: 800, borderRadius: 6, background: "rgba(38,34,44,.45)" }}>+</div>
          </div>
        );
      })()}

      {/* 客人標示（投影到立牌頭上）：耐心警告條、點餐、等餐、餐好、NEW、神秘客；情緒看表情 */}
      {!p.paused && sim.customers.map((c) => {
        // 不顯示心情：表情幀表達情緒；耐心只在快耗盡時亮一條警告量條。
        const patienceRatio = clamp(c.patience / c.maxPatience, 0, 1);
        const showPatience = c.path.length === 0 && c.kind === "buyer" && serving
          && ["queue", "waitPickup", "hover"].includes(c.state) && patienceRatio < 0.4;
        const queuePos = sim.queue.indexOf(c.id);
        // 需求泡泡等客人走到定位才出現：入場/移動途中不先亮框
        const lastPt = c.path[c.path.length - 1];
        const arrived = !lastPt || Math.hypot(c.x - lastPt.x, c.y - lastPt.y) < 5;
        const showOrder = arrived && c.kind === "buyer" && (c.state === "ordering" || (c.state === "queue" && queuePos === 0));
        const showThink = arrived && c.kind === "buyer" && c.state === "queue" && queuePos >= 1 && queuePos <= 2;
        const showReady = c.kind === "buyer" && c.state === "waitPickup" && c.orderReady;
        const showPickupTag = c.kind === "buyer" && (c.state === "waitPickup" || c.state === "toPickup") && !showReady && c.orderNo > 0;
        const showPartnerHeart = c.kind === "partner" && serving
          && ["queue", "ordering", "toPickup", "waitPickup"].includes(c.state)
          && Math.floor(sim.elapsed * 0.9 + c.id) % 3 === 0;
        const showShoutMark = arrived && c.shoutBuyer && serving
          && ["queue", "ordering", "hover", "toPickup", "waitPickup", "collecting"].includes(c.state);
        // 新客人改全身發光（Hd2dStage 光暈），不再掛 NEW 標籤
        const showNew = false;
        const showMystery = arrived && c.mystery && serving;
        if (!showPatience && !showOrder && !showThink && !showReady && !showPickupTag
          && !showPartnerHeart && !showShoutMark && !showNew && !showMystery) return null;
        const rushed = c.kind === "buyer" && c.persona === "rushed";
        const bubbleStyle = rushed ? BUBBLE_RUSHED_STYLE : BUBBLE_STYLE;
        const bubbleTailBg = rushed ? "rgba(255,236,230,.9)" : "rgba(255,255,255,.84)";
        const pos = proj(
          worldX(c.x), PERSON_H_WORLD + 0.16, worldZ(c.y),
          c.x, c.y - 24,
        );
        const edgeShift = pos.left > 72 ? -46 : pos.left < 16 ? 38 : 0;
        return (
          <div key={c.id} className="pointer-events-none absolute"
            style={{
              left: `${Math.max(7, Math.min(78, pos.left))}%`, top: `${pos.top}%`,
              transform: "translate(-50%,-100%) translateY(-4px)",
              zIndex: 90 + Math.round(c.y),
            }}>
            <div className="flex w-max items-end gap-1"
              style={{ transform: `translateX(${edgeShift}%)` }}>
              {showPartnerHeart && (
                <span className="anim-chat-bubble relative block px-1.5 py-0.5 text-[11px] font-black leading-none text-[#c98a94]"
                  style={{ ...BUBBLE_STYLE, borderRadius: 999 }} aria-hidden="true">
                  ♥
                </span>
              )}
              {showShoutMark && (
                <span className="flex shrink-0 items-center justify-center p-[4px] text-[#a8761c]"
                  style={{ ...BUBBLE_STYLE, background: "rgba(250,240,214,.88)", borderRadius: 999, lineHeight: 0 }}
                  role="img" aria-label="被叫賣聲喊來的客人" title="叫賣招來的客人">
                  <Megaphone size={14} aria-hidden="true" />
                </span>
              )}
              {showNew && (() => {
                const card = GUEST_CARDS.find((g) => g.id === c.lookId);
                const meta = card ? RARITY_META[card.rarity] : RARITY_META.gold;
                return (
                  <span className="anim-pop-in shrink-0" role="img"
                    aria-label={`新客人首次登場${card ? `：${card.name}（${meta.label}）` : ""}`}
                    title={card ? `新客人：${card.name}` : "新客人"}>
                    <span className="anim-bob flex items-center gap-0.5 px-1.5 py-[3px] text-[11px] font-black leading-none"
                      style={{
                        borderRadius: 999, background: meta.chipBg, color: meta.chipText,
                        border: "1px solid rgba(255,255,255,.65)",
                        boxShadow: `0 0 10px ${meta.glow}, 0 2px 8px rgba(20,16,32,.2)`,
                        animationDuration: "0.9s",
                      }}>
                      <Sparkles size={12} aria-hidden="true" /> NEW
                    </span>
                  </span>
                );
              })()}
              {showMystery && (
                <span className="flex shrink-0 items-center justify-center px-1.5 py-[3px] text-[12px] font-black leading-none text-[#f0d488]"
                  style={{ borderRadius: 999, background: "rgba(44,33,16,.78)", border: "1px solid rgba(240,212,136,.55)", boxShadow: "0 0 8px rgba(240,212,136,.55), 0 2px 8px rgba(20,16,32,.25)", backdropFilter: "blur(2px)" }}
                  role="img" aria-label="神秘客（暗金卡稀有客人）" title="神秘客">
                  ?
                </span>
              )}
              {showPatience && (
                <span className="relative block h-[6px] w-9 shrink-0 overflow-hidden bg-white/45"
                  style={{ borderRadius: 999, boxShadow: "0 1px 5px rgba(20,16,32,.25)" }}
                  role="img" aria-label="這位客人快等不下去了" title="耐心快耗盡">
                  <span className="block h-full transition-[width] duration-200"
                    style={{
                      width: `${patienceRatio * 100}%`,
                      background: patienceRatio > 0.22 ? "#e3c98f" : "#c0392b",
                    }} />
                </span>
              )}
              {(showOrder || showThink) && (
                <span className="relative block shrink-0 px-2 pb-1.5 pt-1"
                  style={{ ...bubbleStyle, opacity: showThink ? 0.92 : 1, borderRadius: 14 }}
                  role="img" aria-label={c.mystery ? "神秘客點餐中" : rushed ? "急性子客人點餐中" : "點餐中"}>
                  <BasketIcons basket={c.basket} size={30} />
                  {!c.willServe && c.soldOutAtFront && p.script && showOrder && (
                    <span className="absolute inset-0 flex items-center justify-center bg-white/55 text-xl font-black text-[#b06a5e]" style={{ borderRadius: 9 }} aria-hidden="true">✕</span>
                  )}
                  <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45"
                    style={{ background: bubbleTailBg }} />
                </span>
              )}
              {showPickupTag && (
                <span className="relative flex shrink-0 items-center px-2 pb-1.5 pt-1"
                  style={{ ...bubbleStyle, borderRadius: 14 }}
                  role="img" aria-label={c.mystery ? "神秘客等餐中" : rushed ? "急性子客人等餐中" : "等餐中"}>
                  <BasketIcons basket={c.basket} size={24} />
                  <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45"
                    style={{ background: bubbleTailBg }} />
                </span>
              )}
              {showReady && (
                <span className="anim-bell relative flex shrink-0 items-center gap-0.5 px-1.5 py-1"
                  style={{ ...(rushed ? BUBBLE_RUSHED_STYLE : BUBBLE_STYLE), background: rushed ? "rgba(255,236,230,.9)" : "rgba(214,238,226,.9)", borderRadius: 14 }}
                  role="img" aria-label="餐點好了">
                  <DishIcon id={c.dishId} size={22} />
                  <svg width="14" height="14" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
                    <rect x="2" y="8" width="3" height="3" fill="#fff" />
                    <rect x="5" y="11" width="3" height="3" fill="#fff" />
                    <rect x="8" y="8" width="3" height="3" fill="#fff" />
                    <rect x="11" y="4" width="3" height="3" fill="#fff" />
                  </svg>
                  <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45"
                    style={{ background: rushed ? "rgba(255,236,230,.9)" : "rgba(214,238,226,.9)" }} />
                </span>
              )}
            </div>
          </div>
        );
      })}

      {/* 特殊客人特寫人名牌（2027-01-02 使用者）：鏡頭拉近時頭上
          顯示稀有度＋人名＋收藏狀態，跟著客人移動，特寫結束消失。
          沒被服務到的新客人明示不算收藏，成功買到才收藏。 */}
      {serving && !p.paused && focusGuestId !== null && (() => {
        const c = sim.customers.find((o) => o.id === focusGuestId);
        if (!c) return null;
        const card = GUEST_CARDS.find((g) => g.id === c.lookId);
        if (!card) return null;
        const meta = RARITY_META[card.rarity];
        const collected = p.collectedCards?.[card.id] ?? 0;
        const status = collected > 0 ? `已收藏 ×${collected}`
          : c.shoutBuyer ? "叫賣招來的客人"
          : c.willServe ? "新客人・成功買到就收藏"
          : "新面孔・沒買到不算收藏";
        const pos = proj(
          worldX(c.x), PERSON_H_WORLD + 0.78, worldZ(c.y),
          c.x, c.y - 32,
        );
        return (
          <div className="anim-pop-in pointer-events-none absolute z-[160]"
            style={{
              left: `${Math.max(16, Math.min(84, pos.left))}%`,
              top: `${pos.top}%`,
              transform: "translate(-50%,-100%)",
            }}
            role="status"
            aria-label={`特殊客人特寫：${meta.label} ${card.name}，${status}`}>
            <div className="pixel-chip flex flex-col items-center gap-0.5 px-2.5 py-1.5"
              style={{
                background: "rgba(38,34,46,.94)",
                boxShadow: `inset 0 0 0 1px rgba(227,201,143,.35), 0 0 14px ${meta.glow}, 0 4px 12px rgba(20,16,32,.4)`,
              }}>
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="px-1.5 py-[2px] text-[11px] font-black leading-none"
                  style={{ borderRadius: 999, background: meta.chipBg, color: meta.chipText }}>
                  {meta.label}
                </span>
                <span className="pixel-title text-[15px] leading-none text-[#f6ecd4]">
                  {card.name}
                </span>
              </span>
              <span className="whitespace-nowrap text-[11px] font-bold leading-none text-[#e3c98f]">
                {status}
              </span>
            </div>
          </div>
        );
      })()}

      {/* 叫賣標示：擴音器＋聲波弧，不寫喊話文字 */}
      {shoutActive && !p.paused && (
        <div className="anim-pop-in pointer-events-none absolute left-1/2 top-[228px] z-[145] -translate-x-1/2 px-3 py-2 text-[#a85a52] sm:left-[40%] sm:top-[230px] lg:top-[230px]"
          style={{ ...BUBBLE_STYLE, borderRadius: 999 }}
          role="status" aria-label={`叫賣中：${sim.shoutText}`}>
          <span className="flex items-center gap-1" aria-hidden="true">
            <Megaphone size={22} />
            <svg width="26" height="22" viewBox="0 0 26 22" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
              <path d="M4 6 Q8 11 4 16" />
              <path d="M11 3 Q17 11 11 19" />
              <path d="M18 1 Q26 11 18 21" />
            </svg>
          </span>
          <span className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45" style={{ background: "rgba(255,255,255,.84)" }} />
        </div>
      )}


      {/* HUD：時鐘 + 時間軸，備註精簡到最少 */}
      {serving && !p.paused && (
        <div className="pixel-panel pointer-events-none absolute left-2 top-[calc(var(--hud-bottom,148px)+8px)] z-[110] w-[min(440px,calc(100%-16px))] px-2.5 pb-2 pt-2 max-sm:hidden sm:w-[400px] sm:px-3 sm:pb-1.5 sm:pt-1.5"
          style={{ background: "rgba(38,34,46,.94)" }}>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <span className="pixel-title text-[19px] leading-none text-[#f6ecd4] tabular-nums sm:text-[20px]">{clockLabel}</span>
              <span className="pixel-chip flex items-center bg-[#e3c98f] px-1.5 py-1 text-[#3a2403]"
                role="img" aria-label={phaseLabel} title={phaseLabel}>
                {p.mode === "paused" ? <Pause size={12} aria-hidden="true" />
                  : progress >= 1 / 3 && progress < 2 / 3 && !closingSoon
                    ? <Flame size={12} aria-hidden="true" />
                    : <Sparkles size={12} aria-hidden="true" />}
              </span>
            </span>
            <span className="flex items-center gap-2.5 text-[12px] font-black text-white tabular-nums">
              <span className="flex items-center gap-1" title="已接待">
                <Users size={14} className="text-[#8fb8a4]" aria-hidden="true" />
                {sim.servedCount}{p.script ? `/${p.script.arrivals}` : ""}
              </span>
              <span className="flex items-center gap-1 text-[#e3c98f]" title="今晚收入">
                <Coins size={14} aria-hidden="true" />
                {Math.round(sim.revenueLive).toLocaleString("zh-TW")}
              </span>
            </span>
          </div>
          <div className="relative mx-1 mt-1.5 sm:mx-2.5 sm:mt-2" aria-hidden="true">
            <div className="relative h-2.5 overflow-hidden border-2 border-[#2a2733] sm:h-3.5">
              <span className="absolute inset-y-0 left-0" style={{ width: "33.3%", background: "rgba(227,201,143,.28)" }} />
              <span className="absolute inset-y-0" style={{ left: "33.3%", width: "33.4%", background: "rgba(255,122,89,.38)" }} />
              <span className="absolute inset-y-0" style={{ left: "66.7%", width: "33.3%", background: "rgba(140,130,200,.32)" }} />
              <span className="absolute inset-y-0 left-0"
                style={{ width: `${progress * 100}%`, background: "linear-gradient(90deg,#e3c98f,#ff7a59,#e56bb1)" }} />
              {[16.7, 33.3, 50, 66.7, 83.3].map((x) => (
                <span key={x} className="absolute inset-y-0 w-px bg-[#2a2733]/50" style={{ left: `${x}%` }} />
              ))}
            </div>
            <span className="absolute -top-[4px] flex h-5 w-5 -translate-x-1/2 items-center justify-center border-2 border-[#2a2733] bg-[#f6e3b4] text-[11px]"
              style={{ left: `${progress * 100}%`, borderRadius: 5 }}>☾</span>
            <div className="relative mt-1 hidden h-3.5 text-[9px] font-bold text-[#cfc8f5] tabular-nums sm:block">
              <span className="absolute left-0 -translate-x-1/2">17:00</span>
              <span className="absolute -translate-x-1/2" style={{ left: "33.3%" }}>19:00</span>
              <span className="absolute -translate-x-1/2" style={{ left: "50%" }}>20:00</span>
              <span className="absolute -translate-x-1/2" style={{ left: "66.7%" }}>21:00</span>
              <span className="absolute right-0 translate-x-1/2 text-[#eed9ae]">23:00</span>
            </div>
          </div>
        </div>
      )}

      {/* 左側即時存量：每品項圖示 + 剩餘份數 + 存量條，賣出即扣 */}
      {stockRows.length > 0 && (
        <div
          className={`pixel-panel absolute left-2 z-[110] px-1 py-1 sm:px-1.5 sm:py-1.5 ${serving ? "top-[calc(var(--hud-bottom,148px)+102px)] max-sm:top-[calc(var(--hud-bottom,148px)+8px)]" : "top-[calc(var(--hud-bottom,148px)+8px)] max-sm:hidden"}`}
          style={{
            background: "rgba(38,34,46,.92)",
            maxHeight: "calc(100% - 170px)",
            overflowY: "auto",
          }}
          role="list"
          aria-label="各品項即時存量"
        >
          {stockRows.map((row) => (
            <div key={row.id} role="listitem"
              className="flex items-center gap-1 py-[2px] sm:gap-1.5 sm:py-[3px]"
              title={`${row.name}：剩 ${row.left} 份，已賣 ${row.sold} 份`}
              aria-label={`${row.name}剩 ${row.left} 份，已賣 ${row.sold} 份`}>
              <DishIcon id={row.id} size={22} />
              <span className="w-7 sm:w-9">
                <span className={`block text-right text-[13px] font-black leading-none tabular-nums ${
                  row.left === 0 ? "text-[#d9a79c] line-through"
                  : row.left <= 3 ? "anim-tactic-ready text-[#e3c98f]" : "text-white"
                }`}>
                  {row.left}
                </span>
                <span className="mt-[3px] block h-[4px] overflow-hidden bg-white/15" style={{ borderRadius: 2 }}>
                  <span className="block h-full"
                    style={{
                      width: `${row.initial > 0 ? Math.round((row.left / row.initial) * 100) : 0}%`,
                      background: row.left === 0 ? "#a85a52" : row.left <= 3 ? "#e3c98f" : "#8fb8a4",
                    }} />
                </span>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
