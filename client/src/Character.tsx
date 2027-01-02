// 人物系統 v3（2026-12-28 整體重新設計）：統一模板、全員完整幀圖。
//
// 舊系統的問題：40 套造型分屬三種畫風（精緻娃娃／多元 3D 感／動作幀試點），
// 女生寬 240–275px、男生只有 150–188px，比例不一；36 套靜態圖靠切層
// 旋轉關節做動作，造成紙張扭曲與破圖；正面走路幀翻面加轉向壓扁緩動，
// 看起來像倒退走。
//
// 新架構：
// 1. 統一模板：16 位基礎角色（男女/年齡/職業各異）用同一張比例基準圖生成，
//    全員 3 頭身、同一頭大小、同一畫風與描邊；每人再衍生 2 套換色版，
//    共 48 套造型，比例與風格零漂移（2026-12-28 由 16 套擴充三倍，
//    新角色 c9-c16 在 sprite-src/cast-v4/，管線 cast_v4_pipeline.py）。
// 2. 完整幀圖：每套 10 張專屬幀（走路 4、站立、點餐、取餐、聊天、吃、
//    不耐煩），整張換幀；渲染只做平移（起伏/抖動），永不旋轉、永不切層，
//    不扭曲、不破圖。
// 3. 朝向正確：走路幀一律側面朝右繪製，移動方向決定翻面（瞬間切換、
//    不壓扁緩動），面向永遠等於移動方向，不可能倒退走。
// 素材管線：sprite-src/cast_v3_pipeline.py（切圖/洋紅幕去背/高度統一/
// 換色版），原圖在 sprite-src/cast-v3/。

import type { CSSProperties } from "react";
import {
  ALL_SHEET_SRCS, CAST_FRAME_ORDER, CAST_ORDER, STAFF_FRAME_ORDER, STAFF_ORDER,
  castFrameRef, staffFrameRef, type SpriteRef,
} from "./spriteAtlas";

export { ALL_SHEET_SRCS };
export type { SpriteRef };

/** 圖集幀的 DOM 顯示（CSS background sprite）：元素框的寬高比
 *  必須等於幀的寬高比（客人 225/288、員工 360/288），否則拉伸。
 *  取代原本的 <img src=幀圖>，像素與透明度由瀏覽器合成，不經
 *  canvas 讀回。 */
