// HD-2D 渲染引擎（Three.js / WebGL）
//
// 夜市攤位變成一座立體微縮模型：3D 攤位結構（櫃檯/遮雨棚/招牌/
// 展示櫃/燈串/座位/打卡牆）+ 像素人物立牌（沿用現有 49 位客人與
// 25 位員工的完整幀圖）+ 真實燈光（攤位暖光/月光/霓虹）+ 後製
// （Bloom 燈光暈染、傾斜移軸景深模糊、暗角調色）+ 濕地面倒影。
//
// 手機效能優先：三段畫質（高/中/低）依裝置自動選，幀時間持續過高
// 自動降級（降 DPR → 關後製 → 關倒影）；但 DPR 下限守住 1.75——
// 手機原生 DPR 3，壓到 1~1.5 人物會糊成一片（2026-12-28 使用者
// 回報「很順但人物畫質很差」，根源就是舊分級把手機壓太低）。
// WebGL 不可用時通知上層
// context 遺失時 preventDefault 讓瀏覽器還原。

import { useEffect, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import {
  customerFrame, staffFrame, EMOTES, lookFrameRefs, staffFrameRefs, LOOK_SETS,
  type SpriteRef,
} from "../Character";
import { countyBackground } from "../countyBackgrounds";
import stallBack from "../assets/scene/stall-back.webp";
import counterFront from "../assets/scene/counter-front.webp";
import {
  FRONT_TABLES, FRONT_THEME_ART, PERSON_H_WORLD, STALL_CX, STAFF_Z, STALL_BACK_Z,
  stallSize, worldX, worldZ,
  type HdFrame, type ProjectionRef, type QualityMode,
} from "./types";

export type { QualityMode };

// 2027-01-02 使用者：取消裝置「減少動態」例外——新客人登場一律
// 拉鏡 2.4 秒，遊戲動畫照常，不再讀 prefers-reduced-motion。
const REDUCED_MOTION = false;

const DISH_COLORS: Record<string, string> = {
  "salted-chicken": "#d9a05a", "winter-melon": "#cfe3b8",
  "sweet-potato": "#e8b84b", "bubble-tea": "#c89b6a",
  "stinky-tofu": "#b8a888", "sausage-rice": "#c97a5a",
  "chicken-cutlet": "#e0aa4e", "oyster-omelet": "#d8c078",
  "pepper-bun": "#c89858", "mango-ice": "#f2c14e",
  "scallion-pancake": "#d8b878", "grilled-corn": "#f0c832",
  "spicy-duck-blood": "#a83a32",
  "lienchiang-laojiu-noodles": "#c98a4e",
  "lienchiang-mussels": "#3a4a5c",
  "lienchiang-jiguang-bun": "#d9a05a",
  "penghu-cactus-ice": "#d96a8a",
  "penghu-cuttlefish-balls": "#e8ddc8",
  "penghu-brown-sugar-cake": "#8c5a34",
  "kinmen-gongtang": "#e3c98f",
  "kinmen-kaoliang-sausage": "#a8483e",
  "kinmen-oyster-noodles": "#b8a888",
  "taitung-custard-apple-ice": "#a8c686",
  "taitung-rice-noodles": "#e8e2d4",
  "taitung-fried-mahi": "#d9a05a",
  "hualien-bianshi": "#e8ddc8",
  "hualien-bomb-scallion-pancake": "#e3b45c",
  "hualien-mochi": "#f4ecdc",
  "nantou-nantou-noodles": "#d9a05a",
  "nantou-shaoxing-sausage": "#9c4a3a",
  "nantou-passionfruit-ice": "#e8a13a",
  "miaoli-hakka-bantiao": "#f0e6d2",
  "miaoli-hakka-stirfry": "#a8762c",
  "miaoli-strawberry-daifuku": "#e58aa5",
  "yunlin-duck-soup": "#c98a4e",
  "yunlin-douliu-bawan": "#e8ddc8",
  "yunlin-peanut-ice": "#e3c98f",
  "yilan-scallion-pancake-yilan": "#e3b45c",
  "yilan-ox-tongue-biscuit": "#e8c98a",
  "yilan-duck-shang": "#8c4a3a",
  "keelung-dingbian": "#e8e2d4",
  "keelung-nutrition-sandwich": "#d9a05a",
  "keelung-bubble-ice": "#e3c98f",
  "chiayi-county-oyster-omelet-chiayi": "#e3b45c",
  "chiayi-county-fresh-oysters": "#b8c4c8",
  "chiayi-county-aiyu": "#e8d88a",
  "hsinchu-county-leicha": "#7a9a5c",
  "hsinchu-county-beipu-bantiao": "#f0e6d2",
  "hsinchu-county-persimmon-cake": "#d97a3a",
  "changhua-changhua-bawan": "#e8ddc8",
  "changhua-braised-pork-rice": "#a8762c",
  "changhua-lukang-biscuit": "#e8c98a",
  "pingtung-bluefin-sashimi": "#c65a6a",
  "pingtung-wanluan-pork": "#8c4a34",
  "pingtung-mung-bean-suan": "#c8d88a",
  "chiayi-city-turkey-rice": "#e8ddc8",
  "chiayi-city-fish-head-soup": "#c98a4e",
  "chiayi-city-douhua": "#f4ecdc",
  "hsinchu-city-rice-noodle-meatballs": "#e8e2d4",
  "hsinchu-city-temple-bawan": "#d98a6a",
  "hsinchu-city-shuirun-biscuit": "#d9b88a",
  "taoyuan-peach-ice": "#f0b8c8",
  "taoyuan-mixian": "#e8ddc8",
  "taoyuan-daxi-tofu": "#8c5a34",
  "newtaipei-shenkeng-tofu": "#d3a856",
  "newtaipei-jiufen-taro": "#b89ac8",
  "newtaipei-tamsui-agei": "#d9a05a",
  "tainan-beef-soup": "#c65a4e",
  "tainan-coffin-bread": "#d9a05a",
  "tainan-shrimp-roll": "#e8a13a",
  "kaohsiung-duck-rice": "#e8ddc8",
  "kaohsiung-papaya-milk": "#f0a86a",
  "kaohsiung-grilled-squid-kaohsiung": "#e8c8b8",
  "taichung-sausage-rice-fengjia": "#a8553f",
  "taichung-bubble-tea-fengjia": "#ddb08a",
  "taichung-sun-cake": "#e8c98a",
  "taipei-shilin-sausage": "#a8483e",
  "taipei-big-small-cake": "#e3c98f",
  "taipei-herbal-ribs": "#8c5a34",
};
const BULB_COLORS = ["#ffd98a", "#ffb3c6", "#a8d8b9", "#ffe9a8", "#ffc98a"];
const SEAT_SPOTS = [{ x: 12, y: 93 }, { x: 26, y: 94 }, { x: 40, y: 93 }];

// ------------------------------------------------------------ textures
const texCache = new Map<string, THREE.Texture>();
// 異向性依裝置上限（進入時由 renderer 寫入，最高 8）：斜視地面/招牌不糊，
// 弱裝置自動收斂。人物 atlas 維持 1（格間取樣安全）。
let maxAnisotropy = 4;
const loader = new THREE.TextureLoader();
function imageTex(src: string, variant = ""): THREE.Texture {
  const key = src + "|" + variant;
  let t = texCache.get(key);
  if (t) {
    // LRU：最近用到的排到最後，淘汰時先丟最久沒用的
    texCache.delete(key);
    texCache.set(key, t);
    return t;
  }
  let resolveReady: () => void = () => {};
  const readyPromise = new Promise<void>((r) => { resolveReady = r; });
  const loadWithRetry = (attempt: number): THREE.Texture => {
    const tex = loader.load(
    attempt === 0 ? src : `${src}${src.includes("?") ? "&" : "?"}r=${attempt}`,
    (tex) => {
    // 解碼完成才標記就緒：圖片 complete 但未解碼時就換上貼圖，
    // GPU 上傳到的是空白/透明圖，alphaTest 會把整個人丟棄，
    // 走路幀逐張首次載入時就變成人物一下有一下沒有
    // （2026-12-29 使用者回報開場人物閃爍消失）。
    // 載入完成即就緒：舊版等 img.decode() 才標記，698 張幀圖
    // 同時 decode 在部分瀏覽器會排隊卡住，人物身體永遠隱形
    // 只剩泡泡（2026-12-29 使用者截圖：排隊客人與老闆全不見）。
    // texImage2D 上傳時瀏覽器會自行解碼，不會上傳空白圖。
    tex.userData.ready = true;
    tex.needsUpdate = true;
    resolveReady();
    },
    undefined,
    () => {
      // 載入失敗（部署換版後舊雜湊 404 等）重試兩次，仍失敗就
      // 標記就緒讓備用幀邏輯接手，人物不整體消失。
      if (attempt < 2) {
        const retry = loadWithRetry(attempt + 1);
        texCache.set(key, retry);
      } else {
        const cur = texCache.get(key);
        if (cur) cur.userData.ready = true;
        resolveReady();
      }
    },
    );
    tex.userData.readyPromise = readyPromise;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    // NPOT 幀圖（225x288/270x288）+ mipmap 在部分桌面 GPU/驅動會變
    // incomplete texture 整張透明＝人物消失（手機正常、電腦看不到）。
    // 改無 mipmap 線性取樣，任何裝置都完整顯示。
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  };
  t = loadWithRetry(0);
  texCache.set(key, t);
  // imageTex 現在只用於表情/粒子小圖（人物幀圖走 atlas，見下），
  // 快取上限守住即可；canvas 貼圖（招牌/地面等）不淘汰。
  if (texCache.size > 160) {
    for (const [k, v] of texCache) {
      if (texCache.size <= 128) break;
      if (k.startsWith("canvas|")) continue;
      texCache.delete(k);
      v.dispose();
    }
  }
  return t;
}

// 員工立牌專用：Canvas 貼圖。客人立牌正常、員工立牌在桌面消失
// （2026-12-29 多次回報），差異只剩員工貼圖上傳路徑——WebP 圖
// onLoad 後未解碼就 texImage2D，在部分桌面 Chrome 上傳到透明圖，
// alphaTest 把整個人丟棄。改用 2D canvas drawImage 強制解碼後
// 再上傳，保證貼圖有像素；載入完成前先透明、好了自動出現。
// 場景圖（櫃檯/背牆/街道）同走 Canvas 強制解碼：imageTex 在部分
// 桌面上傳黑圖＝櫃檯前一大塊純黑（2026-12-29 使用者截圖紅圈）。
const sceneCanvasTexCache = new Map<string, THREE.Texture>();
function sceneCanvasTex(src: string): THREE.Texture {
  let t = sceneCanvasTexCache.get(src);
  if (t) return t;
  // raw DataTexture 上傳（與人物 atlas 同路徑）：CanvasTexture 在部分
  // 裝置載入完成後 needsUpdate 沒真的換掉佔位圖，背景街道整片停在
  // 棕色佔位色（2026-12-30 使用者截圖＋probe 複現）。像素先經 CPU
  // canvas 解碼讀回，再以 ArrayBufferView 上傳，任何 GPU 都完整。
  const placeholder = new Uint8Array(4 * 4 * 4);
  for (let i = 0; i < 16; i++) {
    placeholder.set([107, 74, 48, 255], i * 4);
  }
  t = new THREE.DataTexture(placeholder, 4, 4, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAnisotropy;
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  let resolveReady: () => void = () => {};
  t.userData.readyPromise = new Promise<void>((r) => { resolveReady = r; });
  sceneCanvasTexCache.set(src, t);
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas");
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext("2d", { willReadFrequently: true });
    if (g && c.width > 0 && c.height > 0) {
      g.drawImage(img, 0, 0);
      const raw = g.getImageData(0, 0, c.width, c.height).data;
      // DataTexture 無 flipY（ArrayBufferView 不吃 UNPACK_FLIP_Y），
      // 手動上下翻列，對齊原本 CanvasTexture 的 UV 方向。
      const flipped = new Uint8Array(raw.length);
      const rowBytes = c.width * 4;
      for (let y = 0; y < c.height; y++) {
        flipped.set(
          raw.subarray(y * rowBytes, (y + 1) * rowBytes),
          (c.height - 1 - y) * rowBytes,
        );
      }
      t!.image = { data: flipped, width: c.width, height: c.height };
      // Three.js 以 texStorage2D 不可變配置：佔位圖 4x4 先配置後，
      // 大圖 texSubImage2D 會被 GL 拒絕、永遠停在佔位色。dispose
      // 釋放舊配置，下幀以真實尺寸重新配置上傳。
      t!.dispose();
      t!.needsUpdate = true;
    }
    t!.userData.ready = true;
    resolveReady();
  };
  img.onerror = () => {
    if (!img.dataset.retried) {
      img.dataset.retried = "1";
      img.src = `${src}${src.includes("?") ? "&" : "?"}r=1`;
    } else resolveReady();
  };
  img.src = src;
  return t;
}

// ------------------------------------------------------------ 人物幀圖 atlas
// 每位在場角色把整套幀圖拼成一張 atlas，換幀只改 UV；LRU 上限
// 20 張、淘汰時 dispose，不常駐全部 690 張幀圖。
//
// 桌面人物不可見（AMD Radeon 740M / ANGLE Direct3D11，手機/iPad
// 正常）：歷次診斷一致——atlasReady 21、loadedCells 200、failed 0、
// charVisible 16、staffVisible 5、drawCalls 407、contextLost 0、
// shaderErrors 0，像素與物件都在、每幀都有送繪，畫面就是沒有人；
// 同畫面攤位/招牌/玻璃/光暈都正常。已排除：貼圖未載入、context
// 遺失、shader 錯誤、物件未同步。剩下的是人物獨有的繪製組合與
// 其他正常物件不同：NoColorSpace raw 貼圖＋無 mipmap＋anisotropy 1
// ＋MeshBasicMaterial alphaTest＋transparent 卻 depthWrite＋材質
// 建立時無 map、之後才賦值（program 需重編）。
// 修法：人物整條改走與場景正常物件完全相同的標準路徑，不再自創
// 組合——atlas 與 canvasTex 一樣 SRGBColorSpace＋mipmap＋裝置
// anisotropy 的 raw DataTexture（CPU canvas 拼圖讀回像素上傳，
// 不走 TexImageSource 複製）；身體材質與玻璃一樣 transparent＋
// depthWrite:false、不用 alphaTest（alpha 直接混合）；材質建立
// 時就帶佔位 map，program 從一開始就是 USE_MAP，換 atlas 只換
// 貼圖物件不重編。診斷回報 atlas alpha 最大值與零 alpha 張數，
// 下次截圖可直接分辨像素問題還是繪製問題。
const frameImageCache = new Map<string, { img: HTMLImageElement; promise: Promise<HTMLImageElement> }>();

function loadFrameImage(src: string): Promise<HTMLImageElement> {
  const hit = frameImageCache.get(src);
  if (hit) return hit.promise;
  const img = new Image();
  let attempt = 0;
  const promise = new Promise<HTMLImageElement>((resolve) => {
    img.onload = () => resolve(img);
    img.onerror = () => {
      // 部署換版舊雜湊 404 等：cache-bust 重試一次，仍失敗就放行
      // （atlas 該格透明，不擋 loading、不讓整個人消失）。
      if (attempt === 0) {
        attempt = 1;
        img.src = `${src}${src.includes("?") ? "&" : "?"}r=1`;
      } else resolve(img);
    };
    img.src = src;
  });
  frameImageCache.set(src, { img, promise });
  return promise;
}

interface FrameAtlas {
  key: string;
  texture: THREE.DataTexture;
  canvas: HTMLCanvasElement;
  data: Uint8Array;
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  pad: number;
  indexBySrc: Map<string, number>;
  lastUsed: number;
  /** 診斷：抽樣到的不透明像素數（每 4 像素抽 1），>0 證明 alpha 在 */
  alphaSample: number;
  /** 診斷：抽樣到的有色像素數，alpha 全零時分辨 RGB 是否還在 */
  rgbSample: number;
  /** ImageDecoder 直接解碼寫入 data 的格數（繞過 canvas 讀回） */
  decoderCells: number;
  /** canvas 拼圖路徑的格數（無 ImageDecoder 或解碼失敗時） */
  canvasCells: number;
  /** canvas 讀回 alpha 全零、靠 RGB 重建 alpha 自癒過 */
  alphaHealed: boolean;
  loadedCells: number;
  failedCells: number;
  uploadQueued: boolean;
  /** 像素已複製進 data 並排定上傳；之前立牌不顯示（空貼圖會採樣成黑塊） */
  ready: boolean;
}

/** canvas 像素讀回並上下翻列寫入 DataTexture 的 raw RGBA 陣列。
 *  DataTexture 上傳不套用 flipY（那只對 TexImageSource 有效），
 *  所以翻列在 CPU 做，UV 維持原本 vTop=canvas 上緣的約定。
 *
 *  2026-12-30 擷取編號 ZNCYDM 實證（AMD Radeon 740M / Edge）：
 *  heartbeat 480 幀正常、人物 rig 全在、atlas 全 ready，但
 *  atlasAlphaMax=0、8 張 atlas alpha 取樣全零——該裝置 canvas
 *  drawImage＋getImageData 讀回時 alpha 通道整片遺失（RGB 還在，
 *  場景不透明材質不看 alpha 所以背景正常），人物貼圖上傳成
 *  全透明。這才是 PC 人物消失根因，與 GPU 上傳/遮擋/凍結無關。
 *  自癒：alpha 全零但 RGB 有值時，以 RGB>12 重建 alpha=255
 *  （canvas 預乘儲存下透明區 RGB 為 0，不會長出色暈矩形）。 */
function copyCanvasToData(
  canvas: HTMLCanvasElement, data: Uint8Array,
  opts: { mergeOnlyOpaque?: boolean; healAlphaIfZero?: boolean } = {},
): { alphaSample: number; rgbSample: number; healed: boolean } {
  const mergeOnlyOpaque = opts.mergeOnlyOpaque ?? false;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) return { alphaSample: 0, rgbSample: 0, healed: false };
  const w = canvas.width;
  const h = canvas.height;
  const src = g.getImageData(0, 0, w, h).data;
  let alphaSample = 0;
  let rgbSample = 0;
  for (let i = 0; i < src.length; i += 16) {
    if ((src[i + 3] ?? 0) > 8) alphaSample += 1;
    if (Math.max(src[i] ?? 0, src[i + 1] ?? 0, src[i + 2] ?? 0) > 12) rgbSample += 1;
  }
  const healAlpha = (opts.healAlphaIfZero ?? false)
    && alphaSample === 0 && rgbSample > 0;
  const rowBytes = w * 4;
  for (let y = 0; y < h; y++) {
    const sRow = (h - 1 - y) * rowBytes;
    const dRow = y * rowBytes;
    if (!mergeOnlyOpaque && !healAlpha) {
      data.set(src.subarray(sRow, sRow + rowBytes), dRow);
      continue;
    }
    for (let x = 0; x < w; x++) {
      const s = sRow + x * 4;
      const d = dRow + x * 4;
      const a = healAlpha
        ? (Math.max(src[s] ?? 0, src[s + 1] ?? 0, src[s + 2] ?? 0) > 12 ? 255 : 0)
        : (src[s + 3] ?? 0);
      if (mergeOnlyOpaque && a <= 8) continue;
      data[d] = src[s] ?? 0;
      data[d + 1] = src[s + 1] ?? 0;
      data[d + 2] = src[s + 2] ?? 0;
      data[d + 3] = a;
    }
  }
  return {
    alphaSample: healAlpha ? rgbSample : alphaSample,
    rgbSample,
    healed: healAlpha,
  };
}

/** ImageDecoder 直接解碼 webp 成 RGBA 像素寫入 atlas data，
 *  完全繞過 2D canvas（該 PC 的 alpha 遺失點）。Chromium 系
 *  （Chrome/Edge）支援；不支援或失敗回 false 走 canvas 路徑。 */
interface ImageDecoderLike {
  tracks: { ready: Promise<void> };
  decode: () => Promise<{ image: VideoFrameLike }>;
  close: () => void;
}
interface VideoFrameLike {
  displayWidth: number;
  displayHeight: number;
  allocationSize: (opts: { format: string }) => number;
  copyTo: (dest: Uint8Array, opts: { format: string }) => Promise<unknown>;
  close: () => void;
}
const imageDecoderCtor = (globalThis as {
  ImageDecoder?: new (init: { data: ArrayBuffer; type: string }) => ImageDecoderLike;
}).ImageDecoder;

/** 圖集解碼快取：一張圖集只解一次（12 張），逐格複製像素進
 *  各角色 atlas。解碼走 ImageDecoder 繞過 canvas 讀回 alpha
 *  遺失（ZNCYDM 實證）；失敗回 null 走 canvas 路徑。 */
const sheetPixelsCache = new Map<
  string, Promise<{ pixels: Uint8Array; w: number; h: number } | null>
>();
function decodeSheet(sheet: string) {
  let hit = sheetPixelsCache.get(sheet);
  if (!hit) {
    hit = (async () => {
      if (!imageDecoderCtor) return null;
      try {
        const resp = await fetch(sheet);
        if (!resp.ok) return null;
        const buf = await resp.arrayBuffer();
        const decoder = new imageDecoderCtor({ data: buf, type: "image/webp" });
        await decoder.tracks.ready;
        const { image } = await decoder.decode();
        const w = image.displayWidth;
        const h = image.displayHeight;
        if (!w || !h) { image.close(); decoder.close(); return null; }
        const pixels = new Uint8Array(image.allocationSize({ format: "RGBA" }));
        await image.copyTo(pixels, { format: "RGBA" });
        image.close();
        decoder.close();
        return { pixels, w, h };
      } catch {
        return null;
      }
    })();
    sheetPixelsCache.set(sheet, hit);
  }
  return hit;
}

