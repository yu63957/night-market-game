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

export type Gender = "female" | "male";
export type FrameName =
  | "walk1" | "walk2" | "walk3" | "walk4" | "idle"
  | "order" | "collect" | "chat" | "eat" | "impatient";

import c1_walk1 from "./assets/cast/c1-walk1.webp";
import c1_walk2 from "./assets/cast/c1-walk2.webp";
import c1_walk3 from "./assets/cast/c1-walk3.webp";
import c1_walk4 from "./assets/cast/c1-walk4.webp";
import c1_idle from "./assets/cast/c1-idle.webp";
import c1_order from "./assets/cast/c1-order.webp";
import c1_collect from "./assets/cast/c1-collect.webp";
import c1_chat from "./assets/cast/c1-chat.webp";
import c1_eat from "./assets/cast/c1-eat.webp";
import c1_impatient from "./assets/cast/c1-impatient.webp";
import c2_walk1 from "./assets/cast/c2-walk1.webp";
import c2_walk2 from "./assets/cast/c2-walk2.webp";
import c2_walk3 from "./assets/cast/c2-walk3.webp";
import c2_walk4 from "./assets/cast/c2-walk4.webp";
import c2_idle from "./assets/cast/c2-idle.webp";
import c2_order from "./assets/cast/c2-order.webp";
import c2_collect from "./assets/cast/c2-collect.webp";
import c2_chat from "./assets/cast/c2-chat.webp";
import c2_eat from "./assets/cast/c2-eat.webp";
import c2_impatient from "./assets/cast/c2-impatient.webp";
import c3_walk1 from "./assets/cast/c3-walk1.webp";
import c3_walk2 from "./assets/cast/c3-walk2.webp";
import c3_walk3 from "./assets/cast/c3-walk3.webp";
import c3_walk4 from "./assets/cast/c3-walk4.webp";
import c3_idle from "./assets/cast/c3-idle.webp";
import c3_order from "./assets/cast/c3-order.webp";
import c3_collect from "./assets/cast/c3-collect.webp";
import c3_chat from "./assets/cast/c3-chat.webp";
import c3_eat from "./assets/cast/c3-eat.webp";
import c3_impatient from "./assets/cast/c3-impatient.webp";
import c4_walk1 from "./assets/cast/c4-walk1.webp";
import c4_walk2 from "./assets/cast/c4-walk2.webp";
import c4_walk3 from "./assets/cast/c4-walk3.webp";
import c4_walk4 from "./assets/cast/c4-walk4.webp";
import c4_idle from "./assets/cast/c4-idle.webp";
import c4_order from "./assets/cast/c4-order.webp";
import c4_collect from "./assets/cast/c4-collect.webp";
import c4_chat from "./assets/cast/c4-chat.webp";
import c4_eat from "./assets/cast/c4-eat.webp";
import c4_impatient from "./assets/cast/c4-impatient.webp";
import c5_walk1 from "./assets/cast/c5-walk1.webp";
import c5_walk2 from "./assets/cast/c5-walk2.webp";
import c5_walk3 from "./assets/cast/c5-walk3.webp";
import c5_walk4 from "./assets/cast/c5-walk4.webp";
import c5_idle from "./assets/cast/c5-idle.webp";
import c5_order from "./assets/cast/c5-order.webp";
import c5_collect from "./assets/cast/c5-collect.webp";
import c5_chat from "./assets/cast/c5-chat.webp";
import c5_eat from "./assets/cast/c5-eat.webp";
import c5_impatient from "./assets/cast/c5-impatient.webp";
import c6_walk1 from "./assets/cast/c6-walk1.webp";
import c6_walk2 from "./assets/cast/c6-walk2.webp";
import c6_walk3 from "./assets/cast/c6-walk3.webp";
import c6_walk4 from "./assets/cast/c6-walk4.webp";
import c6_idle from "./assets/cast/c6-idle.webp";
import c6_order from "./assets/cast/c6-order.webp";
import c6_collect from "./assets/cast/c6-collect.webp";
import c6_chat from "./assets/cast/c6-chat.webp";
import c6_eat from "./assets/cast/c6-eat.webp";
import c6_impatient from "./assets/cast/c6-impatient.webp";
import c7_walk1 from "./assets/cast/c7-walk1.webp";
import c7_walk2 from "./assets/cast/c7-walk2.webp";
import c7_walk3 from "./assets/cast/c7-walk3.webp";
import c7_walk4 from "./assets/cast/c7-walk4.webp";
import c7_idle from "./assets/cast/c7-idle.webp";
import c7_order from "./assets/cast/c7-order.webp";
import c7_collect from "./assets/cast/c7-collect.webp";
import c7_chat from "./assets/cast/c7-chat.webp";
import c7_eat from "./assets/cast/c7-eat.webp";
import c7_impatient from "./assets/cast/c7-impatient.webp";
import c8_walk1 from "./assets/cast/c8-walk1.webp";
import c8_walk2 from "./assets/cast/c8-walk2.webp";
import c8_walk3 from "./assets/cast/c8-walk3.webp";
import c8_walk4 from "./assets/cast/c8-walk4.webp";
import c8_idle from "./assets/cast/c8-idle.webp";
import c8_order from "./assets/cast/c8-order.webp";
import c8_collect from "./assets/cast/c8-collect.webp";
import c8_chat from "./assets/cast/c8-chat.webp";
import c8_eat from "./assets/cast/c8-eat.webp";
import c8_impatient from "./assets/cast/c8-impatient.webp";
import c9_walk1 from "./assets/cast/c9-walk1.webp";
import c9_walk2 from "./assets/cast/c9-walk2.webp";
import c9_walk3 from "./assets/cast/c9-walk3.webp";
import c9_walk4 from "./assets/cast/c9-walk4.webp";
import c9_idle from "./assets/cast/c9-idle.webp";
import c9_order from "./assets/cast/c9-order.webp";
import c9_collect from "./assets/cast/c9-collect.webp";
import c9_chat from "./assets/cast/c9-chat.webp";
import c9_eat from "./assets/cast/c9-eat.webp";
import c9_impatient from "./assets/cast/c9-impatient.webp";
import c10_walk1 from "./assets/cast/c10-walk1.webp";
import c10_walk2 from "./assets/cast/c10-walk2.webp";
import c10_walk3 from "./assets/cast/c10-walk3.webp";
import c10_walk4 from "./assets/cast/c10-walk4.webp";
import c10_idle from "./assets/cast/c10-idle.webp";
import c10_order from "./assets/cast/c10-order.webp";
import c10_collect from "./assets/cast/c10-collect.webp";
import c10_chat from "./assets/cast/c10-chat.webp";
import c10_eat from "./assets/cast/c10-eat.webp";
import c10_impatient from "./assets/cast/c10-impatient.webp";
import c11_walk1 from "./assets/cast/c11-walk1.webp";
import c11_walk2 from "./assets/cast/c11-walk2.webp";
import c11_walk3 from "./assets/cast/c11-walk3.webp";
import c11_walk4 from "./assets/cast/c11-walk4.webp";
import c11_idle from "./assets/cast/c11-idle.webp";
import c11_order from "./assets/cast/c11-order.webp";
import c11_collect from "./assets/cast/c11-collect.webp";
import c11_chat from "./assets/cast/c11-chat.webp";
import c11_eat from "./assets/cast/c11-eat.webp";
import c11_impatient from "./assets/cast/c11-impatient.webp";
import c12_walk1 from "./assets/cast/c12-walk1.webp";
import c12_walk2 from "./assets/cast/c12-walk2.webp";
import c12_walk3 from "./assets/cast/c12-walk3.webp";
import c12_walk4 from "./assets/cast/c12-walk4.webp";
import c12_idle from "./assets/cast/c12-idle.webp";
import c12_order from "./assets/cast/c12-order.webp";
import c12_collect from "./assets/cast/c12-collect.webp";
import c12_chat from "./assets/cast/c12-chat.webp";
import c12_eat from "./assets/cast/c12-eat.webp";
import c12_impatient from "./assets/cast/c12-impatient.webp";
import c13_walk1 from "./assets/cast/c13-walk1.webp";
import c13_walk2 from "./assets/cast/c13-walk2.webp";
import c13_walk3 from "./assets/cast/c13-walk3.webp";
import c13_walk4 from "./assets/cast/c13-walk4.webp";
import c13_idle from "./assets/cast/c13-idle.webp";
import c13_order from "./assets/cast/c13-order.webp";
import c13_collect from "./assets/cast/c13-collect.webp";
import c13_chat from "./assets/cast/c13-chat.webp";
import c13_eat from "./assets/cast/c13-eat.webp";
import c13_impatient from "./assets/cast/c13-impatient.webp";
import c14_walk1 from "./assets/cast/c14-walk1.webp";
import c14_walk2 from "./assets/cast/c14-walk2.webp";
import c14_walk3 from "./assets/cast/c14-walk3.webp";
import c14_walk4 from "./assets/cast/c14-walk4.webp";
import c14_idle from "./assets/cast/c14-idle.webp";
import c14_order from "./assets/cast/c14-order.webp";
import c14_collect from "./assets/cast/c14-collect.webp";
import c14_chat from "./assets/cast/c14-chat.webp";
import c14_eat from "./assets/cast/c14-eat.webp";
import c14_impatient from "./assets/cast/c14-impatient.webp";
import c15_walk1 from "./assets/cast/c15-walk1.webp";
import c15_walk2 from "./assets/cast/c15-walk2.webp";
import c15_walk3 from "./assets/cast/c15-walk3.webp";
import c15_walk4 from "./assets/cast/c15-walk4.webp";
import c15_idle from "./assets/cast/c15-idle.webp";
import c15_order from "./assets/cast/c15-order.webp";
import c15_collect from "./assets/cast/c15-collect.webp";
import c15_chat from "./assets/cast/c15-chat.webp";
import c15_eat from "./assets/cast/c15-eat.webp";
import c15_impatient from "./assets/cast/c15-impatient.webp";
import c16_walk1 from "./assets/cast/c16-walk1.webp";
import c16_walk2 from "./assets/cast/c16-walk2.webp";
import c16_walk3 from "./assets/cast/c16-walk3.webp";
import c16_walk4 from "./assets/cast/c16-walk4.webp";
import c16_idle from "./assets/cast/c16-idle.webp";
import c16_order from "./assets/cast/c16-order.webp";
import c16_collect from "./assets/cast/c16-collect.webp";
import c16_chat from "./assets/cast/c16-chat.webp";
import c16_eat from "./assets/cast/c16-eat.webp";
import c16_impatient from "./assets/cast/c16-impatient.webp";
import bp1_walk1 from "./assets/cast/bp1-walk1.webp";
import bp1_walk2 from "./assets/cast/bp1-walk2.webp";
import bp1_walk3 from "./assets/cast/bp1-walk3.webp";
import bp1_walk4 from "./assets/cast/bp1-walk4.webp";
import bp1_idle from "./assets/cast/bp1-idle.webp";
import bp1_order from "./assets/cast/bp1-order.webp";
import bp1_collect from "./assets/cast/bp1-collect.webp";
import bp1_chat from "./assets/cast/bp1-chat.webp";
import bp1_eat from "./assets/cast/bp1-eat.webp";
import bp1_impatient from "./assets/cast/bp1-impatient.webp";
import bp2_walk1 from "./assets/cast/bp2-walk1.webp";
import bp2_walk2 from "./assets/cast/bp2-walk2.webp";
import bp2_walk3 from "./assets/cast/bp2-walk3.webp";
import bp2_walk4 from "./assets/cast/bp2-walk4.webp";
import bp2_idle from "./assets/cast/bp2-idle.webp";
import bp2_order from "./assets/cast/bp2-order.webp";
import bp2_collect from "./assets/cast/bp2-collect.webp";
import bp2_chat from "./assets/cast/bp2-chat.webp";
import bp2_eat from "./assets/cast/bp2-eat.webp";
import bp2_impatient from "./assets/cast/bp2-impatient.webp";
import bp3_walk1 from "./assets/cast/bp3-walk1.webp";
import bp3_walk2 from "./assets/cast/bp3-walk2.webp";
import bp3_walk3 from "./assets/cast/bp3-walk3.webp";
import bp3_walk4 from "./assets/cast/bp3-walk4.webp";
import bp3_idle from "./assets/cast/bp3-idle.webp";
import bp3_order from "./assets/cast/bp3-order.webp";
import bp3_collect from "./assets/cast/bp3-collect.webp";
import bp3_chat from "./assets/cast/bp3-chat.webp";
import bp3_eat from "./assets/cast/bp3-eat.webp";
import bp3_impatient from "./assets/cast/bp3-impatient.webp";
import bp4_walk1 from "./assets/cast/bp4-walk1.webp";
import bp4_walk2 from "./assets/cast/bp4-walk2.webp";
import bp4_walk3 from "./assets/cast/bp4-walk3.webp";
import bp4_walk4 from "./assets/cast/bp4-walk4.webp";
import bp4_idle from "./assets/cast/bp4-idle.webp";
import bp4_order from "./assets/cast/bp4-order.webp";
import bp4_collect from "./assets/cast/bp4-collect.webp";
import bp4_chat from "./assets/cast/bp4-chat.webp";
import bp4_eat from "./assets/cast/bp4-eat.webp";
import bp4_impatient from "./assets/cast/bp4-impatient.webp";
import k1_walk1 from "./assets/cast/k1-walk1.webp";
import k1_walk2 from "./assets/cast/k1-walk2.webp";
import k1_walk3 from "./assets/cast/k1-walk3.webp";
import k1_walk4 from "./assets/cast/k1-walk4.webp";
import k1_idle from "./assets/cast/k1-idle.webp";
import k1_order from "./assets/cast/k1-order.webp";
import k1_collect from "./assets/cast/k1-collect.webp";
import k1_chat from "./assets/cast/k1-chat.webp";
import k1_eat from "./assets/cast/k1-eat.webp";
import k1_impatient from "./assets/cast/k1-impatient.webp";
import k2_walk1 from "./assets/cast/k2-walk1.webp";
import k2_walk2 from "./assets/cast/k2-walk2.webp";
import k2_walk3 from "./assets/cast/k2-walk3.webp";
import k2_walk4 from "./assets/cast/k2-walk4.webp";
import k2_idle from "./assets/cast/k2-idle.webp";
import k2_order from "./assets/cast/k2-order.webp";
import k2_collect from "./assets/cast/k2-collect.webp";
import k2_chat from "./assets/cast/k2-chat.webp";
import k2_eat from "./assets/cast/k2-eat.webp";
import k2_impatient from "./assets/cast/k2-impatient.webp";
import k3_walk1 from "./assets/cast/k3-walk1.webp";
import k3_walk2 from "./assets/cast/k3-walk2.webp";
import k3_walk3 from "./assets/cast/k3-walk3.webp";
import k3_walk4 from "./assets/cast/k3-walk4.webp";
import k3_idle from "./assets/cast/k3-idle.webp";
import k3_order from "./assets/cast/k3-order.webp";
import k3_collect from "./assets/cast/k3-collect.webp";
import k3_chat from "./assets/cast/k3-chat.webp";
import k3_eat from "./assets/cast/k3-eat.webp";
import k3_impatient from "./assets/cast/k3-impatient.webp";
import k4_walk1 from "./assets/cast/k4-walk1.webp";
import k4_walk2 from "./assets/cast/k4-walk2.webp";
import k4_walk3 from "./assets/cast/k4-walk3.webp";
import k4_walk4 from "./assets/cast/k4-walk4.webp";
import k4_idle from "./assets/cast/k4-idle.webp";
import k4_order from "./assets/cast/k4-order.webp";
import k4_collect from "./assets/cast/k4-collect.webp";
import k4_chat from "./assets/cast/k4-chat.webp";
import k4_eat from "./assets/cast/k4-eat.webp";
import k4_impatient from "./assets/cast/k4-impatient.webp";
import k5_walk1 from "./assets/cast/k5-walk1.webp";
import k5_walk2 from "./assets/cast/k5-walk2.webp";
import k5_walk3 from "./assets/cast/k5-walk3.webp";
import k5_walk4 from "./assets/cast/k5-walk4.webp";
import k5_idle from "./assets/cast/k5-idle.webp";
import k5_order from "./assets/cast/k5-order.webp";
import k5_collect from "./assets/cast/k5-collect.webp";
import k5_chat from "./assets/cast/k5-chat.webp";
import k5_eat from "./assets/cast/k5-eat.webp";
import k5_impatient from "./assets/cast/k5-impatient.webp";
import k6_walk1 from "./assets/cast/k6-walk1.webp";
import k6_walk2 from "./assets/cast/k6-walk2.webp";
import k6_walk3 from "./assets/cast/k6-walk3.webp";
import k6_walk4 from "./assets/cast/k6-walk4.webp";
import k6_idle from "./assets/cast/k6-idle.webp";
import k6_order from "./assets/cast/k6-order.webp";
import k6_collect from "./assets/cast/k6-collect.webp";
import k6_chat from "./assets/cast/k6-chat.webp";
import k6_eat from "./assets/cast/k6-eat.webp";
import k6_impatient from "./assets/cast/k6-impatient.webp";
import k7_walk1 from "./assets/cast/k7-walk1.webp";
import k7_walk2 from "./assets/cast/k7-walk2.webp";
import k7_walk3 from "./assets/cast/k7-walk3.webp";
import k7_walk4 from "./assets/cast/k7-walk4.webp";
import k7_idle from "./assets/cast/k7-idle.webp";
import k7_order from "./assets/cast/k7-order.webp";
import k7_collect from "./assets/cast/k7-collect.webp";
import k7_chat from "./assets/cast/k7-chat.webp";
import k7_eat from "./assets/cast/k7-eat.webp";
import k7_impatient from "./assets/cast/k7-impatient.webp";
import k8_walk1 from "./assets/cast/k8-walk1.webp";
import k8_walk2 from "./assets/cast/k8-walk2.webp";
import k8_walk3 from "./assets/cast/k8-walk3.webp";
import k8_walk4 from "./assets/cast/k8-walk4.webp";
import k8_idle from "./assets/cast/k8-idle.webp";
import k8_order from "./assets/cast/k8-order.webp";
import k8_collect from "./assets/cast/k8-collect.webp";
import k8_chat from "./assets/cast/k8-chat.webp";
import k8_eat from "./assets/cast/k8-eat.webp";
import k8_impatient from "./assets/cast/k8-impatient.webp";
import k9_walk1 from "./assets/cast/k9-walk1.webp";
import k9_walk2 from "./assets/cast/k9-walk2.webp";
import k9_walk3 from "./assets/cast/k9-walk3.webp";
import k9_walk4 from "./assets/cast/k9-walk4.webp";
import k9_idle from "./assets/cast/k9-idle.webp";
import k9_order from "./assets/cast/k9-order.webp";
import k9_collect from "./assets/cast/k9-collect.webp";
import k9_chat from "./assets/cast/k9-chat.webp";
import k9_eat from "./assets/cast/k9-eat.webp";
import k9_impatient from "./assets/cast/k9-impatient.webp";
import k10_walk1 from "./assets/cast/k10-walk1.webp";
import k10_walk2 from "./assets/cast/k10-walk2.webp";
import k10_walk3 from "./assets/cast/k10-walk3.webp";
import k10_walk4 from "./assets/cast/k10-walk4.webp";
import k10_idle from "./assets/cast/k10-idle.webp";
import k10_order from "./assets/cast/k10-order.webp";
import k10_collect from "./assets/cast/k10-collect.webp";
import k10_chat from "./assets/cast/k10-chat.webp";
import k10_eat from "./assets/cast/k10-eat.webp";
import k10_impatient from "./assets/cast/k10-impatient.webp";
import k11_walk1 from "./assets/cast/k11-walk1.webp";
import k11_walk2 from "./assets/cast/k11-walk2.webp";
import k11_walk3 from "./assets/cast/k11-walk3.webp";
import k11_walk4 from "./assets/cast/k11-walk4.webp";
import k11_idle from "./assets/cast/k11-idle.webp";
import k11_order from "./assets/cast/k11-order.webp";
import k11_collect from "./assets/cast/k11-collect.webp";
import k11_chat from "./assets/cast/k11-chat.webp";
import k11_eat from "./assets/cast/k11-eat.webp";
import k11_impatient from "./assets/cast/k11-impatient.webp";
import k12_walk1 from "./assets/cast/k12-walk1.webp";
import k12_walk2 from "./assets/cast/k12-walk2.webp";
import k12_walk3 from "./assets/cast/k12-walk3.webp";
import k12_walk4 from "./assets/cast/k12-walk4.webp";
import k12_idle from "./assets/cast/k12-idle.webp";
import k12_order from "./assets/cast/k12-order.webp";
import k12_collect from "./assets/cast/k12-collect.webp";
import k12_chat from "./assets/cast/k12-chat.webp";
import k12_eat from "./assets/cast/k12-eat.webp";
import k12_impatient from "./assets/cast/k12-impatient.webp";
import k13_walk1 from "./assets/cast/k13-walk1.webp";
import k13_walk2 from "./assets/cast/k13-walk2.webp";
import k13_walk3 from "./assets/cast/k13-walk3.webp";
import k13_walk4 from "./assets/cast/k13-walk4.webp";
import k13_idle from "./assets/cast/k13-idle.webp";
import k13_order from "./assets/cast/k13-order.webp";
import k13_collect from "./assets/cast/k13-collect.webp";
import k13_chat from "./assets/cast/k13-chat.webp";
import k13_eat from "./assets/cast/k13-eat.webp";
import k13_impatient from "./assets/cast/k13-impatient.webp";
import k14_walk1 from "./assets/cast/k14-walk1.webp";
import k14_walk2 from "./assets/cast/k14-walk2.webp";
import k14_walk3 from "./assets/cast/k14-walk3.webp";
import k14_walk4 from "./assets/cast/k14-walk4.webp";
import k14_idle from "./assets/cast/k14-idle.webp";
import k14_order from "./assets/cast/k14-order.webp";
import k14_collect from "./assets/cast/k14-collect.webp";
import k14_chat from "./assets/cast/k14-chat.webp";
import k14_eat from "./assets/cast/k14-eat.webp";
import k14_impatient from "./assets/cast/k14-impatient.webp";
import k15_walk1 from "./assets/cast/k15-walk1.webp";
import k15_walk2 from "./assets/cast/k15-walk2.webp";
import k15_walk3 from "./assets/cast/k15-walk3.webp";
import k15_walk4 from "./assets/cast/k15-walk4.webp";
import k15_idle from "./assets/cast/k15-idle.webp";
import k15_order from "./assets/cast/k15-order.webp";
import k15_collect from "./assets/cast/k15-collect.webp";
import k15_chat from "./assets/cast/k15-chat.webp";
import k15_eat from "./assets/cast/k15-eat.webp";
import k15_impatient from "./assets/cast/k15-impatient.webp";
import k16_walk1 from "./assets/cast/k16-walk1.webp";
import k16_walk2 from "./assets/cast/k16-walk2.webp";
import k16_walk3 from "./assets/cast/k16-walk3.webp";
import k16_walk4 from "./assets/cast/k16-walk4.webp";
import k16_idle from "./assets/cast/k16-idle.webp";
import k16_order from "./assets/cast/k16-order.webp";
import k16_collect from "./assets/cast/k16-collect.webp";
import k16_chat from "./assets/cast/k16-chat.webp";
import k16_eat from "./assets/cast/k16-eat.webp";
import k16_impatient from "./assets/cast/k16-impatient.webp";
import k17_walk1 from "./assets/cast/k17-walk1.webp";
import k17_walk2 from "./assets/cast/k17-walk2.webp";
import k17_walk3 from "./assets/cast/k17-walk3.webp";
import k17_walk4 from "./assets/cast/k17-walk4.webp";
import k17_idle from "./assets/cast/k17-idle.webp";
import k17_order from "./assets/cast/k17-order.webp";
import k17_collect from "./assets/cast/k17-collect.webp";
import k17_chat from "./assets/cast/k17-chat.webp";
import k17_eat from "./assets/cast/k17-eat.webp";
import k17_impatient from "./assets/cast/k17-impatient.webp";
import k18_walk1 from "./assets/cast/k18-walk1.webp";
import k18_walk2 from "./assets/cast/k18-walk2.webp";
import k18_walk3 from "./assets/cast/k18-walk3.webp";
import k18_walk4 from "./assets/cast/k18-walk4.webp";
import k18_idle from "./assets/cast/k18-idle.webp";
import k18_order from "./assets/cast/k18-order.webp";
import k18_collect from "./assets/cast/k18-collect.webp";
import k18_chat from "./assets/cast/k18-chat.webp";
import k18_eat from "./assets/cast/k18-eat.webp";
import k18_impatient from "./assets/cast/k18-impatient.webp";
import k19_walk1 from "./assets/cast/k19-walk1.webp";
import k19_walk2 from "./assets/cast/k19-walk2.webp";
import k19_walk3 from "./assets/cast/k19-walk3.webp";
import k19_walk4 from "./assets/cast/k19-walk4.webp";
import k19_idle from "./assets/cast/k19-idle.webp";
import k19_order from "./assets/cast/k19-order.webp";
import k19_collect from "./assets/cast/k19-collect.webp";
import k19_chat from "./assets/cast/k19-chat.webp";
import k19_eat from "./assets/cast/k19-eat.webp";
import k19_impatient from "./assets/cast/k19-impatient.webp";
import k20_walk1 from "./assets/cast/k20-walk1.webp";
import k20_walk2 from "./assets/cast/k20-walk2.webp";
import k20_walk3 from "./assets/cast/k20-walk3.webp";
import k20_walk4 from "./assets/cast/k20-walk4.webp";
import k20_idle from "./assets/cast/k20-idle.webp";
import k20_order from "./assets/cast/k20-order.webp";
import k20_collect from "./assets/cast/k20-collect.webp";
import k20_chat from "./assets/cast/k20-chat.webp";
import k20_eat from "./assets/cast/k20-eat.webp";
import k20_impatient from "./assets/cast/k20-impatient.webp";
import k21_walk1 from "./assets/cast/k21-walk1.webp";
import k21_walk2 from "./assets/cast/k21-walk2.webp";
import k21_walk3 from "./assets/cast/k21-walk3.webp";
import k21_walk4 from "./assets/cast/k21-walk4.webp";
import k21_idle from "./assets/cast/k21-idle.webp";
import k21_order from "./assets/cast/k21-order.webp";
import k21_collect from "./assets/cast/k21-collect.webp";
import k21_chat from "./assets/cast/k21-chat.webp";
import k21_eat from "./assets/cast/k21-eat.webp";
import k21_impatient from "./assets/cast/k21-impatient.webp";
import k22_walk1 from "./assets/cast/k22-walk1.webp";
import k22_walk2 from "./assets/cast/k22-walk2.webp";
import k22_walk3 from "./assets/cast/k22-walk3.webp";
import k22_walk4 from "./assets/cast/k22-walk4.webp";
import k22_idle from "./assets/cast/k22-idle.webp";
import k22_order from "./assets/cast/k22-order.webp";
import k22_collect from "./assets/cast/k22-collect.webp";
import k22_chat from "./assets/cast/k22-chat.webp";
import k22_eat from "./assets/cast/k22-eat.webp";
import k22_impatient from "./assets/cast/k22-impatient.webp";
import k23_walk1 from "./assets/cast/k23-walk1.webp";
import k23_walk2 from "./assets/cast/k23-walk2.webp";
import k23_walk3 from "./assets/cast/k23-walk3.webp";
import k23_walk4 from "./assets/cast/k23-walk4.webp";
import k23_idle from "./assets/cast/k23-idle.webp";
import k23_order from "./assets/cast/k23-order.webp";
import k23_collect from "./assets/cast/k23-collect.webp";
import k23_chat from "./assets/cast/k23-chat.webp";
import k23_eat from "./assets/cast/k23-eat.webp";
import k23_impatient from "./assets/cast/k23-impatient.webp";
import k24_walk1 from "./assets/cast/k24-walk1.webp";
import k24_walk2 from "./assets/cast/k24-walk2.webp";
import k24_walk3 from "./assets/cast/k24-walk3.webp";
import k24_walk4 from "./assets/cast/k24-walk4.webp";
import k24_idle from "./assets/cast/k24-idle.webp";
import k24_order from "./assets/cast/k24-order.webp";
import k24_collect from "./assets/cast/k24-collect.webp";
import k24_chat from "./assets/cast/k24-chat.webp";
import k24_eat from "./assets/cast/k24-eat.webp";
import k24_impatient from "./assets/cast/k24-impatient.webp";
import k25_walk1 from "./assets/cast/k25-walk1.webp";
import k25_walk2 from "./assets/cast/k25-walk2.webp";
import k25_walk3 from "./assets/cast/k25-walk3.webp";
import k25_walk4 from "./assets/cast/k25-walk4.webp";
import k25_idle from "./assets/cast/k25-idle.webp";
import k25_order from "./assets/cast/k25-order.webp";
import k25_collect from "./assets/cast/k25-collect.webp";
import k25_chat from "./assets/cast/k25-chat.webp";
import k25_eat from "./assets/cast/k25-eat.webp";
import k25_impatient from "./assets/cast/k25-impatient.webp";
import k26_walk1 from "./assets/cast/k26-walk1.webp";
import k26_walk2 from "./assets/cast/k26-walk2.webp";
import k26_walk3 from "./assets/cast/k26-walk3.webp";
import k26_walk4 from "./assets/cast/k26-walk4.webp";
import k26_idle from "./assets/cast/k26-idle.webp";
import k26_order from "./assets/cast/k26-order.webp";
import k26_collect from "./assets/cast/k26-collect.webp";
import k26_chat from "./assets/cast/k26-chat.webp";
import k26_eat from "./assets/cast/k26-eat.webp";
import k26_impatient from "./assets/cast/k26-impatient.webp";
import k27_walk1 from "./assets/cast/k27-walk1.webp";
import k27_walk2 from "./assets/cast/k27-walk2.webp";
import k27_walk3 from "./assets/cast/k27-walk3.webp";
import k27_walk4 from "./assets/cast/k27-walk4.webp";
import k27_idle from "./assets/cast/k27-idle.webp";
import k27_order from "./assets/cast/k27-order.webp";
import k27_collect from "./assets/cast/k27-collect.webp";
import k27_chat from "./assets/cast/k27-chat.webp";
import k27_eat from "./assets/cast/k27-eat.webp";
import k27_impatient from "./assets/cast/k27-impatient.webp";
import k28_walk1 from "./assets/cast/k28-walk1.webp";
import k28_walk2 from "./assets/cast/k28-walk2.webp";
import k28_walk3 from "./assets/cast/k28-walk3.webp";
import k28_walk4 from "./assets/cast/k28-walk4.webp";
import k28_idle from "./assets/cast/k28-idle.webp";
import k28_order from "./assets/cast/k28-order.webp";
import k28_collect from "./assets/cast/k28-collect.webp";
import k28_chat from "./assets/cast/k28-chat.webp";
import k28_eat from "./assets/cast/k28-eat.webp";
import k28_impatient from "./assets/cast/k28-impatient.webp";
import k29_walk1 from "./assets/cast/k29-walk1.webp";
import k29_walk2 from "./assets/cast/k29-walk2.webp";
import k29_walk3 from "./assets/cast/k29-walk3.webp";
import k29_walk4 from "./assets/cast/k29-walk4.webp";
import k29_idle from "./assets/cast/k29-idle.webp";
import k29_order from "./assets/cast/k29-order.webp";
import k29_collect from "./assets/cast/k29-collect.webp";
import k29_chat from "./assets/cast/k29-chat.webp";
import k29_eat from "./assets/cast/k29-eat.webp";
import k29_impatient from "./assets/cast/k29-impatient.webp";
import k30_walk1 from "./assets/cast/k30-walk1.webp";
import k30_walk2 from "./assets/cast/k30-walk2.webp";
import k30_walk3 from "./assets/cast/k30-walk3.webp";
import k30_walk4 from "./assets/cast/k30-walk4.webp";
import k30_idle from "./assets/cast/k30-idle.webp";
import k30_order from "./assets/cast/k30-order.webp";
import k30_collect from "./assets/cast/k30-collect.webp";
import k30_chat from "./assets/cast/k30-chat.webp";
import k30_eat from "./assets/cast/k30-eat.webp";
import k30_impatient from "./assets/cast/k30-impatient.webp";
import mystery_walk1 from "./assets/cast/mystery-walk1.webp";
import mystery_walk2 from "./assets/cast/mystery-walk2.webp";
import mystery_walk3 from "./assets/cast/mystery-walk3.webp";
import mystery_walk4 from "./assets/cast/mystery-walk4.webp";
import mystery_idle from "./assets/cast/mystery-idle.webp";
import mystery_order from "./assets/cast/mystery-order.webp";
import mystery_collect from "./assets/cast/mystery-collect.webp";
import mystery_chat from "./assets/cast/mystery-chat.webp";
import mystery_eat from "./assets/cast/mystery-eat.webp";
import mystery_impatient from "./assets/cast/mystery-impatient.webp";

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
  id: string; name: string; gender: Gender; src: string;
  rarity: CardRarity; desc: string;
}

