// HD-2D 架構共用層（2026-12-28 大改）
//
// 分工：
// - 模擬（客人排隊/點餐/取餐/叫賣/結算）完全沿用 Scene.tsx 的 tick，
//   玩法、存檔、帳號、解鎖、排名都不動。
// - 渲染換成 Three.js 立體場景（Hd2dStage）：像素人物是立牌（billboard），
//   攤位是真的 3D 結構（櫃檯/遮雨棚/招牌/展示櫃/燈串），加上景深
//   （傾斜移軸模糊）、Bloom 燈光暈染、濕地面倒影與真實燈光。
// - 文字泡泡/HUD 留在 DOM（圖示與中文排版最清楚），位置用本檔的
//   投影矩陣把 3D 錨點換算回螢幕 %，跟立牌嚴絲合縫。
//
// 座標映射：模擬座標 x 0–100（攤位中心 40）、y 是腳底位置 %（櫃檯前
// 車道 84、前景 92–98）。世界座標：x 向右、y 向上（地面 0）、z 朝鏡頭。

// 1.88：HD-2D 初版人物比 DOM 版小約 25%，細節看不清；放大一點
// 回到接近 DOM 版的存在感（員工站高同步下調，腰線不變）。
export const PERSON_H_WORLD = 1.88;
/** 攤位中心世界 x（模擬 x=40 對應 -1.5，右側留給排隊人龍） */
export const STALL_CX = -1.5;
export const COUNTER_FRONT_Z = -1.05;
export const STAFF_Z = -1.66; // 展示櫃後方（罩體 z -1.40～-0.88）：老闆站在罩子後面不是罩子裡，下半身被櫃檯擋住只露上半身
export const STALL_BACK_Z = -3.15;

/** 畫質模式（型別放共用層，Scene 不必為型別拉進 Three.js 舞台） */
export type QualityMode = "auto" | "high" | "medium" | "low";

/** 模擬 x% → 世界 x */
export function worldX(simX: number): number {
  return (simX - 50) * 0.15;
}
/** 模擬腳底 y% → 世界 z（84 = 櫃檯前車道，數字越大越靠近鏡頭） */
export function worldZ(simY: number): number {
  // 後排路人車道（y=79.5）夾在櫃檯前方，不穿進攤位裡面
  return Math.max(-0.12, (simY - 84) * 0.185 - 0.12);
}

// ------------------------------------------------------------ 前景座位
// 馬路另一側的前景桌（世界座標）：Lv1 兩桌、Lv3 增至四桌。
// 模擬（Scene）與渲染（Hd2dStage）共用同一份座標，客人真的坐得上去、
// 桌椅也畫在同一個位置，不會各畫各的。
export const FRONT_TABLES: { x: number; z: number; level: number }[] = [
  { x: -2.7, z: 2.7, level: 1 },
  { x: 0.8, z: 2.95, level: 1 },
  { x: -1.9, z: 3.55, level: 3 },
  { x: 0.1, z: 3.7, level: 3 },
];

export interface FrontSeat {
  key: string;
  /** 模擬座標（客人走過去坐下的位置） */
  x: number; y: number;
  /** 坐下時面向桌子 */
  facing: 1 | -1;
  tableIdx: number;
}

/** 目前等級可坐的前景座位（每桌左右兩椅，面向桌心） */
export function frontSeatSpots(level: number): FrontSeat[] {
  const out: FrontSeat[] = [];
  FRONT_TABLES.forEach((t, ti) => {
    if (level < t.level) return;
    for (const [side, dx] of [[0, -0.7], [1, 0.7]] as const) {
      const wx = t.x + dx;
      const wz = t.z + 0.22;
      out.push({
        key: `front-${ti}-${side}`,
        x: 50 + wx / 0.15,
        y: 84 + (wz + 0.12) / 0.185,
        facing: dx < 0 ? 1 : -1,
        tableIdx: ti,
      });
    }
  });
  return out;
}

/** 前景桌模擬座標（碰撞橢圓中心用） */
export function frontTableSim(t: { x: number; z: number }): { x: number; y: number } {
  return { x: 50 + t.x / 0.15, y: 84 + (t.z + 0.12) / 0.185 };
}