async function decodeCellToAtlas(
  atlas: FrameAtlas, ref: SpriteRef, index: number, scale: number,
): Promise<boolean> {
  const sheet = await decodeSheet(ref.sheet);
  if (!sheet) return false;
  try {
    const { pixels, w: sheetW } = sheet;
    const sw = ref.w;
    const sh = ref.h;
    // 雙線性縮放寫入格子（預乘插值避免透明區色暈），上下翻列
    const atlasW = atlas.cols * (atlas.cellW + atlas.pad * 2);
    const atlasH = atlas.rows * (atlas.cellH + atlas.pad * 2);
    const drawW = Math.max(1, Math.round(sw * scale));
    const drawH = Math.max(1, Math.round(sh * scale));
    const col = index % atlas.cols;
    const row = Math.floor(index / atlas.cols);
    const x0 = col * (atlas.cellW + atlas.pad * 2) + atlas.pad
      + Math.round((atlas.cellW - drawW) / 2);
    const yTop = row * (atlas.cellH + atlas.pad * 2) + atlas.pad;
    for (let dy = 0; dy < drawH; dy++) {
      const sy = (dy + 0.5) / scale - 0.5;
      const y1 = Math.max(0, Math.min(sh - 1, Math.floor(sy)));
      const y2 = Math.min(sh - 1, y1 + 1);
      const fy = Math.max(0, Math.min(1, sy - y1));
      const dRow = (atlasH - 1 - (yTop + dy)) * atlasW;
      for (let dx = 0; dx < drawW; dx++) {
        const sx = (dx + 0.5) / scale - 0.5;
        const x1 = Math.max(0, Math.min(sw - 1, Math.floor(sx)));
        const x2 = Math.min(sw - 1, x1 + 1);
        const fx = Math.max(0, Math.min(1, sx - x1));
        let r = 0; let gch = 0; let b = 0; let a = 0;
        const corners: [number, number, number][] = [
          [x1, y1, (1 - fx) * (1 - fy)], [x2, y1, fx * (1 - fy)],
          [x1, y2, (1 - fx) * fy], [x2, y2, fx * fy],
        ];
        for (const [cx, cy, weight] of corners) {
          if (weight <= 0) continue;
          const px = ((ref.y + cy) * sheetW + ref.x + cx) * 4;
          const pa = (pixels[px + 3] ?? 0) / 255;
          r += (pixels[px] ?? 0) * pa * weight;
          gch += (pixels[px + 1] ?? 0) * pa * weight;
          b += (pixels[px + 2] ?? 0) * pa * weight;
          a += pa * weight;
        }
        const d = (dRow + x0 + dx) * 4;
        if (a > 0.003) {
          atlas.data[d] = Math.min(255, Math.round(r / a));
          atlas.data[d + 1] = Math.min(255, Math.round(gch / a));
          atlas.data[d + 2] = Math.min(255, Math.round(b / a));
          atlas.data[d + 3] = Math.round(a * 255);
        } else {
          atlas.data[d + 3] = 0;
        }
      }
    }
    return true;
  } catch {
    return false;
  }
}
function uploadAtlas(atlas: FrameAtlas) {
  if (atlas.canvasCells > 0) {
    // 有 canvas 格子才需要讀回；decoder 格子已直接寫進 data，
    // 混合時只合併 canvas 的不透明像素，不蓋掉 decoder 像素。
    const copied = copyCanvasToData(atlas.canvas, atlas.data, {
      mergeOnlyOpaque: atlas.decoderCells > 0,
      healAlphaIfZero: true,
    });
    if (copied.healed) atlas.alphaHealed = true;
    if (atlas.decoderCells === 0) {
      atlas.alphaSample = copied.alphaSample;
      atlas.rgbSample = copied.rgbSample;
    }
  }
  if (atlas.decoderCells > 0) {
    let alphaSample = 0;
    let rgbSample = 0;
    for (let i = 0; i < atlas.data.length; i += 16) {
      if ((atlas.data[i + 3] ?? 0) > 8) alphaSample += 1;
      if (Math.max(atlas.data[i] ?? 0, atlas.data[i + 1] ?? 0, atlas.data[i + 2] ?? 0) > 12) rgbSample += 1;
    }
    atlas.alphaSample = alphaSample;
    atlas.rgbSample = rgbSample;
  }
  atlas.ready = true;
  // 根治桌面人物消失（2026-12-30）：atlas 先以空圖配置、像素到達後
  // 只標 needsUpdate，Three.js 對已配置的 DataTexture 走
  // texSubImage2D 部分更新；該桌面 GPU（AMD/ANGLE D3D11）這條路徑
  // 遺失更新，貼圖永遠停在初始全透明、alphaTest 把整個人丟棄，
  // 畫質偵測再怎麼調都沒用（問題不在效能）。場景圖先前靠 dispose
  // 重配修好，人物 atlas 同理：每次像素更新先 dispose 釋放舊配置，
  // 下一幀以 texStorage2D 整張重新上傳，不走部分更新。
  atlas.texture.dispose();
  atlas.texture.needsUpdate = true;
}

/** 舞台註冊的重繪鉤子：atlas 像素到達後即使 rAF 被節流
 *  （背景分頁/內嵌 webview）也強制畫一幀，人物不卡在黑畫面。 */
let requestStageRender: (() => void) | null = null;

/** 已掛載的舞台（主場景＋成長預覽可能同時存在）：擷取回報與顯示
 *  診斷都以畫布最大者（主場景）為準，預覽小舞台不搶。 */
type StageHandle = { area: () => number; capture: () => string | null; preview: (level: number) => string | null };
const stageHandles = new Set<StageHandle>();

/** 擷取主場景目前畫面：同步重畫一幀後立刻讀 drawing buffer
 *  （沒開 preserveDrawingBuffer，隔一個 task 讀就會是黑圖）。
 *  回傳 JPEG dataURL；舞台未就緒/context 遺失回 null。 */
export function captureStageFrame(): string | null {
  let best: StageHandle | null = null;
  let bestArea = -1;
  for (const handle of stageHandles) {
    const area = handle.area();
    if (area > bestArea) { best = handle; bestArea = area; }
  }
  return best ? best.capture() : null;
}

/** 成長預覽：用主場景同一個 renderer 離屏渲染指定等級攤位成靜態圖。
 *  絕不建立第二個 WebGL context——雙 context 在內顯上會把整個
 *  瀏覽器打崩（2027-01-01 使用者 PC Edge 實證）。 */
export function captureStallPreview(level: number): string | null {
  let best: StageHandle | null = null;
  let bestArea = -1;
  for (const handle of stageHandles) {
    const area = handle.area();
    if (area > bestArea) { best = handle; bestArea = area; }
  }
  return best ? best.preview(level) : null;
}

function queueAtlasUpload(atlas: FrameAtlas) {
  if (atlas.uploadQueued) return;
  atlas.uploadQueued = true;
  queueMicrotask(() => {
    atlas.uploadQueued = false;
    uploadAtlas(atlas);
    requestStageRender?.();
  });
}
const frameAtlasCache = new Map<string, FrameAtlas>();
const activeAtlasKeys = new Set<string>();
let atlasClock = 0;
const ATLAS_CACHE_MAX = 16;

function frameAtlas(kind: "customer" | "staff", id: string, refs: SpriteRef[]): FrameAtlas {
  const key = `${kind}|${id}`;
  const hit = frameAtlasCache.get(key);
  if (hit) {
    hit.lastUsed = ++atlasClock;
    return hit;
  }
  // atlas 以 0.75 倍解析度拼圖：GPU 記憶體再砍 44%，
  // 立牌顯示高度約 250-350px，216px 幀高線性放大仍清晰。
  const scale = 0.75;
  const cellW = Math.round((kind === "customer" ? 225 : 360) * scale);
  const cellH = Math.round(288 * scale);
  const cols = kind === "customer" ? 5 : 4;
  const rows = Math.ceil(refs.length / cols);
  const pad = 8; // 格間留白：mipmap 縮小取樣也不吃到鄰格像素出邊
  const c = document.createElement("canvas");
  c.width = cols * (cellW + pad * 2);
  c.height = rows * (cellH + pad * 2);
  // willReadFrequently：CPU canvas 拼圖，避開 GPU canvas 光柵化路徑
  c.getContext("2d", { willReadFrequently: true });
  const data = new Uint8Array(c.width * c.height * 4);
  const texture = new THREE.DataTexture(
    data, c.width, c.height, THREE.RGBAFormat, THREE.UnsignedByteType,
  );
  // 與場景 canvasTex 完全相同的貼圖參數（該路徑在桌面實測正常）：
  // SRGBColorSpace＋mipmap＋裝置 anisotropy，raw DataTexture 上傳。
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  // 64bit 風格：人物與立體場景平滑取樣，不做粗像素
  texture.magFilter = THREE.LinearFilter;
  texture.flipY = false;
  texture.unpackAlignment = 1;
  // 不先上傳空圖：第一批像素到達（uploadAtlas）才整張上傳，
  // 避免 GPU 先配置全透明貼圖、之後更新又被部分更新路徑吃掉。
  const atlas: FrameAtlas = {
    key, texture, canvas: c, data, cols, rows, cellW, cellH, pad,
    indexBySrc: new Map(refs.map((ref, i) => [ref.key, i])),
    lastUsed: ++atlasClock,
    alphaSample: 0, rgbSample: 0, decoderCells: 0, canvasCells: 0,
    alphaHealed: false,
    loadedCells: 0, failedCells: 0, uploadQueued: false, ready: false,
  };
  frameAtlasCache.set(key, atlas);
  const drawCell = (ref: SpriteRef, i: number) => {
    // ImageDecoder 優先：解圖集 RGBA 逐格複製進 data，繞過 canvas
    // 讀回 alpha 遺失（ZNCYDM 實證）；失敗才退回 canvas 拼圖路徑。
    if (imageDecoderCtor) {
      void decodeCellToAtlas(atlas, ref, i, scale).then((ok) => {
        if (ok) {
          atlas.decoderCells += 1;
          atlas.loadedCells += 1;
          queueAtlasUpload(atlas);
        } else {
          drawCellCanvas(ref, i);
        }
      });
      return;
    }
    drawCellCanvas(ref, i);
  };
  const drawCellCanvas = (ref: SpriteRef, i: number) => {
    const entry = frameImageCache.get(ref.sheet);
    const draw = (img: HTMLImageElement) => {
      if (!img.naturalWidth) {
        atlas.failedCells += 1;
        return;
      }
      const g = c.getContext("2d", { willReadFrequently: true });
      if (!g) return;
      const col = i % cols;
      const row = Math.floor(i / cols);
      const drawW = ref.w * scale;
      const drawH = ref.h * scale;
      const x = col * (cellW + pad * 2) + pad
        + Math.round((cellW - drawW) / 2);
      const y = row * (cellH + pad * 2) + pad;
      g.clearRect(col * (cellW + pad * 2), row * (cellH + pad * 2),
        cellW + pad * 2, cellH + pad * 2);
      g.drawImage(img, ref.x, ref.y, ref.w, ref.h, x, y, drawW, drawH);
      atlas.canvasCells += 1;
      atlas.loadedCells += 1;
      queueAtlasUpload(atlas);
    };
    // 開場已全部讀取完成時同步畫入，人物出生第一幀就有圖；
    // 強制進場等例外情況才等圖片到達後補畫。
    if (entry && entry.img.complete && entry.img.naturalWidth > 0) draw(entry.img);
    else {
      if (entry && entry.img.complete) frameImageCache.delete(ref.sheet);
      void loadFrameImage(ref.sheet).then(draw);
    }
  };
  refs.forEach(drawCell);
  // LRU 淘汰：不在場的 atlas 釋放 canvas 與 GPU 貼圖
  if (frameAtlasCache.size > ATLAS_CACHE_MAX) {
    const sorted = [...frameAtlasCache.values()]
      .filter((a) => a.key !== key && !activeAtlasKeys.has(a.key))
      .sort((a, b) => a.lastUsed - b.lastUsed);
    for (const a of sorted) {
      if (frameAtlasCache.size <= ATLAS_CACHE_MAX) break;
      frameAtlasCache.delete(a.key);
      a.texture.dispose();
    }
  }
  return atlas;
}

/** 人物材質建立時就帶的 1x1 全透明佔位貼圖：program 從一開始
 *  就是 USE_MAP，之後換上 atlas 只換貼圖物件、不重編 program
 *  （桌面人物消失的獨有組合之一，見檔頭 atlas 說明）。 */
const BLANK_TEX = (() => {
  const t = new THREE.DataTexture(
    new Uint8Array([0, 0, 0, 0]), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType,
  );
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
})();

/** 把立牌平面的 UV 指到 atlas 裡該幀的格子（換幀不換貼圖） */
function setAtlasUv(geometry: THREE.PlaneGeometry, atlas: FrameAtlas, ref: SpriteRef) {
  const idx = atlas.indexBySrc.get(ref.key) ?? 0;
  const col = idx % atlas.cols;
  const row = Math.floor(idx / atlas.cols);
  const atlasW = atlas.cols * (atlas.cellW + atlas.pad * 2);
  const atlasH = atlas.rows * (atlas.cellH + atlas.pad * 2);
  const u0 = (col * (atlas.cellW + atlas.pad * 2) + atlas.pad) / atlasW;
  const u1 = u0 + atlas.cellW / atlasW;
  const vTop = 1 - (row * (atlas.cellH + atlas.pad * 2) + atlas.pad) / atlasH;
  const vBottom = vTop - atlas.cellH / atlasH;
  const base = geometry.userData.baseUv as Float32Array;
  const uv = geometry.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i,
      u0 + base[i * 2]! * (u1 - u0),
      vBottom + base[i * 2 + 1]! * (vTop - vBottom));
  }
  uv.needsUpdate = true;
}

/** context 還原/回到前景時，強制全部快取貼圖重新上傳 GPU */
function refreshCachedTextures() {
  // 只標記重新上傳既有像素資料，不重做 canvas 讀回複製：
  // 自癒要的是 GPU 重傳，CPU 像素沒變，重複 getImageData
  // 只會在進場後 0.7/3/8 秒各製造一次卡頓。
  // 同 uploadAtlas：dispose 強制整張重上傳，不走 texSubImage2D
  // 部分更新（桌面 GPU 遺失更新＝人物/背景停在舊圖或全透明）。
  for (const a of frameAtlasCache.values()) {
    if (!a.ready) continue;
    a.texture.dispose();
    a.texture.needsUpdate = true;
  }
  for (const t of sceneCanvasTexCache.values()) {
    t.dispose();
    t.needsUpdate = true;
  }
  for (const t of texCache.values()) t.needsUpdate = true;
  requestStageRender?.();
}

function canvasTex(
  key: string,
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.Texture {
  let t = texCache.get("canvas|" + key);
  if (!t) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    draw(g, w, h);
    // 與人物 atlas 同理：raw RGBA 上傳，不走 CanvasTexture 的
    // TexImageSource 複製路徑（帶 alpha 的影子/光暈/波浪簾/餐袋
    // 在同一台桌面 GPU 上同樣會整片消失）。這裡保留 SRGBColorSpace
    // 讓既有材質顏色不變；人物 atlas 另外避開 SRGB8_ALPHA8。
    const data = new Uint8Array(w * h * 4);
    copyCanvasToData(c, data);
    const dt = new THREE.DataTexture(
      data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType,
    );
    dt.colorSpace = THREE.SRGBColorSpace;
    dt.anisotropy = maxAnisotropy;
    dt.generateMipmaps = true;
    dt.minFilter = THREE.LinearMipmapLinearFilter;
    dt.magFilter = THREE.LinearFilter;
    dt.flipY = false;
    dt.unpackAlignment = 1;
    dt.needsUpdate = true;
    t = dt;
    texCache.set("canvas|" + key, t);
    // 上限守住記憶體：招牌/品項牌/地面等變體隨改名、改價累積，
    // 超過就淘汰最舊的（dispose 只釋放 GPU，資料還在、用到會重傳）
    let canvasCount = 0;
    for (const k of texCache.keys()) if (k.startsWith("canvas|")) canvasCount += 1;
    if (canvasCount > 96) {
      for (const [k, v] of texCache) {
        if (canvasCount <= 80) break;
        if (!k.startsWith("canvas|") || k === "canvas|" + key) continue;
        texCache.delete(k);
        v.dispose();
        canvasCount -= 1;
      }
    }
  } else {
    // LRU：最近用到的排到最後
    texCache.delete("canvas|" + key);
    texCache.set("canvas|" + key, t);
  }
  return t;
}

function glowTex(): THREE.Texture {
  return canvasTex("glow", 128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.35, "rgba(255,255,255,.45)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
}

function shadowTex(): THREE.Texture {
  return canvasTex("blob-shadow", 128, 64, (g) => {
    const grad = g.createRadialGradient(64, 32, 4, 64, 32, 60);
    grad.addColorStop(0, "rgba(10,8,20,.62)");
    grad.addColorStop(0.65, "rgba(10,8,20,.34)");
    grad.addColorStop(1, "rgba(10,8,20,0)");
    g.fillStyle = grad;
    g.save();
    g.translate(64, 32); g.scale(1, 0.5); g.translate(-64, -32);
    g.fillRect(0, -32, 128, 128);
    g.restore();
  });
}


// 攤位裝潢逐級換裝（2026-12-29 使用者：擴充後只看得出大小差異）：
// Lv1 紙板招牌 → Lv2 奶油漆面 → Lv3 深紅漆面金字 → Lv4 黑底金字。
// 木刻/霓虹是佈置商店的加購款，買了仍蓋過等級招牌。
function signTex(frame: HdFrame): THREE.Texture {
  const neon = frame.decor.includes("neon");
  const wood = frame.decor.includes("wood-sign");
  const stars = Math.max(0, Math.min(5, Math.round(frame.reputation / 20)));
  const variant = neon ? "neon" : wood ? "wood"
    : frame.level === 1 ? "cardboard"
    : frame.level === 2 ? "cream"
    : frame.level === 3 ? "lacquer" : "blackgold";
  const woodArt = FRONT_THEME_ART[frame.decorColors["wood-sign"] ?? ""] ?? FRONT_THEME_ART["night-red"]!;
  const neonArt = FRONT_THEME_ART[frame.decorColors["neon"] ?? ""] ?? FRONT_THEME_ART["night-red"]!;
  return canvasTex(`sign|${variant}|${frame.stallName}|${stars}|${frame.decorColors["wood-sign"] ?? ""}|${frame.decorColors["neon"] ?? ""}`, 1024, 256, (g, w, h) => {
    if (variant === "neon") {
      // 木刻+霓虹同時擁有：板面用木刻配色、燈管框用霓虹配色，
      // 兩個擺設各自換色都看得到（以前霓虹整片蓋掉木刻，木刻選色無感）
      if (wood && frame.decorColors["wood-sign"]) {
        for (let y = 0; y < h; y += 36) {
          g.fillStyle = y % 72 === 0 ? woodArt.chairDark : woodArt.post;
          g.fillRect(0, y, w, 36);
        }
      } else {
        g.fillStyle = frame.decorColors["neon"] ? neonArt.post : "#2a1420";
        g.fillRect(0, 0, w, h);
      }
      g.strokeStyle = neonArt.flagA; g.lineWidth = 7;
      g.shadowColor = neonArt.flagA; g.shadowBlur = 26;
      g.strokeRect(20, 20, w - 40, h - 40);
    } else if (variant === "wood") {
      for (let y = 0; y < h; y += 36) {
        g.fillStyle = frame.decorColors["wood-sign"]
          ? (y % 72 === 0 ? woodArt.chair : woodArt.chairDark)
          : (y % 72 === 0 ? "#96683c" : "#855a30");
        g.fillRect(0, y, w, 36);
      }
      g.strokeStyle = frame.decorColors["wood-sign"] ? woodArt.post : "#4a2c14";
      g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
    } else if (variant === "cardboard") {
      g.fillStyle = "#c9a876"; g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(160,128,84,.5)";
      for (let y = 10; y < h; y += 22) g.fillRect(0, y, w, 3);
      g.strokeStyle = "#6e5236"; g.lineWidth = 9; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = "rgba(240,226,188,.8)";
      g.save(); g.translate(46, 26); g.rotate(-0.6); g.fillRect(-52, -14, 104, 28); g.restore();
      g.save(); g.translate(w - 46, 26); g.rotate(0.6); g.fillRect(-52, -14, 104, 28); g.restore();
    } else if (variant === "lacquer" || variant === "blackgold") {
      const grad = g.createLinearGradient(0, 0, 0, h);
      if (variant === "lacquer") {
        grad.addColorStop(0, "#6e2a20"); grad.addColorStop(1, "#42160f");
      } else {
        grad.addColorStop(0, "#2b2138"); grad.addColorStop(1, "#140f1e");
      }
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      // 金框雙線 + 四角金飾，漆面反光斜帶
      g.strokeStyle = variant === "blackgold" ? "#e3c98f" : "#c9a24e";
      g.lineWidth = variant === "blackgold" ? 14 : 10;
      g.strokeRect(14, 14, w - 28, h - 28);
      g.lineWidth = 3;
      g.strokeRect(38, 38, w - 76, h - 76);
      g.fillStyle = variant === "blackgold" ? "#e3c98f" : "#c9a24e";
      for (const [cx2, cy2] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]] as const) {
        g.save(); g.translate(cx2, cy2); g.rotate(Math.PI / 4);
        g.fillRect(-13, -13, 26, 26); g.restore();
      }
      g.fillStyle = "rgba(255,240,210,.07)";
      g.beginPath();
      g.moveTo(w * 0.18, 0); g.lineTo(w * 0.42, 0); g.lineTo(w * 0.26, h); g.lineTo(w * 0.02, h);
      g.closePath(); g.fill();
    } else {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#fdf3d8"); grad.addColorStop(1, "#f3dfae");
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      g.strokeStyle = "#a86a1c"; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24);
    }
    const name = frame.stallName || "夜市攤位";
    let fontSize = 118;
    g.textAlign = "center"; g.textBaseline = "middle";
    const setFont = (s: number) => {
      g.font = `900 ${s}px "PingFang TC","Microsoft JhengHei",sans-serif`;
    };
    setFont(fontSize);
    while (g.measureText(name).width > w - 170 && fontSize > 40) {
      fontSize -= 6; setFont(fontSize);
    }
    if (variant === "neon") {
      g.shadowColor = neonArt.flagA; g.shadowBlur = 30;
      g.fillStyle = neonArt.accent;
    } else if (variant === "wood") {
      g.fillStyle = "#f6ecd4";
      g.shadowColor = "rgba(60,35,15,.85)"; g.shadowOffsetY = 4; g.shadowBlur = 0;
    } else if (variant === "cardboard") {
      g.fillStyle = "#46301c";
    } else if (variant === "lacquer") {
      g.fillStyle = "#f6e3b4";
      g.shadowColor = "rgba(0,0,0,.7)"; g.shadowOffsetY = 5; g.shadowBlur = 0;
    } else if (variant === "blackgold") {
      g.fillStyle = "#ffd98a";
      g.shadowColor = "rgba(227,201,143,.75)"; g.shadowBlur = 22;
    } else {
      g.fillStyle = "#5a3418";
    }
    g.fillText(name, w / 2, h / 2 - 26);
    g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.font = "900 52px sans-serif";
    g.fillStyle = variant === "neon" ? neonArt.flagA
      : variant === "wood" ? "#ffd98a"
      : variant === "lacquer" || variant === "blackgold" ? "#e3c98f"
      : variant === "cardboard" ? "#7a5c2e" : "#a86a1c";
    if (variant === "neon") { g.shadowColor = "#ffd98a"; g.shadowBlur = 16; }
    g.fillText("★".repeat(stars) + "☆".repeat(5 - stars), w / 2, h - 52);
  });
}

// 棚布配色逐級換：Lv1 褪色補丁 → Lv2 全新紅白 → Lv3 深紅配金米
// （金線滾邊+菱紋）→ Lv4 黑紫配金（傳奇黑金棚）。
const AWNING_PALETTE: Record<number, { a: string; b: string }> = {
  1: { a: "#9c6a5e", b: "#cbb894" },
  2: { a: "#c0392b", b: "#f6ecd4" },
  3: { a: "#8e2320", b: "#e8c98a" },
  4: { a: "#2b2135", b: "#c9a24e" },
  5: { a: "#8e2320", b: "#e8c98a" },
  6: { a: "#1d1826", b: "#f0c94e" },
};

