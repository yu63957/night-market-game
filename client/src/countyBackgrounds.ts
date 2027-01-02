// 22 縣市專屬夜市背景（2027-01-02 使用者：每一個縣市的背景都要不同）。
// 每張以該縣市代表地標入鏡、同一像素夜市風（深靛夜空＋暖燈串），
// 進駐哪個縣市，主場景攤位後方與畫面底圖就換哪一張；地圖詳情可先預覽。
// 圖序與 server COUNTIES 的 order 1–22 一致，id 必須對齊。
import bg01 from "./assets/county-bg/bg-01-lienchiang.webp";
import bg02 from "./assets/county-bg/bg-02-penghu.webp";
import bg03 from "./assets/county-bg/bg-03-kinmen.webp";
import bg04 from "./assets/county-bg/bg-04-taitung.webp";
import bg05 from "./assets/county-bg/bg-05-hualien.webp";
import bg06 from "./assets/county-bg/bg-06-nantou.webp";
import bg07 from "./assets/county-bg/bg-07-miaoli.webp";
import bg08 from "./assets/county-bg/bg-08-yunlin.webp";
import bg09 from "./assets/county-bg/bg-09-yilan.webp";
import bg10 from "./assets/county-bg/bg-10-keelung.webp";
import bg11 from "./assets/county-bg/bg-11-chiayi-county.webp";
import bg12 from "./assets/county-bg/bg-12-hsinchu-county.webp";
import bg13 from "./assets/county-bg/bg-13-changhua.webp";
import bg14 from "./assets/county-bg/bg-14-pingtung.webp";
import bg15 from "./assets/county-bg/bg-15-chiayi-city.webp";
import bg16 from "./assets/county-bg/bg-16-hsinchu-city.webp";
import bg17 from "./assets/county-bg/bg-17-taoyuan.webp";
import bg18 from "./assets/county-bg/bg-18-newtaipei.webp";
import bg19 from "./assets/county-bg/bg-19-tainan.webp";
import bg20 from "./assets/county-bg/bg-20-kaohsiung.webp";
import bg21 from "./assets/county-bg/bg-21-taichung.webp";
import bg22 from "./assets/county-bg/bg-22-taipei.webp";

export const COUNTY_BACKGROUND: Record<string, string> = {
  lienchiang: bg01,
  penghu: bg02,
  kinmen: bg03,
  taitung: bg04,
  hualien: bg05,
  nantou: bg06,
  miaoli: bg07,
  yunlin: bg08,
  yilan: bg09,
  keelung: bg10,
  "chiayi-county": bg11,
  "hsinchu-county": bg12,
  changhua: bg13,
  pingtung: bg14,
  "chiayi-city": bg15,
  "hsinchu-city": bg16,
  taoyuan: bg17,
  newtaipei: bg18,
  tainan: bg19,
  kaohsiung: bg20,
  taichung: bg21,
  taipei: bg22,
};

/** 背景圖裡的地標（地圖詳情預覽說明用） */
export const COUNTY_BACKGROUND_LANDMARK: Record<string, string> = {
  lienchiang: "閩東石屋聚落・藍眼淚・燈塔",
  penghu: "玄武岩柱・跨海大橋・仙人掌",
  kinmen: "風獅爺・閩南紅磚燕尾厝・高粱田",
  taitung: "熱氣球・縱谷・釋迦園",
  hualien: "太魯閣峽谷・東大門牌樓",
  nantou: "日月潭・慈恩塔・茶園",
  miaoli: "桐花山頭・龍騰斷橋・草莓田",
  yunlin: "北港朝天宮・布袋戲台",
  yilan: "龜山島・三星蔥田・森林鐵路",
  keelung: "基隆港吊車・廟口燈籠・山城",
  "chiayi-county": "阿里山小火車・神木・雲海",
  "hsinchu-county": "北埔老街・曬柿餅架",
  changhua: "八卦山大佛・鹿港老街",
  pingtung: "鵝鑾鼻燈塔・東港漁船・椰子樹",
  "chiayi-city": "文化路噴水圓環・檜意森活村",
  "hsinchu-city": "城隍廟・迎曦東門・玻璃光雕",
  taoyuan: "機場塔台・大溪老街・埤塘",
  newtaipei: "九份山城燈籠・野柳女王頭",
  tainan: "赤崁樓・老榕樹・花園夜市帳篷",
  kaohsiung: "85 大樓・愛河橋・摩天輪・輕軌",
  taichung: "逢甲霓虹街・歌劇院・彩虹眷村",
  taipei: "台北 101・士林夜市牌樓・捷運",
};

/** 縣市 id → 背景圖；未知 id 退回連江（起點縣市），不回傳空圖 */
export function countyBackground(countyId: string | undefined): string {
  return (countyId && COUNTY_BACKGROUND[countyId]) || bg01;
}