/** 常客造型：16 位基礎角色＋暗金女團 4 位＋韓團 30 位，同一模板同一比例。
 *  每套同時是一張客人收藏卡，稀有度決定卡框顏色與出現權重。
 *  （2026-12-29 移除同角色換色重複卡，改加韓團新角色。） */
export const LOOK_SETS: LookSet[] = [
  { id: "c1", name: "蕾絲洋裝", gender: "female", src: c1_idle, rarity: "white", desc: "打扮精緻，拍照前先整理裙襬" },
  { id: "c2", name: "雙馬尾連帽", gender: "female", src: c2_idle, rarity: "white", desc: "放學直奔夜市的學生" },
  { id: "c3", name: "黑連帽工裝", gender: "male", src: c3_idle, rarity: "white", desc: "黑連帽配工裝褲，來去匆匆" },
  { id: "c4", name: "眼鏡針織", gender: "male", src: c4_idle, rarity: "white", desc: "針織衫眼鏡男，細嚼慢嚥" },
  { id: "c5", name: "銀髮貝雷帽", gender: "female", src: c5_idle, rarity: "white", desc: "銀髮貝雷帽，觀光客打扮" },
  { id: "c6", name: "襯衫領帶上班族", gender: "male", src: c6_idle, rarity: "white", desc: "下班順路買宵夜的上班族" },
  { id: "c7", name: "花衫奶奶", gender: "female", src: c7_idle, rarity: "white", desc: "花衫奶奶，熟客中的熟客" },
  { id: "c8", name: "背心爺爺", gender: "male", src: c8_idle, rarity: "white", desc: "背心爺爺，散步順便吃點心" },
  { id: "c9", name: "龐克少女", gender: "female", src: c9_idle, rarity: "blue", desc: "粉紫髮龐克少女，格紋裙超搶眼" },
  { id: "c10", name: "籃球少年", gender: "male", src: c10_idle, rarity: "white", desc: "紅球衣少年，剛打完球來補給" },
  { id: "c11", name: "西裝OL", gender: "female", src: c11_idle, rarity: "white", desc: "下班後的OL，宵夜是療癒" },
  { id: "c12", name: "外送員", gender: "male", src: c12_idle, rarity: "white", desc: "綠外套外送員，送完最後一單換自己吃" },
  { id: "c13", name: "護理師", gender: "female", src: c13_idle, rarity: "white", desc: "夜班護理師，宵夜是續命丹" },
  { id: "c14", name: "工地師傅", gender: "male", src: c14_idle, rarity: "white", desc: "黃帽師傅，收工後的大份量" },
  { id: "c15", name: "旗袍阿姨", gender: "female", src: c15_idle, rarity: "white", desc: "青色旗袍阿姨，廟口跳完舞來吃點心" },
  { id: "c16", name: "夏威夷觀光客", gender: "male", src: c16_idle, rarity: "white", desc: "珊瑚花襯衫觀光客，相機不離手" },
  // 暗金女團（BLACKPINK 風格原創造型，暗金卡）：四位成員偶爾結伴逛夜市
  { id: "bp1", name: "暗金小娜", gender: "female", src: bp1_idle, rarity: "darkgold", desc: "女團主唱小娜：黑長髮粉緞帶，金鍊黑外套，歌聲比叫賣還吸客" },
  { id: "bp2", name: "暗金阿粉", gender: "female", src: bp2_idle, rarity: "darkgold", desc: "女團饒舌阿粉：金色挑染貓眼妝，點餐節奏感十足" },
  { id: "bp3", name: "暗金娜娜", gender: "female", src: bp3_idle, rarity: "darkgold", desc: "女團領舞娜娜：金髮大蝴蝶結，排隊都在練舞步" },
  { id: "bp4", name: "暗金小可", gender: "female", src: bp4_idle, rarity: "darkgold", desc: "女團忙內小可：瀏海雙辮粉外套，全團最愛吃鹽酥雞" },
  // 韓國男團風格原創角色 30 位（k1-k30）
  { id: "k1", name: "韓團・俊昊", gender: "male", src: k1_idle, rarity: "gold", desc: "銀髮亮片西裝，主唱擔當，耳環比燈泡還閃" },
  { id: "k2", name: "韓團・智勳", gender: "male", src: k2_idle, rarity: "purple", desc: "薄荷綠髮棒球外套，笑起來有酒窩" },
  { id: "k3", name: "韓團・泰陽", gender: "male", src: k3_idle, rarity: "gold", desc: "金髮紅皮衣，舞台王者氣場" },
  { id: "k4", name: "韓團・民赫", gender: "male", src: k4_idle, rarity: "blue", desc: "黑狼尾牛仔外套，鄰家哥哥感" },
  { id: "k5", name: "韓團・承宇", gender: "male", src: k5_idle, rarity: "blue", desc: "灰棕瀏海高領毛衣，溫柔主唱" },
  { id: "k6", name: "韓團・道允", gender: "male", src: k6_idle, rarity: "purple", desc: "粉髮粉針織，撒嬌擔當" },
  { id: "k7", name: "韓團・玹宇", gender: "male", src: k7_idle, rarity: "blue", desc: "藍髮飛行外套，饒舌擔當" },
  { id: "k8", name: "韓團・宰赫", gender: "male", src: k8_idle, rarity: "purple", desc: "紫鯔魚頭緞面襯衫，性感擔當" },
  { id: "k9", name: "韓團・宇鎮", gender: "male", src: k9_idle, rarity: "blue", desc: "紅髮球衣，活力忙內" },
  { id: "k10", name: "韓團・尚勳", gender: "male", src: k10_idle, rarity: "blue", desc: "白金寸頭反戴帽，街頭風格" },
  { id: "k11", name: "韓團・東賢", gender: "male", src: k11_idle, rarity: "gold", desc: "長髮丸子頭白西裝，貴公子" },
  { id: "k12", name: "韓團・志豪", gender: "male", src: k12_idle, rarity: "blue", desc: "捲毛芥黃毛衣，療癒笑容" },
  { id: "k13", name: "韓團・仁成", gender: "male", src: k13_idle, rarity: "purple", desc: "青綠髮銀外套，未來感舞台服" },
  { id: "k14", name: "韓團・光熙", gender: "male", src: k14_idle, rarity: "blue", desc: "橘髮運動外套，綜藝擔當" },
  { id: "k15", name: "韓團・賢宇", gender: "male", src: k15_idle, rarity: "gold", desc: "深藍中分西裝，隊長氣場" },
  { id: "k16", name: "韓團・俊英", gender: "male", src: k16_idle, rarity: "purple", desc: "薰衣草髮針織背心，清新學長" },
  { id: "k17", name: "韓團・泰俊", gender: "male", src: k17_idle, rarity: "darkgold", desc: "黑髮酒紅絲絨西裝，暗金舞台王者" },
  { id: "k18", name: "韓團・旻俊", gender: "male", src: k18_idle, rarity: "purple", desc: "銀藍髮冰藍緞面襯衫，冷都男" },
  { id: "k19", name: "韓團・承翰", gender: "male", src: k19_idle, rarity: "blue", desc: "駝色大衣，韓劇男主角" },
  { id: "k20", name: "韓團・智宇", gender: "male", src: k20_idle, rarity: "blue", desc: "圓框眼鏡菱格毛衣，學霸偶像" },
  { id: "k21", name: "韓團・道賢", gender: "male", src: k21_idle, rarity: "gold", desc: "薄荷銀長瀏海黑頸圈，神秘魅力" },
  { id: "k22", name: "韓團・玹俊", gender: "male", src: k22_idle, rarity: "purple", desc: "金狼尾豹紋襯衫，野性魅力" },
  { id: "k23", name: "韓團・宰民", gender: "male", src: k23_idle, rarity: "blue", desc: "粉棕髮吊帶褲，可愛忙內" },
  { id: "k24", name: "韓團・宇成", gender: "male", src: k24_idle, rarity: "blue", desc: "黑辮子街頭連帽，嘻哈擔當" },
  { id: "k25", name: "韓團・尚宇", gender: "male", src: k25_idle, rarity: "darkgold", desc: "白髮全白金邊舞台服，暗金貴公子" },
  { id: "k26", name: "韓團・東勳", gender: "male", src: k26_idle, rarity: "gold", desc: "灰粉髮粉西裝，浪漫主唱" },
  { id: "k27", name: "韓團・志勳", gender: "male", src: k27_idle, rarity: "purple", desc: "深綠髮棒球外套，校園男神" },
  { id: "k28", name: "韓團・仁宇", gender: "male", src: k28_idle, rarity: "blue", desc: "銅髮棕皮衣，成熟魅力" },
  { id: "k29", name: "韓團・圭民", gender: "male", src: k29_idle, rarity: "purple", desc: "長黑髮高領銀鍊，冷酷主唱" },
  { id: "k30", name: "韓團・賢俊", gender: "male", src: k30_idle, rarity: "purple", desc: "彩虹挑染拼布外套，色彩擔當" },
];

