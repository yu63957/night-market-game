// 人物幀圖集（2027-01-02）：客人 51 人×10 幀＋員工 51 人×8 幀
// 原本是 918 張獨立 WebP，公開分享的圖片內容檢查在這個圖量下
// 無法通過（fail-closed），公開連結產不出來。改打包成 12 張圖集
// （每張 9 人、列=幀、欄=人、格間 4px 透明邊防滲色），全站圖檔
// 從 1011 張降到約 105 張，loading 也從 918 個請求變 12 個。
// 幀的像素不變（q92 重編、alpha 完整保留），顯示端：
// - DOM 卡面用 CSS background sprite（SpriteImg，Character.tsx）
// - HD-2D 舞台用 ImageDecoder 解圖集後逐格複製像素進 atlas，
//   不走 canvas 讀回（該 PC 的 alpha 遺失點，見 Hd2dStage 說明）

import cast0 from "./assets/atlas/cast-0.webp";
import cast1 from "./assets/atlas/cast-1.webp";
import cast2 from "./assets/atlas/cast-2.webp";
import cast3 from "./assets/atlas/cast-3.webp";
import cast4 from "./assets/atlas/cast-4.webp";
import cast5 from "./assets/atlas/cast-5.webp";
import staff0 from "./assets/atlas/staff-0.webp";
import staff1 from "./assets/atlas/staff-1.webp";
import staff2 from "./assets/atlas/staff-2.webp";
import staff3 from "./assets/atlas/staff-3.webp";
import staff4 from "./assets/atlas/staff-4.webp";
import staff5 from "./assets/atlas/staff-5.webp";

/** 一幀在圖集裡的位置。key 全域唯一，供舞台 atlas 索引與換幀比對。 */
export interface SpriteRef {
  key: string;
  sheet: string;
  x: number;
  y: number;
  w: number;
  h: number;
  sheetW: number;
  sheetH: number;
}

const GUTTER = 4;
const PER_SHEET = 9;

const CAST_SHEETS = [cast0, cast1, cast2, cast3, cast4, cast5];
const STAFF_SHEETS = [staff0, staff1, staff2, staff3, staff4, staff5];

/** 圖集內人物順序（列）與幀順序（欄）：產圖腳本與此表必須一致，
 *  改順序等於全員換臉。原逐幀圖在原空間與角色調教工作室。 */
export const CAST_ORDER = [
  "c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8", "c9", "c10",
  "c11", "c12", "c13", "c14", "c15", "c16", "bp1", "bp2", "bp3", "bp4",
  "k1", "k2", "k3", "k4", "k5", "k6", "k7", "k8", "k9", "k10",
  "k11", "k12", "k13", "k14", "k15", "k16", "k17", "k18", "k19", "k20",
  "k21", "k22", "k23", "k24", "k25", "k26", "k27", "k28", "k29", "k30",
  "mystery",
] as const;

export const STAFF_ORDER = [
  "owner", "zhe", "kui", "qiang", "yu", "ming", "jun", "di", "jiao", "kevin",
  "tao", "chen", "xue", "hao", "fen", "yong", "ling", "wei", "tang", "gang",
  "zhen", "jie", "ting", "bao", "mei", "naicha", "laowang", "xiaoman", "dali", "yuki",
  "feifei", "toufu", "xiaopang", "jessica", "laolin", "mimi", "dacheng", "yuting", "kobe", "anan",
  "laohu", "sisi", "weige", "lulu", "aken", "meiling", "dapeng", "naiya", "laocai", "qingqing",
  "haoyu",
] as const;

export const CAST_FRAME_ORDER = [
  "walk1", "walk2", "walk3", "walk4", "idle",
  "order", "collect", "chat", "eat", "impatient",
] as const;

export const STAFF_FRAME_ORDER = [
  "idle", "cashier1", "cashier2", "cook1",
  "cook2", "serve1", "serve2", "cheer",
] as const;

function makeRef(
  kind: "cast" | "staff",
  sheets: string[],
  order: readonly string[],
  frameOrder: readonly string[],
  frameW: number,
  frameH: number,
  id: string,
  frame: string,
): SpriteRef {
  const personIdx = Math.max(0, order.indexOf(id));
  const frameIdx = Math.max(0, frameOrder.indexOf(frame));
  const sheetIdx = Math.floor(personIdx / PER_SHEET);
  const row = personIdx % PER_SHEET;
  const rowsInSheet = Math.min(PER_SHEET, order.length - sheetIdx * PER_SHEET);
  return {
    key: `${kind}:${id}:${frame}`,
    sheet: sheets[sheetIdx] ?? sheets[0]!,
    x: frameIdx * (frameW + GUTTER * 2) + GUTTER,
    y: row * (frameH + GUTTER * 2) + GUTTER,
    w: frameW,
    h: frameH,
    sheetW: frameOrder.length * (frameW + GUTTER * 2),
    sheetH: rowsInSheet * (frameH + GUTTER * 2),
  };
}

export function castFrameRef(id: string, frame: string): SpriteRef {
  return makeRef("cast", CAST_SHEETS, CAST_ORDER, CAST_FRAME_ORDER, 225, 288, id, frame);
}

export function staffFrameRef(id: string, frame: string): SpriteRef {
  return makeRef("staff", STAFF_SHEETS, STAFF_ORDER, STAFF_FRAME_ORDER, 360, 288, id, frame);
}

/** 全部圖集 URL（開場 loading 預熱用，12 張取代原本 918 張）。 */
export const ALL_SHEET_SRCS: string[] = [...CAST_SHEETS, ...STAFF_SHEETS];