function awningTex(level: number, big: boolean, themeId = ""): THREE.Texture {
  // 加寬遮雨棚換色：條紋主色直接畫進貼圖（材質 color 乘不動
  // emissiveMap，只染 color 會被自發光貼圖蓋回去＝選了沒變）
  const art = themeId ? FRONT_THEME_ART[themeId] : undefined;
  return canvasTex(`awning|${level}|${big ? 1 : 0}|${themeId}`, 512, 256, (g, w, h) => {
    const stripeW = 64;
    const faded = level === 1 && !big;
    const pal = art
      ? { a: art.chair, b: "#f6ecd4" }
      : AWNING_PALETTE[level] ?? AWNING_PALETTE[2]!;
    for (let x = 0, i = 0; x < w; x += stripeW, i++) {
      g.fillStyle = i % 2 === 0 ? pal.a : pal.b;
      g.fillRect(x, 0, stripeW, h);
      g.fillStyle = "rgba(0,0,0,.13)";
      g.fillRect(x + stripeW - 5, 0, 5, h);
      if (level >= 3) {
        // 金線滾邊 + 淺色條上的菱紋織花
        g.fillStyle = art ? art.accent : level === 4 ? "#e3c98f" : "#c9a24e";
        g.fillRect(x + stripeW - 9, 0, 3, h);
        if (i % 2 === 1) {
          g.fillStyle = art ? art.chairDark : level === 4 ? "rgba(43,33,53,.55)" : "rgba(142,35,32,.4)";
          for (let y = 34; y < h; y += 56) {
            g.save(); g.translate(x + stripeW / 2, y); g.rotate(Math.PI / 4);
            g.fillRect(-9, -9, 18, 18); g.restore();
          }
        }
      }
    }
    if (level >= 3) {
      // 棚緣金色收邊帶
      g.fillStyle = art ? art.accent : level === 4 ? "#e3c98f" : "#c9a24e";
      g.fillRect(0, h - 14, w, 6);
    }
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "rgba(255,240,210,.16)");
    grad.addColorStop(1, "rgba(20,14,30,.30)");
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    if (faded) {
      // Lv1 補丁帆布：兩塊縫補布
      const patch = (x: number, y: number, pw: number, ph: number, c: string) => {
        g.fillStyle = c; g.fillRect(x, y, pw, ph);
        g.strokeStyle = "rgba(52,64,48,.8)"; g.lineWidth = 3;
        g.setLineDash([7, 5]); g.strokeRect(x + 3, y + 3, pw - 6, ph - 6);
        g.setLineDash([]);
      };
      patch(52, 60, 86, 74, "rgba(104,118,96,.92)");
      patch(392, 96, 72, 62, "rgba(150,104,84,.92)");
    }
    // Lv2 起是全新棚布，不再有補丁——升級第一眼就看得出換新了
  });
}

function valanceTex(level: number, themeId = ""): THREE.Texture {
  const art = themeId ? FRONT_THEME_ART[themeId] : undefined;
  return canvasTex(`valance|${level}|${themeId}`, 512, 96, (g, w, h) => {
    const stripeW = 64;
    const pal = art
      ? { a: art.chair, b: "#f6ecd4" }
      : AWNING_PALETTE[level] ?? AWNING_PALETTE[2]!;
    for (let x = 0, i = 0; x < w; x += stripeW, i++) {
      g.fillStyle = i % 2 === 0 ? pal.a : pal.b;
      g.fillRect(x, 0, stripeW, h - 26);
      g.beginPath();
      g.arc(x + stripeW / 2, h - 26, stripeW / 2, 0, Math.PI);
      g.fill();
      if (level >= 3) {
        // 波浪簾金邊描弧
        g.strokeStyle = art ? art.accent : level === 4 ? "#e3c98f" : "#c9a24e";
        g.lineWidth = 4;
        g.beginPath();
        g.arc(x + stripeW / 2, h - 26, stripeW / 2 - 3, 0.08, Math.PI - 0.08);
        g.stroke();
      }
    }
    g.fillStyle = "rgba(20,14,30,.22)";
    g.fillRect(0, h - 34, w, 8);
  });
}

/** 暖簾（Lv3+ 掛在攤口兩側）：深紅/黑底 + 金色圓紋 */
function norenTex(level: number): THREE.Texture {
  return canvasTex(`noren|${level}`, 128, 192, (g, w, h) => {
    g.fillStyle = level === 4 ? "#241a30" : "#7e2a24";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(0,0,0,.18)";
    g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h);
    g.strokeStyle = "#e3c98f"; g.lineWidth = 5;
    g.beginPath(); g.arc(w / 2, h * 0.42, 30, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#e3c98f";
    g.beginPath(); g.arc(w / 2, h * 0.42, 9, 0, Math.PI * 2); g.fill();
    g.fillRect(0, h - 12, w, 5);
  });
}

/** 展示櫃玻璃正面：幾乎全透明，只留柔和的斜向反光帶與上緣高光，
 *  不整片罩藍色（2026-12-29 使用者：玻璃罩要自然一點）。 */
function glassTex(): THREE.Texture {
  return canvasTex("glass-front", 512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // 極淡的整體玻璃感
    g.fillStyle = "rgba(214,232,244,.05)";
    g.fillRect(0, 0, w, h);
    // 兩道斜向反光帶（邊緣柔和漸層，不是硬邊色塊）
    const streak = (x0: number, width: number, alpha: number) => {
      const grad = g.createLinearGradient(x0, 0, x0 + width, 0);
      grad.addColorStop(0, "rgba(255,255,255,0)");
      grad.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grad;
      g.save();
      g.translate(x0 + width / 2, h / 2);
      g.rotate(-0.42);
      g.fillRect(-width / 2, -h, width, h * 2);
      g.restore();
    };
    streak(w * 0.08, 92, 0.11);
    streak(w * 0.52, 54, 0.08);
    streak(w * 0.82, 34, 0.06);
    // 上緣受光、下緣映著櫃內暖光
    const top = g.createLinearGradient(0, 0, 0, 16);
    top.addColorStop(0, "rgba(255,255,255,.28)");
    top.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = top;
    g.fillRect(0, 0, w, 16);
    const bottom = g.createLinearGradient(0, h - 22, 0, h);
    bottom.addColorStop(0, "rgba(255,196,110,0)");
    bottom.addColorStop(1, "rgba(255,196,110,.1)");
    g.fillStyle = bottom;
    g.fillRect(0, h - 22, w, 22);
  });
}

/** 紅毯（Lv3+ 鋪在攤前）：紅底金邊，Lv4 加菱紋 */
function carpetTex(level: number): THREE.Texture {
  return canvasTex(`carpet|${level}`, 512, 128, (g, w, h) => {
    g.fillStyle = level === 4 ? "#8e2432" : "#7e2a2e";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#c9a24e"; g.lineWidth = 6;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.lineWidth = 2;
    g.strokeRect(24, 24, w - 48, h - 48);
    if (level === 4) {
      g.fillStyle = "rgba(227,201,143,.5)";
      for (let x = 64; x < w; x += 64) {
        g.save(); g.translate(x, h / 2); g.rotate(Math.PI / 4);
        g.fillRect(-10, -10, 20, 20); g.restore();
      }
    }
  });
}

function woodTex(key: string, base: string, dark: string): THREE.Texture {
  return canvasTex(`wood|${key}`, 256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 42) {
      g.fillStyle = dark; g.fillRect(0, y, w, 4);
      g.fillStyle = "rgba(255,235,200,.10)"; g.fillRect(0, y + 4, w, 5);
    }
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(60,38,20,${0.05 + (i % 5) * 0.02})`;
      g.fillRect((i * 67) % w, (i * 41) % h, 22 + (i % 4) * 9, 2);
    }
  });
}

function labelTex(id: string, price: number, soldOut: boolean): THREE.Texture {
  // 圖示＋金額牌：不寫品名，省位置也更好讀（2026-12-29 使用者建議）。
  return canvasTex(`label2|${id}|${price}|${soldOut ? 1 : 0}`, 192, 96, (g, w, h) => {
    g.fillStyle = soldOut ? "#4a4442" : "#fdf6e3";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = soldOut ? "#2c2826" : "#a86a1c";
    g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    const color = DISH_COLORS[id] ?? "#d9a05a";
    const drink = id === "bubble-tea" || id === "winter-melon";
    g.save();
    g.translate(44, h / 2);
    if (drink) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(-16, -22); g.lineTo(16, -22); g.lineTo(12, 26); g.lineTo(-12, 26);
      g.closePath(); g.fill();
      g.fillStyle = "rgba(255,255,255,.5)";
      g.fillRect(-16, -22, 32, 7);
      g.strokeStyle = "#b06a74"; g.lineWidth = 6;
      g.beginPath(); g.moveTo(8, -22); g.lineTo(18, -38); g.stroke();
      if (id === "bubble-tea") {
        g.fillStyle = "#33261e";
        for (const [x, y] of [[-7, 16], [3, 20], [9, 12]] as const) {
          g.beginPath(); g.arc(x, y, 4.5, 0, Math.PI * 2); g.fill();
        }
      }
    } else {
      // 盤子＋食物堆（品項色），蒸氣兩筆
      g.fillStyle = "#e8e2d4";
      g.beginPath(); g.ellipse(0, 20, 30, 9, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = color;
      for (const [x, y, r] of [[-14, 8, 13], [2, 2, 16], [16, 9, 12]] as const) {
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = "rgba(255,255,255,.35)";
      g.beginPath(); g.arc(-4, -4, 7, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "rgba(140,130,120,.8)"; g.lineWidth = 4;
      for (const x of [-10, 8]) {
        g.beginPath();
        g.moveTo(x, -18); g.quadraticCurveTo(x + 5, -26, x, -34);
        g.stroke();
      }
    }
    g.restore();
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = soldOut ? "#b8aca4" : "#5a3418";
    g.font = '900 44px "PingFang TC","Microsoft JhengHei",sans-serif';
    g.fillText(`$${price}`, 128, h / 2 + 2);
    if (soldOut) {
      g.fillStyle = "rgba(192,57,43,.92)";
      g.font = '900 36px "PingFang TC","Microsoft JhengHei",sans-serif';
      g.fillText("售完", w / 2, h / 2 + 1);
    }
  });
}

const LOOK_NAME = new Map(LOOK_SETS.map((l) => [l.id, l.name]));
function namePlateTex(lookId: string): THREE.Texture {
  const name = LOOK_NAME.get(lookId) ?? "新客人";
  return canvasTex(`plate|${lookId}`, 320, 88, (g, w, h) => {
    g.fillStyle = "rgba(38,32,28,0.92)";
    g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 20); g.fill();
    g.strokeStyle = "#e3c98f"; g.lineWidth = 4;
    g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 18); g.stroke();
    g.fillStyle = "#e3c98f";
    g.font = "bold 30px sans-serif"; g.textAlign = "center";
    g.fillText("✦ 新客人", w / 2, 38);
    g.fillStyle = "#f6f1e6";
    g.font = "bold 34px sans-serif";
    g.fillText(name, w / 2, 76);
  });
}

function groundTex(frame: HdFrame): THREE.Texture {
  const neon = frame.decor.includes("neon");
  const lights = frame.decor.includes("string-lights") || frame.level >= 2;
  return canvasTex(`ground|${frame.level}|${neon ? 1 : 0}|${lights ? 1 : 0}`, 1024, 512, (g, w, h) => {
    // 世界 x -20..20 → u 0..1；z -9.4..12 → v（canvas 上 = 遠）
    const ux = (wx: number) => (wx + 20) / 40 * w;
    const vz = (wz: number) => (wz + 9.4) / 21.4 * h;
    g.fillStyle = "#3d3d4e"; g.fillRect(0, 0, w, h);
    // 柏油噪點
    for (let i = 0; i < 5200; i++) {
      const x = (i * 173) % w, y = (i * 269) % h;
      g.fillStyle = i % 3 === 0 ? "rgba(200,205,230,.06)" : "rgba(8,8,16,.16)";
      g.fillRect(x, y, 2.4, 2.4);
    }
    // 騎樓/人行道石磚帶（攤位前方）
    g.fillStyle = "#3d3a46";
    g.fillRect(0, vz(-9.4), w, vz(-0.75) - vz(-9.4));
    g.strokeStyle = "rgba(12,10,22,.32)"; g.lineWidth = 3;
    for (let x = 0; x <= w; x += 86) {
      g.beginPath(); g.moveTo(x, vz(-9.4)); g.lineTo(x, vz(-0.75)); g.stroke();
    }
    for (const lz of [-6.4, -4.2, -2.8]) {
      g.beginPath(); g.moveTo(0, vz(lz)); g.lineTo(w, vz(lz)); g.stroke();
    }
    // 路緣石
    g.fillStyle = "#57525f";
    g.fillRect(0, vz(-0.75), w, 9);
    g.fillStyle = "rgba(255,220,160,.20)";
    g.fillRect(0, vz(-0.75), w, 3);
    // 車道標線
    g.fillStyle = "rgba(240,230,200,.4)";
    for (let x = 20; x < w; x += 120) g.fillRect(x, vz(3.1), 58, 7);
    // 排水溝蓋
    g.fillStyle = "#1e1e28";
    g.fillRect(ux(4.6), vz(1.9), 74, 30);
    g.fillStyle = "rgba(190,200,225,.28)";
    for (let i = 0; i < 6; i++) g.fillRect(ux(4.6) + 7 + i * 12, vz(1.9) + 4, 5, 22);
    // 水窪（濕地面：映著攤位燈光）
    const puddle = (cx: number, cz: number, rx: number, rz: number, tint: string) => {
      const grad = g.createRadialGradient(ux(cx), vz(cz), 4, ux(cx), vz(cz), rx);
      grad.addColorStop(0, tint);
      grad.addColorStop(1, "rgba(40,44,70,0)");
      g.fillStyle = grad;
      g.save();
      g.translate(ux(cx), vz(cz)); g.scale(1, rz / rx); g.translate(-ux(cx), -vz(cz));
      g.beginPath(); g.arc(ux(cx), vz(cz), rx, 0, Math.PI * 2); g.fill();
      g.restore();
    };
    puddle(STALL_CX, 0.9, 210, 52, "rgba(255,186,92,.12)");
    puddle(STALL_CX - 3.4, 2.2, 120, 34, "rgba(255,170,90,.20)");
    puddle(3.8, 1.4, 130, 36, "rgba(150,175,235,.20)");
    puddle(-7.6, 2.6, 105, 30, "rgba(150,175,235,.16)");
    if (neon) puddle(STALL_CX, 1.7, 170, 44, "rgba(255,143,171,.30)");
    if (lights) {
      // 燈串在濕地上的彩色光點倒影
      for (let i = 0; i < 26; i++) {
        g.fillStyle = BULB_COLORS[i % BULB_COLORS.length] + "55";
        const x = ux(STALL_CX - 4.6 + i * 0.37);
        g.fillRect(x, vz(0.4 + (i % 4) * 0.33), 5, 20 + (i % 3) * 9);
      }
    }
    // 遠處地面漸入霧色，與背景建築銜接不留硬接縫
    const farFade = g.createLinearGradient(0, 0, 0, vz(-2.6));
    farFade.addColorStop(0, "rgba(39,34,56,.88)");
    farFade.addColorStop(1, "rgba(39,34,56,0)");
    g.fillStyle = farFade;
    g.fillRect(0, 0, w, vz(-2.6));
    // 攤位暖光在地面拉出的光暈
    const warm = g.createRadialGradient(ux(STALL_CX), vz(-0.4), 10, ux(STALL_CX), vz(-0.4), 300);
    warm.addColorStop(0, "rgba(255,190,100,.08)");
    warm.addColorStop(1, "rgba(255,190,100,0)");
    g.fillStyle = warm;
    g.save();
    g.translate(ux(STALL_CX), vz(-0.4)); g.scale(1, 0.42); g.translate(-ux(STALL_CX), -vz(-0.4));
    g.beginPath(); g.arc(ux(STALL_CX), vz(-0.4), 300, 0, Math.PI * 2); g.fill();
    g.restore();
  });
}

function photoWallTex(themeId = ""): THREE.Texture {
  // 打卡牆換色：牆面/字/愛心整組畫進貼圖（正面以前完全沒染色）
  const art = themeId ? FRONT_THEME_ART[themeId] : undefined;
  return canvasTex(`photo-wall|${themeId}`, 384, 512, (g, w, h) => {
    g.fillStyle = art ? art.accent : "#f6e3ec"; g.fillRect(0, 0, w, h);
    g.strokeStyle = art ? art.chair : "#c98a94"; g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20);
    g.textAlign = "center";
    g.fillStyle = art ? art.chairDark : "#a85a52";
    g.font = "900 64px \"PingFang TC\",\"Microsoft JhengHei\",sans-serif";
    g.fillText("夜市", w / 2, 116);
    g.fillText("打卡牆", w / 2, 196);
    g.font = "64px sans-serif";
    g.fillStyle = art ? art.chair : "#d98a9c";
    g.fillText("♥ ♥ ♥", w / 2, 292);
    g.fillStyle = art ? art.flagB : "#8fb8a4";
    g.font = "900 40px sans-serif";
    g.fillText("★ ★ ★ ★ ★", w / 2, 372);
    g.fillStyle = art ? art.post : "#7a6a72";
    g.font = "700 30px sans-serif";
    g.fillText("拍照留念", w / 2, 448);
  });
}

function soldOutTex(): THREE.Texture {
  return canvasTex("sold-out", 512, 176, (g, w, h) => {
    g.fillStyle = "#a85a52"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#2a2733"; g.lineWidth = 10; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = "#ffffff";
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "900 92px \"PingFang TC\",\"Microsoft JhengHei\",sans-serif";
    g.fillText("今日售完", w / 2, h / 2 + 4);
  });
}

function bagTex(dishId: string): THREE.Texture {
  return canvasTex(`bag|${dishId}`, 128, 144, (g, w, h) => {
    g.fillStyle = "#fdf6e3"; g.fillRect(8, 26, w - 16, h - 34);
    g.fillStyle = "#f3e3c2"; g.fillRect(8, 58, w - 16, h - 66);
    g.strokeStyle = "rgba(90,64,40,.6)"; g.lineWidth = 5;
    g.strokeRect(8, 26, w - 16, h - 34);
    g.beginPath(); g.arc(w / 2, 30, 26, Math.PI, 0); g.stroke();
    g.fillStyle = DISH_COLORS[dishId] ?? "#d9a05a";
    g.beginPath(); g.arc(w / 2, 92, 27, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(42,39,51,.75)"; g.lineWidth = 4; g.stroke();
  });
}

function coinTex(): THREE.Texture {
  return canvasTex("coin", 96, 96, (g) => {
    g.fillStyle = "#e3c98f";
    g.beginPath(); g.arc(48, 48, 40, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#7a4d03"; g.lineWidth = 6; g.stroke();
    g.fillStyle = "#ffe9a8";
    g.beginPath(); g.arc(48, 48, 30, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#7a4d03";
    g.font = "900 44px sans-serif";
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("$", 48, 50);
  });
}

function flashTex(): THREE.Texture {
  return canvasTex("flash", 96, 96, (g) => {
    g.fillStyle = "#ffe066";
    g.fillRect(42, 4, 12, 88); g.fillRect(4, 42, 88, 12);
    g.fillStyle = "#fff3b0";
    g.fillRect(30, 30, 36, 36);
  });
}

function rainTex(): THREE.Texture {
  return canvasTex("rain", 16, 64, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, "rgba(207,228,255,0)");
    grad.addColorStop(0.5, "rgba(207,228,255,.9)");
    grad.addColorStop(1, "rgba(207,228,255,0)");
    g.fillStyle = grad;
    g.fillRect(6, 0, 4, 64);
  });
}

// ------------------------------------------------------------ materials
// 材質/幾何共用快取：攤位重建（升級/佈置/改名）與每顆燈泡不再
// 各自配置一份，GPU program 與 buffer 共用，記憶體與重建成本都降。
// userData.shared 標記讓 disposeGroup 跳過共用資源。
const stdCache = new Map<string, THREE.MeshStandardMaterial>();
function std(color: string, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial {
  const key = `${color}|${roughness}|${metalness}`;
  let m = stdCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    m.userData.shared = true;
    stdCache.set(key, m);
  }
  return m;
}
const basicCache = new Map<string, THREE.MeshBasicMaterial>();
function basic(color: string, boost = 1, unique = false): THREE.MeshBasicMaterial {
  // unique：顏色會被逐幀改寫的材質（霓虹閃爍）不共用
  if (unique) {
    return new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(boost),
    });
  }
  const key = `${color}|${boost}`;
  let m = basicCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(boost),
    });
    m.userData.shared = true;
    basicCache.set(key, m);
  }
  return m;
}
const unitSphereGeo = new THREE.SphereGeometry(1, 12, 10);
unitSphereGeo.userData.shared = true;
const lanternBodyMat = new THREE.MeshStandardMaterial({
  color: "#d43a2e", roughness: 0.6,
  emissive: "#ff5a3c", emissiveIntensity: 0.55,
});
lanternBodyMat.userData.shared = true;
const lanternCapGeo = new THREE.CylinderGeometry(0.42, 0.5, 0.05, 10);
lanternCapGeo.userData.shared = true;
const lanternTasselGeo = new THREE.ConeGeometry(0.045, 0.2, 8);
lanternTasselGeo.userData.shared = true;
const flagMatCache = new Map<string, THREE.MeshStandardMaterial>();
function flagMat(color: string): THREE.MeshStandardMaterial {
  let m = flagMatCache.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color, roughness: 0.9, side: THREE.DoubleSide,
    });
    m.userData.shared = true;
    flagMatCache.set(color, m);
  }
  return m;
}
function glowSprite(color: string, scale: number, opacity: number): THREE.Sprite {
  const m = new THREE.SpriteMaterial({
    map: glowTex(), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const s = new THREE.Sprite(m);
  s.scale.set(scale, scale, 1);
  return s;
}
const boxGeoCache = new Map<string, THREE.BoxGeometry>();
function box(
  w: number, h: number, d: number,
  mat: THREE.Material | THREE.Material[],
  x = 0, y = 0, z = 0,
): THREE.Mesh {
  const key = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`;
  let geo = boxGeoCache.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(w, h, d);
    geo.userData.shared = true;
    boxGeoCache.set(key, geo);
    if (boxGeoCache.size > 320) {
      const oldest = boxGeoCache.keys().next().value;
      if (oldest) {
        boxGeoCache.get(oldest)?.dispose();
        boxGeoCache.delete(oldest);
      }
    }
  }
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}
function catenary(
  x0: number, x1: number, yTop: number, sag: number, z: number, n = 24,
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push(new THREE.Vector3(
      x0 + (x1 - x0) * t,
      yTop - Math.sin(t * Math.PI) * sag,
      z,
    ));
  }
  return pts;
}
function wire(pts: THREE.Vector3[]): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.Mesh(
    new THREE.TubeGeometry(curve, 32, 0.012, 5),
    basic("#17141f"),
  );
}
function disposeGroup(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry && !mesh.geometry.userData.shared) mesh.geometry.dispose();
    const mat = (mesh as THREE.Mesh).material as
      | THREE.Material | THREE.Material[] | undefined;
    const disposeMat = (m: THREE.Material) => {
      if (!m.userData.shared) m.dispose();
    };
    if (Array.isArray(mat)) mat.forEach(disposeMat);
    else if (mat) disposeMat(mat);
  });
}

// ------------------------------------------------------------ stall build
interface StallRefs {
  group: THREE.Group;
  soldOutSign: THREE.Mesh;
  readyGroup: THREE.Group;
  bulbs: { mesh: THREE.Mesh; glow: THREE.Sprite; phase: number }[];
  neonMats: THREE.MeshBasicMaterial[];
  stallLight: THREE.PointLight;
  neonLight: THREE.PointLight | null;
  backGlow: THREE.Sprite;
}