export function SpriteImg(props: {
  sprite: SpriteRef;
  alt?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const r = props.sprite;
  return (
    <div
      role={props.alt ? "img" : undefined}
      aria-label={props.alt || undefined}
      aria-hidden={props.alt ? undefined : true}
      className={props.className}
      style={{
        backgroundImage: `url(${r.sheet})`,
        backgroundRepeat: "no-repeat",
        backgroundSize: `${(r.sheetW / r.w) * 100}% ${(r.sheetH / r.h) * 100}%`,
        backgroundPosition: `${(r.x / Math.max(1, r.sheetW - r.w)) * 100}% ${(r.y / Math.max(1, r.sheetH - r.h)) * 100}%`,
        ...props.style,
      }}
    />
  );
}

export type Gender = "female" | "male";
export type FrameName =
  | "walk1" | "walk2" | "walk3" | "walk4" | "idle"
  | "order" | "collect" | "chat" | "eat" | "impatient";


/** 收藏卡稀有度：白 < 綠 < 藍 < 紫 < 金 < 暗金（神秘客專屬） */
export type CardRarity = "white" | "green" | "blue" | "purple" | "gold" | "darkgold";

export const RARITY_META: Record<CardRarity, {
  label: string; rank: number; frame: string; chipBg: string; chipText: string; glow: string;
}> = {
  white:    { label: "白卡", rank: 0, frame: "linear-gradient(160deg,#f4f1ea,#b9b4a8)", chipBg: "#e8e4da", chipText: "#4a463e", glow: "rgba(232,228,218,.35)" },
  green:    { label: "綠卡", rank: 1, frame: "linear-gradient(160deg,#a8d8b9,#4e8a63)", chipBg: "#5f9a72", chipText: "#ffffff", glow: "rgba(95,154,114,.45)" },
  blue:     { label: "藍卡", rank: 2, frame: "linear-gradient(160deg,#a9cdea,#4a72a8)", chipBg: "#527fae", chipText: "#ffffff", glow: "rgba(82,127,174,.5)" },
  purple:   { label: "紫卡", rank: 3, frame: "linear-gradient(160deg,#d3b3e8,#7d4fa6)", chipBg: "#8a5cb0", chipText: "#ffffff", glow: "rgba(138,92,176,.55)" },
  gold:     { label: "金卡", rank: 4, frame: "linear-gradient(160deg,#ffe9a8,#c98a2c)", chipBg: "#d9a83c", chipText: "#3a2403", glow: "rgba(217,168,60,.6)" },
  darkgold: { label: "暗金卡", rank: 5, frame: "linear-gradient(160deg,#8a6a2c,#2c2110 55%,#a87f34)", chipBg: "#3a2c12", chipText: "#f0d488", glow: "rgba(240,212,136,.65)" },
};

export interface LookSet {
  id: string; name: string; gender: Gender; src: SpriteRef;
  rarity: CardRarity; desc: string;
}

/** 常客造型：16 位基礎角色＋暗金女團 4 位＋韓團 30 位，同一模板同一比例。
 *  每套同時是一張客人收藏卡，稀有度決定卡框顏色與出現權重。
 *  （2026-12-29 移除同角色換色重複卡，改加韓團新角色。） */
export const LOOK_SETS: LookSet[] = [
  { id: "c1", name: "蕾絲洋裝", gender: "female", src: castFrameRef("c1", "idle"), rarity: "white", desc: "打扮精緻，拍照前先整理裙襬" },
  { id: "c2", name: "雙馬尾連帽", gender: "female", src: castFrameRef("c2", "idle"), rarity: "white", desc: "放學直奔夜市的學生" },
  { id: "c3", name: "黑連帽工裝", gender: "male", src: castFrameRef("c3", "idle"), rarity: "white", desc: "黑連帽配工裝褲，來去匆匆" },
  { id: "c4", name: "眼鏡針織", gender: "male", src: castFrameRef("c4", "idle"), rarity: "white", desc: "針織衫眼鏡男，細嚼慢嚥" },
  { id: "c5", name: "銀髮貝雷帽", gender: "female", src: castFrameRef("c5", "idle"), rarity: "white", desc: "銀髮貝雷帽，觀光客打扮" },
  { id: "c6", name: "襯衫領帶上班族", gender: "male", src: castFrameRef("c6", "idle"), rarity: "white", desc: "下班順路買宵夜的上班族" },
  { id: "c7", name: "花衫奶奶", gender: "female", src: castFrameRef("c7", "idle"), rarity: "white", desc: "花衫奶奶，熟客中的熟客" },
  { id: "c8", name: "背心爺爺", gender: "male", src: castFrameRef("c8", "idle"), rarity: "white", desc: "背心爺爺，散步順便吃點心" },
  { id: "c9", name: "龐克少女", gender: "female", src: castFrameRef("c9", "idle"), rarity: "blue", desc: "粉紫髮龐克少女，格紋裙超搶眼" },
  { id: "c10", name: "籃球少年", gender: "male", src: castFrameRef("c10", "idle"), rarity: "white", desc: "紅球衣少年，剛打完球來補給" },
  { id: "c11", name: "西裝OL", gender: "female", src: castFrameRef("c11", "idle"), rarity: "white", desc: "下班後的OL，宵夜是療癒" },
  { id: "c12", name: "外送員", gender: "male", src: castFrameRef("c12", "idle"), rarity: "white", desc: "綠外套外送員，送完最後一單換自己吃" },
  { id: "c13", name: "護理師", gender: "female", src: castFrameRef("c13", "idle"), rarity: "white", desc: "夜班護理師，宵夜是續命丹" },
  { id: "c14", name: "工地師傅", gender: "male", src: castFrameRef("c14", "idle"), rarity: "white", desc: "黃帽師傅，收工後的大份量" },
  { id: "c15", name: "旗袍阿姨", gender: "female", src: castFrameRef("c15", "idle"), rarity: "white", desc: "青色旗袍阿姨，廟口跳完舞來吃點心" },
  { id: "c16", name: "夏威夷觀光客", gender: "male", src: castFrameRef("c16", "idle"), rarity: "white", desc: "珊瑚花襯衫觀光客，相機不離手" },
  // 暗金女團（BLACKPINK 風格原創造型，暗金卡）：四位成員偶爾結伴逛夜市
  { id: "bp1", name: "暗金小娜", gender: "female", src: castFrameRef("bp1", "idle"), rarity: "darkgold", desc: "女團主唱小娜：黑長髮粉緞帶，金鍊黑外套，歌聲比叫賣還吸客" },
  { id: "bp2", name: "暗金阿粉", gender: "female", src: castFrameRef("bp2", "idle"), rarity: "darkgold", desc: "女團饒舌阿粉：金色挑染貓眼妝，點餐節奏感十足" },
  { id: "bp3", name: "暗金娜娜", gender: "female", src: castFrameRef("bp3", "idle"), rarity: "darkgold", desc: "女團領舞娜娜：金髮大蝴蝶結，排隊都在練舞步" },
  { id: "bp4", name: "暗金小可", gender: "female", src: castFrameRef("bp4", "idle"), rarity: "darkgold", desc: "女團忙內小可：瀏海雙辮粉外套，全團最愛吃鹽酥雞" },
  // 韓國男團風格原創角色 30 位（k1-k30）
  { id: "k1", name: "韓團・俊昊", gender: "male", src: castFrameRef("k1", "idle"), rarity: "gold", desc: "銀髮亮片西裝，主唱擔當，耳環比燈泡還閃" },
  { id: "k2", name: "韓團・智勳", gender: "male", src: castFrameRef("k2", "idle"), rarity: "purple", desc: "薄荷綠髮棒球外套，笑起來有酒窩" },
  { id: "k3", name: "韓團・泰陽", gender: "male", src: castFrameRef("k3", "idle"), rarity: "gold", desc: "金髮紅皮衣，舞台王者氣場" },
  { id: "k4", name: "韓團・民赫", gender: "male", src: castFrameRef("k4", "idle"), rarity: "blue", desc: "黑狼尾牛仔外套，鄰家哥哥感" },
  { id: "k5", name: "韓團・承宇", gender: "male", src: castFrameRef("k5", "idle"), rarity: "blue", desc: "灰棕瀏海高領毛衣，溫柔主唱" },
  { id: "k6", name: "韓團・道允", gender: "male", src: castFrameRef("k6", "idle"), rarity: "purple", desc: "粉髮粉針織，撒嬌擔當" },
  { id: "k7", name: "韓團・玹宇", gender: "male", src: castFrameRef("k7", "idle"), rarity: "blue", desc: "藍髮飛行外套，饒舌擔當" },
  { id: "k8", name: "韓團・宰赫", gender: "male", src: castFrameRef("k8", "idle"), rarity: "purple", desc: "紫鯔魚頭緞面襯衫，性感擔當" },
  { id: "k9", name: "韓團・宇鎮", gender: "male", src: castFrameRef("k9", "idle"), rarity: "blue", desc: "紅髮球衣，活力忙內" },
  { id: "k10", name: "韓團・尚勳", gender: "male", src: castFrameRef("k10", "idle"), rarity: "blue", desc: "白金寸頭反戴帽，街頭風格" },
  { id: "k11", name: "韓團・東賢", gender: "male", src: castFrameRef("k11", "idle"), rarity: "gold", desc: "長髮丸子頭白西裝，貴公子" },
  { id: "k12", name: "韓團・志豪", gender: "male", src: castFrameRef("k12", "idle"), rarity: "blue", desc: "捲毛芥黃毛衣，療癒笑容" },
  { id: "k13", name: "韓團・仁成", gender: "male", src: castFrameRef("k13", "idle"), rarity: "purple", desc: "青綠髮銀外套，未來感舞台服" },
  { id: "k14", name: "韓團・光熙", gender: "male", src: castFrameRef("k14", "idle"), rarity: "blue", desc: "橘髮運動外套，綜藝擔當" },
  { id: "k15", name: "韓團・賢宇", gender: "male", src: castFrameRef("k15", "idle"), rarity: "gold", desc: "深藍中分西裝，隊長氣場" },
  { id: "k16", name: "韓團・俊英", gender: "male", src: castFrameRef("k16", "idle"), rarity: "purple", desc: "薰衣草髮針織背心，清新學長" },
  { id: "k17", name: "韓團・泰俊", gender: "male", src: castFrameRef("k17", "idle"), rarity: "darkgold", desc: "黑髮酒紅絲絨西裝，暗金舞台王者" },
  { id: "k18", name: "韓團・旻俊", gender: "male", src: castFrameRef("k18", "idle"), rarity: "purple", desc: "銀藍髮冰藍緞面襯衫，冷都男" },
  { id: "k19", name: "韓團・承翰", gender: "male", src: castFrameRef("k19", "idle"), rarity: "blue", desc: "駝色大衣，韓劇男主角" },
  { id: "k20", name: "韓團・智宇", gender: "male", src: castFrameRef("k20", "idle"), rarity: "blue", desc: "圓框眼鏡菱格毛衣，學霸偶像" },
  { id: "k21", name: "韓團・道賢", gender: "male", src: castFrameRef("k21", "idle"), rarity: "gold", desc: "薄荷銀長瀏海黑頸圈，神秘魅力" },
  { id: "k22", name: "韓團・玹俊", gender: "male", src: castFrameRef("k22", "idle"), rarity: "purple", desc: "金狼尾豹紋襯衫，野性魅力" },
  { id: "k23", name: "韓團・宰民", gender: "male", src: castFrameRef("k23", "idle"), rarity: "blue", desc: "粉棕髮吊帶褲，可愛忙內" },
  { id: "k24", name: "韓團・宇成", gender: "male", src: castFrameRef("k24", "idle"), rarity: "blue", desc: "黑辮子街頭連帽，嘻哈擔當" },
  { id: "k25", name: "韓團・尚宇", gender: "male", src: castFrameRef("k25", "idle"), rarity: "darkgold", desc: "白髮全白金邊舞台服，暗金貴公子" },
  { id: "k26", name: "韓團・東勳", gender: "male", src: castFrameRef("k26", "idle"), rarity: "gold", desc: "灰粉髮粉西裝，浪漫主唱" },
  { id: "k27", name: "韓團・志勳", gender: "male", src: castFrameRef("k27", "idle"), rarity: "purple", desc: "深綠髮棒球外套，校園男神" },
  { id: "k28", name: "韓團・仁宇", gender: "male", src: castFrameRef("k28", "idle"), rarity: "blue", desc: "銅髮棕皮衣，成熟魅力" },
  { id: "k29", name: "韓團・圭民", gender: "male", src: castFrameRef("k29", "idle"), rarity: "purple", desc: "長黑髮高領銀鍊，冷酷主唱" },
  { id: "k30", name: "韓團・賢俊", gender: "male", src: castFrameRef("k30", "idle"), rarity: "purple", desc: "彩虹挑染拼布外套，色彩擔當" },
];

/** 神秘客：暗金卡稀有客人，極少數夜晚才會出現，評價給得毫不留情。 */
export const MYSTERY_CARD: LookSet = {
  id: "mystery", name: "神秘客", gender: "female", src: castFrameRef("mystery", "idle"),
  rarity: "darkgold", desc: "斗篷金面具，默默在筆記本上打分數",
};

/** 全部收藏卡（50 位常客 + 神秘客），依稀有度排序顯示 */
export const GUEST_CARDS: LookSet[] = [...LOOK_SETS, MYSTERY_CARD];

const FRAMES: Record<string, Record<FrameName, SpriteRef>> =
  Object.fromEntries(
    CAST_ORDER.map((id) => [
      id,
      Object.fromEntries(CAST_FRAME_ORDER.map((f) => [f, castFrameRef(id, f)])),
    ]),
  ) as Record<string, Record<FrameName, SpriteRef>>;


/** 某位客人的整套幀圖（idle 在最前面，供 3D 舞台預熱/頂替用）。
 *  快取陣列：舞台每幀每位客人呼叫一次，不重複配置。 */
const lookSrcsCache = new Map<string, SpriteRef[]>();
export function lookFrameRefs(lookId: string): SpriteRef[] {
  let hit = lookSrcsCache.get(lookId);
  if (!hit) {
    const f = FRAMES[lookId] ?? FRAMES.c1!;
    hit = [f.idle, f.walk1, f.walk2, f.walk3, f.walk4,
      f.order, f.collect, f.chat, f.eat, f.impatient];
    lookSrcsCache.set(lookId, hit);
  }
  return hit;
}
/** 人物卡動作展示：細緻大圖輪播各種動作（待機/走路/點餐/聊天/享用/取餐/不耐煩） */
export interface PoseSrc { label: string; src: SpriteRef }
export function guestPoseSrcs(lookId: string): PoseSrc[] {
  const f = FRAMES[lookId] ?? FRAMES.c1!;
  return [
    { label: "待機", src: f.idle },
    { label: "走路", src: f.walk2 },
    { label: "點餐", src: f.order },
    { label: "聊天", src: f.chat },
    { label: "享用", src: f.eat },
    { label: "取餐", src: f.collect },
    { label: "不耐煩", src: f.impatient },
  ];
}
export function staffPoseSrcs(id: string): PoseSrc[] {
  const f = STAFF_FRAMES[id] ?? STAFF_FRAMES.owner!;
  return [
    { label: "待機", src: f.idle },
    { label: "點餐", src: f.cashier1 },
    { label: "製作", src: f.cook1 },
    { label: "給餐", src: f.serve1 },
    { label: "招呼", src: f.cheer },
  ];
}

export const CUSTOMER_LOOK_IDS = LOOK_SETS.map((s) => s.id);

export function genderOf(lookId: string): Gender {
  return LOOK_SETS.find((s) => s.id === lookId)?.gender ?? "female";
}

const YOUNG = ["c1", "c2", "c3", "c4", "c5", "c6", "c9", "c10", "c11", "c12", "c13", "c14", "c16", "k1", "k2", "k3", "k4", "k5", "k6", "k7", "k8", "k9", "k10", "k11", "k12", "k13", "k14", "k15"];
const POOLS: Record<string, string[]> = {
  elder: ["c7", "c8", "c15"],
  office: ["c6", "c11", "c5", "k15", "k19"],
  student: ["c2", "c3", "c10", "k9", "k23", "k27"],
  tourist: ["c5", "c16", "c4", "k14"],
  family: ["c7", "c8", "c15", "c4", "c1", "c11", "c14"],
  foodie: ["c4", "c5", "c9", "c15", "c16", "k12"],
  coupleF: ["c1", "c5", "c9", "c11", "c13"],
  coupleM: ["c4", "c6", "c3", "c10", "c12", "c16", "k1", "k4", "k7", "k10", "k13", "k16", "k19", "k22", "k25", "k28"],
  sport: ["c10", "c2", "c3", "c9", "k9", "k14"],
  nightshift: ["c13", "c12", "c6", "c3"],
  delivery: ["c12", "c14"],
  trendy: ["c9", "c1", "bp1", "bp2", "bp3", "bp4", "k1", "k2", "k3", "k4", "k5", "k6", "k7", "k8", "k9", "k10", "k11", "k12", "k13", "k14", "k15", "k16", "k17", "k18", "k19", "k20", "k21", "k22", "k23", "k24", "k25", "k26", "k27", "k28", "k29", "k30"],
  bluecollar: ["c14", "c12", "c8", "c3"],
  health: ["c13", "c15", "c7", "c11", "c5", "c8"],
  jog: ["c10", "c2", "c3", "c9"],
};

/** 依客群決定造型池；seed 決定池內哪一套（同屏去重由場景處理） */
export function pickLookId(archetype: string, seed: number, gender?: Gender): string {
  let pool = POOLS[archetype] ?? YOUNG;
  if (archetype === "couple") pool = gender === "male" ? POOLS.coupleM! : POOLS.coupleF!;
  if (gender) {
    const filtered = pool.filter((id) => genderOf(id) === gender);
    if (filtered.length > 0) pool = filtered;
  }
  return pool[Math.abs(Math.floor(seed)) % pool.length] ?? "c1";
}

// ------------------------------------------------------------------ emotes
import eHappy from "./assets/sprites/e-happy.webp";
import eDelighted from "./assets/sprites/e-delighted.webp";
import eAngry from "./assets/sprites/e-angry.webp";
import eImpatient from "./assets/sprites/e-impatient.webp";
import eSad from "./assets/sprites/e-sad.webp";
import eCurious from "./assets/sprites/e-curious.webp";
import eSleepy from "./assets/sprites/e-sleepy.webp";
import eLove from "./assets/sprites/e-love.webp";

/** 表情圖檔（像素臉） */
export const EMOTES: Record<string, string> = {
  happy: eHappy, delighted: eDelighted, angry: eAngry,
  impatient: eImpatient, sad: eSad, curious: eCurious,
  neutral: eHappy, sleepy: eSleepy, love: eLove,
};

// ------------------------------------------------------------------ dishes

// 縣市在地菜圖示（2027-01-02）：66 道依種類共用像素形狀、
// 各自配色，與既有菜色圖示同一 32x32 細像素格風格。
const COUNTY_DISH_ART: Record<string, { kind: string; color: string; accent: string }> = {
  "lienchiang-laojiu-noodles": { kind: "noodle", color: "#c98a4e", accent: "#8c4a2c" },
  "lienchiang-mussels": { kind: "seafood", color: "#3a4a5c", accent: "#e8a13a" },
  "lienchiang-jiguang-bun": { kind: "bun", color: "#d9a05a", accent: "#8c5a2c" },
  "penghu-cactus-ice": { kind: "ice", color: "#d96a8a", accent: "#7ab86a" },
  "penghu-cuttlefish-balls": { kind: "fried", color: "#e8ddc8", accent: "#c98a4e" },
  "penghu-brown-sugar-cake": { kind: "sweet", color: "#8c5a34", accent: "#5c3a1e" },
  "kinmen-gongtang": { kind: "sweet", color: "#e3c98f", accent: "#a8762c" },
  "kinmen-kaoliang-sausage": { kind: "sausage", color: "#a8483e", accent: "#e3c98f" },
  "kinmen-oyster-noodles": { kind: "noodle", color: "#b8a888", accent: "#5f7263" },
  "taitung-custard-apple-ice": { kind: "ice", color: "#a8c686", accent: "#5f7a44" },
  "taitung-rice-noodles": { kind: "noodle", color: "#e8e2d4", accent: "#a8762c" },
  "taitung-fried-mahi": { kind: "fried", color: "#d9a05a", accent: "#3a6a8c" },
  "hualien-bianshi": { kind: "soup", color: "#e8ddc8", accent: "#c65a4e" },
  "hualien-bomb-scallion-pancake": { kind: "fried", color: "#e3b45c", accent: "#f0d488" },
  "hualien-mochi": { kind: "sweet", color: "#f4ecdc", accent: "#b08e62" },
  "nantou-nantou-noodles": { kind: "noodle", color: "#d9a05a", accent: "#7a4a2c" },
  "nantou-shaoxing-sausage": { kind: "sausage", color: "#9c4a3a", accent: "#e8c98a" },
  "nantou-passionfruit-ice": { kind: "ice", color: "#e8a13a", accent: "#7a3a5c" },
  "miaoli-hakka-bantiao": { kind: "noodle", color: "#f0e6d2", accent: "#5f7263" },
  "miaoli-hakka-stirfry": { kind: "fried", color: "#a8762c", accent: "#5f7263" },
  "miaoli-strawberry-daifuku": { kind: "sweet", color: "#e58aa5", accent: "#c0392b" },
  "yunlin-duck-soup": { kind: "soup", color: "#c98a4e", accent: "#7a4a2c" },
  "yunlin-douliu-bawan": { kind: "bun", color: "#e8ddc8", accent: "#c65a4e" },
  "yunlin-peanut-ice": { kind: "ice", color: "#e3c98f", accent: "#a8762c" },
  "yilan-scallion-pancake-yilan": { kind: "fried", color: "#e3b45c", accent: "#5f9a72" },
  "yilan-ox-tongue-biscuit": { kind: "sweet", color: "#e8c98a", accent: "#a8762c" },
  "yilan-duck-shang": { kind: "fried", color: "#8c4a3a", accent: "#5c2e2a" },
  "keelung-dingbian": { kind: "soup", color: "#e8e2d4", accent: "#a8762c" },
  "keelung-nutrition-sandwich": { kind: "bun", color: "#d9a05a", accent: "#e58aa5" },
  "keelung-bubble-ice": { kind: "ice", color: "#e3c98f", accent: "#a8762c" },
  "chiayi-county-oyster-omelet-chiayi": { kind: "fried", color: "#e3b45c", accent: "#9a743c" },
  "chiayi-county-fresh-oysters": { kind: "soup", color: "#b8c4c8", accent: "#5f7263" },
  "chiayi-county-aiyu": { kind: "drink", color: "#e8d88a", accent: "#a8c686" },
  "hsinchu-county-leicha": { kind: "drink", color: "#7a9a5c", accent: "#e3c98f" },
  "hsinchu-county-beipu-bantiao": { kind: "noodle", color: "#f0e6d2", accent: "#8c5a34" },
  "hsinchu-county-persimmon-cake": { kind: "sweet", color: "#d97a3a", accent: "#8c4a1e" },
  "changhua-changhua-bawan": { kind: "bun", color: "#e8ddc8", accent: "#a8483e" },
  "changhua-braised-pork-rice": { kind: "bowl", color: "#a8762c", accent: "#5c3a1e" },
  "changhua-lukang-biscuit": { kind: "sweet", color: "#e8c98a", accent: "#b08e62" },
  "pingtung-bluefin-sashimi": { kind: "seafood", color: "#c65a6a", accent: "#f4d8dc" },
  "pingtung-wanluan-pork": { kind: "bowl", color: "#8c4a34", accent: "#5c2e1e" },
  "pingtung-mung-bean-suan": { kind: "ice", color: "#c8d88a", accent: "#7a9a5c" },
  "chiayi-city-turkey-rice": { kind: "bowl", color: "#e8ddc8", accent: "#d9a05a" },
  "chiayi-city-fish-head-soup": { kind: "soup", color: "#c98a4e", accent: "#5f7263" },
  "chiayi-city-douhua": { kind: "ice", color: "#f4ecdc", accent: "#a8c686" },
  "hsinchu-city-rice-noodle-meatballs": { kind: "noodle", color: "#e8e2d4", accent: "#c98a8a" },
  "hsinchu-city-temple-bawan": { kind: "bun", color: "#d98a6a", accent: "#8c3a2c" },
  "hsinchu-city-shuirun-biscuit": { kind: "sweet", color: "#d9b88a", accent: "#8c5a34" },
  "taoyuan-peach-ice": { kind: "ice", color: "#f0b8c8", accent: "#d96a8a" },
  "taoyuan-mixian": { kind: "noodle", color: "#e8ddc8", accent: "#c65a4e" },
  "taoyuan-daxi-tofu": { kind: "fried", color: "#8c5a34", accent: "#5c3a1e" },
  "newtaipei-shenkeng-tofu": { kind: "fried", color: "#d3a856", accent: "#5f7263" },
  "newtaipei-jiufen-taro": { kind: "ice", color: "#b89ac8", accent: "#e8a13a" },
  "newtaipei-tamsui-agei": { kind: "bowl", color: "#d9a05a", accent: "#8c5a2c" },
  "tainan-beef-soup": { kind: "soup", color: "#c65a4e", accent: "#5f7263" },
  "tainan-coffin-bread": { kind: "bun", color: "#d9a05a", accent: "#f4ecdc" },
  "tainan-shrimp-roll": { kind: "fried", color: "#e8a13a", accent: "#c65a4e" },
  "kaohsiung-duck-rice": { kind: "bowl", color: "#e8ddc8", accent: "#a8762c" },
  "kaohsiung-papaya-milk": { kind: "drink", color: "#f0a86a", accent: "#f4ecdc" },
  "kaohsiung-grilled-squid-kaohsiung": { kind: "seafood", color: "#e8c8b8", accent: "#c65a4e" },
  "taichung-sausage-rice-fengjia": { kind: "sausage", color: "#a8553f", accent: "#eee0c4" },
  "taichung-bubble-tea-fengjia": { kind: "drink", color: "#ddb08a", accent: "#33261e" },
  "taichung-sun-cake": { kind: "sweet", color: "#e8c98a", accent: "#c98a4e" },
  "taipei-shilin-sausage": { kind: "sausage", color: "#a8483e", accent: "#e3c98f" },
  "taipei-big-small-cake": { kind: "sweet", color: "#e3c98f", accent: "#a8762c" },
  "taipei-herbal-ribs": { kind: "soup", color: "#8c5a34", accent: "#c65a4e" },
};

function CountyDishIcon({ art, common, outline }: {
  art: { kind: string; color: string; accent: string };
  common: Record<string, unknown>; outline: string;
}) {
  const { kind, color, accent } = art;
  const bowl = (
    <>
      <rect x="2" y="17" width="28" height="3" fill="#dde3ea" />
      <rect x="4" y="20" width="24" height="6" fill="#7d8ea3" />
      <rect x="8" y="26" width="16" height="4" fill="#5c6c80" />
      <rect x="2" y="17" width="2" height="3" fill={outline} />
      <rect x="28" y="17" width="2" height="3" fill={outline} />
      <rect x="8" y="28" width="16" height="2" fill={outline} />
    </>
  );
  return (
    <svg {...common}>
      {(kind === "noodle" || kind === "soup" || kind === "bowl") && (
        <>
          <rect x="6" y="10" width="20" height="7" fill={color} />
          <rect x="6" y="10" width="20" height="2" fill={accent} />
          {[[9, 12], [15, 14], [21, 12]].map(([x = 0, y = 0], i) => (
            <rect key={i} x={x} y={y} width="4" height="3" fill={accent} />
          ))}
          {kind === "noodle" && <rect x="20" y="2" width="2" height="10" fill="#b08e62" />}
          {kind === "noodle" && <rect x="24" y="2" width="2" height="10" fill="#b08e62" />}
          {bowl}
        </>
      )}
      {kind === "fried" && (
        <>
          {[[5, 8], [13, 4], [21, 8]].map(([x = 0, y = 0], i) => (
            <g key={i}>
              <rect x={x} y={y} width="8" height="8" fill={color} />
              <rect x={x} y={y} width="8" height="2" fill={accent} />
              <rect x={x + 2} y={y + 4} width="2" height="2" fill={outline} opacity="0.35" />
            </g>
          ))}
          {bowl}
        </>
      )}
      {kind === "drink" && (
        <>
          <rect x="21" y="0" width="3" height="8" fill={accent} />
          <rect x="7" y="6" width="18" height="3" fill="#f4ecdc" />
          <rect x="8" y="9" width="16" height="20" fill={color} />
          <rect x="8" y="9" width="16" height="4" fill={accent} opacity="0.55" />
          <rect x="10" y="11" width="3" height="16" fill="rgba(255,255,255,.45)" />
          <rect x="7" y="6" width="18" height="2" fill={outline} />
          <rect x="8" y="9" width="2" height="21" fill={outline} />
          <rect x="22" y="9" width="2" height="21" fill={outline} />
          <rect x="8" y="28" width="16" height="2" fill={outline} />
        </>
      )}
      {kind === "ice" && (
        <>
          <rect x="12" y="1" width="8" height="3" fill="#faf3e4" />
          <rect x="8" y="4" width="16" height="4" fill={color} />
          <rect x="5" y="8" width="22" height="7" fill={color} />
          <rect x="5" y="13" width="22" height="2" fill={accent} />
          {[[9, 6], [15, 3], [21, 7]].map(([x = 0, y = 0], i) => (
            <rect key={i} x={x} y={y} width="4" height="4" fill={accent} />
          ))}
          {bowl}
        </>
      )}
      {kind === "sweet" && (
        <>
          <rect x="10" y="5" width="12" height="3" fill={color} />
          <rect x="6" y="8" width="20" height="7" fill={color} />
          <rect x="4" y="15" width="24" height="8" fill={color} />
          <rect x="6" y="23" width="20" height="4" fill={accent} />
          {[[10, 10], [16, 8], [22, 12], [13, 17]].map(([x = 0, y = 0], i) => (
            <rect key={i} x={x} y={y} width="3" height="2" fill={accent} />
          ))}
          <rect x="4" y="15" width="2" height="8" fill={outline} />
          <rect x="26" y="15" width="2" height="8" fill={outline} />
          <rect x="6" y="25" width="20" height="2" fill={outline} />
        </>
      )}
      {kind === "sausage" && (
        <>
          <rect x="15" y="18" width="2" height="14" fill="#b08e62" />
          <rect x="11" y="1" width="10" height="18" fill={color} />
          <rect x="11" y="1" width="3" height="18" fill={accent} opacity="0.5" />
          {[5, 9, 13].map((y) => <rect key={y} x="12" y={y} width="8" height="1" fill={outline} opacity="0.4" />)}
          <rect x="11" y="1" width="2" height="18" fill={outline} />
          <rect x="19" y="1" width="2" height="18" fill={outline} />
        </>
      )}
      {kind === "bun" && (
        <>
          <rect x="10" y="4" width="12" height="3" fill={color} />
          <rect x="6" y="7" width="20" height="6" fill={color} />
          <rect x="4" y="13" width="24" height="7" fill={color} />
          <rect x="6" y="20" width="20" height="5" fill={accent} />
          <rect x="13" y="9" width="6" height="4" fill={accent} />
          <rect x="4" y="13" width="2" height="7" fill={outline} />
          <rect x="26" y="13" width="2" height="7" fill={outline} />
          <rect x="6" y="23" width="20" height="2" fill={outline} />
        </>
      )}
      {kind === "seafood" && (
        <>
          <rect x="5" y="9" width="22" height="6" fill={color} />
          <rect x="8" y="6" width="16" height="4" fill={color} />
          {[[8, 10], [14, 8], [20, 11]].map(([x = 0, y = 0], i) => (
            <rect key={i} x={x} y={y} width="4" height="3" fill={accent} />
          ))}
          <rect x="24" y="4" width="4" height="6" fill={accent} />
          {bowl}
        </>
      )}
    </svg>
  );
}

export function DishIcon({ id, size = 24 }: { id: string; size?: number }) {
  // 32x32 細像素格：像素密度跟人物幀圖同一級，不再是粗格大像素；
  // 呼叫端一律用 16/24/32 尺寸，縮放比例全場一致。
  const common = { width: size, height: size, viewBox: "0 0 32 32", shapeRendering: "crispEdges", "aria-hidden": true } as const;
  const outline = "#2a2733";
  const countyArt = COUNTY_DISH_ART[id];
  if (countyArt) return <CountyDishIcon art={countyArt} common={common} outline={outline} />;
  switch (id) {
    case "winter-melon":
    case "bubble-tea": {
      const tea = id === "bubble-tea";
      return (
        <svg {...common}>
          <rect x="21" y="0" width="3" height="8" fill="#b06a74" />
          <rect x="21" y="0" width="1" height="8" fill="#d29aa2" />
          <rect x="7" y="6" width="18" height="3" fill="#f4ecdc" />
          <rect x="8" y="9" width="16" height="20" fill={tea ? "#ddb08a" : "#c49a5c"} />
          <rect x="8" y="9" width="16" height="4" fill={tea ? "#eac39c" : "#d4ac72"} />
          <rect x="8" y="24" width="16" height="5" fill={tea ? "#c08e5c" : "#9a743c"} />
          <rect x="10" y="11" width="3" height="16" fill="rgba(255,255,255,.45)" />
          <rect x="7" y="6" width="18" height="2" fill={outline} />
          <rect x="8" y="9" width="2" height="21" fill={outline} />
          <rect x="22" y="9" width="2" height="21" fill={outline} />
          <rect x="8" y="28" width="16" height="2" fill={outline} />
          {tea && [[11, 25], [16, 26], [20, 23], [14, 21], [19, 27]].map(([x = 0, y = 0], i) => (
            <rect key={i} x={x} y={y} width="3" height="3" fill="#33261e" />
          ))}
          {!tea && [[13, 15], [18, 19], [12, 21]].map(([x = 0, y = 0], i) => (
            <rect key={i} x={x} y={y} width="4" height="3" fill="rgba(255,255,255,.35)" />
          ))}
        </svg>
      );
    }
    case "stinky-tofu":
    case "oyster-omelet":
    case "mango-ice":
      return (
        <svg {...common}>
          {id === "stinky-tofu" && (
            <>
              {[[5, 9], [13, 5], [21, 9]].map(([x = 0, y = 0], i) => (
                <g key={i}>
                  <rect x={x} y={y} width="8" height="8" fill="#d3a856" />
                  <rect x={x} y={y} width="8" height="2" fill="#e8c67e" />
                  <rect x={x} y={y + 6} width="8" height="2" fill="#a97e38" />
                  <rect x={x + 2} y={y + 3} width="2" height="2" fill="#8a6528" />
                </g>
              ))}
              <rect x="10" y="4" width="3" height="3" fill="#5f7263" />
              <rect x="19" y="3" width="3" height="3" fill="#6d8574" />
            </>
          )}
          {id === "oyster-omelet" && (
            <>
              <rect x="9" y="6" width="14" height="3" fill="#eed08a" />
              <rect x="5" y="9" width="22" height="6" fill="#e3b45c" />
              <rect x="5" y="13" width="22" height="2" fill="#c08e3c" />
              {[[9, 10], [15, 11], [21, 10]].map(([x = 0, y = 0], i) => (
                <rect key={i} x={x} y={y} width="4" height="3" fill="#9a743c" />
              ))}
              <rect x="12" y="5" width="3" height="2" fill="#5f7263" />
              <rect x="19" y="5" width="3" height="2" fill="#6d8574" />
            </>
          )}
          {id === "mango-ice" && (
            <>
              <rect x="12" y="1" width="8" height="3" fill="#faf3e4" />
              <rect x="8" y="4" width="16" height="4" fill="#faf3e4" />
              <rect x="5" y="8" width="22" height="6" fill="#f0dcba" />
              <rect x="5" y="12" width="22" height="2" fill="#ddc49a" />
              {[[8, 6], [14, 3], [21, 7], [11, 10], [18, 10]].map(([x = 0, y = 0], i) => (
                <rect key={i} x={x} y={y} width="4" height="4" fill="#dda050" />
              ))}
              <rect x="15" y="0" width="2" height="2" fill="#5f7263" />
            </>
          )}
          <rect x="2" y="16" width="28" height="3" fill="#dde3ea" />
          <rect x="2" y="18" width="28" height="1" fill="#aeb9c6" />
          <rect x="4" y="19" width="24" height="6" fill="#7d8ea3" />
          <rect x="4" y="19" width="4" height="6" fill="#93a5ba" />
          <rect x="8" y="25" width="16" height="4" fill="#5c6c80" />
          <rect x="2" y="16" width="2" height="3" fill={outline} />
          <rect x="28" y="16" width="2" height="3" fill={outline} />
          <rect x="4" y="19" width="2" height="6" fill={outline} />
          <rect x="26" y="19" width="2" height="6" fill={outline} />
          <rect x="8" y="27" width="16" height="2" fill={outline} />
        </svg>
      );
    case "sausage-rice":
      return (
        <svg {...common}>
          <rect x="17" y="15" width="2" height="17" fill="#b08e62" />
          <rect x="12" y="1" width="8" height="13" fill="#a8553f" />
          <rect x="12" y="1" width="2" height="13" fill="#c47a5c" />
          <rect x="18" y="1" width="2" height="13" fill="#8a3f2c" />
          {[4, 8, 11].map((y) => <rect key={y} x="13" y={y} width="6" height="1" fill="#7c3626" />)}
          <rect x="9" y="14" width="11" height="11" fill="#eee0c4" />
          <rect x="9" y="14" width="2" height="11" fill={outline} />
          <rect x="18" y="14" width="2" height="11" fill={outline} />
          <rect x="9" y="23" width="11" height="2" fill={outline} />
          <rect x="9" y="14" width="11" height="2" fill="#d3bc94" />
          <rect x="9" y="23" width="11" height="2" fill="#c4a878" />
          {[[11, 18], [15, 20], [12, 21]].map(([x = 0, y = 0], i) => (
            <rect key={i} x={x} y={y} width="2" height="2" fill="#b08e62" />
          ))}
        </svg>
      );
    case "pepper-bun":
      return (
        <svg {...common}>
          <rect x="10" y="5" width="12" height="3" fill="#e3b57e" />
          <rect x="6" y="8" width="20" height="7" fill="#d09c5c" />
          <rect x="4" y="15" width="24" height="8" fill="#b98344" />
          <rect x="6" y="23" width="20" height="4" fill="#93682f" />
          <rect x="6" y="8" width="5" height="12" fill="rgba(255,240,210,.35)" />
          {[[10, 9], [16, 7], [22, 11], [13, 14], [20, 16], [9, 18]].map(([x = 0, y = 0], i) => (
            <rect key={i} x={x} y={y} width="2" height="1" fill="#faf0dc" />
          ))}
          <rect x="4" y="15" width="2" height="8" fill={outline} />
          <rect x="26" y="15" width="2" height="8" fill={outline} />
          <rect x="6" y="25" width="20" height="2" fill={outline} />
        </svg>
      );
    case "chicken-cutlet":
      return (
        <svg {...common}>
          <rect x="10" y="3" width="12" height="4" fill="#c98a42" />
          <rect x="6" y="7" width="20" height="8" fill="#c98a42" />
          <rect x="8" y="7" width="7" height="4" fill="#dda05c" />
          {[[11, 5], [17, 9], [22, 6], [13, 12], [20, 12]].map(([x = 0, y = 0], i) => (
            <rect key={i} x={x} y={y} width="2" height="2" fill="#9a6528" />
          ))}
          <rect x="8" y="15" width="16" height="15" fill="#faf0dc" />
          <rect x="8" y="15" width="16" height="2" fill="#d3bc94" />
          <rect x="8" y="15" width="3" height="15" fill="#fffaf0" />
          <rect x="21" y="15" width="3" height="15" fill="#e8d8b8" />
          <rect x="8" y="15" width="2" height="15" fill={outline} />
          <rect x="22" y="15" width="2" height="15" fill={outline} />
          <rect x="8" y="28" width="16" height="2" fill={outline} />
          <rect x="12" y="20" width="8" height="5" fill="#b06a74" />
        </svg>
      );
    case "scallion-pancake":
      return (
        <svg {...common}>
          <rect x="6" y="8" width="20" height="5" fill="#e8c67e" />
          <rect x="4" y="13" width="24" height="6" fill="#d3a856" />
          <rect x="6" y="19" width="20" height="4" fill="#b98344" />
          <rect x="10" y="4" width="12" height="5" fill="#f4e3b0" />
          <rect x="13" y="5" width="6" height="3" fill="#dda050" />
          {[[8, 11], [15, 15], [22, 10], [11, 17], [20, 16]].map(([x = 0, y = 0], i) => (
            <rect key={i} x={x} y={y} width="3" height="2" fill="#5f7263" />
          ))}
          <rect x="4" y="13" width="2" height="6" fill={outline} />
          <rect x="26" y="13" width="2" height="6" fill={outline} />
          <rect x="6" y="21" width="20" height="2" fill={outline} />
          <rect x="8" y="24" width="16" height="5" fill="#faf0dc" />
          <rect x="8" y="24" width="16" height="2" fill="#d3bc94" />
        </svg>
      );
    case "grilled-corn":
      return (
        <svg {...common}>
          <rect x="14" y="24" width="4" height="8" fill="#b08e62" />
          <rect x="10" y="2" width="12" height="22" fill="#e8c04a" />
          <rect x="10" y="2" width="4" height="22" fill="#f4d67a" />
          <rect x="18" y="2" width="4" height="22" fill="#c99a34" />
          {[6, 11, 16, 21].map((y) => <rect key={y} x="10" y={y} width="12" height="1" fill="#b9832c" />)}
          {[[12, 4], [17, 9], [13, 14], [18, 19]].map(([x = 0, y = 0], i) => (
            <rect key={i} x={x} y={y} width="3" height="2" fill="#8a5a28" />
          ))}
          <rect x="6" y="18" width="4" height="10" fill="#6d8574" />
          <rect x="22" y="18" width="4" height="10" fill="#5f7263" />
          <rect x="10" y="2" width="2" height="22" fill={outline} />
          <rect x="20" y="2" width="2" height="22" fill={outline} />
        </svg>
      );
    case "spicy-duck-blood":
      return (
        <svg {...common}>
          <rect x="8" y="8" width="16" height="4" fill="#a83c34" />
          <rect x="6" y="12" width="20" height="5" fill="#8c2f28" />
          {[[9, 9], [15, 13], [21, 9]].map(([x = 0, y = 0], i) => (
            <rect key={i} x={x} y={y} width="5" height="4" fill="#5c2e2a" />
          ))}
          <rect x="12" y="5" width="3" height="3" fill="#c94a3c" />
          <rect x="19" y="4" width="3" height="3" fill="#5f7263" />
          <rect x="2" y="17" width="28" height="3" fill="#dde3ea" />
          <rect x="4" y="20" width="24" height="6" fill="#7d8ea3" />
          <rect x="4" y="20" width="4" height="6" fill="#93a5ba" />
          <rect x="8" y="26" width="16" height="4" fill="#5c6c80" />
          <rect x="2" y="17" width="2" height="3" fill={outline} />
          <rect x="28" y="17" width="2" height="3" fill={outline} />
          <rect x="4" y="20" width="2" height="6" fill={outline} />
          <rect x="26" y="20" width="2" height="6" fill={outline} />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          {[[7, 7], [13, 3], [20, 7]].map(([x = 0, y = 0], i) => (
            <g key={i}>
              <rect x={x} y={y} width="8" height="8" fill={id === "sweet-potato" ? "#dda050" : "#b57a3e"} />
              <rect x={x} y={y} width="8" height="2" fill={id === "sweet-potato" ? "#eec07a" : "#cf9a58"} />
              <rect x={x} y={y + 6} width="8" height="2" fill={id === "sweet-potato" ? "#b57e34" : "#8a5a28"} />
            </g>
          ))}
          <rect x="12" y="1" width="8" height="3" fill="#5f7263" />
          <rect x="14" y="0" width="4" height="2" fill="#6d8574" />
          <rect x="8" y="14" width="16" height="16" fill="#faf0dc" />
          <rect x="8" y="14" width="16" height="2" fill="#d3bc94" />
          <rect x="8" y="14" width="3" height="16" fill="#fffaf0" />
          <rect x="21" y="14" width="3" height="16" fill="#e8d8b8" />
          <rect x="8" y="14" width="2" height="16" fill={outline} />
          <rect x="22" y="14" width="2" height="16" fill={outline} />
          <rect x="8" y="28" width="16" height="2" fill={outline} />
          <rect x="12" y="19" width="8" height="6" fill="#b06a74" />
          <rect x="14" y="21" width="4" height="2" fill="#faf0dc" />
        </svg>
      );
  }
}

// ------------------------------------------------------------------ figure
// 完整幀圖換幀 + 平移起伏。永不旋轉、永不切層、永不壓扁。

export interface FigureProps {
  lookId: string;
  /** walk / jog / eatWalk / idle / wait / order / collect / chat / eat /
   *  impatient / angry / delighted / sad / phone / look / wave /
   *  chop / pan / pack / cashier / serve / staff-idle */
  action: string;
  /** walk-cycle phase in radians, advanced by distance travelled */
  phase?: number;
  /** seconds clock for standing actions */
  clock?: number;
  /** per-person phase offset so a crowd never moves in unison */
  seed?: number;
  /** facing = movement direction while walking; snap flip, no squash */
  facing?: 1 | -1;
  mood?: string;
  foodDishId?: string | null;
  foodSecondId?: string | null;
  /** back-lane passersby: same size, slightly muted for depth */
  dim?: boolean;
  /** 走路上下起伏倍率（裙裝/斗篷腿被遮住時加大，補步伐感） */
  bobScale?: number;
  style?: CSSProperties;
}

// 2027-01-02 使用者：取消裝置「減少動態」例外——新客人登場一律
// 拉鏡 2.4 秒，遊戲動畫照常，不再讀 prefers-reduced-motion。
const REDUCED_MOTION = false;

const WALK_FRAMES: FrameName[] = ["walk1", "walk2", "walk3", "walk4"];

/** 客人動作 → 幀圖與起伏（DOM 人物與 HD-2D 立牌共用同一套判定）。
 *  bobY/jitterX 是原 DOM 像素單位（人物高約 110px 時的位移）。 */
export function customerFrame(props: {
  lookId: string; action: string; phase?: number; clock?: number;
  seed?: number; bobScale?: number;
}): { src: SpriteRef; nextSrc: SpriteRef; blend: number; bobY: number; jitterX: number; walking: boolean } {
  const set = FRAMES[props.lookId] ?? FRAMES.c1!;
  const action = props.action;
  const t = REDUCED_MOTION ? 0.8 : (props.clock ?? 0) + (props.seed ?? 0);
  const phase = REDUCED_MOTION ? 0 : (props.phase ?? 0);

  let frame: FrameName = "idle";
  let nextFrame: FrameName = "idle";
  let blend = 0;
  // 幀間交叉淡化：只在段落最後 18% 過渡，淡化窗太長會雙頭殘影、
  // 看起來頭忽大忽小；短窗保留順暢又不疊影
  const fade = (frac: number) => {
    const x = Math.min(1, Math.max(0, (frac - 0.82) / 0.18));
    return x * x * (3 - 2 * x);
  };
  let bobY = 0;
  let jitterX = 0;
  const walking = action === "walk" || action === "jog" || action === "eatWalk";
  if (walking && !REDUCED_MOTION) {
    // 側面走路幀依移動距離換幀，腳步與位移同步，不滑步
    const seg = phase / (Math.PI / 2);
    const idx = ((Math.floor(seg) % 4) + 4) % 4;
    frame = WALK_FRAMES[idx] ?? "walk1";
    nextFrame = WALK_FRAMES[(idx + 1) % 4] ?? "walk1";
    blend = fade(seg - Math.floor(seg));
    bobY = -Math.abs(Math.sin(phase)) * (action === "jog" ? 1.9 : 1.35) * (props.bobScale ?? 1);
  } else if (!REDUCED_MOTION) {
    switch (action) {
      case "order":
      case "look":
      case "cashier":
      case "serve":
        frame = "order";
        bobY = Math.sin(3 * t) * 0.7;
        break;
      case "wave":
        frame = Math.floor(t / 0.34) % 2 === 0 ? "order" : "chat";
        nextFrame = frame === "order" ? "chat" : "order";
        blend = fade((t / 0.34) % 1);
        bobY = -Math.abs(Math.sin(4.6 * t)) * 1.2;
        break;
      case "collect":
      case "pack":
        frame = "collect";
        bobY = Math.sin(3.4 * t) * 0.7;
        break;
      case "chop":
      case "pan":
        // 店員處理食材：雙手在身前忙碌（點餐/取餐幀交替）
        frame = Math.floor(t / 0.3) % 2 === 0 ? "order" : "collect";
        nextFrame = frame === "order" ? "collect" : "order";
        blend = fade((t / 0.3) % 1);
        bobY = Math.sin(6 * t) * 0.6;
        break;
      case "chat":
      case "delighted":
        frame = Math.floor(t / 0.48) % 2 === 0 ? "chat" : "idle";
        nextFrame = frame === "chat" ? "idle" : "chat";
        blend = fade((t / 0.48) % 1);
        bobY = -Math.abs(Math.sin(3.3 * t)) * 0.9;
        break;
      case "eat":
        frame = "eat";
        bobY = Math.sin(3.8 * t) * 0.8;
        break;
      case "impatient":
        frame = "impatient";
        jitterX = Math.sin(6 * t) * 0.5;
        break;
      case "angry":
        // 表情靠抱胸幀＋明顯抖動，不掛心情圖示
        frame = "impatient";
        jitterX = Math.sin(9 * t) * 0.9;
        bobY = Math.abs(Math.sin(9 * t)) * 0.5;
        break;
      case "sad":
        // 難過：垂頭下沉、呼吸變慢
        frame = "idle";
        bobY = 1.6 + Math.sin(1.1 * t) * 0.35;
        break;
      default: // idle / wait / phone / staff-idle：呼吸起伏
        frame = "idle";
        bobY = Math.sin(1.7 * t) * 0.6;
        break;
    }
  }

  return { src: set[frame], nextSrc: set[nextFrame], blend, bobY, jitterX, walking };
}

export function CharacterFigure(props: FigureProps) {
  const phase = REDUCED_MOTION ? 0 : (props.phase ?? 0);
  const { src: frameSrc, nextSrc, blend, bobY, jitterX, walking } = customerFrame(props);
  const flip = (props.facing ?? 1) < 0 ? -1 : 1;
  // 情緒不掛圖示：表情幀與肢體（抱胸抖動/垂頭/蹦跳）就是表達。
  void props.mood;
  // 邊走邊吃：走路幀 + 手邊餐點圖示（站著吃用專屬 eat 幀，不疊圖）
  const showFood = props.foodDishId && walking;

  return (
    <div
      aria-hidden="true"
      className="relative inline-block select-none"
      style={{ aspectRatio: "300 / 384", ...props.style, transform: `scaleX(${flip})` }}
    >
      <div className="absolute bottom-[0.5%] left-1/2 h-[3.2%] w-[56%] -translate-x-1/2 rounded-full bg-[rgba(18,14,28,.42)]" />
      <SpriteImg
        sprite={frameSrc}
        className="absolute inset-0 h-full w-full"
        style={{
          // 人物幀已統一像素化：最近鄰放大保持像素格銳利，與 3D 立牌一致；
          // 不掛 drop-shadow，避免每幀重繪掉幀。影子由腳下橢圓負責。
                    transform: `translate3d(${jitterX.toFixed(2)}px, ${bobY.toFixed(2)}px, 0)`,
          filter: props.dim ? "brightness(.93) saturate(.9)" : undefined,
        }}
      />
      {blend > 0.01 && (
        <SpriteImg
          sprite={nextSrc}
          className="absolute inset-0 h-full w-full"
          style={{
            transform: `translate3d(${jitterX.toFixed(2)}px, ${bobY.toFixed(2)}px, 0)`,
            opacity: blend,
            filter: props.dim ? "brightness(.93) saturate(.9)" : undefined,
          }}
        />
      )}
      {showFood && (
        <div
          className="absolute"
          style={{
            // 貼著垂放的手邊（身體右側約 58% 處），跟著步伐輕晃，
            // 翻面時鏡像到另一隻手，不會漂浮在圖片邊緣。
            left: "55%", top: "47%",
            transform: `translateY(${(Math.sin(phase) * 1.6).toFixed(1)}px) rotate(4deg)`,
          }}
        >
          <div
            className="relative flex items-center justify-center"
            style={{
              width: 30, height: 34,
              background: "linear-gradient(180deg,#fdf6e3 0 22%,#f3e3c2 22% 100%)",
              border: "2px solid rgba(90,64,40,.55)",
              borderRadius: "3px 3px 6px 6px",
              boxShadow: "0 2px 4px rgba(18,14,28,.35)",
            }}
          >
            <span className="absolute left-1/2 top-[3px] h-[5px] w-[16px] -translate-x-1/2 rounded-full border-2 border-b-0 border-[rgba(90,64,40,.5)]" aria-hidden="true" />
            <DishIcon id={props.foodDishId!} size={24} />
            {props.foodSecondId && (
              <div className="absolute -right-2.5 -top-2.5">
                <DishIcon id={props.foodSecondId} size={16} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ staff
// 員工專屬圖（2026-12-28）：老闆 + 24 位抽卡員工，每人 8 張專屬幀
//（待命／點餐忙碌×2／製作忙碌×2／給餐忙碌×2／招呼），不再借用客人造型。
// 有訂單時依崗位切換忙碌幀（汗珠＋動作線），沒單時待命或招呼。
// 素材管線：sprite-src/staff_pipeline.py，原圖在 sprite-src/staff-v1/。



export type StaffFrameName =
  | "idle" | "cashier1" | "cashier2" | "cook1" | "cook2"
  | "serve1" | "serve2" | "cheer";

export const STAFF_FRAMES: Record<string, Record<StaffFrameName, SpriteRef>> =
  Object.fromEntries(
    STAFF_ORDER.map((id) => [
      id,
      Object.fromEntries(STAFF_FRAME_ORDER.map((f) => [f, staffFrameRef(id, f)])),
    ]),
  ) as Record<string, Record<StaffFrameName, SpriteRef>>;


/** 員工卡面大圖（待命幀） */
export function staffIdleSrc(id: string): SpriteRef {
  return (STAFF_FRAMES[id] ?? STAFF_FRAMES.owner!).idle;
}

/** 某位員工的整套幀圖（idle 在最前面，供 3D 舞台預熱/頂替用）。
 *  快取陣列：舞台每幀每位員工呼叫一次，不重複配置。 */
const staffSrcsCache = new Map<string, SpriteRef[]>();
export function staffFrameRefs(id: string): SpriteRef[] {
  let hit = staffSrcsCache.get(id);
  if (!hit) {
    const f = STAFF_FRAMES[id] ?? STAFF_FRAMES.owner!;
    hit = [f.idle, ...Object.values(f).filter((r) => r.key !== f.idle.key)];
    staffSrcsCache.set(id, hit);
  }
  return hit;
}

export interface StaffFigureProps {
  staffId: string;
  /** cashier 點餐 / cook 製作 / server 給餐 */
  role: "cashier" | "cook" | "server";
  /** 有訂單在處理時 true：切換該崗位的忙碌幀快速交替 */
  busy: boolean;
  /** 叫賣/招呼中：用招呼幀 */
  cheering?: boolean;
  clock?: number;
  seed?: number;
  style?: CSSProperties;
}

/** 員工動作 → 幀圖與起伏（DOM 與 HD-2D 立牌共用）。 */
export function staffFrame(props: {
  staffId: string; role: "cashier" | "cook" | "server"; busy: boolean;
  cheering?: boolean; moving?: boolean; clock?: number; seed?: number;
}): { src: SpriteRef; nextSrc: SpriteRef; blend: number; bobY: number; jitterX: number } {
  const set = STAFF_FRAMES[props.staffId] ?? STAFF_FRAMES.owner!;
  const t = REDUCED_MOTION ? 0.8 : (props.clock ?? 0) + (props.seed ?? 0);
  let frame: StaffFrameName = "idle";
  let nextFrame: StaffFrameName = "idle";
  let blend = 0;
  let bobY = Math.sin(1.7 * t) * 0.6;
  let jitterX = 0;
  if (props.moving && !REDUCED_MOTION) {
    // 移動中手自然下垂（idle 幀＋走路起伏），不邊走邊舉手忙碌/歡呼
    frame = "idle";
    bobY = -Math.abs(Math.sin(7 * t)) * 1.1;
  } else if (props.cheering && !REDUCED_MOTION) {
    frame = "cheer";
    bobY = -Math.abs(Math.sin(5 * t)) * 1.6;
  } else if (props.busy && !REDUCED_MOTION) {
    // 忙碌：該崗位兩張忙碌幀快速交替 + 小幅抖動，看起來手忙腳亂
    const alt = Math.floor(t / 0.3) % 2 === 0;
    frame = props.role === "cashier" ? (alt ? "cashier1" : "cashier2")
      : props.role === "server" ? (alt ? "serve1" : "serve2")
      : (alt ? "cook1" : "cook2");
    nextFrame = props.role === "cashier" ? (alt ? "cashier2" : "cashier1")
      : props.role === "server" ? (alt ? "serve2" : "serve1")
      : (alt ? "cook2" : "cook1");
    const fx = Math.min(1, Math.max(0, (((t / 0.3) % 1) - 0.82) / 0.18));
    blend = fx * fx * (3 - 2 * fx);
    bobY = Math.sin(5 * t) * 0.8;
    jitterX = Math.sin(6 * t) * 0.4;
  } else if (!REDUCED_MOTION && props.role !== "cook"
    && Math.floor(t / 2.6) % 3 === 0) {
    // 前台沒單時偶爾揮手招呼路人（買氣）
    frame = "cheer";
    bobY = -Math.abs(Math.sin(4.6 * t)) * 1.2;
  }
  return { src: set[frame], nextSrc: set[nextFrame], blend, bobY, jitterX };
}

export function StaffFigure(props: StaffFigureProps) {
  const { src: frameSrc, nextSrc, blend, bobY, jitterX } = staffFrame(props);
  return (
    <div
      aria-hidden="true"
      className="relative inline-block select-none"
      style={{ aspectRatio: "360 / 288", ...props.style }}
    >
      <SpriteImg
        sprite={frameSrc}
        className="absolute inset-0 h-full w-full"
        style={{
                    transform: `translate3d(${jitterX.toFixed(2)}px, ${bobY.toFixed(2)}px, 0)`,
        }}
      />
      {blend > 0.01 && (
        <SpriteImg
          sprite={nextSrc}
          className="absolute inset-0 h-full w-full"
          style={{
            transform: `translate3d(${jitterX.toFixed(2)}px, ${bobY.toFixed(2)}px, 0)`,
            opacity: blend,
          }}
        />
      )}
    </div>
  );
}