/** 神秘客：暗金卡稀有客人，極少數夜晚才會出現，評價給得毫不留情。 */
export const MYSTERY_CARD: LookSet = {
  id: "mystery", name: "神秘客", gender: "female", src: mystery_idle,
  rarity: "darkgold", desc: "斗篷金面具，默默在筆記本上打分數",
};

/** 全部收藏卡（50 位常客 + 神秘客），依稀有度排序顯示 */
export const GUEST_CARDS: LookSet[] = [...LOOK_SETS, MYSTERY_CARD];

const FRAMES: Record<string, Record<FrameName, string>> = {
  c1: { walk1: c1_walk1, walk2: c1_walk2, walk3: c1_walk3, walk4: c1_walk4, idle: c1_idle, order: c1_order, collect: c1_collect, chat: c1_chat, eat: c1_eat, impatient: c1_impatient },
  c2: { walk1: c2_walk1, walk2: c2_walk2, walk3: c2_walk3, walk4: c2_walk4, idle: c2_idle, order: c2_order, collect: c2_collect, chat: c2_chat, eat: c2_eat, impatient: c2_impatient },
  c3: { walk1: c3_walk1, walk2: c3_walk2, walk3: c3_walk3, walk4: c3_walk4, idle: c3_idle, order: c3_order, collect: c3_collect, chat: c3_chat, eat: c3_eat, impatient: c3_impatient },
  c4: { walk1: c4_walk1, walk2: c4_walk2, walk3: c4_walk3, walk4: c4_walk4, idle: c4_idle, order: c4_order, collect: c4_collect, chat: c4_chat, eat: c4_eat, impatient: c4_impatient },
  c5: { walk1: c5_walk1, walk2: c5_walk2, walk3: c5_walk3, walk4: c5_walk4, idle: c5_idle, order: c5_order, collect: c5_collect, chat: c5_chat, eat: c5_eat, impatient: c5_impatient },
  c6: { walk1: c6_walk1, walk2: c6_walk2, walk3: c6_walk3, walk4: c6_walk4, idle: c6_idle, order: c6_order, collect: c6_collect, chat: c6_chat, eat: c6_eat, impatient: c6_impatient },
  c7: { walk1: c7_walk1, walk2: c7_walk2, walk3: c7_walk3, walk4: c7_walk4, idle: c7_idle, order: c7_order, collect: c7_collect, chat: c7_chat, eat: c7_eat, impatient: c7_impatient },
  c8: { walk1: c8_walk1, walk2: c8_walk2, walk3: c8_walk3, walk4: c8_walk4, idle: c8_idle, order: c8_order, collect: c8_collect, chat: c8_chat, eat: c8_eat, impatient: c8_impatient },
  c9: { walk1: c9_walk1, walk2: c9_walk2, walk3: c9_walk3, walk4: c9_walk4, idle: c9_idle, order: c9_order, collect: c9_collect, chat: c9_chat, eat: c9_eat, impatient: c9_impatient },
  c10: { walk1: c10_walk1, walk2: c10_walk2, walk3: c10_walk3, walk4: c10_walk4, idle: c10_idle, order: c10_order, collect: c10_collect, chat: c10_chat, eat: c10_eat, impatient: c10_impatient },
  c11: { walk1: c11_walk1, walk2: c11_walk2, walk3: c11_walk3, walk4: c11_walk4, idle: c11_idle, order: c11_order, collect: c11_collect, chat: c11_chat, eat: c11_eat, impatient: c11_impatient },
  c12: { walk1: c12_walk1, walk2: c12_walk2, walk3: c12_walk3, walk4: c12_walk4, idle: c12_idle, order: c12_order, collect: c12_collect, chat: c12_chat, eat: c12_eat, impatient: c12_impatient },
  c13: { walk1: c13_walk1, walk2: c13_walk2, walk3: c13_walk3, walk4: c13_walk4, idle: c13_idle, order: c13_order, collect: c13_collect, chat: c13_chat, eat: c13_eat, impatient: c13_impatient },
  c14: { walk1: c14_walk1, walk2: c14_walk2, walk3: c14_walk3, walk4: c14_walk4, idle: c14_idle, order: c14_order, collect: c14_collect, chat: c14_chat, eat: c14_eat, impatient: c14_impatient },
  c15: { walk1: c15_walk1, walk2: c15_walk2, walk3: c15_walk3, walk4: c15_walk4, idle: c15_idle, order: c15_order, collect: c15_collect, chat: c15_chat, eat: c15_eat, impatient: c15_impatient },
  c16: { walk1: c16_walk1, walk2: c16_walk2, walk3: c16_walk3, walk4: c16_walk4, idle: c16_idle, order: c16_order, collect: c16_collect, chat: c16_chat, eat: c16_eat, impatient: c16_impatient },
  bp1: { walk1: bp1_walk1, walk2: bp1_walk2, walk3: bp1_walk3, walk4: bp1_walk4, idle: bp1_idle, order: bp1_order, collect: bp1_collect, chat: bp1_chat, eat: bp1_eat, impatient: bp1_impatient },
  bp2: { walk1: bp2_walk1, walk2: bp2_walk2, walk3: bp2_walk3, walk4: bp2_walk4, idle: bp2_idle, order: bp2_order, collect: bp2_collect, chat: bp2_chat, eat: bp2_eat, impatient: bp2_impatient },
  bp3: { walk1: bp3_walk1, walk2: bp3_walk2, walk3: bp3_walk3, walk4: bp3_walk4, idle: bp3_idle, order: bp3_order, collect: bp3_collect, chat: bp3_chat, eat: bp3_eat, impatient: bp3_impatient },
  bp4: { walk1: bp4_walk1, walk2: bp4_walk2, walk3: bp4_walk3, walk4: bp4_walk4, idle: bp4_idle, order: bp4_order, collect: bp4_collect, chat: bp4_chat, eat: bp4_eat, impatient: bp4_impatient },
  k1: { walk1: k1_walk1, walk2: k1_walk2, walk3: k1_walk3, walk4: k1_walk4, idle: k1_idle, order: k1_order, collect: k1_collect, chat: k1_chat, eat: k1_eat, impatient: k1_impatient },
  k2: { walk1: k2_walk1, walk2: k2_walk2, walk3: k2_walk3, walk4: k2_walk4, idle: k2_idle, order: k2_order, collect: k2_collect, chat: k2_chat, eat: k2_eat, impatient: k2_impatient },
  k3: { walk1: k3_walk1, walk2: k3_walk2, walk3: k3_walk3, walk4: k3_walk4, idle: k3_idle, order: k3_order, collect: k3_collect, chat: k3_chat, eat: k3_eat, impatient: k3_impatient },
  k4: { walk1: k4_walk1, walk2: k4_walk2, walk3: k4_walk3, walk4: k4_walk4, idle: k4_idle, order: k4_order, collect: k4_collect, chat: k4_chat, eat: k4_eat, impatient: k4_impatient },
  k5: { walk1: k5_walk1, walk2: k5_walk2, walk3: k5_walk3, walk4: k5_walk4, idle: k5_idle, order: k5_order, collect: k5_collect, chat: k5_chat, eat: k5_eat, impatient: k5_impatient },
  k6: { walk1: k6_walk1, walk2: k6_walk2, walk3: k6_walk3, walk4: k6_walk4, idle: k6_idle, order: k6_order, collect: k6_collect, chat: k6_chat, eat: k6_eat, impatient: k6_impatient },
  k7: { walk1: k7_walk1, walk2: k7_walk2, walk3: k7_walk3, walk4: k7_walk4, idle: k7_idle, order: k7_order, collect: k7_collect, chat: k7_chat, eat: k7_eat, impatient: k7_impatient },
  k8: { walk1: k8_walk1, walk2: k8_walk2, walk3: k8_walk3, walk4: k8_walk4, idle: k8_idle, order: k8_order, collect: k8_collect, chat: k8_chat, eat: k8_eat, impatient: k8_impatient },
  k9: { walk1: k9_walk1, walk2: k9_walk2, walk3: k9_walk3, walk4: k9_walk4, idle: k9_idle, order: k9_order, collect: k9_collect, chat: k9_chat, eat: k9_eat, impatient: k9_impatient },
  k10: { walk1: k10_walk1, walk2: k10_walk2, walk3: k10_walk3, walk4: k10_walk4, idle: k10_idle, order: k10_order, collect: k10_collect, chat: k10_chat, eat: k10_eat, impatient: k10_impatient },
  k11: { walk1: k11_walk1, walk2: k11_walk2, walk3: k11_walk3, walk4: k11_walk4, idle: k11_idle, order: k11_order, collect: k11_collect, chat: k11_chat, eat: k11_eat, impatient: k11_impatient },
  k12: { walk1: k12_walk1, walk2: k12_walk2, walk3: k12_walk3, walk4: k12_walk4, idle: k12_idle, order: k12_order, collect: k12_collect, chat: k12_chat, eat: k12_eat, impatient: k12_impatient },
  k13: { walk1: k13_walk1, walk2: k13_walk2, walk3: k13_walk3, walk4: k13_walk4, idle: k13_idle, order: k13_order, collect: k13_collect, chat: k13_chat, eat: k13_eat, impatient: k13_impatient },
  k14: { walk1: k14_walk1, walk2: k14_walk2, walk3: k14_walk3, walk4: k14_walk4, idle: k14_idle, order: k14_order, collect: k14_collect, chat: k14_chat, eat: k14_eat, impatient: k14_impatient },
  k15: { walk1: k15_walk1, walk2: k15_walk2, walk3: k15_walk3, walk4: k15_walk4, idle: k15_idle, order: k15_order, collect: k15_collect, chat: k15_chat, eat: k15_eat, impatient: k15_impatient },
  k16: { walk1: k16_walk1, walk2: k16_walk2, walk3: k16_walk3, walk4: k16_walk4, idle: k16_idle, order: k16_order, collect: k16_collect, chat: k16_chat, eat: k16_eat, impatient: k16_impatient },
  k17: { walk1: k17_walk1, walk2: k17_walk2, walk3: k17_walk3, walk4: k17_walk4, idle: k17_idle, order: k17_order, collect: k17_collect, chat: k17_chat, eat: k17_eat, impatient: k17_impatient },
  k18: { walk1: k18_walk1, walk2: k18_walk2, walk3: k18_walk3, walk4: k18_walk4, idle: k18_idle, order: k18_order, collect: k18_collect, chat: k18_chat, eat: k18_eat, impatient: k18_impatient },
  k19: { walk1: k19_walk1, walk2: k19_walk2, walk3: k19_walk3, walk4: k19_walk4, idle: k19_idle, order: k19_order, collect: k19_collect, chat: k19_chat, eat: k19_eat, impatient: k19_impatient },
  k20: { walk1: k20_walk1, walk2: k20_walk2, walk3: k20_walk3, walk4: k20_walk4, idle: k20_idle, order: k20_order, collect: k20_collect, chat: k20_chat, eat: k20_eat, impatient: k20_impatient },
  k21: { walk1: k21_walk1, walk2: k21_walk2, walk3: k21_walk3, walk4: k21_walk4, idle: k21_idle, order: k21_order, collect: k21_collect, chat: k21_chat, eat: k21_eat, impatient: k21_impatient },
  k22: { walk1: k22_walk1, walk2: k22_walk2, walk3: k22_walk3, walk4: k22_walk4, idle: k22_idle, order: k22_order, collect: k22_collect, chat: k22_chat, eat: k22_eat, impatient: k22_impatient },
  k23: { walk1: k23_walk1, walk2: k23_walk2, walk3: k23_walk3, walk4: k23_walk4, idle: k23_idle, order: k23_order, collect: k23_collect, chat: k23_chat, eat: k23_eat, impatient: k23_impatient },
  k24: { walk1: k24_walk1, walk2: k24_walk2, walk3: k24_walk3, walk4: k24_walk4, idle: k24_idle, order: k24_order, collect: k24_collect, chat: k24_chat, eat: k24_eat, impatient: k24_impatient },
  k25: { walk1: k25_walk1, walk2: k25_walk2, walk3: k25_walk3, walk4: k25_walk4, idle: k25_idle, order: k25_order, collect: k25_collect, chat: k25_chat, eat: k25_eat, impatient: k25_impatient },
  k26: { walk1: k26_walk1, walk2: k26_walk2, walk3: k26_walk3, walk4: k26_walk4, idle: k26_idle, order: k26_order, collect: k26_collect, chat: k26_chat, eat: k26_eat, impatient: k26_impatient },
  k27: { walk1: k27_walk1, walk2: k27_walk2, walk3: k27_walk3, walk4: k27_walk4, idle: k27_idle, order: k27_order, collect: k27_collect, chat: k27_chat, eat: k27_eat, impatient: k27_impatient },
  k28: { walk1: k28_walk1, walk2: k28_walk2, walk3: k28_walk3, walk4: k28_walk4, idle: k28_idle, order: k28_order, collect: k28_collect, chat: k28_chat, eat: k28_eat, impatient: k28_impatient },
  k29: { walk1: k29_walk1, walk2: k29_walk2, walk3: k29_walk3, walk4: k29_walk4, idle: k29_idle, order: k29_order, collect: k29_collect, chat: k29_chat, eat: k29_eat, impatient: k29_impatient },
  k30: { walk1: k30_walk1, walk2: k30_walk2, walk3: k30_walk3, walk4: k30_walk4, idle: k30_idle, order: k30_order, collect: k30_collect, chat: k30_chat, eat: k30_eat, impatient: k30_impatient },
  mystery: { walk1: mystery_walk1, walk2: mystery_walk2, walk3: mystery_walk3, walk4: mystery_walk4, idle: mystery_idle, order: mystery_order, collect: mystery_collect, chat: mystery_chat, eat: mystery_eat, impatient: mystery_impatient },
};