// 前景換色配色本體（購買/價格/人潮加成在 server FRONT_THEMES，
// id 必須一致）：椅子、旗幟、燈籠柱、桌燈與拱門飾邊整組換。
export interface FrontThemeArt {
  chair: string; chairDark: string;
  flagA: string; flagB: string;
  post: string; accent: string;
}
export const FRONT_THEME_ART: Record<string, FrontThemeArt> = {
  "night-red": { chair: "#c65a4e", chairDark: "#a8483e", flagA: "#c65a4e", flagB: "#3a6a8c", post: "#7a2e28", accent: "#ffd98a" },
  "mint": { chair: "#4e9a7a", chairDark: "#3a7a5e", flagA: "#4e9a7a", flagB: "#e3c98f", post: "#2e5a44", accent: "#a8e8c8" },
  "sakura": { chair: "#d98aa8", chairDark: "#b86a88", flagA: "#ffb3c6", flagB: "#8c5a6e", post: "#7a3a52", accent: "#ffd3e2" },
  "ocean": { chair: "#3a6a8c", chairDark: "#2c526e", flagA: "#3a6a8c", flagB: "#7ad9c2", post: "#1d3a52", accent: "#a8d8ff" },
  "taro": { chair: "#7a5a9c", chairDark: "#5e4480", flagA: "#9c7ac2", flagB: "#e3c98f", post: "#46305e", accent: "#d3b8ff" },
  "supporter-gold": { chair: "#c9a24e", chairDark: "#a8842e", flagA: "#c9a24e", flagB: "#3a3444", post: "#5a4632", accent: "#ffe9a8" },
};

/** 攤位等級 → 世界寬度/高度（人永遠同大小，攤位逐級變寬變高變精緻） */
export function stallSize(level: number): { w: number; h: number } {
  const w = [6.3, 8.1, 9.9, 11.5, 12.8, 14.0][level - 1] ?? 6.3;
  const h = [3.55, 3.85, 4.15, 4.45, 4.7, 4.95][level - 1] ?? 3.55;
  return { w, h };
}

// ------------------------------------------------------------ 幀快照
// Scene 每幀把模擬狀態整理成這份快照交給 Hd2dStage；3D 渲染迴圈
// 自己讀最新快照，不觸發 React 重繪。

export interface HdCustomer {
  id: number;
  lookId: string;
  action: string;
  phase: number;
  seed: number;
  facing: 1 | -1;
  dim: boolean;
  mood: string;
  simX: number;
  simY: number;
  hasFood: boolean;
  dishId: string;
  bobScale: number;
  isNewGuest: boolean;
  /** 紫卡以上（含神秘客）：每次出場鏡頭拉近特寫；藍白綠卡不拉 */
  focusGuest: boolean;
  mystery: boolean;
  shoutBuyer: boolean;
  /** 登場彈跳縮放（1 = 正常） */
  pop: number;
  sitting: boolean;
}

export interface HdStaff {
  id: string;
  role: "cashier" | "cook" | "server";
  busy: boolean;
  cheering: boolean;
  /** 櫃檯寬度 % 座標（15 給餐 / 50 製作 / 85 點餐） */
  xPct: number;
  moving: boolean;
  facing: 1 | -1;
  cooking: boolean;
}

export interface HdParticle {
  id: number;
  simX: number;
  simY: number;
  kind: "heart" | "coin" | "steam" | "flash";
  age: number;
}

export interface HdFrame {
  clock: number;
  serving: boolean;
  level: number;
  stallName: string;
  reputation: number;
  decor: string[];
  /** 前景換色 id（FRONT_THEME_ART） */
  frontTheme: string;
  /** 逐擺設配色 decorId -> themeId */
  decorColors: Record<string, string>;
  menu: { id: string; name: string; price: number; soldOut: boolean }[];
  raining: boolean;
  soldOutShown: boolean;
  customers: HdCustomer[];
  staff: HdStaff[];
  particles: HdParticle[];
  /** 取餐窗上待取的餐點 dishId（最多 4 份） */
  readyDishIds: string[];
  shoutActive: boolean;
}

// ------------------------------------------------------------ 投影
// Hd2dStage 每幀把相機的 view-projection 矩陣寫進來；DOM 泡泡用它
// 把世界錨點投影成場景容器內的 % 座標（慢一幀，人眼無感）。

export interface ProjectionRef {
  /** column-major 4x4 view-projection matrix elements, null = 尚未就緒 */
  matrix: number[] | null;
}

export function projectToPct(
  proj: ProjectionRef,
  wx: number,
  wy: number,
  wz: number,
): { left: number; top: number } | null {
  const m = proj.matrix;
  if (!m || m.length < 16) return null;
  const x = m[0]! * wx + m[4]! * wy + m[8]! * wz + m[12]!;
  const y = m[1]! * wx + m[5]! * wy + m[9]! * wz + m[13]!;
  const w = m[3]! * wx + m[7]! * wy + m[11]! * wz + m[15]!;
  if (w <= 0.0001) return null;
  return { left: (x / w * 0.5 + 0.5) * 100, top: (0.5 - y / w * 0.5) * 100 };
}
