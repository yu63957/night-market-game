// 隨機事件卡插畫：16 種事件 × 3 選項，每張卡一張專屬靜態插畫。
// 由 4 張 4×3 分格生成圖（以翻牌插畫為風格參考）裁切，384px WebP。
import evblackout_0 from "./assets/event/blackout-0.webp";
import evblackout_1 from "./assets/event/blackout-1.webp";
import evblackout_2 from "./assets/event/blackout-2.webp";
import evcompetitor_0 from "./assets/event/competitor-0.webp";
import evcompetitor_1 from "./assets/event/competitor-1.webp";
import evcompetitor_2 from "./assets/event/competitor-2.webp";
import evconcert_0 from "./assets/event/concert-0.webp";
import evconcert_1 from "./assets/event/concert-1.webp";
import evconcert_2 from "./assets/event/concert-2.webp";
import evexam_done_0 from "./assets/event/exam-done-0.webp";
import evexam_done_1 from "./assets/event/exam-done-1.webp";
import evexam_done_2 from "./assets/event/exam-done-2.webp";
import evfestival_0 from "./assets/event/festival-0.webp";
import evfestival_1 from "./assets/event/festival-1.webp";
import evfestival_2 from "./assets/event/festival-2.webp";
import evheatwave_0 from "./assets/event/heatwave-0.webp";
import evheatwave_1 from "./assets/event/heatwave-1.webp";
import evheatwave_2 from "./assets/event/heatwave-2.webp";
import evinfluencer_0 from "./assets/event/influencer-0.webp";
import evinfluencer_1 from "./assets/event/influencer-1.webp";
import evinfluencer_2 from "./assets/event/influencer-2.webp";
import evinspection_0 from "./assets/event/inspection-0.webp";
import evinspection_1 from "./assets/event/inspection-1.webp";
import evinspection_2 from "./assets/event/inspection-2.webp";
import evneighbor_closed_0 from "./assets/event/neighbor-closed-0.webp";
import evneighbor_closed_1 from "./assets/event/neighbor-closed-1.webp";
import evneighbor_closed_2 from "./assets/event/neighbor-closed-2.webp";
import evnormal_0 from "./assets/event/normal-0.webp";
import evnormal_1 from "./assets/event/normal-1.webp";
import evnormal_2 from "./assets/event/normal-2.webp";
import evpayday_0 from "./assets/event/payday-0.webp";
import evpayday_1 from "./assets/event/payday-1.webp";
import evpayday_2 from "./assets/event/payday-2.webp";
import evquiet_0 from "./assets/event/quiet-0.webp";
import evquiet_1 from "./assets/event/quiet-1.webp";
import evquiet_2 from "./assets/event/quiet-2.webp";
import evrain_0 from "./assets/event/rain-0.webp";
import evrain_1 from "./assets/event/rain-1.webp";
import evrain_2 from "./assets/event/rain-2.webp";
import evtourists_0 from "./assets/event/tourists-0.webp";
import evtourists_1 from "./assets/event/tourists-1.webp";
import evtourists_2 from "./assets/event/tourists-2.webp";
import evtyphoon_eve_0 from "./assets/event/typhoon-eve-0.webp";
import evtyphoon_eve_1 from "./assets/event/typhoon-eve-1.webp";
import evtyphoon_eve_2 from "./assets/event/typhoon-eve-2.webp";
import evweekend_0 from "./assets/event/weekend-0.webp";
import evweekend_1 from "./assets/event/weekend-1.webp";
import evweekend_2 from "./assets/event/weekend-2.webp";

/** key = `${eventId}-${optionIndex}` */
export const EVENT_ART: Record<string, string> = {
  "blackout-0": evblackout_0,
  "blackout-1": evblackout_1,
  "blackout-2": evblackout_2,
  "competitor-0": evcompetitor_0,
  "competitor-1": evcompetitor_1,
  "competitor-2": evcompetitor_2,
  "concert-0": evconcert_0,
  "concert-1": evconcert_1,
  "concert-2": evconcert_2,
  "exam-done-0": evexam_done_0,
  "exam-done-1": evexam_done_1,
  "exam-done-2": evexam_done_2,
  "festival-0": evfestival_0,
  "festival-1": evfestival_1,
  "festival-2": evfestival_2,
  "heatwave-0": evheatwave_0,
  "heatwave-1": evheatwave_1,
  "heatwave-2": evheatwave_2,
  "influencer-0": evinfluencer_0,
  "influencer-1": evinfluencer_1,
  "influencer-2": evinfluencer_2,
  "inspection-0": evinspection_0,
  "inspection-1": evinspection_1,
  "inspection-2": evinspection_2,
  "neighbor-closed-0": evneighbor_closed_0,
  "neighbor-closed-1": evneighbor_closed_1,
  "neighbor-closed-2": evneighbor_closed_2,
  "normal-0": evnormal_0,
  "normal-1": evnormal_1,
  "normal-2": evnormal_2,
  "payday-0": evpayday_0,
  "payday-1": evpayday_1,
  "payday-2": evpayday_2,
  "quiet-0": evquiet_0,
  "quiet-1": evquiet_1,
  "quiet-2": evquiet_2,
  "rain-0": evrain_0,
  "rain-1": evrain_1,
  "rain-2": evrain_2,
  "tourists-0": evtourists_0,
  "tourists-1": evtourists_1,
  "tourists-2": evtourists_2,
  "typhoon-eve-0": evtyphoon_eve_0,
  "typhoon-eve-1": evtyphoon_eve_1,
  "typhoon-eve-2": evtyphoon_eve_2,
  "weekend-0": evweekend_0,
  "weekend-1": evweekend_1,
  "weekend-2": evweekend_2,
};