export const ALL_FRAME_SRCS: string[] = Object.values(FRAMES).flatMap(
  (f) => Object.values(f),
);

/** 某位客人的整套幀圖（idle 在最前面，供 3D 舞台預熱/頂替用）。
 *  快取陣列：舞台每幀每位客人呼叫一次，不重複配置。 */
const lookSrcsCache = new Map<string, string[]>();
export function lookFrameSrcs(lookId: string): string[] {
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
export interface PoseSrc { label: string; src: string }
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
}): { src: string; nextSrc: string; blend: number; bobY: number; jitterX: number; walking: boolean } {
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
      <img
        src={frameSrc}
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full object-contain"
        style={{
          // 人物幀已統一像素化：最近鄰放大保持像素格銳利，與 3D 立牌一致；
          // 不掛 drop-shadow，避免每幀重繪掉幀。影子由腳下橢圓負責。
                    transform: `translate3d(${jitterX.toFixed(2)}px, ${bobY.toFixed(2)}px, 0)`,
          filter: props.dim ? "brightness(.93) saturate(.9)" : undefined,
        }}
      />
      {blend > 0.01 && (
        <img
          src={nextSrc}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full object-contain"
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

import staff_owner_idle from "./assets/staff/owner-idle.webp";
import staff_owner_cashier1 from "./assets/staff/owner-cashier1.webp";
import staff_owner_cashier2 from "./assets/staff/owner-cashier2.webp";
import staff_owner_cook1 from "./assets/staff/owner-cook1.webp";
import staff_owner_cook2 from "./assets/staff/owner-cook2.webp";
import staff_owner_serve1 from "./assets/staff/owner-serve1.webp";
import staff_owner_serve2 from "./assets/staff/owner-serve2.webp";
import staff_owner_cheer from "./assets/staff/owner-cheer.webp";
import staff_zhe_idle from "./assets/staff/zhe-idle.webp";
import staff_zhe_cashier1 from "./assets/staff/zhe-cashier1.webp";
import staff_zhe_cashier2 from "./assets/staff/zhe-cashier2.webp";
import staff_zhe_cook1 from "./assets/staff/zhe-cook1.webp";
import staff_zhe_cook2 from "./assets/staff/zhe-cook2.webp";
import staff_zhe_serve1 from "./assets/staff/zhe-serve1.webp";
import staff_zhe_serve2 from "./assets/staff/zhe-serve2.webp";
import staff_zhe_cheer from "./assets/staff/zhe-cheer.webp";
import staff_kui_idle from "./assets/staff/kui-idle.webp";
import staff_kui_cashier1 from "./assets/staff/kui-cashier1.webp";
import staff_kui_cashier2 from "./assets/staff/kui-cashier2.webp";
import staff_kui_cook1 from "./assets/staff/kui-cook1.webp";
import staff_kui_cook2 from "./assets/staff/kui-cook2.webp";
import staff_kui_serve1 from "./assets/staff/kui-serve1.webp";
import staff_kui_serve2 from "./assets/staff/kui-serve2.webp";
import staff_kui_cheer from "./assets/staff/kui-cheer.webp";
import staff_qiang_idle from "./assets/staff/qiang-idle.webp";
import staff_qiang_cashier1 from "./assets/staff/qiang-cashier1.webp";
import staff_qiang_cashier2 from "./assets/staff/qiang-cashier2.webp";
import staff_qiang_cook1 from "./assets/staff/qiang-cook1.webp";
import staff_qiang_cook2 from "./assets/staff/qiang-cook2.webp";
import staff_qiang_serve1 from "./assets/staff/qiang-serve1.webp";
import staff_qiang_serve2 from "./assets/staff/qiang-serve2.webp";
import staff_qiang_cheer from "./assets/staff/qiang-cheer.webp";
import staff_yu_idle from "./assets/staff/yu-idle.webp";
import staff_yu_cashier1 from "./assets/staff/yu-cashier1.webp";
import staff_yu_cashier2 from "./assets/staff/yu-cashier2.webp";
import staff_yu_cook1 from "./assets/staff/yu-cook1.webp";
import staff_yu_cook2 from "./assets/staff/yu-cook2.webp";
import staff_yu_serve1 from "./assets/staff/yu-serve1.webp";
import staff_yu_serve2 from "./assets/staff/yu-serve2.webp";
import staff_yu_cheer from "./assets/staff/yu-cheer.webp";
import staff_ming_idle from "./assets/staff/ming-idle.webp";
import staff_ming_cashier1 from "./assets/staff/ming-cashier1.webp";
import staff_ming_cashier2 from "./assets/staff/ming-cashier2.webp";
import staff_ming_cook1 from "./assets/staff/ming-cook1.webp";
import staff_ming_cook2 from "./assets/staff/ming-cook2.webp";
import staff_ming_serve1 from "./assets/staff/ming-serve1.webp";
import staff_ming_serve2 from "./assets/staff/ming-serve2.webp";
import staff_ming_cheer from "./assets/staff/ming-cheer.webp";
import staff_jun_idle from "./assets/staff/jun-idle.webp";
import staff_jun_cashier1 from "./assets/staff/jun-cashier1.webp";
import staff_jun_cashier2 from "./assets/staff/jun-cashier2.webp";
import staff_jun_cook1 from "./assets/staff/jun-cook1.webp";
import staff_jun_cook2 from "./assets/staff/jun-cook2.webp";
import staff_jun_serve1 from "./assets/staff/jun-serve1.webp";
import staff_jun_serve2 from "./assets/staff/jun-serve2.webp";
import staff_jun_cheer from "./assets/staff/jun-cheer.webp";
import staff_di_idle from "./assets/staff/di-idle.webp";
import staff_di_cashier1 from "./assets/staff/di-cashier1.webp";
import staff_di_cashier2 from "./assets/staff/di-cashier2.webp";
import staff_di_cook1 from "./assets/staff/di-cook1.webp";
import staff_di_cook2 from "./assets/staff/di-cook2.webp";
import staff_di_serve1 from "./assets/staff/di-serve1.webp";
import staff_di_serve2 from "./assets/staff/di-serve2.webp";
import staff_di_cheer from "./assets/staff/di-cheer.webp";
import staff_jiao_idle from "./assets/staff/jiao-idle.webp";
import staff_jiao_cashier1 from "./assets/staff/jiao-cashier1.webp";
import staff_jiao_cashier2 from "./assets/staff/jiao-cashier2.webp";
import staff_jiao_cook1 from "./assets/staff/jiao-cook1.webp";
import staff_jiao_cook2 from "./assets/staff/jiao-cook2.webp";
import staff_jiao_serve1 from "./assets/staff/jiao-serve1.webp";
import staff_jiao_serve2 from "./assets/staff/jiao-serve2.webp";
import staff_jiao_cheer from "./assets/staff/jiao-cheer.webp";
import staff_kevin_idle from "./assets/staff/kevin-idle.webp";
import staff_kevin_cashier1 from "./assets/staff/kevin-cashier1.webp";
import staff_kevin_cashier2 from "./assets/staff/kevin-cashier2.webp";
import staff_kevin_cook1 from "./assets/staff/kevin-cook1.webp";
import staff_kevin_cook2 from "./assets/staff/kevin-cook2.webp";
import staff_kevin_serve1 from "./assets/staff/kevin-serve1.webp";
import staff_kevin_serve2 from "./assets/staff/kevin-serve2.webp";
import staff_kevin_cheer from "./assets/staff/kevin-cheer.webp";
import staff_tao_idle from "./assets/staff/tao-idle.webp";
import staff_tao_cashier1 from "./assets/staff/tao-cashier1.webp";
import staff_tao_cashier2 from "./assets/staff/tao-cashier2.webp";
import staff_tao_cook1 from "./assets/staff/tao-cook1.webp";
import staff_tao_cook2 from "./assets/staff/tao-cook2.webp";
import staff_tao_serve1 from "./assets/staff/tao-serve1.webp";
import staff_tao_serve2 from "./assets/staff/tao-serve2.webp";
import staff_tao_cheer from "./assets/staff/tao-cheer.webp";
import staff_chen_idle from "./assets/staff/chen-idle.webp";
import staff_chen_cashier1 from "./assets/staff/chen-cashier1.webp";
import staff_chen_cashier2 from "./assets/staff/chen-cashier2.webp";
import staff_chen_cook1 from "./assets/staff/chen-cook1.webp";
import staff_chen_cook2 from "./assets/staff/chen-cook2.webp";
import staff_chen_serve1 from "./assets/staff/chen-serve1.webp";
import staff_chen_serve2 from "./assets/staff/chen-serve2.webp";
import staff_chen_cheer from "./assets/staff/chen-cheer.webp";
import staff_xue_idle from "./assets/staff/xue-idle.webp";
import staff_xue_cashier1 from "./assets/staff/xue-cashier1.webp";
import staff_xue_cashier2 from "./assets/staff/xue-cashier2.webp";
import staff_xue_cook1 from "./assets/staff/xue-cook1.webp";
import staff_xue_cook2 from "./assets/staff/xue-cook2.webp";
import staff_xue_serve1 from "./assets/staff/xue-serve1.webp";
import staff_xue_serve2 from "./assets/staff/xue-serve2.webp";
import staff_xue_cheer from "./assets/staff/xue-cheer.webp";
import staff_hao_idle from "./assets/staff/hao-idle.webp";
import staff_hao_cashier1 from "./assets/staff/hao-cashier1.webp";
import staff_hao_cashier2 from "./assets/staff/hao-cashier2.webp";
import staff_hao_cook1 from "./assets/staff/hao-cook1.webp";
import staff_hao_cook2 from "./assets/staff/hao-cook2.webp";
import staff_hao_serve1 from "./assets/staff/hao-serve1.webp";
import staff_hao_serve2 from "./assets/staff/hao-serve2.webp";
import staff_hao_cheer from "./assets/staff/hao-cheer.webp";
import staff_fen_idle from "./assets/staff/fen-idle.webp";
import staff_fen_cashier1 from "./assets/staff/fen-cashier1.webp";
import staff_fen_cashier2 from "./assets/staff/fen-cashier2.webp";
import staff_fen_cook1 from "./assets/staff/fen-cook1.webp";
import staff_fen_cook2 from "./assets/staff/fen-cook2.webp";
import staff_fen_serve1 from "./assets/staff/fen-serve1.webp";
import staff_fen_serve2 from "./assets/staff/fen-serve2.webp";
import staff_fen_cheer from "./assets/staff/fen-cheer.webp";
import staff_yong_idle from "./assets/staff/yong-idle.webp";
import staff_yong_cashier1 from "./assets/staff/yong-cashier1.webp";
import staff_yong_cashier2 from "./assets/staff/yong-cashier2.webp";
import staff_yong_cook1 from "./assets/staff/yong-cook1.webp";
import staff_yong_cook2 from "./assets/staff/yong-cook2.webp";
import staff_yong_serve1 from "./assets/staff/yong-serve1.webp";
import staff_yong_serve2 from "./assets/staff/yong-serve2.webp";
import staff_yong_cheer from "./assets/staff/yong-cheer.webp";
import staff_ling_idle from "./assets/staff/ling-idle.webp";
import staff_ling_cashier1 from "./assets/staff/ling-cashier1.webp";
import staff_ling_cashier2 from "./assets/staff/ling-cashier2.webp";
import staff_ling_cook1 from "./assets/staff/ling-cook1.webp";
import staff_ling_cook2 from "./assets/staff/ling-cook2.webp";
import staff_ling_serve1 from "./assets/staff/ling-serve1.webp";
import staff_ling_serve2 from "./assets/staff/ling-serve2.webp";
import staff_ling_cheer from "./assets/staff/ling-cheer.webp";
import staff_wei_idle from "./assets/staff/wei-idle.webp";
import staff_wei_cashier1 from "./assets/staff/wei-cashier1.webp";
import staff_wei_cashier2 from "./assets/staff/wei-cashier2.webp";
import staff_wei_cook1 from "./assets/staff/wei-cook1.webp";
import staff_wei_cook2 from "./assets/staff/wei-cook2.webp";
import staff_wei_serve1 from "./assets/staff/wei-serve1.webp";
import staff_wei_serve2 from "./assets/staff/wei-serve2.webp";
import staff_wei_cheer from "./assets/staff/wei-cheer.webp";
import staff_tang_idle from "./assets/staff/tang-idle.webp";
import staff_tang_cashier1 from "./assets/staff/tang-cashier1.webp";
import staff_tang_cashier2 from "./assets/staff/tang-cashier2.webp";
import staff_tang_cook1 from "./assets/staff/tang-cook1.webp";
import staff_tang_cook2 from "./assets/staff/tang-cook2.webp";
import staff_tang_serve1 from "./assets/staff/tang-serve1.webp";
import staff_tang_serve2 from "./assets/staff/tang-serve2.webp";
import staff_tang_cheer from "./assets/staff/tang-cheer.webp";
import staff_gang_idle from "./assets/staff/gang-idle.webp";
import staff_gang_cashier1 from "./assets/staff/gang-cashier1.webp";
import staff_gang_cashier2 from "./assets/staff/gang-cashier2.webp";
import staff_gang_cook1 from "./assets/staff/gang-cook1.webp";
import staff_gang_cook2 from "./assets/staff/gang-cook2.webp";
import staff_gang_serve1 from "./assets/staff/gang-serve1.webp";
import staff_gang_serve2 from "./assets/staff/gang-serve2.webp";
import staff_gang_cheer from "./assets/staff/gang-cheer.webp";
import staff_zhen_idle from "./assets/staff/zhen-idle.webp";
import staff_zhen_cashier1 from "./assets/staff/zhen-cashier1.webp";
import staff_zhen_cashier2 from "./assets/staff/zhen-cashier2.webp";
import staff_zhen_cook1 from "./assets/staff/zhen-cook1.webp";
import staff_zhen_cook2 from "./assets/staff/zhen-cook2.webp";
import staff_zhen_serve1 from "./assets/staff/zhen-serve1.webp";
import staff_zhen_serve2 from "./assets/staff/zhen-serve2.webp";
import staff_zhen_cheer from "./assets/staff/zhen-cheer.webp";
import staff_jie_idle from "./assets/staff/jie-idle.webp";
import staff_jie_cashier1 from "./assets/staff/jie-cashier1.webp";
import staff_jie_cashier2 from "./assets/staff/jie-cashier2.webp";
import staff_jie_cook1 from "./assets/staff/jie-cook1.webp";
import staff_jie_cook2 from "./assets/staff/jie-cook2.webp";
import staff_jie_serve1 from "./assets/staff/jie-serve1.webp";
import staff_jie_serve2 from "./assets/staff/jie-serve2.webp";
import staff_jie_cheer from "./assets/staff/jie-cheer.webp";
import staff_ting_idle from "./assets/staff/ting-idle.webp";
import staff_ting_cashier1 from "./assets/staff/ting-cashier1.webp";
import staff_ting_cashier2 from "./assets/staff/ting-cashier2.webp";
import staff_ting_cook1 from "./assets/staff/ting-cook1.webp";
import staff_ting_cook2 from "./assets/staff/ting-cook2.webp";
import staff_ting_serve1 from "./assets/staff/ting-serve1.webp";
import staff_ting_serve2 from "./assets/staff/ting-serve2.webp";
import staff_ting_cheer from "./assets/staff/ting-cheer.webp";
import staff_bao_idle from "./assets/staff/bao-idle.webp";
import staff_bao_cashier1 from "./assets/staff/bao-cashier1.webp";
import staff_bao_cashier2 from "./assets/staff/bao-cashier2.webp";
import staff_bao_cook1 from "./assets/staff/bao-cook1.webp";
import staff_bao_cook2 from "./assets/staff/bao-cook2.webp";
import staff_bao_serve1 from "./assets/staff/bao-serve1.webp";
import staff_bao_serve2 from "./assets/staff/bao-serve2.webp";
import staff_bao_cheer from "./assets/staff/bao-cheer.webp";
import staff_mei_idle from "./assets/staff/mei-idle.webp";
import staff_mei_cashier1 from "./assets/staff/mei-cashier1.webp";
import staff_mei_cashier2 from "./assets/staff/mei-cashier2.webp";
import staff_mei_cook1 from "./assets/staff/mei-cook1.webp";
import staff_mei_cook2 from "./assets/staff/mei-cook2.webp";
import staff_mei_serve1 from "./assets/staff/mei-serve1.webp";
import staff_mei_serve2 from "./assets/staff/mei-serve2.webp";
import staff_mei_cheer from "./assets/staff/mei-cheer.webp";

import staff_naicha_idle from "./assets/staff/naicha-idle.webp";
import staff_naicha_cashier1 from "./assets/staff/naicha-cashier1.webp";
import staff_naicha_cashier2 from "./assets/staff/naicha-cashier2.webp";
import staff_naicha_cook1 from "./assets/staff/naicha-cook1.webp";
import staff_naicha_cook2 from "./assets/staff/naicha-cook2.webp";
import staff_naicha_serve1 from "./assets/staff/naicha-serve1.webp";
import staff_naicha_serve2 from "./assets/staff/naicha-serve2.webp";
import staff_naicha_cheer from "./assets/staff/naicha-cheer.webp";
import staff_laowang_idle from "./assets/staff/laowang-idle.webp";
import staff_laowang_cashier1 from "./assets/staff/laowang-cashier1.webp";
import staff_laowang_cashier2 from "./assets/staff/laowang-cashier2.webp";
import staff_laowang_cook1 from "./assets/staff/laowang-cook1.webp";
import staff_laowang_cook2 from "./assets/staff/laowang-cook2.webp";
import staff_laowang_serve1 from "./assets/staff/laowang-serve1.webp";
import staff_laowang_serve2 from "./assets/staff/laowang-serve2.webp";
import staff_laowang_cheer from "./assets/staff/laowang-cheer.webp";
import staff_xiaoman_idle from "./assets/staff/xiaoman-idle.webp";
import staff_xiaoman_cashier1 from "./assets/staff/xiaoman-cashier1.webp";
import staff_xiaoman_cashier2 from "./assets/staff/xiaoman-cashier2.webp";
import staff_xiaoman_cook1 from "./assets/staff/xiaoman-cook1.webp";
import staff_xiaoman_cook2 from "./assets/staff/xiaoman-cook2.webp";
import staff_xiaoman_serve1 from "./assets/staff/xiaoman-serve1.webp";
import staff_xiaoman_serve2 from "./assets/staff/xiaoman-serve2.webp";
import staff_xiaoman_cheer from "./assets/staff/xiaoman-cheer.webp";
import staff_dali_idle from "./assets/staff/dali-idle.webp";
import staff_dali_cashier1 from "./assets/staff/dali-cashier1.webp";
import staff_dali_cashier2 from "./assets/staff/dali-cashier2.webp";
import staff_dali_cook1 from "./assets/staff/dali-cook1.webp";
import staff_dali_cook2 from "./assets/staff/dali-cook2.webp";
import staff_dali_serve1 from "./assets/staff/dali-serve1.webp";
import staff_dali_serve2 from "./assets/staff/dali-serve2.webp";
import staff_dali_cheer from "./assets/staff/dali-cheer.webp";
import staff_yuki_idle from "./assets/staff/yuki-idle.webp";
import staff_yuki_cashier1 from "./assets/staff/yuki-cashier1.webp";
import staff_yuki_cashier2 from "./assets/staff/yuki-cashier2.webp";
import staff_yuki_cook1 from "./assets/staff/yuki-cook1.webp";
import staff_yuki_cook2 from "./assets/staff/yuki-cook2.webp";
import staff_yuki_serve1 from "./assets/staff/yuki-serve1.webp";
import staff_yuki_serve2 from "./assets/staff/yuki-serve2.webp";
import staff_yuki_cheer from "./assets/staff/yuki-cheer.webp";
import staff_feifei_idle from "./assets/staff/feifei-idle.webp";
import staff_feifei_cashier1 from "./assets/staff/feifei-cashier1.webp";
import staff_feifei_cashier2 from "./assets/staff/feifei-cashier2.webp";
import staff_feifei_cook1 from "./assets/staff/feifei-cook1.webp";
import staff_feifei_cook2 from "./assets/staff/feifei-cook2.webp";
import staff_feifei_serve1 from "./assets/staff/feifei-serve1.webp";
import staff_feifei_serve2 from "./assets/staff/feifei-serve2.webp";
import staff_feifei_cheer from "./assets/staff/feifei-cheer.webp";
import staff_toufu_idle from "./assets/staff/toufu-idle.webp";
import staff_toufu_cashier1 from "./assets/staff/toufu-cashier1.webp";
import staff_toufu_cashier2 from "./assets/staff/toufu-cashier2.webp";
import staff_toufu_cook1 from "./assets/staff/toufu-cook1.webp";
import staff_toufu_cook2 from "./assets/staff/toufu-cook2.webp";
import staff_toufu_serve1 from "./assets/staff/toufu-serve1.webp";
import staff_toufu_serve2 from "./assets/staff/toufu-serve2.webp";
import staff_toufu_cheer from "./assets/staff/toufu-cheer.webp";
import staff_xiaopang_idle from "./assets/staff/xiaopang-idle.webp";
import staff_xiaopang_cashier1 from "./assets/staff/xiaopang-cashier1.webp";
import staff_xiaopang_cashier2 from "./assets/staff/xiaopang-cashier2.webp";
import staff_xiaopang_cook1 from "./assets/staff/xiaopang-cook1.webp";
import staff_xiaopang_cook2 from "./assets/staff/xiaopang-cook2.webp";
import staff_xiaopang_serve1 from "./assets/staff/xiaopang-serve1.webp";
import staff_xiaopang_serve2 from "./assets/staff/xiaopang-serve2.webp";
import staff_xiaopang_cheer from "./assets/staff/xiaopang-cheer.webp";
import staff_jessica_idle from "./assets/staff/jessica-idle.webp";
import staff_jessica_cashier1 from "./assets/staff/jessica-cashier1.webp";
import staff_jessica_cashier2 from "./assets/staff/jessica-cashier2.webp";
import staff_jessica_cook1 from "./assets/staff/jessica-cook1.webp";
import staff_jessica_cook2 from "./assets/staff/jessica-cook2.webp";
import staff_jessica_serve1 from "./assets/staff/jessica-serve1.webp";
import staff_jessica_serve2 from "./assets/staff/jessica-serve2.webp";
import staff_jessica_cheer from "./assets/staff/jessica-cheer.webp";
import staff_laolin_idle from "./assets/staff/laolin-idle.webp";
import staff_laolin_cashier1 from "./assets/staff/laolin-cashier1.webp";
import staff_laolin_cashier2 from "./assets/staff/laolin-cashier2.webp";
import staff_laolin_cook1 from "./assets/staff/laolin-cook1.webp";
import staff_laolin_cook2 from "./assets/staff/laolin-cook2.webp";
import staff_laolin_serve1 from "./assets/staff/laolin-serve1.webp";
import staff_laolin_serve2 from "./assets/staff/laolin-serve2.webp";
import staff_laolin_cheer from "./assets/staff/laolin-cheer.webp";
import staff_mimi_idle from "./assets/staff/mimi-idle.webp";
import staff_mimi_cashier1 from "./assets/staff/mimi-cashier1.webp";
import staff_mimi_cashier2 from "./assets/staff/mimi-cashier2.webp";
import staff_mimi_cook1 from "./assets/staff/mimi-cook1.webp";
import staff_mimi_cook2 from "./assets/staff/mimi-cook2.webp";
import staff_mimi_serve1 from "./assets/staff/mimi-serve1.webp";
import staff_mimi_serve2 from "./assets/staff/mimi-serve2.webp";
import staff_mimi_cheer from "./assets/staff/mimi-cheer.webp";
import staff_dacheng_idle from "./assets/staff/dacheng-idle.webp";
import staff_dacheng_cashier1 from "./assets/staff/dacheng-cashier1.webp";
import staff_dacheng_cashier2 from "./assets/staff/dacheng-cashier2.webp";
import staff_dacheng_cook1 from "./assets/staff/dacheng-cook1.webp";
import staff_dacheng_cook2 from "./assets/staff/dacheng-cook2.webp";
import staff_dacheng_serve1 from "./assets/staff/dacheng-serve1.webp";
import staff_dacheng_serve2 from "./assets/staff/dacheng-serve2.webp";
import staff_dacheng_cheer from "./assets/staff/dacheng-cheer.webp";
import staff_yuting_idle from "./assets/staff/yuting-idle.webp";
import staff_yuting_cashier1 from "./assets/staff/yuting-cashier1.webp";
import staff_yuting_cashier2 from "./assets/staff/yuting-cashier2.webp";
import staff_yuting_cook1 from "./assets/staff/yuting-cook1.webp";
import staff_yuting_cook2 from "./assets/staff/yuting-cook2.webp";
import staff_yuting_serve1 from "./assets/staff/yuting-serve1.webp";
import staff_yuting_serve2 from "./assets/staff/yuting-serve2.webp";
import staff_yuting_cheer from "./assets/staff/yuting-cheer.webp";
import staff_kobe_idle from "./assets/staff/kobe-idle.webp";
import staff_kobe_cashier1 from "./assets/staff/kobe-cashier1.webp";
import staff_kobe_cashier2 from "./assets/staff/kobe-cashier2.webp";
import staff_kobe_cook1 from "./assets/staff/kobe-cook1.webp";
import staff_kobe_cook2 from "./assets/staff/kobe-cook2.webp";
import staff_kobe_serve1 from "./assets/staff/kobe-serve1.webp";
import staff_kobe_serve2 from "./assets/staff/kobe-serve2.webp";
import staff_kobe_cheer from "./assets/staff/kobe-cheer.webp";
import staff_anan_idle from "./assets/staff/anan-idle.webp";
import staff_anan_cashier1 from "./assets/staff/anan-cashier1.webp";
import staff_anan_cashier2 from "./assets/staff/anan-cashier2.webp";
import staff_anan_cook1 from "./assets/staff/anan-cook1.webp";
import staff_anan_cook2 from "./assets/staff/anan-cook2.webp";
import staff_anan_serve1 from "./assets/staff/anan-serve1.webp";
import staff_anan_serve2 from "./assets/staff/anan-serve2.webp";
import staff_anan_cheer from "./assets/staff/anan-cheer.webp";
import staff_laohu_idle from "./assets/staff/laohu-idle.webp";
import staff_laohu_cashier1 from "./assets/staff/laohu-cashier1.webp";
import staff_laohu_cashier2 from "./assets/staff/laohu-cashier2.webp";
import staff_laohu_cook1 from "./assets/staff/laohu-cook1.webp";
import staff_laohu_cook2 from "./assets/staff/laohu-cook2.webp";
import staff_laohu_serve1 from "./assets/staff/laohu-serve1.webp";
import staff_laohu_serve2 from "./assets/staff/laohu-serve2.webp";
import staff_laohu_cheer from "./assets/staff/laohu-cheer.webp";
import staff_sisi_idle from "./assets/staff/sisi-idle.webp";
import staff_sisi_cashier1 from "./assets/staff/sisi-cashier1.webp";
import staff_sisi_cashier2 from "./assets/staff/sisi-cashier2.webp";
import staff_sisi_cook1 from "./assets/staff/sisi-cook1.webp";
import staff_sisi_cook2 from "./assets/staff/sisi-cook2.webp";
import staff_sisi_serve1 from "./assets/staff/sisi-serve1.webp";
import staff_sisi_serve2 from "./assets/staff/sisi-serve2.webp";
import staff_sisi_cheer from "./assets/staff/sisi-cheer.webp";
import staff_weige_idle from "./assets/staff/weige-idle.webp";
import staff_weige_cashier1 from "./assets/staff/weige-cashier1.webp";
import staff_weige_cashier2 from "./assets/staff/weige-cashier2.webp";
import staff_weige_cook1 from "./assets/staff/weige-cook1.webp";
import staff_weige_cook2 from "./assets/staff/weige-cook2.webp";
import staff_weige_serve1 from "./assets/staff/weige-serve1.webp";
import staff_weige_serve2 from "./assets/staff/weige-serve2.webp";
import staff_weige_cheer from "./assets/staff/weige-cheer.webp";
import staff_lulu_idle from "./assets/staff/lulu-idle.webp";
import staff_lulu_cashier1 from "./assets/staff/lulu-cashier1.webp";
import staff_lulu_cashier2 from "./assets/staff/lulu-cashier2.webp";
import staff_lulu_cook1 from "./assets/staff/lulu-cook1.webp";
import staff_lulu_cook2 from "./assets/staff/lulu-cook2.webp";
import staff_lulu_serve1 from "./assets/staff/lulu-serve1.webp";
import staff_lulu_serve2 from "./assets/staff/lulu-serve2.webp";
import staff_lulu_cheer from "./assets/staff/lulu-cheer.webp";
import staff_aken_idle from "./assets/staff/aken-idle.webp";
import staff_aken_cashier1 from "./assets/staff/aken-cashier1.webp";
import staff_aken_cashier2 from "./assets/staff/aken-cashier2.webp";
import staff_aken_cook1 from "./assets/staff/aken-cook1.webp";
import staff_aken_cook2 from "./assets/staff/aken-cook2.webp";
import staff_aken_serve1 from "./assets/staff/aken-serve1.webp";
import staff_aken_serve2 from "./assets/staff/aken-serve2.webp";
import staff_aken_cheer from "./assets/staff/aken-cheer.webp";
import staff_meiling_idle from "./assets/staff/meiling-idle.webp";
import staff_meiling_cashier1 from "./assets/staff/meiling-cashier1.webp";
import staff_meiling_cashier2 from "./assets/staff/meiling-cashier2.webp";
import staff_meiling_cook1 from "./assets/staff/meiling-cook1.webp";
import staff_meiling_cook2 from "./assets/staff/meiling-cook2.webp";
import staff_meiling_serve1 from "./assets/staff/meiling-serve1.webp";
import staff_meiling_serve2 from "./assets/staff/meiling-serve2.webp";
import staff_meiling_cheer from "./assets/staff/meiling-cheer.webp";
import staff_dapeng_idle from "./assets/staff/dapeng-idle.webp";
import staff_dapeng_cashier1 from "./assets/staff/dapeng-cashier1.webp";
import staff_dapeng_cashier2 from "./assets/staff/dapeng-cashier2.webp";
import staff_dapeng_cook1 from "./assets/staff/dapeng-cook1.webp";
import staff_dapeng_cook2 from "./assets/staff/dapeng-cook2.webp";
import staff_dapeng_serve1 from "./assets/staff/dapeng-serve1.webp";
import staff_dapeng_serve2 from "./assets/staff/dapeng-serve2.webp";
import staff_dapeng_cheer from "./assets/staff/dapeng-cheer.webp";
import staff_naiya_idle from "./assets/staff/naiya-idle.webp";
import staff_naiya_cashier1 from "./assets/staff/naiya-cashier1.webp";
import staff_naiya_cashier2 from "./assets/staff/naiya-cashier2.webp";
import staff_naiya_cook1 from "./assets/staff/naiya-cook1.webp";
import staff_naiya_cook2 from "./assets/staff/naiya-cook2.webp";
import staff_naiya_serve1 from "./assets/staff/naiya-serve1.webp";
import staff_naiya_serve2 from "./assets/staff/naiya-serve2.webp";
import staff_naiya_cheer from "./assets/staff/naiya-cheer.webp";
import staff_laocai_idle from "./assets/staff/laocai-idle.webp";
import staff_laocai_cashier1 from "./assets/staff/laocai-cashier1.webp";
import staff_laocai_cashier2 from "./assets/staff/laocai-cashier2.webp";
import staff_laocai_cook1 from "./assets/staff/laocai-cook1.webp";
import staff_laocai_cook2 from "./assets/staff/laocai-cook2.webp";
import staff_laocai_serve1 from "./assets/staff/laocai-serve1.webp";
import staff_laocai_serve2 from "./assets/staff/laocai-serve2.webp";
import staff_laocai_cheer from "./assets/staff/laocai-cheer.webp";
import staff_qingqing_idle from "./assets/staff/qingqing-idle.webp";
import staff_qingqing_cashier1 from "./assets/staff/qingqing-cashier1.webp";
import staff_qingqing_cashier2 from "./assets/staff/qingqing-cashier2.webp";
import staff_qingqing_cook1 from "./assets/staff/qingqing-cook1.webp";
import staff_qingqing_cook2 from "./assets/staff/qingqing-cook2.webp";
import staff_qingqing_serve1 from "./assets/staff/qingqing-serve1.webp";
import staff_qingqing_serve2 from "./assets/staff/qingqing-serve2.webp";
import staff_qingqing_cheer from "./assets/staff/qingqing-cheer.webp";
import staff_haoyu_idle from "./assets/staff/haoyu-idle.webp";
import staff_haoyu_cashier1 from "./assets/staff/haoyu-cashier1.webp";
import staff_haoyu_cashier2 from "./assets/staff/haoyu-cashier2.webp";
import staff_haoyu_cook1 from "./assets/staff/haoyu-cook1.webp";
import staff_haoyu_cook2 from "./assets/staff/haoyu-cook2.webp";
import staff_haoyu_serve1 from "./assets/staff/haoyu-serve1.webp";
import staff_haoyu_serve2 from "./assets/staff/haoyu-serve2.webp";
import staff_haoyu_cheer from "./assets/staff/haoyu-cheer.webp";

export type StaffFrameName =
  | "idle" | "cashier1" | "cashier2" | "cook1" | "cook2"
  | "serve1" | "serve2" | "cheer";

export const STAFF_FRAMES: Record<string, Record<StaffFrameName, string>> = {
  owner: { idle: staff_owner_idle, cashier1: staff_owner_cashier1, cashier2: staff_owner_cashier2, cook1: staff_owner_cook1, cook2: staff_owner_cook2, serve1: staff_owner_serve1, serve2: staff_owner_serve2, cheer: staff_owner_cheer },
  zhe: { idle: staff_zhe_idle, cashier1: staff_zhe_cashier1, cashier2: staff_zhe_cashier2, cook1: staff_zhe_cook1, cook2: staff_zhe_cook2, serve1: staff_zhe_serve1, serve2: staff_zhe_serve2, cheer: staff_zhe_cheer },
  kui: { idle: staff_kui_idle, cashier1: staff_kui_cashier1, cashier2: staff_kui_cashier2, cook1: staff_kui_cook1, cook2: staff_kui_cook2, serve1: staff_kui_serve1, serve2: staff_kui_serve2, cheer: staff_kui_cheer },
  qiang: { idle: staff_qiang_idle, cashier1: staff_qiang_cashier1, cashier2: staff_qiang_cashier2, cook1: staff_qiang_cook1, cook2: staff_qiang_cook2, serve1: staff_qiang_serve1, serve2: staff_qiang_serve2, cheer: staff_qiang_cheer },
  yu: { idle: staff_yu_idle, cashier1: staff_yu_cashier1, cashier2: staff_yu_cashier2, cook1: staff_yu_cook1, cook2: staff_yu_cook2, serve1: staff_yu_serve1, serve2: staff_yu_serve2, cheer: staff_yu_cheer },
  ming: { idle: staff_ming_idle, cashier1: staff_ming_cashier1, cashier2: staff_ming_cashier2, cook1: staff_ming_cook1, cook2: staff_ming_cook2, serve1: staff_ming_serve1, serve2: staff_ming_serve2, cheer: staff_ming_cheer },
  jun: { idle: staff_jun_idle, cashier1: staff_jun_cashier1, cashier2: staff_jun_cashier2, cook1: staff_jun_cook1, cook2: staff_jun_cook2, serve1: staff_jun_serve1, serve2: staff_jun_serve2, cheer: staff_jun_cheer },
  di: { idle: staff_di_idle, cashier1: staff_di_cashier1, cashier2: staff_di_cashier2, cook1: staff_di_cook1, cook2: staff_di_cook2, serve1: staff_di_serve1, serve2: staff_di_serve2, cheer: staff_di_cheer },
  jiao: { idle: staff_jiao_idle, cashier1: staff_jiao_cashier1, cashier2: staff_jiao_cashier2, cook1: staff_jiao_cook1, cook2: staff_jiao_cook2, serve1: staff_jiao_serve1, serve2: staff_jiao_serve2, cheer: staff_jiao_cheer },
  kevin: { idle: staff_kevin_idle, cashier1: staff_kevin_cashier1, cashier2: staff_kevin_cashier2, cook1: staff_kevin_cook1, cook2: staff_kevin_cook2, serve1: staff_kevin_serve1, serve2: staff_kevin_serve2, cheer: staff_kevin_cheer },
  tao: { idle: staff_tao_idle, cashier1: staff_tao_cashier1, cashier2: staff_tao_cashier2, cook1: staff_tao_cook1, cook2: staff_tao_cook2, serve1: staff_tao_serve1, serve2: staff_tao_serve2, cheer: staff_tao_cheer },
  chen: { idle: staff_chen_idle, cashier1: staff_chen_cashier1, cashier2: staff_chen_cashier2, cook1: staff_chen_cook1, cook2: staff_chen_cook2, serve1: staff_chen_serve1, serve2: staff_chen_serve2, cheer: staff_chen_cheer },
  xue: { idle: staff_xue_idle, cashier1: staff_xue_cashier1, cashier2: staff_xue_cashier2, cook1: staff_xue_cook1, cook2: staff_xue_cook2, serve1: staff_xue_serve1, serve2: staff_xue_serve2, cheer: staff_xue_cheer },
  hao: { idle: staff_hao_idle, cashier1: staff_hao_cashier1, cashier2: staff_hao_cashier2, cook1: staff_hao_cook1, cook2: staff_hao_cook2, serve1: staff_hao_serve1, serve2: staff_hao_serve2, cheer: staff_hao_cheer },
  fen: { idle: staff_fen_idle, cashier1: staff_fen_cashier1, cashier2: staff_fen_cashier2, cook1: staff_fen_cook1, cook2: staff_fen_cook2, serve1: staff_fen_serve1, serve2: staff_fen_serve2, cheer: staff_fen_cheer },
  yong: { idle: staff_yong_idle, cashier1: staff_yong_cashier1, cashier2: staff_yong_cashier2, cook1: staff_yong_cook1, cook2: staff_yong_cook2, serve1: staff_yong_serve1, serve2: staff_yong_serve2, cheer: staff_yong_cheer },
  ling: { idle: staff_ling_idle, cashier1: staff_ling_cashier1, cashier2: staff_ling_cashier2, cook1: staff_ling_cook1, cook2: staff_ling_cook2, serve1: staff_ling_serve1, serve2: staff_ling_serve2, cheer: staff_ling_cheer },
  wei: { idle: staff_wei_idle, cashier1: staff_wei_cashier1, cashier2: staff_wei_cashier2, cook1: staff_wei_cook1, cook2: staff_wei_cook2, serve1: staff_wei_serve1, serve2: staff_wei_serve2, cheer: staff_wei_cheer },
  tang: { idle: staff_tang_idle, cashier1: staff_tang_cashier1, cashier2: staff_tang_cashier2, cook1: staff_tang_cook1, cook2: staff_tang_cook2, serve1: staff_tang_serve1, serve2: staff_tang_serve2, cheer: staff_tang_cheer },
  gang: { idle: staff_gang_idle, cashier1: staff_gang_cashier1, cashier2: staff_gang_cashier2, cook1: staff_gang_cook1, cook2: staff_gang_cook2, serve1: staff_gang_serve1, serve2: staff_gang_serve2, cheer: staff_gang_cheer },
  zhen: { idle: staff_zhen_idle, cashier1: staff_zhen_cashier1, cashier2: staff_zhen_cashier2, cook1: staff_zhen_cook1, cook2: staff_zhen_cook2, serve1: staff_zhen_serve1, serve2: staff_zhen_serve2, cheer: staff_zhen_cheer },
  jie: { idle: staff_jie_idle, cashier1: staff_jie_cashier1, cashier2: staff_jie_cashier2, cook1: staff_jie_cook1, cook2: staff_jie_cook2, serve1: staff_jie_serve1, serve2: staff_jie_serve2, cheer: staff_jie_cheer },
  ting: { idle: staff_ting_idle, cashier1: staff_ting_cashier1, cashier2: staff_ting_cashier2, cook1: staff_ting_cook1, cook2: staff_ting_cook2, serve1: staff_ting_serve1, serve2: staff_ting_serve2, cheer: staff_ting_cheer },
  bao: { idle: staff_bao_idle, cashier1: staff_bao_cashier1, cashier2: staff_bao_cashier2, cook1: staff_bao_cook1, cook2: staff_bao_cook2, serve1: staff_bao_serve1, serve2: staff_bao_serve2, cheer: staff_bao_cheer },
  mei: { idle: staff_mei_idle, cashier1: staff_mei_cashier1, cashier2: staff_mei_cashier2, cook1: staff_mei_cook1, cook2: staff_mei_cook2, serve1: staff_mei_serve1, serve2: staff_mei_serve2, cheer: staff_mei_cheer },
  naicha: { idle: staff_naicha_idle, cashier1: staff_naicha_cashier1, cashier2: staff_naicha_cashier2, cook1: staff_naicha_cook1, cook2: staff_naicha_cook2, serve1: staff_naicha_serve1, serve2: staff_naicha_serve2, cheer: staff_naicha_cheer },
  laowang: { idle: staff_laowang_idle, cashier1: staff_laowang_cashier1, cashier2: staff_laowang_cashier2, cook1: staff_laowang_cook1, cook2: staff_laowang_cook2, serve1: staff_laowang_serve1, serve2: staff_laowang_serve2, cheer: staff_laowang_cheer },
  xiaoman: { idle: staff_xiaoman_idle, cashier1: staff_xiaoman_cashier1, cashier2: staff_xiaoman_cashier2, cook1: staff_xiaoman_cook1, cook2: staff_xiaoman_cook2, serve1: staff_xiaoman_serve1, serve2: staff_xiaoman_serve2, cheer: staff_xiaoman_cheer },
  dali: { idle: staff_dali_idle, cashier1: staff_dali_cashier1, cashier2: staff_dali_cashier2, cook1: staff_dali_cook1, cook2: staff_dali_cook2, serve1: staff_dali_serve1, serve2: staff_dali_serve2, cheer: staff_dali_cheer },
  yuki: { idle: staff_yuki_idle, cashier1: staff_yuki_cashier1, cashier2: staff_yuki_cashier2, cook1: staff_yuki_cook1, cook2: staff_yuki_cook2, serve1: staff_yuki_serve1, serve2: staff_yuki_serve2, cheer: staff_yuki_cheer },
  feifei: { idle: staff_feifei_idle, cashier1: staff_feifei_cashier1, cashier2: staff_feifei_cashier2, cook1: staff_feifei_cook1, cook2: staff_feifei_cook2, serve1: staff_feifei_serve1, serve2: staff_feifei_serve2, cheer: staff_feifei_cheer },
  toufu: { idle: staff_toufu_idle, cashier1: staff_toufu_cashier1, cashier2: staff_toufu_cashier2, cook1: staff_toufu_cook1, cook2: staff_toufu_cook2, serve1: staff_toufu_serve1, serve2: staff_toufu_serve2, cheer: staff_toufu_cheer },
  xiaopang: { idle: staff_xiaopang_idle, cashier1: staff_xiaopang_cashier1, cashier2: staff_xiaopang_cashier2, cook1: staff_xiaopang_cook1, cook2: staff_xiaopang_cook2, serve1: staff_xiaopang_serve1, serve2: staff_xiaopang_serve2, cheer: staff_xiaopang_cheer },
  jessica: { idle: staff_jessica_idle, cashier1: staff_jessica_cashier1, cashier2: staff_jessica_cashier2, cook1: staff_jessica_cook1, cook2: staff_jessica_cook2, serve1: staff_jessica_serve1, serve2: staff_jessica_serve2, cheer: staff_jessica_cheer },
  laolin: { idle: staff_laolin_idle, cashier1: staff_laolin_cashier1, cashier2: staff_laolin_cashier2, cook1: staff_laolin_cook1, cook2: staff_laolin_cook2, serve1: staff_laolin_serve1, serve2: staff_laolin_serve2, cheer: staff_laolin_cheer },
  mimi: { idle: staff_mimi_idle, cashier1: staff_mimi_cashier1, cashier2: staff_mimi_cashier2, cook1: staff_mimi_cook1, cook2: staff_mimi_cook2, serve1: staff_mimi_serve1, serve2: staff_mimi_serve2, cheer: staff_mimi_cheer },
  dacheng: { idle: staff_dacheng_idle, cashier1: staff_dacheng_cashier1, cashier2: staff_dacheng_cashier2, cook1: staff_dacheng_cook1, cook2: staff_dacheng_cook2, serve1: staff_dacheng_serve1, serve2: staff_dacheng_serve2, cheer: staff_dacheng_cheer },
  yuting: { idle: staff_yuting_idle, cashier1: staff_yuting_cashier1, cashier2: staff_yuting_cashier2, cook1: staff_yuting_cook1, cook2: staff_yuting_cook2, serve1: staff_yuting_serve1, serve2: staff_yuting_serve2, cheer: staff_yuting_cheer },
  kobe: { idle: staff_kobe_idle, cashier1: staff_kobe_cashier1, cashier2: staff_kobe_cashier2, cook1: staff_kobe_cook1, cook2: staff_kobe_cook2, serve1: staff_kobe_serve1, serve2: staff_kobe_serve2, cheer: staff_kobe_cheer },
  anan: { idle: staff_anan_idle, cashier1: staff_anan_cashier1, cashier2: staff_anan_cashier2, cook1: staff_anan_cook1, cook2: staff_anan_cook2, serve1: staff_anan_serve1, serve2: staff_anan_serve2, cheer: staff_anan_cheer },
  laohu: { idle: staff_laohu_idle, cashier1: staff_laohu_cashier1, cashier2: staff_laohu_cashier2, cook1: staff_laohu_cook1, cook2: staff_laohu_cook2, serve1: staff_laohu_serve1, serve2: staff_laohu_serve2, cheer: staff_laohu_cheer },
  sisi: { idle: staff_sisi_idle, cashier1: staff_sisi_cashier1, cashier2: staff_sisi_cashier2, cook1: staff_sisi_cook1, cook2: staff_sisi_cook2, serve1: staff_sisi_serve1, serve2: staff_sisi_serve2, cheer: staff_sisi_cheer },
  weige: { idle: staff_weige_idle, cashier1: staff_weige_cashier1, cashier2: staff_weige_cashier2, cook1: staff_weige_cook1, cook2: staff_weige_cook2, serve1: staff_weige_serve1, serve2: staff_weige_serve2, cheer: staff_weige_cheer },
  lulu: { idle: staff_lulu_idle, cashier1: staff_lulu_cashier1, cashier2: staff_lulu_cashier2, cook1: staff_lulu_cook1, cook2: staff_lulu_cook2, serve1: staff_lulu_serve1, serve2: staff_lulu_serve2, cheer: staff_lulu_cheer },
  aken: { idle: staff_aken_idle, cashier1: staff_aken_cashier1, cashier2: staff_aken_cashier2, cook1: staff_aken_cook1, cook2: staff_aken_cook2, serve1: staff_aken_serve1, serve2: staff_aken_serve2, cheer: staff_aken_cheer },
  meiling: { idle: staff_meiling_idle, cashier1: staff_meiling_cashier1, cashier2: staff_meiling_cashier2, cook1: staff_meiling_cook1, cook2: staff_meiling_cook2, serve1: staff_meiling_serve1, serve2: staff_meiling_serve2, cheer: staff_meiling_cheer },
  dapeng: { idle: staff_dapeng_idle, cashier1: staff_dapeng_cashier1, cashier2: staff_dapeng_cashier2, cook1: staff_dapeng_cook1, cook2: staff_dapeng_cook2, serve1: staff_dapeng_serve1, serve2: staff_dapeng_serve2, cheer: staff_dapeng_cheer },
  naiya: { idle: staff_naiya_idle, cashier1: staff_naiya_cashier1, cashier2: staff_naiya_cashier2, cook1: staff_naiya_cook1, cook2: staff_naiya_cook2, serve1: staff_naiya_serve1, serve2: staff_naiya_serve2, cheer: staff_naiya_cheer },
  laocai: { idle: staff_laocai_idle, cashier1: staff_laocai_cashier1, cashier2: staff_laocai_cashier2, cook1: staff_laocai_cook1, cook2: staff_laocai_cook2, serve1: staff_laocai_serve1, serve2: staff_laocai_serve2, cheer: staff_laocai_cheer },
  qingqing: { idle: staff_qingqing_idle, cashier1: staff_qingqing_cashier1, cashier2: staff_qingqing_cashier2, cook1: staff_qingqing_cook1, cook2: staff_qingqing_cook2, serve1: staff_qingqing_serve1, serve2: staff_qingqing_serve2, cheer: staff_qingqing_cheer },
  haoyu: { idle: staff_haoyu_idle, cashier1: staff_haoyu_cashier1, cashier2: staff_haoyu_cashier2, cook1: staff_haoyu_cook1, cook2: staff_haoyu_cook2, serve1: staff_haoyu_serve1, serve2: staff_haoyu_serve2, cheer: staff_haoyu_cheer },
};

export const ALL_STAFF_SRCS: string[] = Object.values(STAFF_FRAMES).flatMap(
  (f) => Object.values(f),
);

/** 員工卡面大圖（待命幀） */
export function staffIdleSrc(id: string): string {
  return (STAFF_FRAMES[id] ?? STAFF_FRAMES.owner!).idle;
}

/** 某位員工的整套幀圖（idle 在最前面，供 3D 舞台預熱/頂替用）。
 *  快取陣列：舞台每幀每位員工呼叫一次，不重複配置。 */
const staffSrcsCache = new Map<string, string[]>();
export function staffFrameSrcs(id: string): string[] {
  let hit = staffSrcsCache.get(id);
  if (!hit) {
    const f = STAFF_FRAMES[id] ?? STAFF_FRAMES.owner!;
    hit = [f.idle, ...Object.values(f).filter((s) => s !== f.idle)];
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
}): { src: string; nextSrc: string; blend: number; bobY: number; jitterX: number } {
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
      <img
        src={frameSrc}
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full object-contain"
        style={{
                    transform: `translate3d(${jitterX.toFixed(2)}px, ${bobY.toFixed(2)}px, 0)`,
        }}
      />
      {blend > 0.01 && (
        <img
          src={nextSrc}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full object-contain"
          style={{
            transform: `translate3d(${jitterX.toFixed(2)}px, ${bobY.toFixed(2)}px, 0)`,
            opacity: blend,
          }}
        />
      )}
    </div>
  );
}