function buildStall(frame: HdFrame): StallRefs {
  const { w: W, h: H } = stallSize(frame.level);
  const cx = STALL_CX;
  const left = cx - W / 2;
  const right = cx + W / 2;
  const has = (id: string) => frame.decor.includes(id);
  // 前景換色：桌椅/旗幟/燈籠柱/桌燈整組跟著配色走
  const theme = FRONT_THEME_ART[frame.frontTheme] ?? FRONT_THEME_ART["night-red"]!;
  // 逐擺設配色：每個擺設用自己更換的顏色，未設定用夜市紅
  const artOf = (decorId: string) =>
    FRONT_THEME_ART[frame.decorColors[decorId] ?? ""] ?? FRONT_THEME_ART["night-red"]!;
  const group = new THREE.Group();
  const bulbs: StallRefs["bulbs"] = [];
  const neonMats: THREE.MeshBasicMaterial[] = [];

  const addBulb = (x: number, y: number, z: number, color: string, r = 0.045, glowScale = 0.55) => {
    const mesh = new THREE.Mesh(unitSphereGeo, basic(color, 1.75));
    mesh.scale.setScalar(r);
    mesh.position.set(x, y, z);
    const glow = glowSprite(color, glowScale, 0.5);
    glow.position.copy(mesh.position);
    group.add(mesh, glow);
    bulbs.push({ mesh, glow, phase: bulbs.length * 0.83 });
  };

  // 紅燈籠（Lv2 起的招牌裝潢）：吊繩 + 燈體 + 金蓋 + 穗子
  const addLantern = (x: number, y: number, z: number, r: number, cordTop?: number, bodyColor?: string) => {
    if (cordTop !== undefined && cordTop > y + r) {
      const cordLen = cordTop - (y + r * 0.84);
      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, cordLen, 5), basic("#17141f"));
      cord.position.set(x, y + r * 0.84 + cordLen / 2, z);
      group.add(cord);
    }
    const body = new THREE.Mesh(unitSphereGeo, bodyColor
      ? new THREE.MeshStandardMaterial({
          color: bodyColor, roughness: 0.6,
          emissive: bodyColor, emissiveIntensity: 0.45,
        })
      : lanternBodyMat);
    body.scale.set(r, r * 0.84, r);
    body.position.set(x, y, z);
    const capMat = std("#c9a24e", 0.45, 0.35);
    const capTop = new THREE.Mesh(lanternCapGeo, capMat);
    capTop.scale.set(r, 1, r);
    capTop.position.set(x, y + r * 0.86, z);
    const capBot = new THREE.Mesh(lanternCapGeo, capMat);
    capBot.scale.set(r, -1, r);
    capBot.position.set(x, y - r * 0.86, z);
    const tassel = new THREE.Mesh(lanternTasselGeo, std("#e3c98f", 0.8));
    tassel.rotation.x = Math.PI;
    tassel.position.set(x, y - r * 0.86 - 0.13, z);
    const glow = glowSprite(bodyColor ?? "#ff7a4e", r * 3.4, 0.42);
    glow.position.set(x, y, z);
    group.add(body, capTop, capBot, tassel, glow);
    bulbs.push({ mesh: body, glow, phase: bulbs.length * 0.83 });
  };

  // 背牆（攤位內部圖裁切：只留貨架/燈泡/電扇，烘焙的棚與空白招牌
  // 由 3D 遮雨棚與招牌取代）+ 側牆
  const signW0 = Math.min(W * 0.6, 5.4);
  const signH0 = signW0 * 0.23;
  const signY0 = H - 0.4 - signH0 / 2;
  const backTex = sceneCanvasTex(stallBack);
  backTex.wrapT = THREE.ClampToEdgeWrapping;
  backTex.repeat.set(1, 0.52);
  backTex.offset.set(0, 0);
  const interiorTop = signY0 - signH0 / 2 - 0.02;
  const interiorH = Math.max(0.8, interiorTop - 0.8);
  // 室內亮度逐級提升：Lv1 昏暗舊攤 → Lv4 燈火通明
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(W, interiorH),
    new THREE.MeshStandardMaterial({
      map: backTex, roughness: 0.9,
      emissive: 0xffffff, emissiveMap: backTex,
      emissiveIntensity: [0.24, 0.34, 0.44, 0.54][frame.level - 1] ?? 0.34,
      color: [0xb8a88f, 0xffffff, 0xffe6c8, 0xfff0d0][frame.level - 1] ?? 0xffffff,
    }),
  );
  back.position.set(cx, 0.8 + interiorH / 2, STALL_BACK_Z);
  group.add(back);
  // 招牌後方的牆面（補齊室內圖上方到棚頂的空隙）
  const upperWall = box(W, H - interiorTop + 0.1, 0.1,
    std(["#4c3c2c", "#3d3348", "#4a2430", "#241c30"][frame.level - 1] ?? "#3d3348", 0.92),
    cx, (H + interiorTop) / 2, STALL_BACK_Z - 0.03);
  group.add(upperWall);
  const sideMat = std(
    ["#5c4a34", "#4c3a2c", "#5a2e26", "#2e2438"][frame.level - 1] ?? "#4c3a2c", 0.92);
  for (const sx of [left + 0.06, right - 0.06]) {
    group.add(box(0.12, H - 0.9, 2.15, sideMat, sx, (H - 0.9) / 2 + 0.2, -2.08));
  }
  // 攤位後方暖光暈（燈光暈染的主體，逐級更亮更暖）
  const backGlow = glowSprite(
    has("neon") ? "#ff9db8" : frame.level >= 4 ? "#ffc46e" : "#ffb45e",
    W * 1.55, [0.09, 0.15, 0.2, 0.26][frame.level - 1] ?? 0.15);
  backGlow.position.set(cx, H * 0.58, -2.7);
  backGlow.scale.y = H * 1.25;
  group.add(backGlow);

  // 櫃檯：正面圖 + 木質檯面
  const counterTex = sceneCanvasTex(counterFront);
  // 只裁圖下半木櫃段當櫃檯正面（上半展示櫃由 3D 展示櫃取代）
  counterTex.repeat.set(1, 0.46);
  counterTex.offset.set(0, 0);
  const counterSide = std("#5a4030", 0.9);
  const counter = box(W, 1.06, 0.95, [
    counterSide, counterSide,
    std("#7a5a3c", 0.8), counterSide,
    new THREE.MeshStandardMaterial({
      map: counterTex, roughness: 0.85,
      emissive: 0xffffff, emissiveMap: counterTex,
      emissiveIntensity: [0.32, 0.42, 0.5, 0.58][frame.level - 1] ?? 0.42,
      color: [0xc0b096, 0xffffff, 0xffe2c4, 0xfff0d0][frame.level - 1] ?? 0xffffff,
    }),
    counterSide,
  ], cx, 0.53, -1.52);
  group.add(counter);
  // 檯面材質逐級：舊木 → 新木 → 深色漆面 → 黑檀木
  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(W + 0.26, 0.07, 1.18),
    new THREE.MeshStandardMaterial({
      map: woodTex(`counter${frame.level}`,
        ["#7a5c3e", "#8a6844", "#6e3a26", "#3a2c22"][frame.level - 1] ?? "#8a6844",
        ["#54402a", "#5f452a", "#4a2418", "#241a12"][frame.level - 1] ?? "#5f452a"),
      roughness: frame.level >= 3 ? 0.38 : 0.62,
    }),
  );
  counterTop.position.set(cx, 1.095, -1.5);
  group.add(counterTop);
  // 櫃檯鑲邊（Lv2 起）：淺木條 → 紅漆條 → 金條，上下各一道
  if (frame.level >= 2) {
    const trimMat = frame.level === 4 ? basic("#e3c98f", 1.25)
      : std(frame.level === 3 ? "#8e2320" : "#a87c4e", 0.5);
    group.add(
      box(W + 0.04, 0.075, 0.04, trimMat, cx, 1.0, -1.03),
      box(W + 0.04, 0.075, 0.04, trimMat, cx, 0.08, -1.03),
    );
  }

  // 展示櫃：只擺實際販售菜單（研發新菜就多一格，售完變暗標售完）
  const menu = frame.menu;
  const caseW = W * 0.8;
  const cols = Math.min(Math.max(menu.length, 1), 7);
  const rows = Math.ceil(Math.max(menu.length, 1) / cols);
  // 罩高壓低：罩頂在老闆胸口以下，頭肩完整露在罩子上方，
  // 不像被夾在玻璃罩中間（2026-12-29 使用者回報）
  const caseH = rows > 1 ? 0.38 : 0.3;
  const caseGroup = new THREE.Group();
  caseGroup.position.set(cx, 1.13, -1.14);
  const caseBase = box(caseW, 0.05, 0.5, std(frame.level === 1 ? "#4a3a28" : "#3a3444", 0.7), 0, 0.025, 0);
  caseGroup.add(caseBase);
  const cellW = caseW / cols;
  menu.forEach((m, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = -caseW / 2 + cellW * (col + 0.5);
    const yBase = 0.05 + (rows - 1 - row) * (caseH / rows);
    const tray = box(cellW * 0.92, 0.035, 0.42, std("#8a8f9a", 0.35, 0.75), x, yBase + 0.02, 0);
    caseGroup.add(tray);
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 10),
      std(m.soldOut ? "#6a625a" : (DISH_COLORS[m.id] ?? "#d9a05a"), 0.55),
    );
    mound.scale.set(Math.min(cellW * 0.34, 0.55), rows > 1 ? 0.06 : 0.085, 0.16);
    mound.position.set(x, yBase + 0.045, -0.03);
    caseGroup.add(mound);
    // 品項牌放櫃檯前方留白面（木櫃正面），不擠展示櫃玻璃罩
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(cellW * 0.9, 0.78), 0.24),
      new THREE.MeshBasicMaterial({ map: labelTex(m.id, m.price, m.soldOut), color: 0xffffff }),
    );
    label.position.set(cx + x, 0.58 - row * 0.3, -1.03);
    group.add(label);
  });
  // 玻璃罩：真實展示櫃的斜面玻璃（正面往後斜、頂面平、兩側梯形，
  // 背面開放給老闆取餐），不是實心方盒；細金屬框取代全邊框線，
  // 正面只留柔和反光，食物顏色不被罩住。
  const glassTopY = 0.05 + caseH;
  const frontBotZ = 0.26;
  const frontTopZ = 0.1;
  const backZ = -0.26;
  const slantLen = Math.hypot(caseH, frontBotZ - frontTopZ);
  const slantAng = -Math.atan2(frontBotZ - frontTopZ, caseH);
  const frontGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(caseW, slantLen),
    new THREE.MeshBasicMaterial({
      map: glassTex(), transparent: true, depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  frontGlass.position.set(0, 0.05 + caseH / 2, (frontBotZ + frontTopZ) / 2);
  frontGlass.rotation.x = slantAng;
  frontGlass.renderOrder = 6;
  caseGroup.add(frontGlass);
  const paneMat = new THREE.MeshBasicMaterial({
    color: 0xdfeaf2, transparent: true, opacity: 0.06,
    depthWrite: false, side: THREE.DoubleSide,
  });
  const topGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(caseW, frontTopZ - backZ), paneMat);
  topGlass.rotation.x = -Math.PI / 2;
  topGlass.position.set(0, glassTopY, (frontTopZ + backZ) / 2);
  topGlass.renderOrder = 6;
  caseGroup.add(topGlass);
  const sideShape = new THREE.Shape();
  sideShape.moveTo(frontBotZ, 0.05);
  sideShape.lineTo(frontTopZ, glassTopY);
  sideShape.lineTo(backZ, glassTopY);
  sideShape.lineTo(backZ, 0.05);
  sideShape.closePath();
  for (const sx of [-caseW / 2, caseW / 2]) {
    const sideGlass = new THREE.Mesh(new THREE.ShapeGeometry(sideShape), paneMat);
    sideGlass.rotation.y = -Math.PI / 2;
    sideGlass.position.x = sx;
    sideGlass.renderOrder = 6;
    caseGroup.add(sideGlass);
  }
  // 細框：材質逐級（木框 → 深色金屬 → 黃銅 → 金框）
  const frameMat = std(
    ["#6e5236", "#3a3644", "#8a6a34", "#c9a24e"][frame.level - 1] ?? "#3a3644",
    frame.level === 1 ? 0.8 : 0.35, frame.level === 1 ? 0 : 0.65);
  const bar = 0.035;
  caseGroup.add(
    box(caseW, bar, bar, frameMat, 0, 0.06, frontBotZ),
    box(caseW, bar, bar, frameMat, 0, glassTopY, frontTopZ),
    box(caseW, bar, bar, frameMat, 0, glassTopY, backZ),
  );
  for (const sx of [-caseW / 2, caseW / 2]) {
    const post = box(bar, slantLen, bar, frameMat,
      sx, 0.05 + caseH / 2, (frontBotZ + frontTopZ) / 2);
    post.rotation.x = slantAng;
    caseGroup.add(
      post,
      box(bar, caseH, bar, frameMat, sx, 0.05 + caseH / 2, backZ),
      box(bar, bar, frontTopZ - backZ, frameMat, sx, glassTopY, (frontTopZ + backZ) / 2),
      box(bar, bar, frontBotZ - backZ, frameMat, sx, 0.06, (frontBotZ + backZ) / 2),
    );
  }
  // 展示櫃內打光（升級後才亮，逐級更亮；Lv4 雙燈條）
  if (frame.level >= 2) {
    const strip = box(caseW * 0.96, 0.025, 0.03,
      basic("#ffe9b8", [0, 1.9, 2.3, 2.7][frame.level - 1] ?? 1.9), 0, caseH + 0.01, 0.04);
    caseGroup.add(strip);
    if (frame.level >= 4) {
      caseGroup.add(box(caseW * 0.96, 0.025, 0.03, basic("#ffe9b8", 2.2), 0, 0.09, 0.2));
    }
  }
  group.add(caseGroup);

  // 待取餐點（取餐窗旁，依即時狀態增減）
  const readyGroup = new THREE.Group();
  group.add(readyGroup);

  // 招牌
  const signW = signW0;
  const signFrameMat = std(
    frame.decorColors["wood-sign"]
      ? artOf("wood-sign").chairDark
      : ["#4a3420", "#4a3420", "#42160f", "#17131f"][frame.level - 1] ?? "#4a3420", 0.7);
  const sign = box(signW, signH0, 0.12, [
    signFrameMat, signFrameMat, signFrameMat, signFrameMat,
    new THREE.MeshBasicMaterial({
      map: signTex(frame),
      color: has("neon") || frame.level >= 3 ? 0xffffff : 0xd6d6d6,
    }),
    signFrameMat,
  ], cx, signY0, -2.05);
  if (frame.level === 1 && !has("wood-sign") && !has("neon")) sign.rotation.z = -0.028;
  group.add(sign);
  if (has("neon")) {
    const neonMat = basic(artOf("neon").flagA, 2.1, true);
    neonMats.push(neonMat);
    const fw = signW + 0.22, fh = signH0 + 0.22;
    const cy = signY0;
    group.add(
      box(fw, 0.07, 0.07, neonMat, cx, cy + fh / 2, -1.97),
      box(fw, 0.07, 0.07, neonMat, cx, cy - fh / 2, -1.97),
      box(0.07, fh, 0.07, neonMat, cx - fw / 2, cy, -1.97),
      box(0.07, fh, 0.07, neonMat, cx + fw / 2, cy, -1.97),
    );
  }

  // 遮雨棚（斜面 + 波浪簾）與支撐桿
  const awning = new THREE.Mesh(
    new THREE.PlaneGeometry(W + 0.7, 1.5),
    new THREE.MeshStandardMaterial({
      map: awningTex(frame.level, false), roughness: 0.88, side: THREE.DoubleSide,
      emissive: 0xffffff, emissiveMap: awningTex(frame.level, false),
      emissiveIntensity: 0.42,
      color: frame.level === 1 ? 0xd8c8ac : 0xffffff,
    }),
  );
  awning.rotation.x = -1.02;
  awning.position.set(cx, H + 0.1, -1.78);
  group.add(awning);
  const valance = new THREE.Mesh(
    new THREE.PlaneGeometry(W + 0.7, 0.36),
    new THREE.MeshStandardMaterial({
      map: valanceTex(frame.level), transparent: true, alphaTest: 0.45,
      emissive: 0xffffff, emissiveMap: valanceTex(frame.level),
      emissiveIntensity: 0.36,
      side: THREE.DoubleSide, roughness: 0.88,
    }),
  );
  valance.position.set(cx, H - 0.3, -1.02);
  group.add(valance);
  if (has("big-awning")) {
    const big = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 3.0, 2.3),
      new THREE.MeshStandardMaterial({
        map: awningTex(frame.level, true, frame.decorColors["big-awning"] ?? ""),
        roughness: 0.88, side: THREE.DoubleSide,
        emissive: 0xffffff,
        emissiveMap: awningTex(frame.level, true, frame.decorColors["big-awning"] ?? ""),
        emissiveIntensity: 0.42,
      }),
    );
    big.rotation.x = -0.94;
    big.position.set(cx, H + 0.42, -1.95);
    group.add(big);
    const bigValance = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 3.0, 0.4),
      new THREE.MeshStandardMaterial({
        map: valanceTex(frame.level, frame.decorColors["big-awning"] ?? ""),
        transparent: true, alphaTest: 0.45,
        emissive: 0xffffff,
        emissiveMap: valanceTex(frame.level, frame.decorColors["big-awning"] ?? ""),
        emissiveIntensity: 0.36,
        side: THREE.DoubleSide, roughness: 0.88,
      }),
    );
    bigValance.position.set(cx, H - 0.28, -0.98);
    group.add(bigValance);
  }
  // 支柱逐級：歪木桿 → 鐵桿 → 紅漆立柱（金柱頭柱礎）→ 黑金立柱
  const poleMat = std(
    ["#6e5a40", "#3d3a44", "#6e2a20", "#241c30"][frame.level - 1] ?? "#3d3a44",
    frame.level >= 3 ? 0.45 : 0.6, frame.level === 2 ? 0.4 : 0.05);
  const poleR = [0.035, 0.04, 0.075, 0.09][frame.level - 1] ?? 0.04;
  for (const px of [left + 0.12, right - 0.12]) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(poleR, poleR, H - 0.62, 10), poleMat);
    pole.position.set(px, (H - 0.62) / 2, -0.98);
    if (frame.level === 1) pole.rotation.z = px < cx ? 0.02 : -0.014;
    group.add(pole);
    if (frame.level >= 3) {
      const capMat = basic("#c9a24e", 1.1);
      group.add(
        box(0.3, 0.09, 0.3, capMat, px, H - 0.66, -0.98),
        box(0.34, 0.14, 0.34, capMat, px, 0.07, -0.98),
      );
    }
  }

  // ---- 裝潢逐級加碼（擴充不只是變寬）----
  if (frame.level === 2) {
    // 棚口兩盞紅燈籠
    addLantern(left + 0.55, H - 0.78, -0.92, 0.21, H - 0.34);
    addLantern(right - 0.55, H - 0.78, -0.92, 0.21, H - 0.34);
  }
  if (frame.level === 3) {
    // 四盞燈籠橫排
    for (const f of [0.07, 0.36, 0.64, 0.93]) {
      addLantern(left + W * f, H - 0.82, -0.9, 0.23, H - 0.36);
    }
  }
  if (frame.level >= 4) {
    // 燈籠柱：左右立柱外側各三盞串掛
    for (const px of [left - 0.3, right + 0.3]) {
      addLantern(px, H - 0.85, -0.92, 0.26, H - 0.3);
      addLantern(px, H - 1.62, -0.92, 0.26);
      addLantern(px, H - 2.39, -0.92, 0.26);
    }
    // 雙層簷：主棚上方再起一層小棚（黑金配色）+ 金脊 + 翹角
    const tier = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 0.64, 1.05),
      new THREE.MeshStandardMaterial({
        map: awningTex(4, false), roughness: 0.85, side: THREE.DoubleSide,
        emissive: 0xffffff, emissiveMap: awningTex(4, false), emissiveIntensity: 0.42,
      }),
    );
    tier.rotation.x = -1.02;
    tier.position.set(cx, H + 0.82, -1.95);
    group.add(tier);
    const tierValance = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 0.64, 0.3),
      new THREE.MeshStandardMaterial({
        map: valanceTex(4), transparent: true, alphaTest: 0.45,
        emissive: 0xffffff, emissiveMap: valanceTex(4), emissiveIntensity: 0.36,
        side: THREE.DoubleSide, roughness: 0.88,
      }),
    );
    tierValance.position.set(cx, H + 0.42, -1.42);
    group.add(tierValance);
    const ridge = box(W * 0.64 + 0.3, 0.07, 0.07, basic("#e3c98f", 1.3), cx, H + 1.22, -2.32);
    group.add(ridge);
    for (const fx of [cx - W * 0.32 - 0.12, cx + W * 0.32 + 0.12]) {
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 8), basic("#e3c98f", 1.3));
      finial.position.set(fx, H + 1.38, -2.32);
      finial.rotation.z = fx < cx ? 0.5 : -0.5;
      group.add(finial);
    }
  }
  if (frame.level >= 3) {
    // 暖簾掛攤口兩側（不擋中間出餐）
    for (const nx of [left + 0.5, left + 1.12, right - 1.12, right - 0.5]) {
      const noren = new THREE.Mesh(
        new THREE.PlaneGeometry(0.56, 0.88),
        new THREE.MeshStandardMaterial({
          map: norenTex(frame.level), roughness: 0.9, side: THREE.DoubleSide,
          emissive: 0xffffff, emissiveMap: norenTex(frame.level), emissiveIntensity: 0.3,
        }),
      );
      noren.position.set(nx, H - 1.02, -1.88);
      group.add(noren);
    }
    // 攤前紅毯
    const carpet = new THREE.Mesh(
      new THREE.PlaneGeometry(W * (frame.level >= 4 ? 0.84 : 0.72), 1.7),
      new THREE.MeshStandardMaterial({
        map: carpetTex(frame.level), roughness: 0.95,
        emissive: 0xffffff, emissiveMap: carpetTex(frame.level), emissiveIntensity: 0.18,
      }),
    );
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(cx, 0.02, -0.12);
    group.add(carpet);
  }

  // 棚下燈泡：Lv1 一顆裸燈泡，升級後整排
  if (frame.level === 1 && !has("string-lights")) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 5), basic("#17141f"));
    cord.position.set(left + W * 0.16, H - 0.85, -1.5);
    group.add(cord);
    addBulb(left + W * 0.16, H - 1.1, -1.5, "#ffe3a1", 0.055, 0.85);
  } else {
    const count = [0, 7, 9, 11][frame.level - 1] ?? 7;
    const wireMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, W * 0.92, 5), basic("#17141f"),
    );
    wireMesh.rotation.z = Math.PI / 2;
    wireMesh.position.set(cx, H - 0.94, -1.06);
    group.add(wireMesh);
    for (let i = 0; i < count; i++) {
      const x = cx - W * 0.44 + (W * 0.88) * (count === 1 ? 0.5 : i / (count - 1));
      addBulb(x, H - 1.02, -1.06, BULB_COLORS[i % BULB_COLORS.length]!);
    }
  }

  // 佈置：串燈（兩道垂掛）
  if (has("string-lights")) {
    const yTop = H + (has("big-awning") ? 0.18 : 0.34);
    const span = W + 2.6;
    for (const [x0, x1] of [[cx - span / 2, cx], [cx, cx + span / 2]] as const) {
      const pts = catenary(x0, x1, yTop, 0.52, -0.82);
      group.add(wire(pts));
      for (let i = 1; i <= 8; i++) {
        const p = pts[Math.round(i / 9 * 24)]!;
        addBulb(p.x, p.y - 0.07, p.z,
          [artOf("string-lights").accent, artOf("string-lights").flagA, artOf("string-lights").flagB][i % 3]!,
          0.058, 0.85);
      }
    }
  }

  // Lv3+ 旗幟串、Lv4 金框
  if (frame.level >= 3) {
    const pts = catenary(left - 0.3, right + 0.3, H + 0.3, 0.34, -0.9);
    group.add(wire(pts));
    const flagColors = ["#c0392b", "#e3c98f", "#4a7a8c", "#8fb8a4"];
    const tri = new THREE.BufferGeometry();
    tri.setAttribute("position", new THREE.Float32BufferAttribute(
      [-0.14, 0, 0, 0.14, 0, 0, 0, -0.34, 0], 3));
    tri.computeVertexNormals();
    for (let i = 1; i < 16; i++) {
      const p = pts[Math.round(i / 16 * 24)]!;
      const flag = new THREE.Mesh(tri, flagMat(flagColors[i % flagColors.length]!));
      flag.position.copy(p);
      group.add(flag);
    }
  }
  if (frame.level >= 4) {
    const gold = basic("#e3c98f", 1.35);
    const fw = W + 0.34;
    group.add(
      box(fw, 0.09, 0.09, gold, cx, H + 0.12, -0.92),
      box(fw, 0.09, 0.09, gold, cx, 0.06, -0.92),
      box(0.09, H + 0.1, 0.09, gold, cx - fw / 2, H / 2, -0.92),
      box(0.09, H + 0.1, 0.09, gold, cx + fw / 2, H / 2, -0.92),
    );
    for (const gx of [cx - fw / 2, cx + fw / 2]) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), gold);
      orb.position.set(gx, H + 0.12, -0.92);
      group.add(orb);
    }
  }

  // 攤邊道具：等級差異（簡陋 → 精緻）
  if (frame.level === 1) {
    // 紙箱堆（右）、紅塑膠椅 + 水桶（左）、手寫菜單紙
    const cardMat = new THREE.MeshStandardMaterial({
      map: woodTex("cardboard", "#b0824f", "#8a6538"), roughness: 0.95,
    });
    const b1 = box(0.72, 0.5, 0.58, cardMat, right + 0.42, 0.25, -1.35);
    const b2 = box(0.58, 0.42, 0.5, cardMat, right + 0.38, 0.71, -1.38);
    b2.rotation.y = 0.16;
    group.add(b1, b2);
    const stool = box(0.42, 0.09, 0.42, std("#c65a4e", 0.7), left - 0.5, 0.34, -1.1);
    group.add(stool);
    for (const [dx, dz] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]] as const) {
      group.add(box(0.06, 0.32, 0.06, std("#a8483e", 0.7), left - 0.5 + dx, 0.16, -1.1 + dz));
    }
    const bucket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.16, 0.4, 12, 1, true),
      std("#4a6a8c", 0.65),
    );
    bucket.position.set(left - 1.05, 0.2, -1.25);
    group.add(bucket);
    const menuPaper = new THREE.Mesh(
      new THREE.PlaneGeometry(0.52, 0.66),
      new THREE.MeshBasicMaterial({
        map: canvasTex("menu-paper", 192, 256, (g, w, h) => {
          g.fillStyle = "#f3ead2"; g.fillRect(0, 0, w, h);
          g.fillStyle = "#5a4020"; g.textAlign = "center";
          g.font = "900 52px sans-serif";
          g.fillText("菜單", w / 2, 66);
          g.fillStyle = "rgba(90,64,32,.75)";
          for (let i = 0; i < 4; i++) g.fillRect(34, 104 + i * 34, w - 68 - (i % 2) * 26, 9);
        }),
      }),
    );
    menuPaper.position.set(left + 0.55, 0.62, -1.02);
    menuPaper.rotation.z = -0.05;
    group.add(menuPaper);
  }
  if (frame.level >= 2) {
    // 貨箱（右側，逐級多一層）
    const crateColors = ["#3a5a8c", "#8c4a3a", "#4a7a5c"];
    const layers = frame.level >= 3 ? 3 : 2;
    for (let i = 0; i < layers; i++) {
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(0.78, 0.34, 0.56),
        new THREE.MeshStandardMaterial({
          map: woodTex(`crate${i}`, crateColors[i]!, "#2a2733"), roughness: 0.85,
        }),
      );
      crate.position.set(right + 0.48, 0.17 + i * 0.36, -1.4);
      group.add(crate);
    }
  }
  if (frame.level >= 3) {
    // 蒸籠設備（左側）
    for (let i = 0; i < 3; i++) {
      const steamer = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.24, 18),
        new THREE.MeshStandardMaterial({
          map: woodTex("bamboo", "#c8a468", "#a8844e"), roughness: 0.9,
        }),
      );
      steamer.position.set(left - 0.55, 0.14 + i * 0.26, -1.35);
      group.add(steamer);
    }
    const lid = new THREE.Mesh(
      new THREE.ConeGeometry(0.44, 0.2, 18), std("#b08c54", 0.9),
    );
    lid.position.set(left - 0.55, 0.98, -1.35);
    group.add(lid);
  }

  // 佈置：座位區（紅塑膠椅小桌，客人買完坐下吃）
  if (has("seats")) {
    for (const spot of SEAT_SPOTS) {
      const sx = worldX(spot.x);
      const sz = worldZ(spot.y) + 0.55;
      const table = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.46, 0.06, 18), std("#e8e2d4", 0.6),
      );
      table.position.set(sx, 0.56, sz);
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.48, 0.035, 18),
        std(artOf("seats").chair, 0.65));
      rim.position.set(sx, 0.515, sz);
      group.add(rim);
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.54, 8), std("#8a8f9a", 0.4, 0.7),
      );
      leg.position.set(sx, 0.27, sz);
      group.add(table, leg);
      for (const [dx, dz] of [[-0.62, 0.18], [0.62, 0.18], [0, -0.66]] as const) {
        group.add(box(0.4, 0.08, 0.4, std(artOf("seats").chair, 0.7), sx + dx, 0.33, sz + dz));
        group.add(box(0.32, 0.3, 0.32, std(artOf("seats").chairDark, 0.75), sx + dx, 0.15, sz + dz));
      }
    }
  }

  // 前景擺設（馬路另一側，2026-12-29）：隨攤位等級逐級疊加，
  // 把手機直式畫面下方空間用起來，也做出前後景層次。
  // 全部低矮或靠邊，不擋排隊與櫃檯；燈泡/燈籠沿用呼吸閃爍。
  {
    const lv = frame.level;
    const frontTable = (x: number, z: number) => {
      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(0.52, 0.52, 0.06, 18), std("#e8e2d4", 0.6));
      top.position.set(x, 0.58, z);
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 0.56, 8), std("#8a8f9a", 0.4, 0.7));
      leg.position.set(x, 0.28, z);
      group.add(top, leg);
      // 左右兩椅是真的可坐座位（frontSeatSpots 同座標），前椅純裝飾
      for (const [dx, dz] of [[-0.7, 0.22], [0.7, 0.22], [0, 0.78]] as const) {
        group.add(box(0.44, 0.08, 0.44, std(theme.chair, 0.7), x + dx, 0.34, z + dz));
        group.add(box(0.35, 0.32, 0.35, std(theme.chairDark, 0.8), x + dx, 0.16, z + dz));
      }
      // 桌上小燈：夜市座位區的暖點（跟著換色）
      addBulb(x, 0.72, z, theme.accent, 0.05, 0.7);
    };
    const planter = (x: number, z: number, w = 1.5) => {
      group.add(box(w, 0.5, 0.7, std("#3d3444", 0.9), x, 0.25, z));
      const n = Math.max(3, Math.round(w / 0.32));
      for (let i = 0; i < n; i++) {
        const bush = new THREE.Mesh(
          new THREE.SphereGeometry(0.27 + (i % 3) * 0.06, 10, 8),
          std(i % 2 ? "#33503e" : "#3d5c46", 0.95));
        bush.position.set(x - w / 2 + 0.22 + i * ((w - 0.44) / Math.max(1, n - 1)), 0.66, z + (i % 2) * 0.12);
        bush.scale.y = 0.78;
        group.add(bush);
      }
    };
    const flagPole = (x: number, z: number, color: string) => {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.045, 2.6, 8), std("#4a4038", 0.7));
      pole.position.set(x, 1.3, z);
      group.add(pole);
      const flag = box(0.62, 0.4, 0.03, std(color, 0.85), x + (x < 0 ? 0.34 : -0.34), 2.32, z);
      flag.rotation.y = x < 0 ? 0.25 : -0.25;
      group.add(flag);
      addBulb(x, 2.68, z, "#ffce8a", 0.045, 0.6);
    };
    const lanternPillar = (x: number, z: number) => {
      group.add(box(0.34, 0.5, 0.34, std("#5a4632", 0.9), x, 0.25, z));
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.09, 2.5, 10), std(theme.post, 0.75));
      post.position.set(x, 1.7, z);
      group.add(post);
      group.add(box(0.9, 0.09, 0.12, std(theme.post, 0.75), x, 2.92, z));
      addLantern(x - 0.34, 2.52, z, 0.21, 2.9, theme.chair);
      addLantern(x + 0.34, 2.52, z, 0.21, 2.9, theme.chair);
      addLantern(x, 1.95, z, 0.17, undefined, theme.flagA);
    };

    // 前景桌（Lv1 兩桌、Lv3 四桌）：座標與模擬座位共用 FRONT_TABLES，
    // 客人買完會真的走過來坐下吃，備料畫面也有常駐食客。
    for (const t of FRONT_TABLES) {
      if (lv >= t.level) frontTable(t.x, t.z);
    }
    if (lv >= 2) {
      // Lv2：植栽 + 旗幟（旗色跟著換色）
      // 中間走道（x≈-0.9）留給客人入座/離座，植栽移到左側邊緣
      planter(-4.15, 3.3, 1.4);
      planter(2.3, 2.6, 1.2);
      flagPole(-3.5, 2.5, theme.flagA);
      flagPole(2.7, 2.7, theme.flagB);
    }
    if (lv >= 3) {
      // Lv3：燈籠柱（柱色跟著換色）
      lanternPillar(-3.3, 3.0);
      lanternPillar(2.0, 3.3);
    }
    if (lv >= 4) {
      // Lv4：前景拱門 + 霓虹地貼
      for (const sx of [-3.6, 2.9]) {
        group.add(box(0.42, 3.5, 0.42, std("#241c30", 0.8), sx, 1.75, 3.6));
        group.add(box(0.56, 0.3, 0.56, std(theme.accent, 0.45, 0.35), sx, 3.55, 3.6));
        addLantern(sx, 3.05, 3.6, 0.24, undefined, theme.chair);
      }
      group.add(box(6.9, 0.34, 0.4, std("#241c30", 0.8), -0.35, 3.82, 3.6));
      for (let i = 0; i < 9; i++) {
        addBulb(-3.15 + i * 0.7, 3.58, 3.65, i % 2 ? "#ffd98a" : "#ff9a7a", 0.05, 0.75);
      }
      for (const [x, z, c] of [[-0.6, 2.5, theme.flagA], [1.8, 2.3, theme.flagB]] as const) {
        const strip = new THREE.Mesh(
          new THREE.PlaneGeometry(2.4, 0.16),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(c).multiplyScalar(1.3),
            transparent: true, opacity: 0.55,
            blending: THREE.AdditiveBlending, depthWrite: false,
          }));
        strip.rotation.x = -Math.PI / 2;
        strip.rotation.z = 0.35;
        strip.position.set(x, 0.03, z);
        strip.renderOrder = 2;
        group.add(strip);
      }
    }
    if (lv >= 5) {
      // Lv5：噴泉小景 + 前景拍照牆
      const fx = 2.8, fz = 2.35;
      const basin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 0.95, 0.42, 20), std("#4a4458", 0.85));
      basin.position.set(fx, 0.21, fz);
      const water = new THREE.Mesh(
        new THREE.CylinderGeometry(0.74, 0.74, 0.05, 20),
        new THREE.MeshStandardMaterial({
          color: "#3a6a8c", roughness: 0.15, metalness: 0.1,
          emissive: "#1d3a52", emissiveIntensity: 0.7,
        }));
      water.position.set(fx, 0.42, fz);
      const spout = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.12, 0.7, 10), std("#5a5468", 0.8));
      spout.position.set(fx, 0.75, fz);
      group.add(basin, water, spout);
      addBulb(fx, 1.22, fz, "#a8d8ff", 0.06, 1.0);
      const wall = new THREE.Group();
      wall.add(box(1.5, 2.0, 0.07, [
        std("#8c5a6e", 0.8), std("#8c5a6e", 0.8), std("#8c5a6e", 0.8), std("#8c5a6e", 0.8),
        new THREE.MeshBasicMaterial({
        map: photoWallTex(frame.decorColors["photo-wall"] ?? ""),
      }),
        std("#8c5a6e", 0.8),
      ], 0, 1.15, 0));
      wall.add(box(0.08, 0.5, 0.08, std("#6e5a40", 0.85), -0.58, 0.25, -0.16));
      wall.add(box(0.08, 0.5, 0.08, std("#6e5a40", 0.85), 0.58, 0.25, -0.16));
      wall.position.set(-3.7, 0, 2.45);
      wall.rotation.y = 0.42;
      group.add(wall);
      addBulb(-3.7, 2.32, 2.6, "#ffb3c6", 0.045, 0.7);
    }
    if (lv >= 6) {
      // Lv6：舞台燈 + 煙火台
      for (const [x, c] of [[-3.9, "#ff8fab"], [3.2, "#7ad9c2"]] as const) {
        const truss = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.06, 3.2, 8), std("#2c2a34", 0.6, 0.5));
        truss.position.set(x, 1.6, 3.2);
        group.add(truss);
        group.add(box(0.34, 0.26, 0.34, std("#1c1a23", 0.7), x, 3.3, 3.2));
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.85, 3.0, 18, 1, true),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(c), transparent: true, opacity: 0.13,
            blending: THREE.AdditiveBlending, depthWrite: false,
            side: THREE.DoubleSide,
          }));
        cone.position.set(x + (x < 0 ? 0.55 : -0.55), 1.85, 3.0);
        cone.rotation.z = x < 0 ? -0.36 : 0.36;
        cone.renderOrder = 3;
        group.add(cone);
        addBulb(x, 3.3, 3.35, c, 0.07, 1.1);
      }
      const stand = box(1.1, 0.5, 0.6, std("#5a4632", 0.9), -3.1, 0.25, 3.85);
      group.add(stand);
      for (let i = 0; i < 4; i++) {
        const tube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.07, 0.07, 0.55, 10),
          std(["#c65a4e", "#c9a24e", "#3a6a8c", "#7a4a8c"][i]!, 0.8));
        tube.position.set(-3.45 + i * 0.24, 0.72, 3.85);
        tube.rotation.z = (i - 1.5) * 0.09;
        group.add(tube);
      }
    }
  }

  // 佈置：打卡牆（攤位左側）
  if (has("photo-wall")) {
    const wall = new THREE.Group();
    const board = box(1.45, 1.95, 0.07, [
      std(artOf("photo-wall").chair, 0.8), std(artOf("photo-wall").chair, 0.8), std(artOf("photo-wall").chair, 0.8), std(artOf("photo-wall").chair, 0.8),
      new THREE.MeshBasicMaterial({
        map: photoWallTex(frame.decorColors["photo-wall"] ?? ""),
      }),
      std(artOf("photo-wall").chairDark, 0.8),
    ], 0, 1.12, 0);
    wall.add(board);
    wall.add(box(0.08, 0.5, 0.08, std(artOf("photo-wall").post, 0.85), -0.55, 0.25, -0.16));
    wall.add(box(0.08, 0.5, 0.08, std(artOf("photo-wall").post, 0.85), 0.55, 0.25, -0.16));
    wall.position.set(-8.55, 0, -0.85);
    wall.rotation.y = 0.34;
    group.add(wall);
    addBulb(-8.55, 2.28, -0.7, artOf("photo-wall").accent, 0.04, 0.6);
  }

  // 佈置：廟口燈籠柱（攤位兩側高柱，整條街都看得到）
  if (has("lantern-towers")) {
    for (const x of [left - 0.85, right + 0.85]) {
      group.add(box(0.5, 0.6, 0.5, std(artOf("lantern-towers").post, 0.9), x, 0.3, -0.7));
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.12, 3.6, 10), std(artOf("lantern-towers").post, 0.8));
      post.position.set(x, 2.3, -0.7);
      group.add(post);
      group.add(box(1.5, 0.12, 0.16, std(artOf("lantern-towers").chairDark, 0.8), x, 4.05, -0.7));
      addLantern(x - 0.55, 3.55, -0.7, 0.3, 4.0, artOf("lantern-towers").chair);
      addLantern(x + 0.55, 3.55, -0.7, 0.3, 4.0, artOf("lantern-towers").chair);
      addLantern(x, 2.75, -0.7, 0.24, undefined, artOf("lantern-towers").flagA);
      addBulb(x, 4.3, -0.7, artOf("lantern-towers").accent, 0.06, 0.9);
    }
  }

  // 佈置：霸主金招牌（招牌上方金匾 + 金燈）
  if (has("golden-sign")) {
    const plaque = box(3.0, 0.58, 0.14, [
      std(artOf("golden-sign").chairDark, 0.4, 0.6), std(artOf("golden-sign").chairDark, 0.4, 0.6),
      std(artOf("golden-sign").chairDark, 0.4, 0.6), std(artOf("golden-sign").chairDark, 0.4, 0.6),
      new THREE.MeshStandardMaterial({
        color: artOf("golden-sign").accent, roughness: 0.3, metalness: 0.65,
        emissive: artOf("golden-sign").chair, emissiveIntensity: 0.55,
      }),
      std(artOf("golden-sign").chairDark, 0.4, 0.6),
    ], cx, H + 0.42, -1.9);
    group.add(plaque);
    for (let i = 0; i < 7; i++) {
      addBulb(cx - 1.35 + i * 0.45, H + 0.42, -1.78, artOf("golden-sign").accent, 0.05, 0.85);
    }
  }

  // 收藏：廟口戲台（攤位左後方，布袋戲台 + 彩樓屋頂）
  if (has("stage")) {
    const sx = left - 2.1, sz = -2.7;
    group.add(box(2.9, 0.35, 1.5, std(artOf("stage").post, 0.9), sx, 0.55, sz));
    group.add(box(2.7, 1.5, 0.12, std(artOf("stage").chairDark, 0.85), sx, 1.5, sz - 0.65));
    group.add(box(1.9, 0.95, 0.06, std(artOf("stage").accent, 0.85), sx, 1.55, sz - 0.57));
    for (const dx of [-1.3, 1.3]) {
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.09, 2.3, 8), std(artOf("stage").post, 0.8));
      pillar.position.set(sx + dx, 1.85, sz + 0.6);
      group.add(pillar);
      addLantern(sx + dx, 2.45, sz + 0.6, 0.2, 2.95, artOf("stage").chair);
    }
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(2.35, 0.85, 4), std(artOf("stage").chair, 0.85));
    roof.position.set(sx, 3.35, sz);
    roof.rotation.y = Math.PI / 4;
    roof.scale.z = 0.62;
    group.add(roof);
    addBulb(sx, 3.95, sz, artOf("stage").accent, 0.07, 1.1);
    addBulb(sx - 0.7, 1.9, sz + 0.2, artOf("stage").flagA, 0.05, 0.8);
    addBulb(sx + 0.7, 1.9, sz + 0.2, artOf("stage").flagB, 0.05, 0.8);
  }

  // 收藏：夜市摩天輪（右後方地標，燈泡座艙圍一圈）
  if (has("ferris")) {
    const fx = right + 3.1, fy = 3.1, fz = -3.6, fr = 2.25;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(fr, 0.045, 8, 48), std(artOf("ferris").flagB, 0.45, 0.4));
    rim.position.set(fx, fy, fz);
    group.add(rim);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const gx = fx + Math.cos(a) * fr, gy = fy + Math.sin(a) * fr;
      const spoke = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, fr, 5), std(artOf("ferris").post, 0.6, 0.3));
      spoke.position.set(fx + Math.cos(a) * fr / 2, fy + Math.sin(a) * fr / 2, fz);
      spoke.rotation.z = a - Math.PI / 2;
      group.add(spoke);
      group.add(box(0.42, 0.36, 0.3,
        std(i % 2 ? artOf("ferris").accent : artOf("ferris").flagA, 0.7), gx, gy - 0.28, fz));
      addBulb(gx, gy, fz + 0.1, i % 2 ? artOf("ferris").accent : artOf("ferris").flagA, 0.055, 0.9);
    }
    for (const dx of [-1.15, 1.15]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.09, 3.4, 8), std(artOf("ferris").chairDark, 0.7, 0.3));
      leg.position.set(fx + dx / 2, 1.55, fz);
      leg.rotation.z = dx < 0 ? -0.35 : 0.35;
      group.add(leg);
    }
    addBulb(fx, fy, fz + 0.12, artOf("ferris").accent, 0.09, 1.3);
  }

  // 收藏：整條街燈海（頭頂三排垂弧燈串，包下整條街）
  if (has("light-sea")) {
    const colors = [artOf("light-sea").accent, artOf("light-sea").flagA, artOf("light-sea").flagB, artOf("light-sea").chair];
    for (let row = 0; row < 3; row++) {
      const yTop = 5.35 + row * 0.55;
      const z = -2.4 + row * 1.35;
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const x = -8.6 + t * 15.2;
        const sag = Math.sin(t * Math.PI) * 0.55;
        addBulb(x, yTop - sag, z, colors[(i + row) % 4]!, 0.05, 0.8);
      }
    }
  }

  // 收藏：分店加盟（右側小分攤，配色染棚/招牌/櫃檯）
  if (has("branch")) {
    const bx = right + 2.3, bz = -1.1;
    const art = artOf("branch");
    group.add(box(2.2, 1.05, 0.9, std(art.chairDark, 0.85), bx, 0.55, bz));
    group.add(box(2.3, 0.14, 1.0, std(art.accent, 0.6), bx, 1.14, bz));
    for (const dx of [-1.0, 1.0]) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 2.2, 8), std(art.post, 0.8));
      pole.position.set(bx + dx, 1.1, bz + 0.42);
      group.add(pole);
    }
    const roof = box(2.7, 0.1, 1.5, std(art.chair, 0.85), bx, 2.28, bz + 0.1);
    roof.rotation.x = -0.22;
    group.add(roof);
    group.add(box(1.9, 0.42, 0.08, std(art.flagA, 0.7), bx, 1.88, bz + 0.48));
    addBulb(bx - 0.8, 1.62, bz + 0.55, art.accent, 0.05, 0.8);
    addBulb(bx, 1.62, bz + 0.55, art.flagB, 0.05, 0.8);
    addBulb(bx + 0.8, 1.62, bz + 0.55, art.accent, 0.05, 0.8);
    addLantern(bx - 1.15, 1.95, bz + 0.45, 0.17, 2.2, art.chair);
    addLantern(bx + 1.15, 1.95, bz + 0.45, 0.17, 2.2, art.chair);
  }

  // 收藏：夜市廣場冠名（頭頂冠名拱門橫幅，配色染橫幅/柱/燈）
  if (has("plaza")) {
    const art = artOf("plaza");
    for (const px of [-6.1, 5.1]) {
      group.add(box(0.5, 4.9, 0.5, std(art.post, 0.85), px, 2.45, 0.9));
      group.add(box(0.72, 0.34, 0.72, std(art.chairDark, 0.8), px, 5.0, 0.9));
      addLantern(px, 4.35, 1.25, 0.22, 4.85, art.chair);
    }
    group.add(box(11.9, 0.85, 0.24, std(art.chair, 0.8), -0.5, 5.35, 0.9));
    group.add(box(11.9, 0.16, 0.28, std(art.accent, 0.6), -0.5, 4.86, 0.9));
    for (let i = 0; i < 11; i++) {
      addBulb(-5.6 + i * 1.02, 5.35, 1.08,
        i % 2 ? art.accent : art.flagB, 0.055, 0.85);
    }
  }

  // 今日售完牌（狀態切換顯示）
  const soldOutSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 0.585),
    new THREE.MeshBasicMaterial({ map: soldOutTex(), transparent: true }),
  );
  soldOutSign.position.set(cx, 1.98, -0.88);
  soldOutSign.rotation.z = -0.07;
  soldOutSign.visible = false;
  group.add(soldOutSign);

  // 攤位主燈 + 霓虹燈（主燈逐級更亮）
  const stallLight = new THREE.PointLight(
    0xffb45e, [13, 19, 24, 29, 34, 40][frame.level - 1] ?? 19, 17, 1.9,
  );
  stallLight.position.set(cx, 2.45, -1.15);
  group.add(stallLight);
  let neonLight: THREE.PointLight | null = null;
  if (has("neon")) {
    neonLight = new THREE.PointLight(new THREE.Color(artOf("neon").flagA), 15, 13, 1.9);
    neonLight.position.set(cx, H - 0.7, -1.5);
    group.add(neonLight);
  }

  return { group, soldOutSign, readyGroup, bulbs, neonMats, stallLight, neonLight, backGlow };
}

// ------------------------------------------------------------ tilt-shift
// HD-2D 景深：焦點帶（攤位與排隊區）銳利，畫面上下緣（遠景街道與
// 前景地面）漸進模糊，做出微縮模型感；同一個 pass 順便做暗角與調色。
const TiltShiftShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uBlur: { value: 0.0026 },
    uAspect: { value: 1.6 },
    uFocusY: { value: 0.47 },
    uFocusRange: { value: 0.46 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uBlur;
    uniform float uAspect;
    uniform float uFocusY;
    uniform float uFocusRange;
    varying vec2 vUv;
    void main() {
      float dist = abs(vUv.y - uFocusY);
      float f = smoothstep(uFocusRange * 0.5, 0.66, dist);
      float blur = f * uBlur;
      vec2 px = vec2(blur / uAspect, blur);
      vec4 col = texture2D(tDiffuse, vUv) * 0.24;
      col += texture2D(tDiffuse, vUv + px * vec2( 0.94,  0.34)) * 0.095;
      col += texture2D(tDiffuse, vUv + px * vec2(-0.94,  0.34)) * 0.095;
      col += texture2D(tDiffuse, vUv + px * vec2( 0.34,  0.94)) * 0.095;
      col += texture2D(tDiffuse, vUv + px * vec2(-0.34,  0.94)) * 0.095;
      col += texture2D(tDiffuse, vUv + px * vec2( 0.94, -0.34)) * 0.095;
      col += texture2D(tDiffuse, vUv + px * vec2(-0.94, -0.34)) * 0.095;
      col += texture2D(tDiffuse, vUv + px * vec2( 0.34, -0.94)) * 0.095;
      col += texture2D(tDiffuse, vUv + px * vec2(-0.34, -0.94)) * 0.095;
      // 暖色調色 + 飽和度微升（夜市燈光感）
      float lum = dot(col.rgb, vec3(0.299, 0.587, 0.114));
      col.rgb = mix(vec3(lum), col.rgb, 1.07);
      col.rgb *= vec3(1.045, 1.0, 0.945);
      // 暗角
      float vig = smoothstep(1.02, 0.42, length((vUv - 0.5) * vec2(1.12, 1.34)));
      col.rgb *= mix(0.68, 1.0, vig);
      gl_FragColor = col;
    }`,
};

type Quality = "high" | "medium" | "low";

/** 每次進入偵測裝置（GPU 型號/核心/記憶體/DPR/省流量）決定起始畫質，
 *  之後再以實際幀時間自動升降級：跑得順升到偵測上限、掉幀就降。
 *  桌面 high 只提高渲染像素上限（不開後製，避開部分桌面 GPU 人物
 *  不顯示的舊問題）；手機 high 才加 Bloom/移軸。 */
interface DeviceProfile {
  quality: Quality;
  ceiling: Quality;
  gpu: string;
  cores: number;
  memoryGb: number | null;
  mobile: boolean;
}

function detectDevice(renderer: THREE.WebGLRenderer): DeviceProfile {
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  const mobile = /Android|iPhone|iPad|iPod/i.test(nav.userAgent);
  const cores = nav.hardwareConcurrency || 4;
  const memoryGb = nav.deviceMemory ?? null;
  let gpu = "unknown";
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (dbg) gpu = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL));
  } catch { /* 偵測失敗就用核心數判斷 */ }
  const g = gpu.toLowerCase();
  const strongGpu = /geforce (rtx|gtx 1[6-9]|gtx [2-9]\d)|radeon rx|apple m[1-9]|adreno \(tm\) [7-9]\d\d|mali-g7[1-9]\d|xclipse/.test(g);
  const weakGpu = /intel.*hd graphics [2-6]\d\d|mali-g5[0-9]|mali-t|powervr|adreno \(tm\) [1-5]\d\d|swiftshader|llvmpipe/.test(g);
  let quality: Quality = "medium";
  if (nav.connection?.saveData || weakGpu || cores <= 2
    || (memoryGb !== null && memoryGb <= 2)) {
    quality = "low";
  } else if (!mobile && (strongGpu || (cores >= 8 && (memoryGb === null || memoryGb >= 8)))) {
    quality = "high";
  } else if (mobile && strongGpu && cores >= 6) {
    quality = "high";
  }
  // 上限比起始高一級：幀時間持續優秀才升，不靠猜測硬上
  const ceiling: Quality = quality === "low" ? "medium" : "high";
  return { quality, ceiling, gpu, cores, memoryGb, mobile };
}

interface CharRig {
  group: THREE.Group;
  flip: THREE.Group;
  glow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  body: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  body2: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  geometry2: THREE.PlaneGeometry;
  lastNextSrc: string;
  reflection: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  shadow: THREE.Mesh;
  halo: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  emote: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  bag: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  plate: THREE.Sprite;
  plateLook: string;
  geometry: THREE.PlaneGeometry;
  lastSrc: string;
  lastAtlasKey: string;
  lastBagDish: string;
}

interface StaffRig {
  group: THREE.Group;
  body: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  body2: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  geometry: THREE.PlaneGeometry;
  geometry2: THREE.PlaneGeometry;
  lastSrc: string;
  lastNextSrc: string;
  lastAtlasKey: string;
}

export function Hd2dStage(props: {
  frame: HdFrame;
  projectionRef: MutableRefObject<ProjectionRef>;
  onFallback: () => void;
  /** 手動畫質：auto 依裝置+掉幀自動降級；手動指定不自動降 */
  qualityMode?: QualityMode;
  /** 暫停渲染迴圈（成長面板開啟時）：面板只看靜態預覽圖，
   *  主場景停畫省 GPU，關閉面板自動恢復。 */
  paused?: boolean;
  /** 紫卡以上客人鏡頭特寫開始/結束時回報客人 id（null = 特寫結束），
   *  上層據此在特寫客人頭上掛人名牌（2027-01-02 使用者：拉近鏡頭
   *  要有人名）。只在變化時呼叫，不逐幀通知。 */
  onFocusGuest?: (id: number | null) => void;
  /** 目前進駐縣市 id：攤位後方背景依縣市換專屬地標圖（22 縣市各一張，
   *  2027-01-02 使用者）。切換縣市只換貼圖，不重建舞台。 */
  countyId?: string;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef(props.frame);
  frameRef.current = props.frame;
  const fallbackRef = useRef(props.onFallback);
  fallbackRef.current = props.onFallback;
  const focusGuestRef = useRef(props.onFocusGuest);
  focusGuestRef.current = props.onFocusGuest;
  const pausedRef = useRef(props.paused ?? false);
  pausedRef.current = props.paused ?? false;
  const countyRef = useRef(props.countyId ?? "");
  countyRef.current = props.countyId ?? "";
  const projRef = props.projectionRef;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true, alpha: false,
      });
    } catch {
      fallbackRef.current();
      return;
    }
    let shaderErrorCount = 0;
    let shaderErrorSample = "";
    renderer.debug.onShaderError = (_gl, _program, _vs, _fs) => {
      shaderErrorCount += 1;
      if (!shaderErrorSample) shaderErrorSample = "shader compile/link error";
    };
    maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x201d2e);
    host.appendChild(renderer.domElement);
    // 診斷先寫掛載資訊：rAF 若被瀏覽器節流/迴圈異常，面板仍有資料
    {
      const gl0 = renderer.getContext();
      const dbg0 = gl0.getExtension("WEBGL_debug_renderer_info");
      (window as unknown as { __hdDiag?: unknown }).__hdDiag = {
        status: "stage-mounted",
        gpu: dbg0 ? String(gl0.getParameter(dbg0.UNMASKED_RENDERER_WEBGL)) : "unknown",
        webgl: String(gl0.getParameter(gl0.VERSION)),
        maxTexture: gl0.getParameter(gl0.MAX_TEXTURE_SIZE),
        dpr: window.devicePixelRatio,
      };
    }
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x272238, 14, 30);
    const camera = new THREE.PerspectiveCamera(38, 1.6, 3, 45) // near/far 收窄：舊 0.1/80 深度精度差，重疊立牌 z-fighting 閃爍;

    // ---- 環境：縣市專屬遠景（22 縣市各一張地標背景）、地面、前景燈柱
    // 平面 36×17：與貼圖取樣區（全寬 × 高 86%）長寬比幾乎一致，
    // 地標不被橫向拉寬；舊版 48 寬手機直向只看得到中央約兩成，
    // 縣市地標常被裁掉，36 寬看得到約三成、桌面約三分之二。
    // 中心 y 4.6 讓地標頂部（101/大佛/熱氣球）進得了畫面上緣。
    const backdropMat = new THREE.MeshBasicMaterial({
      // fog:false——背景在霧的遠端，開霧整片街道被吃成暗紫（使用者截圖）；
      // 背景圖本身已有夜色，染色只輕壓不蓋掉店面燈光。
      color: 0xb9c1d9, fog: false,
    });
    let backdropCounty = "";
    const applyBackdrop = (countyId: string) => {
      backdropCounty = countyId;
      const tex = sceneCanvasTex(countyBackground(countyId));
      tex.repeat.set(1, 0.86);
      tex.offset.set(0, 0.14);
      const swap = () => {
        if (backdropCounty !== countyId) return;
        backdropMat.map = tex;
        backdropMat.needsUpdate = true;
      };
      // 切換縣市時新圖還沒載完就先留舊背景，不閃佔位棕色；
      // 首掛載沒有舊圖可留，直接上佔位圖等載入完成自動換真圖。
      if (tex.userData.ready || !backdropMat.map) swap();
      else void (tex.userData.readyPromise as Promise<void> | undefined)?.then(swap);
    };
    applyBackdrop(countyRef.current);
    const backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 17),
      backdropMat,
    );
    backdrop.position.set(0, 4.6, -9.4);
    scene.add(backdrop);
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex(frameRef.current), roughness: 0.52, metalness: 0.05,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 21.4), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, 1.3);
    scene.add(ground);
    // 地面反光：攤位暖光在濕潤地面上的拉長倒影光暈
    const sheen = new THREE.Mesh(
      new THREE.PlaneGeometry(13, 5.5),
      new THREE.MeshBasicMaterial({
        map: glowTex(), color: 0xffb36b, transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }),
    );
    sheen.rotation.x = -Math.PI / 2;
    sheen.position.set(-0.4, 0.02, 0.9);
    sheen.renderOrder = 1;
    scene.add(sheen);
    let groundKey = "";

    // 前景框景：燈柱 + 植栽（被景深模糊，做出層次）
    for (const side of [-1, 1] as const) {
      const post = new THREE.Group();
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.06, 3.4, 8), std("#2c2a34", 0.6, 0.5),
      );
      pole.position.y = 1.7;
      post.add(pole);
      const lampBall = new THREE.Mesh(
        new THREE.SphereGeometry(0.17, 14, 10), basic("#ffd98a", 1.8),
      );
      lampBall.position.y = 3.5;
      post.add(lampBall);
      const lampGlow = glowSprite("#ffce8a", 1.7, 0.55);
      lampGlow.position.y = 3.5;
      post.add(lampGlow);
      const planter = box(1.5, 0.55, 0.8, std("#3d3444", 0.9), 0, 0.27, 0.35);
      post.add(planter);
      for (let i = 0; i < 5; i++) {
        const bush = new THREE.Mesh(
          new THREE.SphereGeometry(0.3 + (i % 3) * 0.07, 10, 8),
          std(i % 2 ? "#33503e" : "#3d5c46", 0.95),
        );
        bush.position.set(-0.55 + i * 0.28, 0.72, 0.35 + (i % 2) * 0.14);
        bush.scale.y = 0.78;
        post.add(bush);
      }
      post.position.set(side * 8.4, 0, 5.4);
      post.scale.setScalar(1.25);
      scene.add(post);
    }

    // ---- 燈光：夜空環境光 + 月光 + 前景冷色補光（攤位主燈在攤位群組裡）
    scene.add(new THREE.HemisphereLight(0x8fa3cc, 0x3a2c22, 0.62));
    const moon = new THREE.DirectionalLight(0xafc4ff, 0.85);
    moon.position.set(-7, 11, 5);
    scene.add(moon);
    const guestSpot = new THREE.PointLight(0xffd98a, 0, 7, 1.8);
    scene.add(guestSpot);
    const fill = new THREE.PointLight(0x7a86c8, 16, 26, 1.8);
    fill.position.set(6.5, 4.5, 8.5);
    scene.add(fill);

    // ---- 浮塵光點（HD-2D 氛圍）
    const moteCount = 90;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = -10 + ((i * 37) % 200) / 10;
      motePos[i * 3 + 1] = 0.4 + ((i * 53) % 40) / 10;
      motePos[i * 3 + 2] = -3.5 + ((i * 29) % 70) / 10;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
    const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
      map: glowTex(), color: 0xffd9a0, size: 0.09, transparent: true,
      opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false,
      sizeAttenuation: true,
    }));
    scene.add(motes);

    // ---- 雨
    const rainCount = 650;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = -11 + ((i * 41) % 220) / 10;
      rainPos[i * 3 + 1] = ((i * 67) % 85) / 10;
      rainPos[i * 3 + 2] = -4 + ((i * 31) % 90) / 10;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
    const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({
      map: rainTex(), color: 0xcfe4ff, size: 0.42, transparent: true,
      opacity: 0.55, depthWrite: false, sizeAttenuation: true,
    }));
    rain.visible = false;
    scene.add(rain);

    // ---- 蒸氣池
    interface SteamPuff { sprite: THREE.Sprite; age: number; life: number; x: number; z: number; drift: number }
    const steamPool: SteamPuff[] = [];
    for (let i = 0; i < 26; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex(), color: 0xf4f0e8, transparent: true, opacity: 0,
        depthWrite: false,
      }));
      sprite.visible = false;
      scene.add(sprite);
      steamPool.push({ sprite, age: 99, life: 1.6, x: 0, z: 0, drift: 0 });
    }
    let steamTimer = 0;

    // ---- 煙火池（結算/升級慶祝）
    const FW = 360;
    const fwPos = new Float32Array(FW * 3).fill(-50);
    const fwVel = new Float32Array(FW * 3);
    const fwLife = new Float32Array(FW);
    const fwGeo = new THREE.BufferGeometry();
    fwGeo.setAttribute("position", new THREE.BufferAttribute(fwPos, 3));
    const fireworks = new THREE.Points(fwGeo, new THREE.PointsMaterial({
      map: glowTex(), color: 0xffd98a, size: 0.16, transparent: true,
      opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    fireworks.frustumCulled = false;
    scene.add(fireworks);
    let fwCursor = 0;
    const burstFirework = (cx: number, cy: number, cz: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const j = fwCursor; fwCursor = (fwCursor + 1) % FW;
        const a = Math.random() * Math.PI * 2;
        const sp = 1.2 + Math.random() * 2.2;
        fwPos[j*3] = cx; fwPos[j*3+1] = cy; fwPos[j*3+2] = cz;
        fwVel[j*3] = Math.cos(a) * sp;
        fwVel[j*3+1] = Math.sin(a) * sp * 0.8 + 0.6;
        fwVel[j*3+2] = (Math.random() - 0.5) * 0.6;
        fwLife[j] = 1.1 + Math.random() * 0.7;
      }
    };

    // ---- 攤位（key 變了才重建）
    let stall: StallRefs | null = null;
    let stallKey = "";
    const syncStall = (frame: HdFrame) => {
      const key = [
        frame.level, frame.stallName,
        Math.round(frame.reputation / 20),
        frame.decor.join(","),
        frame.frontTheme,
        JSON.stringify(frame.decorColors),
        frame.menu.map((m) => `${m.id}:${m.name}:${m.price}:${m.soldOut ? 1 : 0}`).join(","),
      ].join("|");
      if (key !== stallKey) {
        stallKey = key;
        if (stall) {
          scene.remove(stall.group);
          disposeGroup(stall.group);
        }
        stall = buildStall(frame);
        scene.add(stall.group);
      }
      const gKey = `${frame.level}|${frame.decor.includes("neon") ? 1 : 0}|${frame.decor.includes("string-lights") || frame.level >= 2 ? 1 : 0}`;
      if (gKey !== groundKey) {
        groundKey = gKey;
        groundMat.map = groundTex(frame);
        groundMat.needsUpdate = true;
      }
      if (!stall) return;
      stall.soldOutSign.visible = frame.serving && frame.soldOutShown;
      // 待取餐點碗
      const ready = frame.readyDishIds.slice(0, 4);
      const readyKey = ready.join(",");
      if (stall.readyGroup.userData.key !== readyKey) {
        stall.readyGroup.userData.key = readyKey;
        while (stall.readyGroup.children.length > 0) {
          const child = stall.readyGroup.children[0]!;
          stall.readyGroup.remove(child);
          disposeGroup(child);
        }
        const { w: W } = stallSize(frame.level);
        ready.forEach((dishId, i) => {
          const bowl = new THREE.Group();
          const cup = new THREE.Mesh(
            new THREE.CylinderGeometry(0.17, 0.11, 0.14, 14), std("#f6ecd4", 0.5),
          );
          cup.position.y = 0.07;
          const food = new THREE.Mesh(
            new THREE.SphereGeometry(1, 12, 8),
            std(DISH_COLORS[dishId] ?? "#d9a05a", 0.55),
          );
          food.scale.set(0.15, 0.07, 0.15);
          food.position.y = 0.15;
          bowl.add(cup, food);
          bowl.position.set(STALL_CX - W / 2 + 0.75 + i * 0.52, 1.13, -1.08);
          stall!.readyGroup.add(bowl);
        });
      }
    };

    // ---- 人物立牌池
    const charGeo = new THREE.PlaneGeometry(PERSON_H_WORLD * 225 / 288, PERSON_H_WORLD);
    charGeo.translate(0, PERSON_H_WORLD / 2 - 0.035, 0);
    const shadowGeo = new THREE.PlaneGeometry(1.05, 0.42);
    const haloGeo = new THREE.CircleGeometry(0.52, 28);
    const emoteGeo = new THREE.PlaneGeometry(0.4, 0.4);
    const bagGeo = new THREE.PlaneGeometry(0.32, 0.36);
    const chars = new Map<number, CharRig>();
    const makeChar = (): CharRig => {
      const group = new THREE.Group();
      const flip = new THREE.Group();
      // 每位客人自有 geometry：UV 指到自己 atlas 的幀格，倒影共用
      const geometry = charGeo.clone();
      geometry.userData.baseUv = new Float32Array(
        (geometry.attributes.uv as THREE.BufferAttribute).array);
      const body = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        // 與玻璃罩同一標準組合：transparent＋depthWrite:false、不用
        // alphaTest，alpha 直接混合（桌面人物消失的獨有組合已整組
        // 移除，見檔頭 atlas 說明）；建立時帶佔位 map，換 atlas 不
        // 重編 program。fog 關閉避免遠處人物被霧吃掉。
        // depthTest 開：客人 z 永遠在櫃檯(-1.05)/玻璃罩前方（車道 z≥-0.12），
        // 不會被攤位擋住；座位區桌椅在客人前方時正確遮住腿部，
        // 走在桌後的人被桌子擋、走桌前的人在桌前，形成層次
        // （2026-12-29 回報：客人踩過桌子沒有層次感）。
        // 人物之間靠 renderOrder 14+z 與透明排序分層，不寫深度
        // 也不會互相挖洞。transparent 進透明通道壓過玻璃罩(6)。
        map: BLANK_TEX, transparent: true, depthWrite: false,
        side: THREE.DoubleSide, fog: false,
      }));
      // 幀間交叉淡化層：下一幀以 blend 透明度疊上，4 幀走路不再跳幀卡住
      const geometry2 = charGeo.clone();
      geometry2.userData.baseUv = new Float32Array(
        (geometry2.attributes.uv as THREE.BufferAttribute).array);
      const body2 = new THREE.Mesh(geometry2, new THREE.MeshBasicMaterial({
        map: BLANK_TEX, transparent: true, opacity: 0, depthWrite: false,
        side: THREE.DoubleSide, fog: false,
      }));
      body2.frustumCulled = false;
      body2.visible = false;
      const reflection = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        map: BLANK_TEX, transparent: true, opacity: 0.13, depthWrite: false,
        side: THREE.DoubleSide, fog: false,
      }));
      reflection.scale.y = -0.92;
      reflection.position.set(0, 0.015, -0.03); // 退後避免與身體同平面 z-fighting
      reflection.renderOrder = 2;
      const shadow = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({
        map: shadowTex(), transparent: true, depthWrite: false,
      }));
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.03;
      shadow.renderOrder = 1;
      const halo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({
        transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      }));
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.045;
      halo.scale.set(1, 0.42, 1);
      halo.renderOrder = 3;
      // 新客人全身發光：背後金色光暈平面（取代 NEW 標籤）
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.7, 2.3),
        new THREE.MeshBasicMaterial({
          map: glowTex(), color: 0xffd98a, transparent: true, opacity: 0,
          blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, fog: false,
        }),
      );
      glow.position.set(0, 0.95, -0.18);
      glow.renderOrder = 1;
      glow.visible = false;
      const emote = new THREE.Mesh(emoteGeo, new THREE.MeshBasicMaterial({
        map: BLANK_TEX, transparent: true, depthWrite: false,
      }));
      emote.renderOrder = 25;
      emote.position.set(0.44, PERSON_H_WORLD * 1.0, 0.06);
      emote.visible = false;
      const bag = new THREE.Mesh(bagGeo, new THREE.MeshBasicMaterial({
        map: BLANK_TEX, transparent: true, depthWrite: false,
      }));
      bag.renderOrder = 24;
      bag.position.set(0.4, PERSON_H_WORLD * 0.42, 0.05);
      bag.visible = false;
      // 立牌永遠不做視錐剔除：平面包圍球＋縮放/翻面組合下
      // 剔除判定偶發誤殺＝人物整體消失，數量少直接關閉。
      body.frustumCulled = false;
      body.renderOrder = 14;
      glow.frustumCulled = false;
      reflection.frustumCulled = false;
      shadow.frustumCulled = false;
      halo.frustumCulled = false;
      emote.frustumCulled = false;
      bag.frustumCulled = false;
      // 貼圖載入前先藏起來：無 map 的平面是白色實心方塊
      body.visible = false;
      reflection.visible = false;
      const plate = new THREE.Sprite(new THREE.SpriteMaterial({
        map: BLANK_TEX, transparent: true, depthTest: false, fog: false,
      }));
      plate.scale.set(1.6, 0.44, 1);
      plate.position.set(0, PERSON_H_WORLD * 1.22, 0.1);
      plate.renderOrder = 30;
      plate.visible = false;
      plate.frustumCulled = false;
      flip.add(glow, body, body2, emote, bag);
      group.add(shadow, reflection, halo, flip, plate);
      scene.add(group);
      return {
        group, flip, glow, body, body2, reflection, shadow, halo, emote, bag, plate, plateLook: "",
        geometry, geometry2, lastSrc: "", lastNextSrc: "", lastAtlasKey: "", lastBagDish: "",
      };
    };

    const staffGeo = new THREE.PlaneGeometry(PERSON_H_WORLD * 360 / 288, PERSON_H_WORLD);
    staffGeo.translate(0, PERSON_H_WORLD / 2 - 0.035, 0);
    const staffRigs = new Map<string, StaffRig>();
    const makeStaff = (): StaffRig => {
      const group = new THREE.Group();
      const geometry = staffGeo.clone();
      geometry.userData.baseUv = new Float32Array(
        (geometry.attributes.uv as THREE.BufferAttribute).array);
      const body = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        // depthTest 開：站在櫃檯後，下半身被櫃檯/展示櫃擋住只露上半身；
        // 與客人/玻璃同一標準組合：transparent＋depthWrite:false、
        // 不用 alphaTest、建立時帶佔位 map（見檔頭 atlas 說明）。
        map: BLANK_TEX, transparent: true, depthWrite: false,
        side: THREE.DoubleSide, fog: false,
        // 預先提亮抵銷 ACES 色調映射的灰暗，還原像素圖原色
        color: new THREE.Color(1.05, 1.05, 1.05),
      }));
      body.visible = false;
      body.frustumCulled = false;
      body.renderOrder = 4;
      const geometry2 = staffGeo.clone();
      geometry2.userData.baseUv = new Float32Array(
        (geometry2.attributes.uv as THREE.BufferAttribute).array);
      const body2 = new THREE.Mesh(geometry2, new THREE.MeshBasicMaterial({
        map: BLANK_TEX, transparent: true, opacity: 0, depthWrite: false,
        side: THREE.DoubleSide, fog: false,
        color: new THREE.Color(1.05, 1.05, 1.05),
      }));
      body2.visible = false;
      body2.frustumCulled = false;
      body2.renderOrder = 4.5;
      group.add(body, body2);
      scene.add(group);
      return { group, body, body2, geometry, geometry2, lastSrc: "", lastNextSrc: "", lastAtlasKey: "" };
    };

    // ---- 粒子池（愛心/金幣/閃光/蒸氣小圖）
    const particleGeo = new THREE.PlaneGeometry(0.34, 0.34);
    const particleRigs = new Map<number, THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>();

    // ---- 後製與畫質分級
    const qualityMode = props.qualityMode ?? "auto";
    const isDesktop = !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const device = detectDevice(renderer);
    let quality: Quality = qualityMode === "auto" ? device.quality : qualityMode;
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let tiltPass: ShaderPass | null = null;
    let viewW = 1;
    let viewH = 1;
    const applyQuality = () => {
      const dpr = window.devicePixelRatio || 1;
      // DPR 是人物清晰度的主因：手機原生 3，舊版 medium 壓 1.5、low 壓 1，
      // 等於半解析度渲染再放大，所以手機守住高 DPR。
      // 但桌面全螢幕（2K/4K 或 Windows 縮放 150~200%）若照 DPR 渲染，
      // 後製（Bloom  mip 鏈 + 傾斜移軸 + Output）要在數千萬像素上跑多趟，
      // 內顯/舊顯卡會被打滿甚至驅動程式掛掉，整台電腦跟著當機
      // （2026-12-29 使用者回報）。因此同時限制「總渲染像素」：
      // 手機視窗小、像素上限碰不到，清晰度不變；桌面大視窗自動收斂，
      // 且每一級降級都真的減少像素（舊版 high→medium 在 DPR<=2.5 時
      // 解析度完全沒變，降了等於沒降）。
      const ratioCap = quality === "high" ? 2.75
        : quality === "medium" ? 2.5 : 1.75;
      const pixelCap = quality === "high" ? 3_400_000
        : quality === "medium" ? 2_300_000 : 1_250_000;
      const cssPixels = Math.max(1, viewW * viewH);
      const ratio = Math.max(0.6, Math.min(
        dpr, ratioCap, Math.sqrt(pixelCap / cssPixels),
      ));
      renderer.setPixelRatio(ratio);
      renderer.setSize(viewW, viewH, false);
      if (quality === "low" || isDesktop) {
        // 桌面直出（見 isDesktop 說明）：dispose 舊 composer 釋放 RT
        bloomPass?.dispose();
        composer?.dispose();
        composer = null;
        bloomPass = null;
        tiltPass = null;
      } else if (!composer) {
        composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(viewW, viewH, { type: THREE.HalfFloatType }));
        composer.addPass(new RenderPass(scene, camera));
        bloomPass = new UnrealBloomPass(
          new THREE.Vector2(viewW, viewH),
          quality === "high" ? 0.34 : 0.28, 0.5, 0.92,
        );
        composer.addPass(bloomPass);
        tiltPass = new ShaderPass(TiltShiftShader);
        if (REDUCED_MOTION) {
          (tiltPass.uniforms.uBlur as { value: number }).value = 0.002;
        }
        composer.addPass(tiltPass);
        composer.addPass(new OutputPass());
      }
      if (composer) {
        composer.setPixelRatio(ratio);
        composer.setSize(viewW, viewH);
      }
      for (const rig of chars.values()) {
        rig.reflection.visible = quality !== "low" && rig.body.visible;
      }
    };

    // ResizeObserver 在桌面拖曳視窗/縮放時會連續觸發，每次都重配
    // 後製 render target 會卡到整台機器；尺寸沒變直接跳過，
    // 有變也等停下來 120ms 再套用（期間沿用舊緩衝，畫面略拉伸而已）。
    let resizeTimer = 0;
    let sizedOnce = false;
    const resize = () => {
      const rect = host.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      if (w === viewW && h === viewH && sizedOnce) return;
      viewW = w;
      viewH = h;
      if (!sizedOnce) {
        sizedOnce = true;
        applyQuality();
        return;
      }
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        applyQuality();
        // setSize 會清空畫布：rAF 被節流（內嵌 webview/切背景）時
        // 沒人補畫，場景會黑掉只剩 DOM。強制補畫一幀。
        requestStageRender?.();
      }, 120);
    };
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(host);
    resize();

    // 桌面滑鼠視差（輕微，reduced-motion 關閉）
    let pointerX = 0;
    let pointerY = 0;
    const onPointer = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      pointerY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    };
    if (!REDUCED_MOTION && window.matchMedia("(pointer: fine)").matches) {
      host.addEventListener("pointermove", onPointer);
    }

    // 相機參數重用同一組物件：每幀不配置 Vector3，減少 GC 抖動
    const camRigState = {
      fov: 40,
      pos: new THREE.Vector3(),
      look: new THREE.Vector3(),
    };
    const camRig = (aspect: number) => {
      // 手機直向專屬取景（P0）：aspect<0.9（含備料展開時的場景框）
      // 一律直向 rig，距離上限收近放大攤位與前景座位/燈串，
      // 不再被桌面寬景參數拉遠、前景空暗。
      const portrait = aspect < 0.9;
      const fov = aspect >= 1.4 ? 36 : aspect >= 1 ? 40 : portrait ? 48 : 45;
      const targetW = aspect >= 1.4 ? 15.2 : aspect >= 1 ? 13.8 : portrait ? 10.2 : 12.4;
      const dist = THREE.MathUtils.clamp(
        (targetW / 2) / (Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect),
        9.5, portrait ? 13.0 : 18.5,
      );
      const lookX = aspect < 0.8 ? -1.15 : -0.55;
      camRigState.fov = fov;
      camRigState.pos.set(
        lookX + 1.15,
        (portrait ? 2.3 : 2.55) + Math.max(0, dist - 10) * 0.13,
        dist * 0.94,
      );
      camRigState.look.set(lookX, portrait ? 1.78 : 2.02, -1.7);
      return camRigState;
    };

    // 新客人鏡頭特寫：首次登場拉近 2.4 秒再回全景
    let focusGuestId = -1;
    let focusUntil = 0;
    let focusBlend = 0;
    let reportedFocusId: number | null = null;
    const focusSeen = new Set<number>();
    const focusQueue: number[] = [];
    let prevServing = false;
    let prevLevel = 0;
    let settleUntil = 0;
    let settleBlend = 0;
    let queueBlend = 0;
    let levelFlashUntil = 0;
    let fwTimer = 0;
    let raf = 0;
    let loopGen = 0;
    // 每幀重用的集合/快取，避免配置抖動
    const seenCustomers = new Set<number>();
    const seenStaffIds = new Set<string>();
    const seenParticles = new Set<number>();
    const staffSeedCache = new Map<string, number>();
    let diagFrames = 0;
    let lastFrameWall = performance.now();
    let last = performance.now();
    let elapsed = 0;
    let frameMsEma = 16;
    let slowFrames = 0;
    let severeFrames = 0;
    let goodFrames = 0;
    let disposed = false;
    // 首幀同步渲染會讀診斷的 contextLostCount，宣告必須在迴圈之前
    let contextLost = false;
    let contextLostCount = 0;
    const tmpMatrix = new THREE.Matrix4();
    // 主舞台判定：畫布最大者寫顯示診斷，成長預覽小舞台不覆蓋主場景證據
    const isPrimaryStage = () => {
      const mine = renderer.domElement.width * renderer.domElement.height;
      for (const handle of stageHandles) {
        if (handle.area() > mine) return false;
      }
      return true;
    };

    const loop = (now: number, gen = loopGen, schedule = true, force = false) => {
      if (disposed || gen !== loopGen) return;
      if (schedule) raf = requestAnimationFrame((t) => loop(t, gen));
      // 切換縣市即換背景貼圖（暫停中也換，成長預覽擷取才不會是舊縣市）
      if (countyRef.current !== backdropCounty) applyBackdrop(countyRef.current);
      // 面板開啟暫停：不渲染、不推進 elapsed，關閉後無縫恢復
      if (pausedRef.current && !force) { last = now; return; }
      // 鎖 60fps：桌面高更新率螢幕（144/240Hz）若照 rAF 全速跑，
      // 後製等於每秒跑 144~240 趟，GPU 被打滿整機卡頓/當機；
      // 像素風畫面 60fps 已足夠，手機 120Hz 同理省電不掉幀。
      // force 只給首幀與 atlas 到達後的補畫（rAF 被節流時不黑屏）。
      if (!force && now - last < 15.2) return;
      lastFrameWall = performance.now();
      const dtMs = force ? Math.max(16.7, now - last) : now - last;
      last = now;
      const dt = Math.min(0.1, dtMs / 1000);
      elapsed += dt;
      const frame = frameRef.current;

      // 自動降級：持續掉幀就降一級（不回升，避免震盪）。
      // 舊版要累積 110 個慢幀才降，低幀率時等於卡一分鐘才自救；
      // 現在慢幀門檻降到約 0.75 秒，單幀嚴重卡頓（>140ms）出現
      // 3 次立刻降級，先救回流暢再說。
      frameMsEma = frameMsEma * 0.92 + Math.min(dtMs, 120) * 0.08;
      const downgrade = () => {
        if (qualityMode !== "auto" || quality === "low") return;
        quality = quality === "high" ? "medium" : "low";
        slowFrames = 0;
        severeFrames = 0;
        frameMsEma = 16;
        applyQuality();
      };
      if (dtMs > 140 && elapsed > 1.2) {
        severeFrames += 1;
        if (severeFrames >= 3) downgrade();
      }
      if (frameMsEma > 27 && elapsed > 2) {
        slowFrames += 1;
        if (slowFrames > 45) downgrade();
      } else {
        slowFrames = Math.max(0, slowFrames - 2);
      }
      // 自動升級：幀時間持續優秀約 4 秒就升一級（不超過偵測上限），
      // 升完重新計時；升上去若掉幀，上面降級邏輯會再降回來。
      if (qualityMode === "auto" && quality !== device.ceiling
        && frameMsEma < 17.5 && elapsed > 5) {
        goodFrames += 1;
        if (goodFrames > 240) {
          quality = quality === "low" ? "medium" : "high";
          goodFrames = 0;
          slowFrames = 0;
          severeFrames = 0;
          frameMsEma = 16;
          applyQuality();
        }
      } else {
        goodFrames = 0;
      }

      syncStall(frame);

      // 相機：依長寬比構圖 + 呼吸式微晃 + 滑鼠視差
      const aspect = viewW / Math.max(1, viewH);
      const rig = camRig(aspect);
      camera.fov = rig.fov;
      camera.aspect = aspect;
      const sway = REDUCED_MOTION ? 0 : 1;
      // 紫卡以上客人登場：鏡頭拉近特寫（不打斷操作，2.4 秒後平滑回全景）
      let focusTarget = 0;
      let focusX = 0;
      let focusZ = 0;
      // 每晚客人 id 重新編號：開攤時清掉已特寫名單，否則後期新客人永遠不拉鏡
      if (frame.serving && !prevServing) {
        focusSeen.clear();
        focusQueue.length = 0;
        focusGuestId = -1;
        focusUntil = 0;
      }
      // 紫卡以上（含神秘客）每次出場拉鏡 2.4 秒，已收藏也拉；
      // 藍白綠卡不拉。客人進畫面（simX 2–98）才入列計時，
      // 還在場外不先排隊浪費特寫時間。
      const inView = (c: { simX: number }) => c.simX >= 2 && c.simX <= 98;
      for (const c of frame.customers) {
        if (c.focusGuest && inView(c) && !focusSeen.has(c.id)) {
          focusSeen.add(c.id);
          focusQueue.push(c.id);
        }
      }
      // 同時多位依序特寫；佇列過期檢查：已離場/走出畫面就跳過，
      // 不追拍離場客人，下一位直接接上
      while (elapsed >= focusUntil && focusQueue.length > 0) {
        const nextId = focusQueue.shift()!;
        const next = frame.customers.find((c) => c.id === nextId);
        if (next && next.focusGuest && inView(next)) {
          focusGuestId = nextId;
          focusUntil = elapsed + 2.4;
          break;
        }
      }
      // 特寫中客人離場：立刻結束拉鏡回全景
      if (focusGuestId >= 0 && elapsed < focusUntil
        && !frame.customers.some((c) => c.id === focusGuestId && inView(c))) {
        focusUntil = elapsed;
        focusGuestId = -1;
      }
      for (const c of frame.customers) {
        if (c.id === focusGuestId) {
          focusX = worldX(c.simX);
          focusZ = worldZ(c.simY);
          if (elapsed < focusUntil) focusTarget = 1;
        }
      }
      // 人名牌同步：特寫進行中回報客人 id，結束/離場回報 null
      const reportFocusId = focusTarget === 1 && focusGuestId >= 0
        ? focusGuestId : null;
      if (reportFocusId !== reportedFocusId) {
        reportedFocusId = reportFocusId;
        focusGuestRef.current?.(reportFocusId);
      }
      focusBlend += (focusTarget - focusBlend) * Math.min(1, dt * 3.2);
      if (focusBlend < 0.01) focusBlend = focusTarget === 0 ? 0 : focusBlend;
      const fb = focusBlend * focusBlend * (3 - 2 * focusBlend);
      // 排隊太長微拉遠、結算拉遠全景
      const queueTarget = frame.customers.length > 14 ? 1 : 0;
      queueBlend += (queueTarget - queueBlend) * Math.min(1, dt * 1.6);
      if (prevServing && !frame.serving && !REDUCED_MOTION) {
        settleUntil = elapsed + 3.2;
        burstFirework(-3.5, 5.6, -3, 90);
        burstFirework(2.5, 6.2, -3.5, 90);
        fwTimer = elapsed + 0.55;
      }
      prevServing = frame.serving;
      if (prevLevel > 0 && frame.level > prevLevel && !REDUCED_MOTION) {
        levelFlashUntil = elapsed + 2;
        burstFirework(0, 5.2, -2.5, 120);
      }
      prevLevel = frame.level;
      if (fwTimer > 0 && elapsed >= fwTimer) {
        fwTimer = 0;
        burstFirework(-0.5, 6.6, -4, 90);
      }
      const settleTarget = elapsed < settleUntil ? 1 : 0;
      settleBlend += (settleTarget - settleBlend) * Math.min(1, dt * 1.8);
      const pullBack = 1 + queueBlend * 0.13 + settleBlend * 0.2;
      camera.fov = rig.fov - fb * 7;
      camera.position.set(
        rig.pos.x + Math.sin(elapsed * 0.24) * 0.05 * sway + pointerX * 0.55 * sway
          + (focusX * 0.55 - rig.pos.x) * fb * 0.55,
        rig.pos.y + Math.sin(elapsed * 0.31) * 0.025 * sway - pointerY * 0.28 * sway
          + (2.1 - rig.pos.y) * fb,
        rig.pos.z * (1 - fb * 0.38) * pullBack,
      );
      camera.lookAt(
        rig.look.x + (focusX - rig.look.x) * fb,
        rig.look.y + (1.15 - rig.look.y) * fb,
        rig.look.z + (focusZ - rig.look.z) * fb,
      );
      guestSpot.intensity = fb * 14;
      if (fb > 0.01) guestSpot.position.set(focusX, 2.6, focusZ + 1.6);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      tmpMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      if (!projRef.current.matrix) projRef.current.matrix = new Array(16).fill(0);
      for (let i = 0; i < 16; i++) projRef.current.matrix[i] = tmpMatrix.elements[i]!;
      if (tiltPass) {
        (tiltPass.uniforms.uAspect as { value: number }).value = aspect;
      }

      // 燈泡呼吸閃爍 + 霓虹偶發閃爍
      if (stall) {
        for (const b of stall.bulbs) {
          const flicker = 0.94 + 0.06 * Math.sin(elapsed * 1.4 + b.phase * 2.1);
          (b.glow.material as THREE.SpriteMaterial).opacity = 0.68 * flicker;
        }
        if (stall.neonLight) {
          const t = elapsed % 4;
          const on = !(t > 3.68 && t < 3.76) && !(t > 3.86 && t < 3.92);
          stall.neonLight.intensity = on ? 15 : 4;
          for (const m of stall.neonMats) {
            m.color.set("#ff8fab").multiplyScalar(on ? 2.1 : 0.7);
          }
        }
        const flash = elapsed < levelFlashUntil ? 1.9 : 1;
        stall.stallLight.intensity =
          ([13, 19, 24, 29, 34, 40][frame.level - 1] ?? 19) * (0.985 + 0.015 * Math.sin(elapsed * 1.6)) * flash;
      }

      // 雨天地面反光加強
      (sheen.material as THREE.MeshBasicMaterial).opacity = frame.raining ? 0.3 : 0.16;
      groundMat.roughness = frame.raining ? 0.3 : 0.52;
      // 煙火粒子
      for (let j = 0; j < FW; j++) {
        if (fwLife[j]! <= 0) continue;
        fwLife[j] = fwLife[j]! - dt;
        fwVel[j*3+1] = fwVel[j*3+1]! - dt * 2.4;
        fwPos[j*3] = fwPos[j*3]! + fwVel[j*3]! * dt;
        fwPos[j*3+1] = fwPos[j*3+1]! + fwVel[j*3+1]! * dt;
        fwPos[j*3+2] = fwPos[j*3+2]! + fwVel[j*3+2]! * dt;
        if (fwLife[j]! <= 0) fwPos[j*3+1] = -50;
      }
      (fwGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

      // 本幀在場 atlas 不被 LRU 淘汰（同步時逐一登記）
      activeAtlasKeys.clear();

      // 客人立牌同步
      const seen = seenCustomers;
      seen.clear();
      for (const c of frame.customers) {
        seen.add(c.id);
        let rigC = chars.get(c.id);
        if (!rigC) {
          rigC = makeChar();
          rigC.reflection.visible = quality !== "low";
          chars.set(c.id, rigC);
        }
        const { src, nextSrc, blend, bobY, jitterX, walking } = customerFrame({
          lookId: c.lookId, action: c.action, phase: c.phase,
          clock: frame.clock, seed: c.seed, bobScale: c.bobScale,
        });
        // 整套幀圖一張 atlas（見 frameAtlas 說明）：換幀只改 UV，
        // 不逐張換貼圖、不常駐 490 張 canvas。
        const atlas = frameAtlas("customer", c.lookId, lookFrameRefs(c.lookId));
        activeAtlasKeys.add(atlas.key);
        if (src.key !== rigC.lastSrc || atlas.key !== rigC.lastAtlasKey) {
          rigC.lastSrc = src.key;
          rigC.lastNextSrc = "";
          rigC.lastAtlasKey = atlas.key;
          if (rigC.body.material.map !== atlas.texture) {
            rigC.body.material.map = atlas.texture;
            rigC.body.material.needsUpdate = true;
            rigC.reflection.material.map = atlas.texture;
            rigC.reflection.material.needsUpdate = true;
          }
          setAtlasUv(rigC.geometry, atlas, src);
          if (rigC.body2.material.map !== atlas.texture) {
            rigC.body2.material.map = atlas.texture;
            rigC.body2.material.needsUpdate = true;
          }
        }
        if (nextSrc.key !== rigC.lastNextSrc || atlas.key !== rigC.lastAtlasKey) {
          rigC.lastNextSrc = nextSrc.key;
          setAtlasUv(rigC.geometry2, atlas, nextSrc);
        }
        rigC.body.visible = atlas.ready;
        rigC.body2.visible = rigC.body.visible && blend > 0.01;
        rigC.body2.material.opacity = blend;
        rigC.body2.renderOrder = rigC.body.renderOrder + 0.5;
        const wx = worldX(c.simX);
        const wz = worldZ(c.simY);
        // 同車道人物共平面重疊會 z-fighting 出橫條紋，給每人微小 z 偏移
        rigC.group.position.set(wx, c.sitting ? -0.34 : 0,
          wz + (c.id % 13) * 0.004);
        rigC.body.renderOrder = 14 + Math.round((wz + 0.2) * 10);
        rigC.reflection.visible = quality !== "low" && rigC.body.visible;
        // 深度補償：櫃檯車道（z≈0）到前景座位（z≈3）透視顯示
        // 大小差約 42%，客人換車道走動就忽大忽小。依相機距離
        // 反向縮放立牌壓平 70% 透視差（以 y=90 車道 z=0.9 為
        // 基準大小不變），保留一點前後層次但不再跳大小。
        const depthComp = Math.min(1.18, Math.max(0.78,
          Math.pow(Math.max(0.55,
            (camera.position.z - wz) / Math.max(1, camera.position.z - 0.9)), 0.7)));
        rigC.group.scale.setScalar(c.pop * depthComp);
        rigC.flip.scale.x = c.facing;
        rigC.body.position.set(jitterX * 0.008, -bobY * 0.014, 0);
        rigC.body2.position.set(jitterX * 0.008, -bobY * 0.014, 0.002);
        // 步伐同步微傾：身體隨跨步左右輕晃，不再直挺挺滑行
        rigC.body.rotation.z = walking ? Math.sin(c.phase) * 0.022 : 0;
        rigC.body2.rotation.z = rigC.body.rotation.z;
        rigC.body2.material.color.copy(rigC.body.material.color);
        if (c.isNewGuest) {
          // 登場發光只在人物背後：身體不染色、光暈不覆蓋圖片
          rigC.body.material.color.setScalar(1.12);
          rigC.glow.visible = rigC.body.visible;
          rigC.glow.material.opacity = 0.34 + 0.14 * Math.sin(elapsed * 5 + c.seed);
          const gs = 1 + 0.08 * Math.sin(elapsed * 5 + c.seed);
          rigC.glow.scale.set(gs, gs, 1);
          if (rigC.plateLook !== c.lookId) {
            rigC.plateLook = c.lookId;
            (rigC.plate.material as THREE.SpriteMaterial).map = namePlateTex(c.lookId);
            (rigC.plate.material as THREE.SpriteMaterial).needsUpdate = true;
          }
          rigC.plate.visible = rigC.body.visible;
        } else {
          rigC.body.material.color.setScalar(c.dim ? 0.94 : 1.12);
          if (c.dim) rigC.body.material.color.b = 1.02;
          rigC.glow.visible = false;
          rigC.plate.visible = false;
        }
        // 不顯示心情圖示：表情幀與肢體語言表達情緒。
        rigC.emote.visible = false;
        const showBag = c.hasFood && walking;
        rigC.bag.visible = showBag;
        if (showBag && rigC.lastBagDish !== c.dishId) {
          rigC.lastBagDish = c.dishId;
          rigC.bag.material.map = bagTex(c.dishId);
        }
        // 地面光環：新客人（金）/ 神秘客（暗金）/ 叫賣招來（暖黃）
        const haloColor = c.isNewGuest ? "#ffd98a"
          : c.mystery ? "#f0d488"
          : c.shoutBuyer ? "#e3c98f" : null;
        if (haloColor && frame.serving) {
          rigC.halo.visible = true;
          rigC.halo.material.color.set(haloColor);
          rigC.halo.material.opacity = 0.34 + 0.16 * Math.sin(elapsed * 4.2 + c.seed);
          const hs = 1 + 0.1 * Math.sin(elapsed * 4.2 + c.seed);
          rigC.halo.scale.set(hs, 0.42 * hs, 1);
        } else {
          rigC.halo.visible = false;
        }
      }
      for (const [id, rigC] of chars) {
        if (!seen.has(id)) {
          scene.remove(rigC.group);
          rigC.geometry.dispose();
          rigC.geometry2.dispose();
          rigC.body.material.dispose();
          rigC.body2.material.dispose();
          rigC.reflection.material.dispose();
          (rigC.shadow.material as THREE.Material).dispose();
          rigC.halo.material.dispose();
          rigC.emote.material.dispose();
          rigC.bag.material.dispose();
          chars.delete(id);
        }
      }

      // 員工立牌同步（櫃檯後，只露上半身）
      const { w: stallW } = stallSize(frame.level);
      const seenStaff = seenStaffIds;
      seenStaff.clear();
      for (const s of frame.staff) {
        seenStaff.add(s.id);
        let rigS = staffRigs.get(s.id);
        if (!rigS) {
          rigS = makeStaff();
          staffRigs.set(s.id, rigS);
        }
        let seed = staffSeedCache.get(s.id);
        if (seed === undefined) {
          seed = [...s.id].reduce((a, ch) => a + ch.charCodeAt(0), 0) * 0.61;
          staffSeedCache.set(s.id, seed);
        }
        const { src, nextSrc, blend, bobY, jitterX } = staffFrame({
          staffId: s.id, role: s.role, busy: s.busy,
          cheering: s.cheering, moving: s.moving, clock: frame.clock, seed,
        });
        const atlas = frameAtlas("staff", s.id, staffFrameRefs(s.id));
        activeAtlasKeys.add(atlas.key);
        if (src.key !== rigS.lastSrc || atlas.key !== rigS.lastAtlasKey) {
          rigS.lastSrc = src.key;
          rigS.lastNextSrc = "";
          rigS.lastAtlasKey = atlas.key;
          if (rigS.body.material.map !== atlas.texture) {
            rigS.body.material.map = atlas.texture;
            rigS.body.material.needsUpdate = true;
          }
          setAtlasUv(rigS.geometry, atlas, src);
          if (rigS.body2.material.map !== atlas.texture) {
            rigS.body2.material.map = atlas.texture;
            rigS.body2.material.needsUpdate = true;
          }
        }
        if (nextSrc.key !== rigS.lastNextSrc || atlas.key !== rigS.lastAtlasKey) {
          rigS.lastNextSrc = nextSrc.key;
          setAtlasUv(rigS.geometry2, atlas, nextSrc);
        }
        rigS.body.visible = atlas.ready;
        rigS.body2.visible = rigS.body.visible && blend > 0.01;
        rigS.body2.material.opacity = blend;
        const wx = STALL_CX - stallW / 2 + (s.xPct / 100) * stallW;
        rigS.group.position.set(wx, 0.5, STAFF_Z);
        rigS.body.position.set(jitterX * 0.008, -bobY * 0.014, 0);
        rigS.body2.position.set(jitterX * 0.008, -bobY * 0.014, 0.002);
        rigS.body.scale.x = s.moving && s.facing === -1 ? -1 : 1;
        rigS.body2.scale.x = rigS.body.scale.x;
        rigS.body.rotation.z = s.moving ? -s.facing * 0.045 : 0;
        rigS.body2.rotation.z = rigS.body.rotation.z;
      }
      for (const [id, rigS] of staffRigs) {
        if (!seenStaff.has(id)) {
          scene.remove(rigS.group);
          rigS.geometry.dispose();
          rigS.geometry2.dispose();
          rigS.body.material.dispose();
          rigS.body2.material.dispose();
          staffRigs.delete(id);
        }
      }

      // 粒子
      const seenP = seenParticles;
      seenP.clear();
      for (const p of frame.particles) {
        seenP.add(p.id);
        let mesh = particleRigs.get(p.id);
        if (!mesh) {
          mesh = new THREE.Mesh(particleGeo, new THREE.MeshBasicMaterial({
            map: BLANK_TEX, transparent: true, depthWrite: false,
          }));
          mesh.renderOrder = 8;
          scene.add(mesh);
          particleRigs.set(p.id, mesh);
        }
        const tex = p.kind === "heart" ? imageTex(EMOTES.love!, "char")
          : p.kind === "coin" ? coinTex()
          : p.kind === "flash" ? flashTex() : glowTex();
        if (mesh.userData.kind !== p.kind) {
          mesh.userData.kind = p.kind;
          mesh.material.map = tex;
          mesh.material.needsUpdate = true;
        }
        mesh.position.set(
          worldX(p.simX),
          1.95 + p.age * 0.75,
          worldZ(p.simY) + 0.25,
        );
        const sc = Math.max(0.2, 1 - p.age * 0.25);
        mesh.scale.set(sc, sc, 1);
        mesh.material.opacity = Math.max(0, 1 - p.age / 1.6);
        mesh.lookAt(camera.position);
      }
      for (const [id, mesh] of particleRigs) {
        if (!seenP.has(id)) {
          scene.remove(mesh);
          mesh.material.dispose();
          particleRigs.delete(id);
        }
      }

      // 蒸氣：製作中員工與櫃檯食物熱氣
      steamTimer -= dt;
      const cookingStaff = frame.staff.filter((s) => s.cooking);
      if (steamTimer <= 0) {
        steamTimer = cookingStaff.length > 0 ? 0.16 : 0.55;
        const puff = steamPool.find((p) => p.age >= p.life);
        if (puff) {
          puff.age = 0;
          puff.life = 1.4 + (steamPool.indexOf(puff) % 5) * 0.16;
          if (cookingStaff.length > 0) {
            const s = cookingStaff[Math.floor(elapsed * 7) % cookingStaff.length]!;
            puff.x = STALL_CX - stallW / 2 + (s.xPct / 100) * stallW + 0.34;
            puff.z = STAFF_Z + 0.42;
          } else {
            puff.x = STALL_CX + Math.sin(elapsed * 0.7) * stallW * 0.22;
            puff.z = -1.3;
          }
          puff.drift = Math.sin(elapsed * 3.3 + puff.x) * 0.12;
          puff.sprite.visible = true;
        }
      }
      for (const puff of steamPool) {
        if (puff.age >= puff.life) {
          puff.sprite.visible = false;
          continue;
        }
        puff.age += dt;
        const t = puff.age / puff.life;
        puff.sprite.position.set(
          puff.x + puff.drift * t,
          1.32 + t * 0.95,
          puff.z,
        );
        const sc = 0.22 + t * 0.55;
        puff.sprite.scale.set(sc, sc, 1);
        (puff.sprite.material as THREE.SpriteMaterial).opacity =
          0.34 * Math.sin(Math.min(1, t) * Math.PI);
      }

      // 雨與浮塵
      rain.visible = frame.raining;
      if (frame.raining) {
        const pos = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          let y = pos.getY(i) - dt * 9.5;
          if (y < 0) y = 8.5;
          pos.setY(i, y);
          pos.setX(i, pos.getX(i) + dt * 1.1 > 11 ? -11 : pos.getX(i) + dt * 1.1);
        }
        pos.needsUpdate = true;
      }
      motes.rotation.y = Math.sin(elapsed * 0.05) * 0.03;
      motes.position.y = Math.sin(elapsed * 0.4) * 0.06;

      if (composer) composer.render();
      else renderer.render(scene, camera);
      // 顯示診斷（齒輪選單可看）：人物再消失時截圖這份資料，
      // 直接看出是 context 遺失、貼圖數爆掉還是立牌沒同步。
      diagFrames += 1;
      // force 補畫幀（atlas 像素到達後）也更新診斷，
      // rAF 被節流時 alpha 證據不卡在首幀的 0。
      if ((force || diagFrames % 30 === 1) && isPrimaryStage()) {
        const gl = renderer.getContext();
        const dbg = gl.getExtension("WEBGL_debug_renderer_info");
        const firstRig = [...chars.values()][0];
        const firstCust = frame.customers[0];
        (window as unknown as { __hdDiag?: unknown }).__hdDiag = {
          // heartbeat 直接寫進每份診斷，擷取/截圖任何時機都讀得到幀數
          heartbeatFrames: diagFrames,
          heartbeatElapsed: Math.round(elapsed),
          frameCustomers: frame.customers.length,
          frameServing: frame.serving,
          customers: frame.customers.length,
          charRigs: chars.size,
          charVisible: [...chars.values()].filter((r) => r.body.visible).length,
          staff: frame.staff.length,
          staffVisible: [...staffRigs.values()].filter((r) => r.body.visible).length,
          atlases: frameAtlasCache.size,
          atlasReady: [...frameAtlasCache.values()].filter((a) => a.ready).length,
          atlasLoadedCells: [...frameAtlasCache.values()]
            .reduce((n, a) => n + a.loadedCells, 0),
          atlasFailedCells: [...frameAtlasCache.values()]
            .reduce((n, a) => n + a.failedCells, 0),
          // 第一位客人的 rig 實況：位置/縮放/可見/map 是否已換上 atlas，
          // 人物消失時截圖這行就能分辨同步、位置還是貼圖問題。
          firstChar: firstCust ? [
            firstCust.lookId, `sim${Math.round(firstCust.simX)},${Math.round(firstCust.simY)}`,
            `pop${firstCust.pop.toFixed(2)}`, `face${firstCust.facing}`,
            firstRig ? `pos${firstRig.group.position.x.toFixed(2)},${firstRig.group.position.y.toFixed(2)},${firstRig.group.position.z.toFixed(2)}` : "noRig",
            firstRig ? `scale${firstRig.group.scale.x.toFixed(2)}` : "",
            firstRig ? `bodyVis${firstRig.body.visible ? 1 : 0}` : "",
            firstRig ? `mapBlank${firstRig.body.material.map === BLANK_TEX ? 1 : 0}` : "",
            firstRig ? `order${firstRig.body.renderOrder}` : "",
            firstRig ? `atlas${firstRig.lastAtlasKey}` : "",
          ].join(" ") : "none",
          gpu: dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "unknown",
          canvas: `${renderer.domElement.width}x${renderer.domElement.height}`,
          dpr: window.devicePixelRatio,
          quality, isDesktop,
          sceneTex: [...sceneCanvasTexCache.entries()].map(([k, t]) =>
            `${k.split("/").pop()}:${t.userData.ready ? "ready" : "loading"}:${(t.image as { width?: number })?.width ?? 0}x${(t.image as { height?: number })?.height ?? 0}`),
          deviceQuality: device.quality, deviceCeiling: device.ceiling,
          cores: device.cores, memoryGb: device.memoryGb, maxAnisotropy,
          fps: Math.round(1000 / Math.max(1, frameMsEma)),
          frameMs: Math.round(frameMsEma * 10) / 10,
          staffRigs: staffRigs.size,
          atlasUpload: "imagedecoder-rgba+canvas-alpha-heal",
          atlasDecoderCells: [...frameAtlasCache.values()]
            .reduce((n, a) => n + a.decoderCells, 0),
          atlasCanvasCells: [...frameAtlasCache.values()]
            .reduce((n, a) => n + a.canvasCells, 0),
          atlasAlphaHealed: [...frameAtlasCache.values()]
            .filter((a) => a.alphaHealed).length,
          atlasRgbMin: frameAtlasCache.size
            ? Math.min(...[...frameAtlasCache.values()].map((a) => a.rgbSample))
            : 0,
          atlasAlphaMin: frameAtlasCache.size
            ? Math.min(...[...frameAtlasCache.values()].map((a) => a.alphaSample))
            : 0,
          atlasAlphaMax: frameAtlasCache.size
            ? Math.max(...[...frameAtlasCache.values()].map((a) => a.alphaSample))
            : 0,
          atlasAlphaZero: [...frameAtlasCache.values()]
            .filter((a) => a.ready && a.alphaSample === 0).length,
          textures: renderer.info.memory.textures,
          geometries: renderer.info.memory.geometries,
          drawCalls: renderer.info.render.calls,
          contextLostCount,
          shaderErrors: shaderErrorCount,
          programs: renderer.info.programs?.length ?? 0,
        };
      }
    };
    const startLoop = () => {
      loopGen += 1;
      const gen = loopGen;
      raf = requestAnimationFrame((t) => loop(t, gen));
    };
    startLoop();
    // 首幀同步畫出：rAF 被節流（背景/內嵌 webview）時場景不黑屏，
    // 投影矩陣也立刻就緒，DOM 泡泡不用等第一個 rAF。
    loop(performance.now(), loopGen, false, true);
    // atlas 像素到達後補畫一幀（合併 60ms 內的多次上傳）
    let repaintTimer = 0;
    const repaintHook = () => {
      window.clearTimeout(repaintTimer);
      repaintTimer = window.setTimeout(() => {
        if (!disposed && !contextLost && !pausedRef.current) {
          loop(performance.now(), loopGen, false, true);
        }
      }, 60);
    };
    requestStageRender = repaintHook;

    // 擷取回報註冊：同步重畫一幀後立刻讀 buffer，隔 task 讀會黑圖
    const stageHandle: StageHandle = {
      area: () => renderer.domElement.width * renderer.domElement.height,
      capture: () => {
        if (disposed || contextLost) return null;
        try {
          loop(performance.now(), loopGen, false, true);
          return renderer.domElement.toDataURL("image/jpeg", 0.88);
        } catch {
          return null;
        }
      },
      preview: (level: number) => {
        if (disposed || contextLost) return null;
        try {
          const frame = frameRef.current;
          const hidden: THREE.Object3D[] = [];
          for (const rig of chars.values()) { hidden.push(rig.group); rig.group.visible = false; }
          for (const rig of staffRigs.values()) { hidden.push(rig.group); rig.group.visible = false; }
          for (const mesh of particleRigs.values()) { hidden.push(mesh); mesh.visible = false; }
          syncStall({ ...frame, level, serving: false, readyDishIds: [] });
          const aspect = viewW / Math.max(1, viewH);
          camera.aspect = 4 / 3;
          camera.fov = 40;
          camera.position.set(STALL_CX + 0.7, 2.45, 10.6);
          camera.lookAt(STALL_CX, 1.55, -1.2);
          camera.updateProjectionMatrix();
          camera.updateMatrixWorld();
          // 只渲染 4:3 區域（viewport+scissor）：相機 aspect 4/3 對
          // 全螢幕畫布渲染會把投影拉伸，預覽圖看起來被拉長。
          let pw = Math.min(480, viewW);
          let ph = (pw * 3) / 4;
          if (ph > viewH) { ph = viewH; pw = (ph * 4) / 3; }
          renderer.setViewport(0, 0, pw, ph);
          renderer.setScissor(0, 0, pw, ph);
          renderer.setScissorTest(true);
          renderer.render(scene, camera);
          renderer.setScissorTest(false);
          renderer.setViewport(0, 0, viewW, viewH);
          // 預覽只顯示約 430px 寬：輸出 480×360 小圖，避免全解析度
          // dataURL 解碼/記憶體壓力（成長面板 lag 主因之一）
          const src = renderer.domElement;
          const pr = renderer.getPixelRatio();
          const c2 = document.createElement("canvas");
          c2.width = 480;
          c2.height = 360;
          c2.getContext("2d")?.drawImage(
            src, 0, src.height - ph * pr, pw * pr, ph * pr, 0, 0, 480, 360,
          );
          const url = c2.toDataURL("image/jpeg", 0.72);
          for (const obj of hidden) obj.visible = true;
          syncStall(frame);
          camera.aspect = aspect;
          camera.updateProjectionMatrix();
          // 預覽是直接畫在主畫布左下角的：不重畫的話主畫面會被清掉，
          // 只剩左下角一張小預覽圖、其餘全空（成長面板開啟時迴圈
          // 暫停，不會自己補畫）。強制重畫一幀還原完整場景當背景。
          loop(performance.now(), loopGen, false, true);
          return url;
        } catch {
          return null;
        }
      },
    };
    stageHandles.add(stageHandle);

    // 心跳診斷：迴圈若因例外/節流停住，diag 本身也會停在舊快照，
    // 看起來像「客人 0」；心跳每秒獨立更新幀數與最後錯誤，
    // 截圖就能分辨迴圈死了還是客人真的不在場。
    let loopError = "";
    const onWindowError = (e: ErrorEvent) => {
      loopError = String(e.message || "error").slice(0, 160);
    };
    window.addEventListener("error", onWindowError);
    const heartbeat = window.setInterval(() => {
      // 看門狗：rAF 被節流/visibility 事件遺失時迴圈會默默停住，
      // 畫布凍結在舊幀（客人進場也看不到）。停滯逾 1.5 秒就重啟。
      if (!disposed && !contextLost && !document.hidden && !pausedRef.current
        && performance.now() - lastFrameWall > 1500) {
        startLoop();
        loop(performance.now(), loopGen, true, true);
      }
      if (!isPrimaryStage()) return;
      const prev = (window as unknown as { __hdDiag?: Record<string, unknown> }).__hdDiag ?? {};
      const { heartbeatFrames: _hf, heartbeatElapsed: _he, frameCustomers: _fc,
        frameServing: _fs, loopError: _le, ...rest } = prev;
      void _hf; void _he; void _fc; void _fs; void _le;
      (window as unknown as { __hdDiag?: unknown }).__hdDiag = {
        heartbeatFrames: diagFrames,
        heartbeatElapsed: Math.round(elapsed),
        frameCustomers: frameRef.current.customers.length,
        frameServing: frameRef.current.serving,
        loopError,
        ...rest,
      };
    }, 1000);

    // 開場自癒：少數桌面 GPU 第一次上傳貼圖會拿到空白圖（人物透明），
    // 進場後短時間內強制重傳兩次，空白上傳自動修復、不閃爍常駐。
    const refreshTimers = [700, 3000, 8000].map((ms) =>
      window.setTimeout(() => { if (!disposed) refreshCachedTextures(); }, ms));

    // WebGL context 遺失（桌面 GPU 程序記憶體吃緊/驅動重置）自癒：
    // preventDefault 讓瀏覽器還原；逾時未還原主動 forceContextRestore；
    // 還原後重建後製、全部貼圖重傳、重啟迴圈，人物不永久消失。
    let restoreTimer = 0;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      contextLostCount += 1;
      loopGen += 1;
      cancelAnimationFrame(raf);
      window.clearTimeout(restoreTimer);
      restoreTimer = window.setTimeout(() => {
        if (contextLost && !disposed) {
          try { renderer.forceContextRestore(); } catch { /* 瀏覽器自行還原中 */ }
        }
      }, 1500);
    };
    const onContextRestored = () => {
      contextLost = false;
      window.clearTimeout(restoreTimer);
      if (disposed) return;
      bloomPass?.dispose();
      composer?.dispose();
      composer = null;
      bloomPass = null;
      tiltPass = null;
      refreshCachedTextures();
      applyQuality();
      last = performance.now();
      startLoop();
      loop(performance.now(), loopGen, false, true);
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);

    const onVisibility = () => {
      if (document.hidden) {
        loopGen += 1;
        cancelAnimationFrame(raf);
      } else if (!disposed && !contextLost) {
        // 回到前景：貼圖可能被 GPU 程序回收，重傳一次並校正尺寸
        refreshCachedTextures();
        resize();
        last = performance.now();
        startLoop();
        loop(performance.now(), loopGen, false, true);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      disposed = true;
      loopGen += 1;
      cancelAnimationFrame(raf);
      window.clearTimeout(repaintTimer);
      window.clearInterval(heartbeat);
      window.removeEventListener("error", onWindowError);
      if (requestStageRender === repaintHook) requestStageRender = null;
      stageHandles.delete(stageHandle);
      window.clearTimeout(resizeTimer);
      window.clearTimeout(restoreTimer);
      refreshTimers.forEach((t) => window.clearTimeout(t));
      document.removeEventListener("visibilitychange", onVisibility);
      host.removeEventListener("pointermove", onPointer);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
      if (ro) ro.disconnect();
      if (stall) disposeGroup(stall.group);
      disposeGroup(scene);
      bloomPass?.dispose();
      composer?.dispose();
      renderer.dispose();
      // 立刻釋放 WebGL context：預覽面板反覆開關若只等 GC，
      // context 會累積到上限，瀏覽器強制回收主場景那個而當掉。
      try { renderer.forceContextLoss(); } catch { /* 已遺失 */ }
      if (renderer.domElement.parentElement === host) {
        host.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={hostRef}
      className="absolute inset-0"
      aria-hidden="true"
      style={{ touchAction: "pan-y" }}
    />
  );
}
