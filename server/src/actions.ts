// 夜市攤位經營原型 — single-stall management game.
// All simulation runs server-side; the client renders state + catalog and
// sends the player's nightly decisions. One save row (id=1) holds JSON state.

import { defineAction, z, type ActionsModule, type Ctx } from "./sdk";
import { and, desc, eq, inArray } from "drizzle-orm";
import * as schema from "./schema";

// ---------------------------------------------------------------- catalog

const MENU = [
  { id: "salted-chicken", name: "鹽酥雞", desc: "招牌本體，九層塔香氣是靈魂", price: 70, cost: 30, research: 0, level: 1 },
  { id: "winter-melon", name: "冬瓜茶", desc: "解膩神器，成本低到笑", price: 35, cost: 10, research: 0, level: 1 },
  { id: "sweet-potato", name: "地瓜球", desc: "外酥內Q，邊走邊吃最對味", price: 50, cost: 18, research: 600, level: 1 },
  { id: "bubble-tea", name: "珍珠奶茶", desc: "台灣之光，年輕人排隊理由", price: 65, cost: 24, research: 1000, level: 1 },
  { id: "stinky-tofu", name: "臭豆腐", desc: "聞起來臭，吃起來香，死忠粉超多", price: 60, cost: 22, research: 1300, level: 2 },
  { id: "sausage-rice", name: "大腸包小腸", desc: "蒜香爆棚，夜市經典中的經典", price: 75, cost: 32, research: 1700, level: 2 },
  { id: "chicken-cutlet", name: "比臉大雞排", desc: "拍照打卡專用，份量就是正義", price: 90, cost: 42, research: 2200, level: 2 },
  { id: "oyster-omelet", name: "蚵仔煎", desc: "醬料是祖傳的，不能外傳", price: 80, cost: 36, research: 3000, level: 3 },
  { id: "pepper-bun", name: "胡椒餅", desc: "炭烤香氣飄三條街", price: 60, cost: 26, research: 3500, level: 3 },
  { id: "mango-ice", name: "芒果雪花冰", desc: "夏天限定感，觀光客最愛", price: 120, cost: 48, research: 4500, level: 3 },
  { id: "scallion-pancake", name: "蔥油餅加蛋", desc: "現煎現捲，蔥香蛋香一起爆開", price: 55, cost: 20, research: 2600, level: 2 },
  { id: "grilled-corn", name: "炭烤玉米", desc: "刷上特調醬，邊走邊啃最夜市", price: 60, cost: 24, research: 3800, level: 3 },
  { id: "spicy-duck-blood", name: "麻辣鴨血", desc: "麻香夠勁，重口味客人的心頭好", price: 85, cost: 38, research: 5200, level: 3 },
  { id: "takoyaki", name: "章魚燒", desc: "柴魚片在熱氣上跳舞，排隊也要吃", price: 80, cost: 34, research: 6000, level: 4 },
  { id: "grilled-squid", name: "炭烤魷魚", desc: "整隻上烤架，刷醬香到隔壁街", price: 110, cost: 50, research: 7500, level: 4 },
  { id: "dice-beef", name: "骰子牛", desc: "現煎現切，夜市裡的牛排館", price: 150, cost: 72, research: 10000, level: 5 },
  { id: "brown-sugar-milk", name: "黑糖珍珠鮮奶", desc: "虎紋掛杯，打卡率百分之百", price: 95, cost: 38, research: 12000, level: 5 },
] as const;

// 員工抽卡池（2026-12-28）：每位員工有自己的專屬圖與四項數值——
// 速度（製作出餐）、魅力（買氣，站點餐/給餐最有效）、品質（製作評價）、
// 服務（點餐/給餐快慢）。分工：點餐 1 人、給餐 1 人、製作多人；
// 老闆也是一員，可指派到任一崗位或休息。重複抽到同一人升星（數值 +4%/星）。
// 體力：上崗一晚消耗、休息一晚回復 60；低於 60 效率開始下降，
// 低於 30 疲勞警告（紅條冒汗），歸零強制休息不能上崗——老闆例外，
// 歸零硬撐效率只剩 35%。回復管道：休息一晚、補給戰術順便回復、
// 花錢買員工餐立即回復（每人每晚一次）。
type StaffRole = "cashier" | "cook" | "server" | "rest";
type StaffCard = {
  id: string; name: string; desc: string; rarity: "SSR" | "SR" | "R" | "N";
  speed: number; charm: number; quality: number; service: number;
  wage: number; specialty: Exclude<StaffRole, "rest">;
};
const OWNER_CARD: StaffCard = {
  id: "owner", name: "老闆", desc: "攤位靈魂人物，什麼都能做",
  rarity: "SSR", speed: 62, charm: 55, quality: 68, service: 60,
  wage: 0, specialty: "cook",
};
const STAFF_CARDS: StaffCard[] = [
  { id: "zhe", name: "帥氣主廚阿哲", desc: "帥到客人為了看他排隊，出餐又快又穩", rarity: "SSR", speed: 92, charm: 95, quality: 90, service: 70, wage: 320, specialty: "cook" },
  { id: "kui", name: "店花小葵", desc: "笑容就是招牌，路過的人都被吸進來", rarity: "SSR", speed: 68, charm: 98, quality: 72, service: 92, wage: 300, specialty: "cashier" },
  { id: "qiang", name: "炸台高手阿強", desc: "肌肉炸台，尖峰時段一個抵兩個", rarity: "SR", speed: 95, charm: 45, quality: 82, service: 50, wage: 240, specialty: "cook" },
  { id: "yu", name: "俐落美玉阿姨", desc: "手腳俐落，點餐收錢行雲流水", rarity: "SR", speed: 80, charm: 60, quality: 78, service: 88, wage: 200, specialty: "cashier" },
  { id: "ming", name: "工讀生小明", desc: "便宜好用，尖峰時段不怯場", rarity: "R", speed: 66, charm: 52, quality: 58, service: 74, wage: 120, specialty: "server" },
  { id: "jun", name: "工讀生怡君", desc: "手腳快又親切，給餐不漏單", rarity: "R", speed: 74, charm: 70, quality: 62, service: 78, wage: 130, specialty: "server" },
  { id: "di", name: "新手阿弟", desc: "還在學，但很拚，薪水也便宜", rarity: "N", speed: 52, charm: 48, quality: 50, service: 55, wage: 80, specialty: "cook" },
  { id: "jiao", name: "春嬌姐", desc: "嗓門大笑聲響，招呼客人一把罩", rarity: "N", speed: 58, charm: 82, quality: 55, service: 85, wage: 110, specialty: "cashier" },
  { id: "kevin", name: "國際主廚凱文", desc: "米其林手藝，擺盤像藝術品", rarity: "SSR", speed: 90, charm: 88, quality: 96, service: 64, wage: 340, specialty: "cook" },
  { id: "tao", name: "網紅店員蜜桃", desc: "粉絲為了她專程來排隊", rarity: "SSR", speed: 62, charm: 99, quality: 66, service: 90, wage: 310, specialty: "cashier" },
  { id: "chen", name: "刀工師傅老陳", desc: "刀工三十年，切蔥不用看", rarity: "SR", speed: 84, charm: 42, quality: 94, service: 48, wage: 230, specialty: "cook" },
  { id: "xue", name: "甜點師小雪", desc: "甜點收尾，客人評價直線上升", rarity: "SR", speed: 72, charm: 76, quality: 88, service: 80, wage: 220, specialty: "cook" },
  { id: "wei", name: "潮流主廚阿緯", desc: "深藍髮主廚，炒鍋自帶節奏感", rarity: "SR", speed: 88, charm: 84, quality: 82, service: 66, wage: 260, specialty: "cook" },
  { id: "tang", name: "栗髮店花小棠", desc: "栗髮店花，回頭率保證", rarity: "SR", speed: 64, charm: 94, quality: 70, service: 88, wage: 250, specialty: "cashier" },
  { id: "hao", name: "體育生阿豪", desc: "跑得比外送還快，給餐不漏單", rarity: "R", speed: 82, charm: 58, quality: 54, service: 76, wage: 140, specialty: "server" },
  { id: "fen", name: "俐落小芬", desc: "記性超好，誰點什麼全記得", rarity: "R", speed: 70, charm: 64, quality: 72, service: 86, wage: 150, specialty: "cashier" },
  { id: "gang", name: "橄欖圍裙阿鋼", desc: "力氣大，尖峰時段的定海神針", rarity: "R", speed: 90, charm: 40, quality: 76, service: 46, wage: 180, specialty: "cook" },
  { id: "zhen", name: "俐落阿珍", desc: "收錢找零快到看不清手", rarity: "R", speed: 76, charm: 58, quality: 74, service: 90, wage: 170, specialty: "cashier" },
  { id: "ting", name: "工讀生小婷", desc: "親切小婷，客人名字都記得", rarity: "R", speed: 72, charm: 74, quality: 60, service: 82, wage: 135, specialty: "server" },
  { id: "yong", name: "退休勇伯", desc: "笑容親切，長輩客人最買單", rarity: "N", speed: 54, charm: 72, quality: 66, service: 70, wage: 100, specialty: "server" },
  { id: "ling", name: "學生妹小玲", desc: "害羞但認真，給餐仔細核對", rarity: "N", speed: 56, charm: 60, quality: 58, service: 72, wage: 90, specialty: "server" },
  { id: "jie", name: "工讀生阿杰", desc: "青帽阿杰，跑腿第一名", rarity: "N", speed: 60, charm: 55, quality: 52, service: 70, wage: 95, specialty: "server" },
  { id: "bao", name: "新手阿寶", desc: "還在學，但笑容很有感染力", rarity: "N", speed: 50, charm: 52, quality: 54, service: 58, wage: 75, specialty: "cook" },
  { id: "mei", name: "熱情阿美", desc: "薄荷圍裙阿美，招呼聲整條街都聽得到", rarity: "N", speed: 57, charm: 86, quality: 53, service: 84, wage: 115, specialty: "cashier" },
  { id: "naicha", name: "奶茶妹小圓", desc: "搖飲料的手速沒人比得上", rarity: "N", speed: 58, charm: 66, quality: 52, service: 76, wage: 95, specialty: "cashier" },
  { id: "laowang", name: "老王師傅", desc: "四十年灶台功力，火候精準", rarity: "SR", speed: 82, charm: 44, quality: 92, service: 50, wage: 225, specialty: "cook" },
  { id: "xiaoman", name: "小滿", desc: "手腳俐落，給餐零失誤", rarity: "R", speed: 76, charm: 62, quality: 60, service: 84, wage: 135, specialty: "server" },
  { id: "dali", name: "大力哥", desc: "一手一鍋，尖峰不手軟", rarity: "R", speed: 88, charm: 48, quality: 66, service: 52, wage: 160, specialty: "cook" },
  { id: "yuki", name: "雪乃", desc: "日式服務禮儀，客人如沐春風", rarity: "SR", speed: 66, charm: 90, quality: 74, service: 94, wage: 245, specialty: "cashier" },
  { id: "feifei", name: "菲菲", desc: "氣場全開，排隊人潮自動靠攏", rarity: "SSR", speed: 64, charm: 97, quality: 70, service: 88, wage: 305, specialty: "cashier" },
  { id: "toufu", name: "豆腐西施阿蘭", desc: "溫柔招呼，長輩客人最愛", rarity: "R", speed: 60, charm: 80, quality: 72, service: 82, wage: 140, specialty: "cook" },
  { id: "xiaopang", name: "小胖", desc: "笑口常開，跑腿不喊累", rarity: "N", speed: 62, charm: 64, quality: 50, service: 70, wage: 85, specialty: "server" },
  { id: "jessica", name: "潔西卡", desc: "運動員體能，整晚不掉速", rarity: "SR", speed: 90, charm: 72, quality: 64, service: 86, wage: 235, specialty: "server" },
  { id: "laolin", name: "老林伯", desc: "慢工出細活，品質穩定", rarity: "N", speed: 50, charm: 56, quality: 78, service: 58, wage: 90, specialty: "cook" },
  { id: "mimi", name: "米米", desc: "貓耳招牌，年輕客人專程來", rarity: "R", speed: 68, charm: 84, quality: 56, service: 80, wage: 150, specialty: "cashier" },
  { id: "dacheng", name: "大成", desc: "刺青大廚，炒功霸氣外露", rarity: "SR", speed: 86, charm: 58, quality: 88, service: 54, wage: 240, specialty: "cook" },
  { id: "yuting", name: "雨婷", desc: "清秀親切，點餐仔細核對", rarity: "R", speed: 70, charm: 76, quality: 62, service: 84, wage: 140, specialty: "server" },
  { id: "kobe", name: "科比主廚", desc: "異國手藝，招牌菜多一味", rarity: "SSR", speed: 88, charm: 86, quality: 94, service: 66, wage: 330, specialty: "cook" },
  { id: "anan", name: "安安", desc: "安靜可靠，收錢從不出錯", rarity: "N", speed: 56, charm: 54, quality: 60, service: 78, wage: 90, specialty: "cashier" },
  { id: "laohu", name: "老虎哥", desc: "嗓門震天，叫賣不用擴音器", rarity: "SR", speed: 78, charm: 88, quality: 58, service: 82, wage: 220, specialty: "server" },
  { id: "sisi", name: "思思", desc: "辮子姑娘，備料整齊劃一", rarity: "R", speed: 74, charm: 66, quality: 76, service: 72, wage: 145, specialty: "cook" },
  { id: "weige", name: "威哥", desc: "穩重可靠，尖峰壓陣", rarity: "N", speed: 64, charm: 58, quality: 62, service: 74, wage: 100, specialty: "server" },
  { id: "lulu", name: "露露", desc: "紫髮貴氣，夜市女王降臨", rarity: "SSR", speed: 66, charm: 96, quality: 76, service: 90, wage: 315, specialty: "cashier" },
  { id: "aken", name: "阿肯", desc: "頭巾一綁，炒鍋火力全開", rarity: "R", speed: 84, charm: 52, quality: 74, service: 56, wage: 155, specialty: "cook" },
  { id: "meiling", name: "美玲姐", desc: "旗袍招呼，熟客絡繹不絕", rarity: "SR", speed: 62, charm: 92, quality: 68, service: 90, wage: 240, specialty: "cashier" },
  { id: "dapeng", name: "大鵬", desc: "手長腳長，給餐跨越人潮", rarity: "N", speed: 72, charm: 50, quality: 52, service: 76, wage: 95, specialty: "server" },
  { id: "naiya", name: "奈亞", desc: "銀髮女僕風，拍照打卡熱點", rarity: "R", speed: 66, charm: 86, quality: 58, service: 82, wage: 155, specialty: "server" },
  { id: "laocai", name: "老蔡師傅", desc: "白鬚老饕，調味一絕", rarity: "SR", speed: 70, charm: 60, quality: 96, service: 52, wage: 250, specialty: "cook" },
  { id: "qingqing", name: "青青", desc: "清新笑容，點餐速度快", rarity: "N", speed: 68, charm: 70, quality: 54, service: 80, wage: 100, specialty: "cashier" },
  { id: "haoyu", name: "浩宇", desc: "偶像級服務生，粉絲排到街口", rarity: "SSR", speed: 80, charm: 95, quality: 72, service: 94, wage: 320, specialty: "server" },
];
const GACHA = { singleCost: 500, tenCost: 4500, ssrRate: 0.06, srRate: 0.24, rRate: 0.35, pitySsr: 30 } as const;
/** 舊版固定僱用員工 → 新抽卡員工（舊存檔自動轉換，不讓人白花錢） */
const LEGACY_STAFF_MAP: Record<string, string> = {
  auntie: "yu", student: "ming", "fry-master": "qiang",
  greeter: "jiao", deputy: "jun",
};
const MAX_DUTY = [2, 4, 5, 6, 7, 8]; // 同時上崗上限，依攤位等級：一人小攤起步，擴建才站得下更多人
// 備料上限隨攤位等級放大：後期產能破百位、每位約 1.8 份，
// 固定 140 份會讓 Lv.5/6 還沒打烊就結構性售完，員工與佈置投資全被卡住。
const prepCapForLevel = (level: number) => 140 + (Math.max(1, Math.min(6, level)) - 1) * 30;
const STAMINA_REST_RECOVER = 70; // 休息一晚回復（歸零休息一晚剛好回到全效門檻）
const STAMINA_MEAL_COST = 80; // 員工餐價格
const STAMINA_MEAL_RECOVER = 45; // 員工餐立即回復（每人每晚限一次）
// 補給回復全員體力：每次 +10（water/calorie/surge 為舊版三招，保留相容）
const STAMINA_TACTIC_RECOVER = { supply: 10, water: 8, calorie: 10, surge: 6 } as const;
// 補給直接改變實際接待數：加速讓隊伍多消化幾位（受未接待人潮與
// 剩餘備料約束，不是無中生有）
const TACTIC_EXTRA_SERVED = { supply: 2, water: 2, calorie: 3, surge: 4 } as const;
// 5 星後重複卡分解兌換（依稀有度），抽卡後期不再是純浪費
const DECOMPOSE_VALUE: Record<string, number> = { N: 80, R: 150, SR: 300, SSR: 600 };
// 賽季（每月一季）：Lv4 後的長期目標，本月累計利潤達標領獎
const SEASON_TIERS = [
  { profit: 3000, rewardMoney: 300, rewardRep: 1 },
  { profit: 8000, rewardMoney: 700, rewardRep: 2 },
  { profit: 15000, rewardMoney: 1500, rewardRep: 3 },
  { profit: 30000, rewardMoney: 3500, rewardRep: 5 },
  { profit: 50000, rewardMoney: 6000, rewardRep: 6 },
  { profit: 80000, rewardMoney: 10000, rewardRep: 8 },
  { profit: 120000, rewardMoney: 16000, rewardRep: 10 },
  { profit: 180000, rewardMoney: 25000, rewardRep: 12 },
] as const;
// 長線留存（目標：每天至少玩 10 晚、持續一個月 ≈ 300 晚）
// 每日 10 晚階梯：當天玩滿階梯晚數結算時自動發獎，給「再玩一晚」的理由
const DAILY_NIGHT_TIERS = [
  { nights: 3, rewardMoney: 100, rewardRep: 0 },
  { nights: 6, rewardMoney: 200, rewardRep: 1 },
  { nights: 10, rewardMoney: 500, rewardRep: 2 },
] as const;
// 本月晚數階梯：玩的晚數本身就是賽季進度（300 晚滿階）
const SEASON_NIGHT_TIERS = [
  { nights: 50, rewardMoney: 1000, rewardRep: 2 },
  { nights: 100, rewardMoney: 2500, rewardRep: 3 },
  { nights: 200, rewardMoney: 6000, rewardRep: 5 },
  { nights: 300, rewardMoney: 15000, rewardRep: 10 },
] as const;
// 週任務：每週重置，70 晚 = 每天 10 晚滿勤
const WEEKLY_TASKS = [
  { id: "week-nights-30", title: "本週開攤 30 晚", metric: "nights", target: 30, rewardMoney: 800, rewardRep: 1 },
  { id: "week-nights-70", title: "本週開攤 70 晚（每天 10 晚滿勤）", metric: "nights", target: 70, rewardMoney: 3000, rewardRep: 3 },
  { id: "week-profit", title: "本週累計利潤 20,000 元", metric: "profit", target: 20000, rewardMoney: 2000, rewardRep: 2 },
  { id: "week-served", title: "本週服務 800 位客人", metric: "served", target: 800, rewardMoney: 2000, rewardRep: 2 },
] as const;
// 連續登入月曆：連續天數階梯（斷簽重來，領過的階梯本輪不再發）
const CHECKIN_TIERS = [
  { days: 3, rewardMoney: 300, rewardRep: 0 },
  { days: 7, rewardMoney: 800, rewardRep: 1 },
  { days: 14, rewardMoney: 2000, rewardRep: 2 },
  { days: 21, rewardMoney: 4000, rewardRep: 3 },
  { days: 30, rewardMoney: 10000, rewardRep: 5 },
] as const;
// 員工訓練長線：每級四項數值 +2，上限 20 級（2026-12-30 由 10 提高，
// 後期閒置錢出口）；10 級後費用陡升，滿級一人約花 25 萬。
const TRAIN_MAX = 20;
const trainCost = (level: number) => level < 10
  ? 800 * (level + 1)
  : 8000 + 2400 * (level - 9);

// 員工羈絆：特定兩人同時上崗就觸發加成，抽卡與分工因此多一層搭配考量。
type StaffBond = {
  id: string; name: string; members: [string, string]; desc: string;
  demandMult: number; capacityAdd: number; qualityAdd: number; repAdd: number;
};
const STAFF_BONDS: StaffBond[] = [
  { id: "golden-pair", name: "金童玉女", members: ["zhe", "kui"], desc: "人潮 +6%、口碑 +1", demandMult: 1.06, capacityAdd: 0, qualityAdd: 0, repAdd: 1 },
  { id: "master-apprentice", name: "師徒傳承", members: ["qiang", "di"], desc: "產能 +3 位、品質提升", demandMult: 1, capacityAdd: 3, qualityAdd: 0.04, repAdd: 0 },
  { id: "sisters", name: "姐妹淘默契", members: ["yu", "jiao"], desc: "人潮 +3%、產能 +2 位", demandMult: 1.03, capacityAdd: 2, qualityAdd: 0, repAdd: 0 },
  { id: "student-duo", name: "工讀雙人組", members: ["ming", "jun"], desc: "產能 +2 位、口碑 +1", demandMult: 1, capacityAdd: 2, qualityAdd: 0, repAdd: 1 },
  { id: "owner-chef", name: "老闆與主廚", members: ["owner", "zhe"], desc: "品質大幅提升、口碑 +1", demandMult: 1, capacityAdd: 0, qualityAdd: 0.07, repAdd: 1 },
  { id: "intl-dessert", name: "國際甜點線", members: ["kevin", "xue"], desc: "品質提升、口碑 +1", demandMult: 1, capacityAdd: 0, qualityAdd: 0.05, repAdd: 1 },
  { id: "double-flower", name: "雙店花", members: ["tao", "tang"], desc: "人潮 +7%、口碑 +1", demandMult: 1.07, capacityAdd: 0, qualityAdd: 0, repAdd: 1 },
  { id: "knife-fire", name: "刀火雙絕", members: ["chen", "qiang"], desc: "產能 +3 位、品質提升", demandMult: 1, capacityAdd: 3, qualityAdd: 0.03, repAdd: 0 },
  { id: "sport-student", name: "快跑雙人組", members: ["hao", "ling"], desc: "產能 +2 位、口碑 +1", demandMult: 1, capacityAdd: 2, qualityAdd: 0, repAdd: 1 },
  { id: "elder-popular", name: "長輩人氣王", members: ["yong", "jiao"], desc: "人潮 +4%、口碑 +1", demandMult: 1.04, capacityAdd: 0, qualityAdd: 0, repAdd: 1 },
  { id: "double-chef", name: "雙主廚", members: ["wei", "zhe"], desc: "品質大幅提升", demandMult: 1, capacityAdd: 0, qualityAdd: 0.06, repAdd: 0 },
  { id: "memory-duo", name: "記性雙人組", members: ["fen", "jun"], desc: "人潮 +2%、產能 +2 位", demandMult: 1.02, capacityAdd: 2, qualityAdd: 0, repAdd: 0 },
];

const DECOR = [
  { id: "string-lights", name: "串燈", desc: "暖黃燈泡一掛，氛圍直接拉滿", cost: 400, demand: 2, level: 1 },
  { id: "wood-sign", name: "木刻招牌", desc: "老師傅手工刻字，有溫度", cost: 800, demand: 3, level: 1 },
  { id: "seats", name: "座位區", desc: "客人買完坐下來吃，不用邊走邊吃", cost: 1300, demand: 4, level: 2 },
  { id: "big-awning", name: "加寬遮雨棚", desc: "棚子往兩側延伸，下雨天客人照樣排", cost: 1800, demand: 3, level: 2 },
  { id: "neon", name: "霓虹燈招牌", desc: "整條街最亮的那一攤", cost: 3000, demand: 5, level: 3 },
  { id: "photo-wall", name: "打卡牆", desc: "客人邊走邊吃還停下來拍照幫你打廣告", cost: 4000, demand: 6, level: 3 },
  { id: "lantern-towers", name: "廟口燈籠柱", desc: "兩座燈籠柱一立，整條街都看得到你", cost: 6000, demand: 7, level: 4 },
  { id: "stage", name: "廟口戲台", desc: "請布袋戲班駐演，整條街的人都圍過來", cost: 45000, demand: 3, level: 4 },
  { id: "golden-sign", name: "霸主金招牌", desc: "純金招牌，夜市之神的證明", cost: 10000, demand: 9, level: 5 },
  { id: "ferris", name: "夜市摩天輪", desc: "小摩天輪轉起來，遠遠就看得到你的攤", cost: 90000, demand: 4, level: 5 },
  { id: "branch", name: "分店加盟", desc: "在隔壁街開分店，品牌人潮互通", cost: 120000, demand: 14, level: 6 },
  { id: "light-sea", name: "整條街燈海", desc: "把整條街的燈都包下來，夜市因你而亮", cost: 180000, demand: 5, level: 6 },
  { id: "plaza", name: "夜市廣場冠名", desc: "整個廣場掛你的名字", cost: 300000, demand: 20, level: 6 },
] as const;

// 前景換色（2026-12-30）：馬路另一側的桌椅/旗幟/燈籠柱整組換色，
// 佈置面板購買、隨時免費切換；每買一款吸引客人 +demand（收藏也招客）。
// 贊助金是 Donate 專屬（cost 0 但 donateOnly，遊戲幣買不到），
// 贊助開通後由擁有者發放。配色本體在 client hd2d/types.ts FRONT_THEME_ART。
const FRONT_THEMES = [
  { id: "night-red", name: "夜市紅", desc: "經典紅塑膠椅，夜市的原味", cost: 0, demand: 0, donateOnly: false },
  { id: "mint", name: "薄荷綠", desc: "清爽綠椅配金旗，夏天感拉滿", cost: 600, demand: 1, donateOnly: false },
  { id: "sakura", name: "櫻花粉", desc: "粉紅座位區，拍照打卡最上鏡", cost: 900, demand: 1, donateOnly: false },
  { id: "ocean", name: "深海藍", desc: "藍椅配薄荷旗，夜裡最涼快的一角", cost: 1200, demand: 1, donateOnly: false },
  { id: "taro", name: "芋頭紫", desc: "紫金配色，整條街最有個性", cost: 1600, demand: 2, donateOnly: false },
  { id: "supporter-gold", name: "贊助金", desc: "支持老闆專屬金色座位區，贊助後解鎖", cost: 0, demand: 2, donateOnly: true },
] as const;
function themeDemand(state: { frontThemes: string[] }): number {
  return FRONT_THEMES.filter((t) => state.frontThemes.includes(t.id))
    .reduce((a, t) => a + t.demand, 0);
}

const STALL_LEVELS = [
  { level: 1, name: "一人小攤", rent: 250, upgradeCost: 0, needCustomers: 0, needRep: 0 },
  { level: 2, name: "人氣攤位", rent: 450, upgradeCost: 4000, needCustomers: 120, needRep: 0 },
  { level: 3, name: "夜市名店", rent: 800, upgradeCost: 12000, needCustomers: 600, needRep: 50 },
  { level: 4, name: "夜市傳奇", rent: 1400, upgradeCost: 30000, needCustomers: 2000, needRep: 70 },
  { level: 5, name: "夜市霸主", rent: 2200, upgradeCost: 80000, needCustomers: 6000, needRep: 85 },
  { level: 6, name: "夜市之神", rent: 3200, upgradeCost: 200000, needCustomers: 15000, needRep: 95 },
] as const;

// 租金累進（2026-12-30，100 晚實測後校準）：基礎租金 × 每週微漲
// （第 15 晚起每 7 晚 +3%，上限 +60%）× 等級加成（Lv.4 起每級
// +15%，攤位越大地段越貴）。前期 Lv.1–3 不受等級加成影響，
// 後期利潤雪球被租金吃掉一部分，但不至於虧損懲罰。
function rentFor(nightCount: number, stallLevel: number): { rent: number; mult: number } {
  const weeks = Math.max(0, Math.floor((nightCount - 9) / 7));
  const weekly = 1 + Math.min(0.6, weeks * 0.03);
  const levelSurcharge = 1 + Math.max(0, stallLevel - 3) * 0.15;
  const mult = weekly * levelSurcharge;
  const base = STALL_LEVELS[stallLevel - 1]?.rent ?? 300;
  return { rent: Math.round(base * mult), mult };
}

// One event card the player picks from the hand of three. Every card
// has a clear upside AND a clear downside across 人流 (demandMult),
// 出餐速度 (speedMult → capacity + scene cook time), 顧客評價 (rep),
// 錢 (money) and 今晚備料 (prepDelta 份，正 = 緊急補貨、負 = 耗掉庫存).
// No card dominates another: which one is right depends on tonight's
// stock, queue pressure, reputation and cash — 備料多才敢衝人流，
// 排隊長才需要速度，口碑低才值得花錢買評價，缺錢才忍痛換現金.
type DilemmaOption = {
  label: string;
  hint: string;
  money: number;
  rep: number;
  demandMult: number;
  speedMult: number;
  prepDelta: number;
};
type GameEvent = {
  id: string;
  title: string;
  desc: string;
  demandMult: number;
  dilemma: { prompt: string; options: [DilemmaOption, DilemmaOption, DilemmaOption] };
};

const EVENTS: GameEvent[] = [
  {
    id: "normal", title: "平凡的夜晚", desc: "微風徐徐，人潮穩定。今晚是練基本功的好日子。",
    demandMult: 1,
    dilemma: {
      prompt: "一位老顧客說今天是他生日，帶了一桌朋友來，想討個小優惠。",
      options: [
        { label: "招待整桌小菜", hint: "口碑大漲、人潮微增，但花錢又吃庫存、出餐變慢", money: -220, rep: 5, demandMult: 1.08, speedMult: 0.92, prepDelta: -6 },
        { label: "生日快閃買一送一", hint: "人潮衝高，但庫存狂耗、品質被拖下水", money: 0, rep: -2, demandMult: 1.32, speedMult: 0.88, prepDelta: -10 },
        { label: "照常收費，送祝福卡", hint: "多賺一筆、出餐俐落，但老顧客很失望", money: 120, rep: -3, demandMult: 0.94, speedMult: 1.08, prepDelta: 0 },
      ],
    },
  },
  {
    id: "rain", title: "下雨了", desc: "雨勢不小，逛夜市的人明顯變少。但會來的都是真愛。",
    demandMult: 0.72,
    dilemma: {
      prompt: "雨越下越大，排隊的客人開始猶豫要不要走。",
      options: [
        { label: "撐開大傘、發熱茶留客", hint: "留住客人、口碑大漲，但花錢且出餐變慢", money: -260, rep: 4, demandMult: 1.22, speedMult: 0.9, prepDelta: 0 },
        { label: "提早收攤，食材退回換現金", hint: "省成本拿現金，但人潮與口碑一起掉", money: 200, rep: -2, demandMult: 0.8, speedMult: 1.1, prepDelta: -12 },
        { label: "開外帶快速通道", hint: "出餐飛快、人潮回穩，但內用客覺得被趕", money: -80, rep: -3, demandMult: 1.1, speedMult: 1.32, prepDelta: 0 },
      ],
    },
  },
  {
    id: "weekend", title: "週末人潮", desc: "星期六的夜市就是戰場，人潮是平日的 1.5 倍。",
    demandMult: 1.5,
    dilemma: {
      prompt: "隊伍排到隔壁攤門口，隔壁老闆臉色不太好看。",
      options: [
        { label: "送小吃並讓出排隊空間", hint: "鄰里和氣、口碑漲，但要花錢、人潮被分流", money: -180, rep: 4, demandMult: 0.92, speedMult: 1.05, prepDelta: 0 },
        { label: "裝沒看到，隊伍硬擠", hint: "人潮與收入衝高，但口碑重傷、出餐卡住", money: 150, rep: -5, demandMult: 1.18, speedMult: 0.94, prepDelta: 0 },
        { label: "簡化菜單衝速度", hint: "出餐超快、備料集中，但選擇變少評價掉", money: -60, rep: -4, demandMult: 1.05, speedMult: 1.35, prepDelta: 8 },
      ],
    },
  },
  {
    id: "influencer", title: "網紅來拍片", desc: "百萬訂閱的美食 YouTuber 在你攤前架起相機！",
    demandMult: 1.55,
    dilemma: {
      prompt: "網紅問能不能免費招待，讓他拍個特寫。",
      options: [
        { label: "大方招待招牌全餐", hint: "曝光與口碑爆漲，但花大錢、吃庫存、出餐變慢", money: -380, rep: 6, demandMult: 1.2, speedMult: 0.85, prepDelta: -8 },
        { label: "照常排隊付費", hint: "多賺一筆、出餐順暢，但他臉色微妙、粉絲退散", money: 200, rep: -5, demandMult: 0.9, speedMult: 1.12, prepDelta: 0 },
        { label: "邀他一起出餐直播", hint: "人潮爆棚，但出餐被直播嚴重拖慢", money: -150, rep: 2, demandMult: 1.35, speedMult: 0.78, prepDelta: 0 },
      ],
    },
  },
  {
    id: "inspection", title: "衛生稽查", desc: "衛生局人員拿著平板走過來，全場攤販都繃緊神經。",
    demandMult: 0.95,
    dilemma: {
      prompt: "稽查員仔細檢查你的食材保存與工作檯面。",
      options: [
        { label: "停火配合檢查", hint: "口碑 +2（重品質再 +2、衝速度反而被罰）；但出餐與人潮都掉", money: 0, rep: 2, demandMult: 0.94, speedMult: 0.82, prepDelta: 0 },
        { label: "繼續賣，賭他看不細", hint: "出餐人潮照常衝，但被挑毛病口碑重傷", money: 100, rep: -4, demandMult: 1.05, speedMult: 1.18, prepDelta: 0 },
        { label: "花錢請人緊急大掃除", hint: "乾淨看得見、口碑漲，但花大錢、出餐變慢", money: -320, rep: 5, demandMult: 0.96, speedMult: 0.9, prepDelta: 0 },
      ],
    },
  },
  {
    id: "festival", title: "廟會遶境", desc: "陣頭鑼鼓喧天，整條街都是人，今晚不賣爆對不起神明。",
    demandMult: 1.8,
    dilemma: {
      prompt: "遶境隊伍經過，鞭炮聲震天，客人擠成一團。",
      options: [
        { label: "推出廟會限定套餐", hint: "緊急補貨、人潮再衝，但花大錢、出餐變慢", money: -420, rep: 2, demandMult: 1.22, speedMult: 0.9, prepDelta: 16 },
        { label: "穩扎穩打照常賣", hint: "出餐穩、口碑漲，但眼睜睜放掉爆滿人潮", money: 0, rep: 2, demandMult: 0.9, speedMult: 1.12, prepDelta: 0 },
        { label: "借人手加開快速窗口", hint: "出餐拉滿消化人潮，但人事費貴、品質評價掉", money: -350, rep: -2, demandMult: 1.08, speedMult: 1.38, prepDelta: 0 },
      ],
    },
  },
  {
    id: "heatwave", title: "熱浪來襲", desc: "悶熱到不行，大家只想吃冰的、喝涼的。",
    demandMult: 1.1,
    dilemma: {
      prompt: "客人都在問有沒有冰飲，你的冬瓜茶快賣完了。",
      options: [
        { label: "緊急叫冰塊與飲料", hint: "補滿庫存抓住商機，但進貨貴、出餐微慢", money: -300, rep: 1, demandMult: 1.18, speedMult: 0.95, prepDelta: 14 },
        { label: "冰飲趁機漲價賣", hint: "大賺一筆，但客人覺得被敲竹槓", money: 320, rep: -5, demandMult: 0.92, speedMult: 1.05, prepDelta: 0 },
        { label: "免費試喝冬瓜茶引流", hint: "路人全被吸進來，但花錢、耗庫存、出餐變慢", money: -160, rep: 2, demandMult: 1.28, speedMult: 0.88, prepDelta: -8 },
      ],
    },
  },
  {
    id: "quiet", title: "冷清的週二", desc: "街上人煙稀少，連隔壁攤都在滑手機。",
    demandMult: 0.78,
    dilemma: {
      prompt: "今晚很閒，你有時間做點別的事。",
      options: [
        { label: "研發試吃新口味", hint: "口碑大漲，但花錢耗料、今晚人潮更冷", money: -240, rep: 5, demandMult: 0.92, speedMult: 0.92, prepDelta: -6 },
        { label: "請隔壁攤互推客人", hint: "人潮與口碑都漲，但要請客、出餐分心變慢", money: -60, rep: 2, demandMult: 1.14, speedMult: 0.9, prepDelta: 0 },
        { label: "提早收攤省成本", hint: "退食材拿現金，但口碑掉、人潮直接砍", money: 220, rep: -2, demandMult: 0.78, speedMult: 1.1, prepDelta: -10 },
      ],
    },
  },
  {
    id: "competitor", title: "隔壁新攤開幕", desc: "隔壁開了一攤賣類似的，還掛著「買一送一」布條。",
    demandMult: 0.85,
    dilemma: {
      prompt: "客人被買一送一吸走不少，你要怎麼應戰？",
      options: [
        { label: "招牌老字號品質戰", hint: "口碑大漲、客人回流，但花錢宣傳、出餐變慢", money: -200, rep: 5, demandMult: 1.1, speedMult: 0.9, prepDelta: 0 },
        { label: "跟進買一送一拚了", hint: "人潮衝回來，但庫存狂耗、利潤與評價一起掉", money: -100, rep: -2, demandMult: 1.35, speedMult: 0.9, prepDelta: -14 },
        { label: "推出快速取餐保證", hint: "出餐飛快搶回客人，但花錢、逾時免費評價有風險", money: -180, rep: -2, demandMult: 1.08, speedMult: 1.35, prepDelta: 0 },
      ],
    },
  },
  {
    id: "payday", title: "發薪日", desc: "月初大家口袋有錢，點餐毫不手軟。",
    demandMult: 1.3,
    dilemma: {
      prompt: "一群上班族說要包下你今晚大半份量辦聚餐，開價不錯。",
      options: [
        { label: "接包場，折扣成交", hint: "穩拿一大筆現金，但庫存被掃空、散客撲空口碑掉", money: 650, rep: -2, demandMult: 0.72, speedMult: 1.1, prepDelta: -16 },
        { label: "婉拒，留給散客", hint: "口碑大漲、人潮熱絡，但要花錢安撫、出餐變慢", money: -80, rep: 5, demandMult: 1.12, speedMult: 0.9, prepDelta: 0 },
        { label: "加開宵夜場次", hint: "人潮延長、補貨跟上，但加班費貴、出餐節奏慢", money: -280, rep: 2, demandMult: 1.3, speedMult: 0.85, prepDelta: 10 },
      ],
    },
  },
  {
    id: "tourists", title: "觀光團來襲", desc: "一台遊覽車停在路口，導遊舉著旗子往你這邊走。",
    demandMult: 1.45,
    dilemma: {
      prompt: "觀光客看不懂菜單，比手畫腳點餐，隊伍卡住了。",
      options: [
        { label: "秀出圖片菜單慢慢介紹", hint: "口碑大漲、人潮穩，但隊伍消化明顯變慢", money: -60, rep: 5, demandMult: 1.1, speedMult: 0.8, prepDelta: 0 },
        { label: "只賣招牌，快速出餐", hint: "出餐飛快、備料集中，但少了人情味評價掉", money: 0, rep: -4, demandMult: 1.08, speedMult: 1.38, prepDelta: 6 },
        { label: "給導遊抽成帶整團來", hint: "人潮爆滿、補貨跟上，但抽成貴、出餐變慢", money: -300, rep: 1, demandMult: 1.3, speedMult: 0.92, prepDelta: 8 },
      ],
    },
  },
  {
    id: "typhoon-eve", title: "颱風前夕", desc: "明天放颱風假的機率很高，今晚大家出來囤糧兼放風。",
    demandMult: 1.35,
    dilemma: {
      prompt: "風開始變大，你的招牌被吹得嘎嘎作響。",
      options: [
        { label: "加固攤位、安心營業", hint: "口碑漲、人潮穩，但加固花錢、出餐變慢", money: -240, rep: 3, demandMult: 1.05, speedMult: 0.9, prepDelta: 0 },
        { label: "賭它不會倒，衝量賣", hint: "人潮與收入衝高，但客人覺得危險口碑重傷", money: 180, rep: -5, demandMult: 1.22, speedMult: 0.95, prepDelta: 0 },
        { label: "打包外帶專區", hint: "出餐飛快不擠攤前，但花錢、耗包材庫存、評價掉", money: -120, rep: -3, demandMult: 1.1, speedMult: 1.3, prepDelta: -6 },
      ],
    },
  },
  {
    id: "exam-done", title: "學生考完試", desc: "期末考結束，整條街都是解放的學生，笑聲比鑼鼓還大。",
    demandMult: 1.4,
    dilemma: {
      prompt: "一群學生說要用你的攤位辦慶功宴，預算不多但人很多。",
      options: [
        { label: "學生套餐優惠價", hint: "人潮口碑雙漲，但花錢、耗庫存、出餐變慢", money: -260, rep: 4, demandMult: 1.28, speedMult: 0.88, prepDelta: -8 },
        { label: "照常價格，自由點", hint: "多賺一筆、出餐俐落，但學生覺得不夠意思", money: 220, rep: -4, demandMult: 0.95, speedMult: 1.08, prepDelta: 0 },
        { label: "加開學生快速窗口", hint: "出餐飛快消化人潮，但花錢、品質評價掉", money: -160, rep: -2, demandMult: 1.12, speedMult: 1.35, prepDelta: 0 },
      ],
    },
  },
  {
    id: "concert", title: "演唱會散場", desc: "附近場館剛散場，幾千人湧進夜市覓食，今晚是硬仗。",
    demandMult: 1.7,
    dilemma: {
      prompt: "散場人潮一波接一波，隊伍完全看不到尾巴。",
      options: [
        { label: "全員衝刺模式", hint: "出餐拉滿、人潮全吃，但加班費貴、品質評價重傷", money: -100, rep: -5, demandMult: 1.1, speedMult: 1.42, prepDelta: 0 },
        { label: "維持品質慢慢來", hint: "口碑大漲，但隊伍消化慢、人潮流失", money: -60, rep: 6, demandMult: 0.95, speedMult: 0.78, prepDelta: 0 },
        { label: "限量招牌搶購炒氣氛", hint: "人潮再衝一波，但花錢、庫存狂耗", money: -260, rep: 1, demandMult: 1.32, speedMult: 0.95, prepDelta: -10 },
      ],
    },
  },
  {
    id: "blackout", title: "整條街停電", desc: "跳電了！只有幾攤有發電機，街上暗暗的，客人有點不安。",
    demandMult: 0.82,
    dilemma: {
      prompt: "你的攤位一片漆黑，冷藏食材開始讓人擔心。",
      options: [
        { label: "租發電機點亮攤位", hint: "整條街最亮、人潮口碑爆漲，但租金貴得嚇人", money: -520, rep: 5, demandMult: 1.32, speedMult: 1.05, prepDelta: 0 },
        { label: "點蠟燭浪漫營業", hint: "氣氛好、口碑漲，但摸黑出餐明顯變慢", money: -120, rep: 3, demandMult: 1.1, speedMult: 0.8, prepDelta: 0 },
        { label: "摸黑清倉甩賣", hint: "快速換現金、出餐快，但口碑重傷、庫存清光", money: 260, rep: -6, demandMult: 0.9, speedMult: 1.15, prepDelta: -12 },
      ],
    },
  },
  {
    id: "neighbor-closed", title: "隔壁攤公休", desc: "隔壁人氣攤今天公休，他們的客人全都往你這邊看。",
    demandMult: 1.28,
    dilemma: {
      prompt: "隔壁的熟客站在你攤前猶豫，要不要給你一個機會。",
      options: [
        { label: "熱情招呼、試吃招待", hint: "口碑人潮雙漲，但花錢、耗庫存、出餐變慢", money: -240, rep: 5, demandMult: 1.18, speedMult: 0.9, prepDelta: -6 },
        { label: "備好料，招牌全力表現", hint: "補貨跟上、口碑漲，但花錢、出餐變慢", money: -100, rep: 3, demandMult: 1.12, speedMult: 0.85, prepDelta: 6 },
        { label: "趁機漲價多賺點", hint: "大賺一筆、出餐俐落，但口碑重傷、人潮退散", money: 420, rep: -6, demandMult: 0.88, speedMult: 1.08, prepDelta: 0 },
      ],
    },
  },
];

const MILESTONES = [
  { id: "first-night", title: "開張大吉", desc: "完成第一晚營業", metric: "nights", target: 1, rewardMoney: 300, rewardRep: 0 },
  { id: "customers-100", title: "百人斬", desc: "累計服務 100 位客人", metric: "customers", target: 100, rewardMoney: 450, rewardRep: 1 },
  { id: "customers-500", title: "小有名氣", desc: "累計服務 500 位客人", metric: "customers", target: 500, rewardMoney: 1200, rewardRep: 2 },
  { id: "customers-2000", title: "排隊名店", desc: "累計服務 1,500 位客人", metric: "customers", target: 1500, rewardMoney: 3750, rewardRep: 3 },
  { id: "customers-8000", title: "四千朝聖", desc: "累計服務 4,000 位客人", metric: "customers", target: 4000, rewardMoney: 12000, rewardRep: 5 },
  { id: "profit-5000", title: "第一桶金", desc: "累計淨利達 2,500 元", metric: "profit", target: 2500, rewardMoney: 750, rewardRep: 0 },
  { id: "profit-30000", title: "夜市富翁", desc: "累計淨利達 15,000 元", metric: "profit", target: 15000, rewardMoney: 4500, rewardRep: 2 },
  { id: "menu-5", title: "菜單豐富", desc: "擁有 5 道菜單品項", metric: "menu", target: 5, rewardMoney: 900, rewardRep: 2 },
  { id: "menu-all", title: "全制霸", desc: "解鎖全部菜單品項", metric: "menu", target: MENU.length, rewardMoney: 4500, rewardRep: 5 },
  { id: "rep-50", title: "口碑三星", desc: "口碑達到 50", metric: "rep", target: 50, rewardMoney: 1200, rewardRep: 0 },
  { id: "rep-80", title: "口碑四星", desc: "口碑達到 80", metric: "rep", target: 80, rewardMoney: 3000, rewardRep: 0 },
  { id: "streak-3", title: "連續開攤 3 天", desc: "連續 3 天回到遊戲", metric: "streak", target: 3, rewardMoney: 600, rewardRep: 1 },
  { id: "streak-7", title: "一週不缺席", desc: "連續 7 天回到遊戲", metric: "streak", target: 7, rewardMoney: 1800, rewardRep: 2 },
  { id: "stall-2", title: "升級人氣攤位", desc: "攤位升到 Lv.2", metric: "stall", target: 2, rewardMoney: 1500, rewardRep: 2 },
  { id: "stall-3", title: "夜市名店", desc: "攤位升到 Lv.3", metric: "stall", target: 3, rewardMoney: 6000, rewardRep: 3 },
  { id: "stall-4", title: "夜市傳奇", desc: "攤位升到 Lv.4", metric: "stall", target: 4, rewardMoney: 18000, rewardRep: 5 },
  { id: "rainy-full", title: "雨天滿座", desc: "下雨的夜晚賣出 16 份以上", metric: "rainyBest", target: 16, rewardMoney: 1050, rewardRep: 2 },
  { id: "best-profit", title: "單晚傳說", desc: "單晚淨利突破 1,200 元", metric: "bestProfit", target: 1200, rewardMoney: 2250, rewardRep: 2 },
  { id: "cards-8", title: "客人收藏家", desc: "收集 8 張客人收藏卡", metric: "cards", target: 8, rewardMoney: 900, rewardRep: 1 },
  { id: "cards-24", title: "半冊收藏家", desc: "收集 24 張客人收藏卡", metric: "cards", target: 24, rewardMoney: 1800, rewardRep: 2 },
  { id: "cards-40", title: "近乎全制霸", desc: "收集 40 張客人收藏卡", metric: "cards", target: 40, rewardMoney: 4500, rewardRep: 3 },
  { id: "cards-all", title: "全卡制霸", desc: "收集全部 51 張客人收藏卡（含神秘客）", metric: "cards", target: 51, rewardMoney: 12000, rewardRep: 5 },
  { id: "regulars-3", title: "熟客滿座", desc: "培養 3 位熟客（同一客人接待 5 次以上）", metric: "regulars", target: 3, rewardMoney: 1200, rewardRep: 2 },
  { id: "profit-streak-5", title: "氣勢如虹", desc: "連續 5 晚獲利", metric: "profitStreak", target: 5, rewardMoney: 1800, rewardRep: 2 },
  { id: "tips-500", title: "小費達人", desc: "累計收到熟客小費 500 元", metric: "tips", target: 500, rewardMoney: 1050, rewardRep: 1 },
  // 後期長線（2026-12-30 補齊：原里程碑約第 40 晚全領完）
  { id: "stall-5", title: "夜市霸主", desc: "攤位升到 Lv.5", metric: "stall", target: 5, rewardMoney: 40000, rewardRep: 5 },
  { id: "stall-6", title: "夜市之神", desc: "攤位升到 Lv.6，站上夜市之巔", metric: "stall", target: 6, rewardMoney: 100000, rewardRep: 5 },
  { id: "customers-10000", title: "萬人朝聖", desc: "累計服務 10,000 位客人", metric: "customers", target: 10000, rewardMoney: 30000, rewardRep: 5 },
  { id: "customers-20000", title: "兩萬人次", desc: "累計服務 20,000 位客人", metric: "customers", target: 20000, rewardMoney: 60000, rewardRep: 5 },
  { id: "profit-100000", title: "十萬俱樂部", desc: "累計淨利達 100,000 元", metric: "profit", target: 100000, rewardMoney: 20000, rewardRep: 3 },
  { id: "profit-300000", title: "夜市傳奇富翁", desc: "累計淨利達 300,000 元", metric: "profit", target: 300000, rewardMoney: 50000, rewardRep: 5 },
  { id: "nights-50", title: "五十晚老手", desc: "累計開攤 50 晚", metric: "nights", target: 50, rewardMoney: 8000, rewardRep: 3 },
  { id: "nights-100", title: "百晚傳說", desc: "累計開攤 100 晚", metric: "nights", target: 100, rewardMoney: 25000, rewardRep: 5 },
  { id: "rep-95", title: "口碑五星", desc: "口碑達到 95", metric: "rep", target: 95, rewardMoney: 15000, rewardRep: 0 },
] as const;

const DAILY_TASKS = [
  { id: "serve-18", title: "今晚服務 18 位客人", reward: 150 },
  { id: "profit-400", title: "今晚淨利達 400 元", reward: 200 },
  { id: "quality", title: "今晚以「品質」為專注", reward: 120 },
  { id: "cheap", title: "今晚定價下調 10% 以上回饋客人", reward: 120 },
  { id: "low-waste", title: "今晚浪費少於 6 份", reward: 150 },
  { id: "rep-up", title: "今晚口碑上升", reward: 150 },
  { id: "premium", title: "今晚定價上調 15% 以上挑戰高價", reward: 150 },
  { id: "serve-28", title: "今晚服務 28 位客人", reward: 300 },
  { id: "sold-30", title: "今晚賣出 30 份餐點", reward: 180 },
  { id: "regular-visit", title: "今晚有熟客回訪", reward: 150 },
  { id: "bond-active", title: "今晚觸發員工羈絆", reward: 150 },
] as const;

// 客人收藏卡：50 位常客造型各有稀有度（白<綠<藍<紫<金<暗金），
// 神秘客是暗金卡稀有客人，極少數夜晚才出現。客人被接待後收集該卡。
const GUEST_CARD_RARITY: Record<string, string> = {
  c1: "white", c2: "white", c3: "white", c4: "white", c5: "white", c6: "white", c7: "white", c8: "white", c9: "blue", c10: "white", c11: "white", c12: "white", c13: "white", c14: "white", c15: "white", c16: "white", bp1: "darkgold", bp2: "darkgold", bp3: "darkgold", bp4: "darkgold",
  k1: "gold", k2: "purple", k3: "gold", k4: "blue", k5: "blue", k6: "purple", k7: "blue", k8: "purple", k9: "blue", k10: "blue", k11: "gold", k12: "blue", k13: "purple", k14: "blue", k15: "gold", k16: "purple", k17: "darkgold", k18: "purple", k19: "blue", k20: "blue", k21: "gold", k22: "purple", k23: "blue", k24: "blue", k25: "darkgold", k26: "gold", k27: "purple", k28: "blue", k29: "purple", k30: "purple",
  mystery: "darkgold",
};
const GUEST_CARD_NAME: Record<string, string> = {
  c1: "蕾絲洋裝", c2: "雙馬尾連帽", c3: "黑連帽工裝", c4: "眼鏡針織", c5: "銀髮貝雷帽", c6: "襯衫領帶上班族", c7: "花衫奶奶", c8: "背心爺爺", c9: "龐克少女", c10: "籃球少年", c11: "西裝OL", c12: "外送員", c13: "護理師", c14: "工地師傅", c15: "旗袍阿姨", c16: "夏威夷觀光客", bp1: "暗金小娜", bp2: "暗金阿粉", bp3: "暗金娜娜", bp4: "暗金小可",
  k1: "韓團・俊昊", k2: "韓團・智勳", k3: "韓團・泰陽", k4: "韓團・民赫", k5: "韓團・承宇", k6: "韓團・道允", k7: "韓團・玹宇", k8: "韓團・宰赫", k9: "韓團・宇鎮", k10: "韓團・尚勳", k11: "韓團・東賢", k12: "韓團・志豪", k13: "韓團・仁成", k14: "韓團・光熙", k15: "韓團・賢宇", k16: "韓團・俊英", k17: "韓團・泰俊", k18: "韓團・旻俊", k19: "韓團・承翰", k20: "韓團・智宇", k21: "韓團・道賢", k22: "韓團・玹俊", k23: "韓團・宰民", k24: "韓團・宇成", k25: "韓團・尚宇", k26: "韓團・東勳", k27: "韓團・志勳", k28: "韓團・仁宇", k29: "韓團・圭民", k30: "韓團・賢俊",
  mystery: "神秘客",
};
const RARITY_WEIGHT: Record<string, number> = {
  white: 30, green: 20, blue: 11, purple: 5, gold: 2, darkgold: 1,
};
// 客群造型池（與 client Character.tsx 同步）：先依客群挑池，再依稀有度權重抽卡
const ARCHETYPE_LOOKS: Record<string, string[]> = {
  elder: ["c7", "c8", "c15"],
  office: ["c6", "c11", "c5", "k15", "k19"],
  student: ["c2", "c3", "c10", "k9", "k23", "k27"],
  tourist: ["c5", "c16", "c4", "k14"],
  family: ["c7", "c8", "c15", "c4", "c1", "c11", "c14"],
  foodie: ["c4", "c5", "c9", "c15", "c16", "k12"],
  sport: ["c10", "c2", "c3", "c9", "k9", "k14"],
  nightshift: ["c13", "c12", "c6", "c3"],
  delivery: ["c12", "c14"],
  trendy: ["c9", "c1", "bp1", "bp2", "bp3", "bp4", "k1", "k2", "k3", "k4", "k5", "k6", "k7", "k8", "k9", "k10", "k11", "k12", "k13", "k14", "k15", "k16", "k17", "k18", "k19", "k20", "k21", "k22", "k23", "k24", "k25", "k26", "k27", "k28", "k29", "k30"],
  bluecollar: ["c14", "c12", "c8", "c3"],
  health: ["c13", "c15", "c7", "c11", "c5", "c8"],
  couple: ["c1", "c5", "c9", "c11", "c13", "c4", "c6", "c3", "c10", "c12", "c16", "k1", "k4", "k7", "k10", "k13", "k16", "k19", "k22", "k25", "k28"],
};
const ALL_LOOKS = Object.keys(GUEST_CARD_RARITY).filter((id) => id !== "mystery");

// ------------------------------------------------------- 台灣地圖挑戰
// 22 縣市各選代表夜市，嚴格依夜市規模/人潮由小到大排序 1–22，
// 難度分 5 級。最初進駐第 1 個（連江），該縣市拿到 S 級才解鎖
// 下一個；切換縣市等同重新開始（攤位等級/錢/菜單/佈置/口碑重置，
// 員工與客人收藏跨縣市保留）。22 縣市全 S = 台灣夜市王。
// 座標為代表夜市 geocode 結果（2027-01-02），供地圖標記投影。
type County = {
  id: string; order: number; name: string; market: string; tier: number;
  lat: number; lng: number; badge: string;
};
const COUNTIES: County[] = [
  { id: "lienchiang", order: 1, name: "連江縣", market: "介壽夜市", tier: 1, lat: 26.15535, lng: 119.9518, badge: "馬祖藍眼淚徽章" },
  { id: "penghu", order: 2, name: "澎湖縣", market: "文康街夜市", tier: 1, lat: 23.56845, lng: 119.5672, badge: "澎湖花火徽章" },
  { id: "kinmen", order: 3, name: "金門縣", market: "金城夜市", tier: 1, lat: 24.43279, lng: 118.32043, badge: "金門風獅爺徽章" },
  { id: "taitung", order: 4, name: "台東縣", market: "台東觀光夜市", tier: 1, lat: 22.75519, lng: 121.1505, badge: "台東熱氣球徽章" },
  { id: "hualien", order: 5, name: "花蓮縣", market: "東大門夜市", tier: 1, lat: 23.97419, lng: 121.61171, badge: "花蓮太魯閣徽章" },
  { id: "nantou", order: 6, name: "南投縣", market: "南投夜市", tier: 2, lat: 23.91174, lng: 120.68744, badge: "日月潭徽章" },
  { id: "miaoli", order: 7, name: "苗栗縣", market: "英才夜市", tier: 2, lat: 24.57039, lng: 120.82084, badge: "苗栗桐花徽章" },
  { id: "yunlin", order: 8, name: "雲林縣", market: "斗六夜市", tier: 2, lat: 23.69699, lng: 120.52783, badge: "雲林布袋戲徽章" },
  { id: "yilan", order: 9, name: "宜蘭縣", market: "羅東夜市", tier: 2, lat: 24.74106, lng: 121.75517, badge: "宜蘭三星蔥徽章" },
  { id: "keelung", order: 10, name: "基隆市", market: "廟口夜市", tier: 2, lat: 25.12841, lng: 121.74334, badge: "基隆港徽章" },
  { id: "chiayi-county", order: 11, name: "嘉義縣", market: "朴子夜市", tier: 3, lat: 23.46535, lng: 120.24652, badge: "阿里山徽章" },
  { id: "hsinchu-county", order: 12, name: "新竹縣", market: "竹北夜市", tier: 3, lat: 24.83954, lng: 121.00351, badge: "新竹風城徽章" },
  { id: "changhua", order: 13, name: "彰化縣", market: "精誠夜市", tier: 3, lat: 24.07353, lng: 120.52825, badge: "彰化大佛徽章" },
  { id: "pingtung", order: 14, name: "屏東縣", market: "屏東觀光夜市", tier: 3, lat: 22.66998, lng: 120.49018, badge: "墾丁徽章" },
  { id: "chiayi-city", order: 15, name: "嘉義市", market: "文化路夜市", tier: 3, lat: 23.49527, lng: 120.44372, badge: "嘉義火雞肉飯徽章" },
  { id: "hsinchu-city", order: 16, name: "新竹市", market: "城隍廟夜市", tier: 3, lat: 24.8047, lng: 120.96531, badge: "城隍廟徽章" },
  { id: "taoyuan", order: 17, name: "桃園市", market: "中原夜市", tier: 4, lat: 24.95541, lng: 121.24067, badge: "桃園機場徽章" },
  { id: "newtaipei", order: 18, name: "新北市", market: "湳雅夜市", tier: 4, lat: 25.00569, lng: 121.45408, badge: "九份山城徽章" },
  { id: "tainan", order: 19, name: "台南市", market: "花園夜市", tier: 4, lat: 23.01141, lng: 120.19928, badge: "台南古都徽章" },
  { id: "kaohsiung", order: 20, name: "高雄市", market: "六合夜市", tier: 4, lat: 22.63254, lng: 120.29994, badge: "高雄港都徽章" },
  { id: "taichung", order: 21, name: "台中市", market: "逢甲夜市", tier: 5, lat: 24.17606, lng: 120.64559, badge: "逢甲制霸徽章" },
  { id: "taipei", order: 22, name: "台北市", market: "士林夜市", tier: 5, lat: 25.08766, lng: 121.52563, badge: "士林制霸徽章" },
];
// 縣市在地菜單（2027-01-02 使用者）：22 縣市各 3 道代表小吃，
// 進駐該縣市自動解鎖、只在該縣市販售；價格依縣市難度縮放
// （難度1 約 ×0.92、難度5 約 ×1.4），成本約定價 42%，
// 人氣權重 pop 依難度 1.35–1.95（在地菜比一般菜更受歡迎）。
type MenuItem = {
  id: string; name: string; desc: string; price: number; cost: number;
  research: number; level: number; county: string; icon: string; pop: number;
};
const COUNTY_MENU: MenuItem[] = [
  { id: "lienchiang-laojiu-noodles", name: "老酒麵線", desc: "馬祖老酒香，湯頭暖到心裡", price: 65, cost: 27, research: 0, level: 1, county: "lienchiang", icon: "noodle", pop: 1.35 },
  { id: "lienchiang-mussels", name: "淡菜", desc: "馬祖海味，鮮甜彈牙", price: 100, cost: 42, research: 0, level: 1, county: "lienchiang", icon: "seafood", pop: 1.2 },
  { id: "lienchiang-jiguang-bun", name: "繼光餅", desc: "馬祖漢堡，夾肉夾蛋都對味", price: 55, cost: 23, research: 0, level: 1, county: "lienchiang", icon: "bun", pop: 1.2 },
  { id: "penghu-cactus-ice", name: "仙人掌冰", desc: "澎湖限定粉紅冰，酸甜消暑", price: 55, cost: 23, research: 0, level: 1, county: "penghu", icon: "ice", pop: 1.35 },
  { id: "penghu-cuttlefish-balls", name: "花枝丸", desc: "真花枝塊，彈到會跳", price: 60, cost: 25, research: 0, level: 1, county: "penghu", icon: "fried", pop: 1.2 },
  { id: "penghu-brown-sugar-cake", name: "黑糖糕", desc: "澎湖伴手禮，鬆軟黑糖香", price: 45, cost: 19, research: 0, level: 1, county: "penghu", icon: "sweet", pop: 1.2 },
  { id: "kinmen-gongtang", name: "貢糖", desc: "金門花生糖，酥香不黏牙", price: 45, cost: 19, research: 0, level: 1, county: "kinmen", icon: "sweet", pop: 1.35 },
  { id: "kinmen-kaoliang-sausage", name: "高粱香腸", desc: "高粱酒香入腸，越嚼越香", price: 70, cost: 29, research: 0, level: 1, county: "kinmen", icon: "sausage", pop: 1.2 },
  { id: "kinmen-oyster-noodles", name: "蚵仔麵線", desc: "金門石蚵，鮮味濃縮一碗", price: 65, cost: 27, research: 0, level: 1, county: "kinmen", icon: "noodle", pop: 1.2 },
  { id: "taitung-custard-apple-ice", name: "釋迦冰", desc: "台東釋迦，甜到像初戀", price: 55, cost: 23, research: 0, level: 1, county: "taitung", icon: "ice", pop: 1.35 },
  { id: "taitung-rice-noodles", name: "米苔目", desc: "台東早餐魂，柴魚湯頭", price: 65, cost: 27, research: 0, level: 1, county: "taitung", icon: "noodle", pop: 1.2 },
  { id: "taitung-fried-mahi", name: "炸鬼頭刀", desc: "台東海味，外酥內嫩", price: 60, cost: 25, research: 0, level: 1, county: "taitung", icon: "fried", pop: 1.2 },
  { id: "hualien-bianshi", name: "花蓮扁食", desc: "皮薄餡鮮，一口一顆停不下", price: 75, cost: 32, research: 0, level: 1, county: "hualien", icon: "soup", pop: 1.35 },
  { id: "hualien-bomb-scallion-pancake", name: "炸彈蔥油餅", desc: "半熟蛋爆漿，花蓮排隊名物", price: 60, cost: 25, research: 0, level: 1, county: "hualien", icon: "fried", pop: 1.2 },
  { id: "hualien-mochi", name: "花蓮麻糬", desc: "Q彈不黏牙，花生芝麻雙拼", price: 45, cost: 19, research: 0, level: 1, county: "hualien", icon: "sweet", pop: 1.2 },
  { id: "nantou-nantou-noodles", name: "南投意麵", desc: "肉燥香氣，意麵Q彈", price: 75, cost: 32, research: 0, level: 1, county: "nantou", icon: "noodle", pop: 1.5 },
  { id: "nantou-shaoxing-sausage", name: "埔里紹興香腸", desc: "紹興酒香，埔里限定", price: 80, cost: 34, research: 0, level: 1, county: "nantou", icon: "sausage", pop: 1.35 },
  { id: "nantou-passionfruit-ice", name: "百香果冰", desc: "埔里百香果，酸甜爆擊", price: 60, cost: 25, research: 0, level: 1, county: "nantou", icon: "ice", pop: 1.35 },
  { id: "miaoli-hakka-bantiao", name: "客家粄條", desc: "米香粄條，油蔥酥提味", price: 75, cost: 32, research: 0, level: 1, county: "miaoli", icon: "noodle", pop: 1.5 },
  { id: "miaoli-hakka-stirfry", name: "客家小炒", desc: "魷魚豆干五花，鹹香下飯", price: 70, cost: 29, research: 0, level: 1, county: "miaoli", icon: "fried", pop: 1.35 },
  { id: "miaoli-strawberry-daifuku", name: "大湖草莓大福", desc: "大湖草莓，酸甜爆汁", price: 50, cost: 21, research: 0, level: 1, county: "miaoli", icon: "sweet", pop: 1.35 },
  { id: "yunlin-duck-soup", name: "鴨肉羹", desc: "北港鴨肉羹，湯頭濃郁", price: 85, cost: 36, research: 0, level: 1, county: "yunlin", icon: "soup", pop: 1.5 },
  { id: "yunlin-douliu-bawan", name: "斗六肉圓", desc: "外皮Q彈，醬香濃", price: 60, cost: 25, research: 0, level: 1, county: "yunlin", icon: "bun", pop: 1.35 },
  { id: "yunlin-peanut-ice", name: "花生冰", desc: "雲林花生，濃醇香", price: 60, cost: 25, research: 0, level: 1, county: "yunlin", icon: "ice", pop: 1.35 },
  { id: "yilan-scallion-pancake-yilan", name: "三星蔥油餅", desc: "三星蔥香，現煎酥脆", price: 70, cost: 29, research: 0, level: 1, county: "yilan", icon: "fried", pop: 1.5 },
  { id: "yilan-ox-tongue-biscuit", name: "牛舌餅", desc: "宜蘭薄脆，麥芽香", price: 50, cost: 21, research: 0, level: 1, county: "yilan", icon: "sweet", pop: 1.35 },
  { id: "yilan-duck-shang", name: "鴨賞", desc: "宜蘭煙燻鴨，越嚼越香", price: 70, cost: 29, research: 0, level: 1, county: "yilan", icon: "fried", pop: 1.35 },
  { id: "keelung-dingbian", name: "鼎邊銼", desc: "基隆廟口，米漿邊Q滑", price: 85, cost: 36, research: 0, level: 1, county: "keelung", icon: "soup", pop: 1.5 },
  { id: "keelung-nutrition-sandwich", name: "營養三明治", desc: "炸麵包夾滷蛋火腿，廟口經典", price: 60, cost: 25, research: 0, level: 1, county: "keelung", icon: "bun", pop: 1.35 },
  { id: "keelung-bubble-ice", name: "泡泡冰", desc: "基隆泡泡冰，綿密花生香", price: 60, cost: 25, research: 0, level: 1, county: "keelung", icon: "ice", pop: 1.35 },
  { id: "chiayi-county-oyster-omelet-chiayi", name: "東石蚵仔煎", desc: "東石鮮蚵，煎到恰恰", price: 75, cost: 32, research: 0, level: 1, county: "chiayi-county", icon: "fried", pop: 1.65 },
  { id: "chiayi-county-fresh-oysters", name: "東石鮮蚵湯", desc: "現撈鮮蚵，湯鮮味美", price: 95, cost: 40, research: 0, level: 1, county: "chiayi-county", icon: "soup", pop: 1.5 },
  { id: "chiayi-county-aiyu", name: "阿里山愛玉", desc: "手洗愛玉，清涼退火", price: 65, cost: 27, research: 0, level: 1, county: "chiayi-county", icon: "drink", pop: 1.5 },
  { id: "hsinchu-county-leicha", name: "客家擂茶", desc: "北埔擂茶，茶香穀香", price: 65, cost: 27, research: 0, level: 1, county: "hsinchu-county", icon: "drink", pop: 1.65 },
  { id: "hsinchu-county-beipu-bantiao", name: "北埔粄條", desc: "客家粄條，油蔥香", price: 80, cost: 34, research: 0, level: 1, county: "hsinchu-county", icon: "noodle", pop: 1.5 },
  { id: "hsinchu-county-persimmon-cake", name: "新埔柿餅", desc: "曬柿餅，甜糯回甘", price: 60, cost: 25, research: 0, level: 1, county: "hsinchu-county", icon: "sweet", pop: 1.5 },
  { id: "changhua-changhua-bawan", name: "彰化肉圓", desc: "低溫油泡，皮Q餡香", price: 70, cost: 29, research: 0, level: 1, county: "changhua", icon: "bun", pop: 1.65 },
  { id: "changhua-braised-pork-rice", name: "爌肉飯", desc: "彰化爌肉，肥而不膩", price: 85, cost: 36, research: 0, level: 1, county: "changhua", icon: "bowl", pop: 1.5 },
  { id: "changhua-lukang-biscuit", name: "鹿港牛舌餅", desc: "鹿港薄餅，麥芽酥香", price: 60, cost: 25, research: 0, level: 1, county: "changhua", icon: "sweet", pop: 1.5 },
  { id: "pingtung-bluefin-sashimi", name: "黑鮪魚生魚片", desc: "東港黑鮪，油脂爆發", price: 130, cost: 55, research: 0, level: 1, county: "pingtung", icon: "seafood", pop: 1.65 },
  { id: "pingtung-wanluan-pork", name: "萬巒豬腳", desc: "Q彈入味，沾醬一絕", price: 85, cost: 36, research: 0, level: 1, county: "pingtung", icon: "bowl", pop: 1.5 },
  { id: "pingtung-mung-bean-suan", name: "綠豆蒜", desc: "恆春綠豆蒜，冰涼甜湯", price: 70, cost: 29, research: 0, level: 1, county: "pingtung", icon: "ice", pop: 1.5 },
  { id: "chiayi-city-turkey-rice", name: "火雞肉飯", desc: "嘉義靈魂，雞油香噴噴", price: 85, cost: 36, research: 0, level: 1, county: "chiayi-city", icon: "bowl", pop: 1.65 },
  { id: "chiayi-city-fish-head-soup", name: "砂鍋魚頭", desc: "嘉義砂鍋，湯濃料多", price: 95, cost: 40, research: 0, level: 1, county: "chiayi-city", icon: "soup", pop: 1.5 },
  { id: "chiayi-city-douhua", name: "嘉義豆花", desc: "豆漿豆花，綿密滑嫩", price: 70, cost: 29, research: 0, level: 1, county: "chiayi-city", icon: "ice", pop: 1.5 },
  { id: "hsinchu-city-rice-noodle-meatballs", name: "米粉貢丸", desc: "新竹米粉配貢丸，城隍廟必吃", price: 80, cost: 34, research: 0, level: 1, county: "hsinchu-city", icon: "noodle", pop: 1.65 },
  { id: "hsinchu-city-temple-bawan", name: "城隍廟肉圓", desc: "紅糟肉圓，新竹味", price: 70, cost: 29, research: 0, level: 1, county: "hsinchu-city", icon: "bun", pop: 1.5 },
  { id: "hsinchu-city-shuirun-biscuit", name: "水潤餅", desc: "新竹水潤餅，肉桂香Q軟", price: 60, cost: 25, research: 0, level: 1, county: "hsinchu-city", icon: "sweet", pop: 1.5 },
  { id: "taoyuan-peach-ice", name: "水蜜桃冰", desc: "拉拉山水蜜桃，香甜多汁", price: 75, cost: 32, research: 0, level: 1, county: "taoyuan", icon: "ice", pop: 1.8 },
  { id: "taoyuan-mixian", name: "龍岡米干", desc: "滇緬米干，湯頭酸辣", price: 90, cost: 38, research: 0, level: 1, county: "taoyuan", icon: "noodle", pop: 1.65 },
  { id: "taoyuan-daxi-tofu", name: "大溪豆干", desc: "滷到入味，Q彈豆香", price: 85, cost: 36, research: 0, level: 1, county: "taoyuan", icon: "fried", pop: 1.65 },
  { id: "newtaipei-shenkeng-tofu", name: "深坑臭豆腐", desc: "深坑老街，臭香酥脆", price: 85, cost: 36, research: 0, level: 1, county: "newtaipei", icon: "fried", pop: 1.8 },
  { id: "newtaipei-jiufen-taro", name: "九份芋圓", desc: "九份芋圓，Q彈山城味", price: 75, cost: 32, research: 0, level: 1, county: "newtaipei", icon: "ice", pop: 1.65 },
  { id: "newtaipei-tamsui-agei", name: "淡水阿給", desc: "油豆腐包冬粉，淡水經典", price: 95, cost: 40, research: 0, level: 1, county: "newtaipei", icon: "bowl", pop: 1.65 },
  { id: "tainan-beef-soup", name: "台南牛肉湯", desc: "現沖牛肉，湯清肉嫩", price: 100, cost: 42, research: 0, level: 1, county: "tainan", icon: "soup", pop: 1.8 },
  { id: "tainan-coffin-bread", name: "棺材板", desc: "炸吐司盒，濃湯餡料", price: 75, cost: 32, research: 0, level: 1, county: "tainan", icon: "bun", pop: 1.65 },
  { id: "tainan-shrimp-roll", name: "台南蝦捲", desc: "蝦漿酥脆，沾醬提鮮", price: 85, cost: 36, research: 0, level: 1, county: "tainan", icon: "fried", pop: 1.65 },
  { id: "kaohsiung-duck-rice", name: "高雄鴨肉飯", desc: "鴨油淋飯，香氣逼人", price: 95, cost: 40, research: 0, level: 1, county: "kaohsiung", icon: "bowl", pop: 1.8 },
  { id: "kaohsiung-papaya-milk", name: "木瓜牛奶", desc: "六合夜市，濃醇木瓜香", price: 70, cost: 29, research: 0, level: 1, county: "kaohsiung", icon: "drink", pop: 1.65 },
  { id: "kaohsiung-grilled-squid-kaohsiung", name: "旗津烤小卷", desc: "現烤小卷，海味十足", price: 140, cost: 59, research: 0, level: 1, county: "kaohsiung", icon: "seafood", pop: 1.65 },
  { id: "taichung-sausage-rice-fengjia", name: "逢甲大腸包小腸", desc: "逢甲排隊王，蒜香爆棚", price: 105, cost: 44, research: 0, level: 1, county: "taichung", icon: "sausage", pop: 1.95 },
  { id: "taichung-bubble-tea-fengjia", name: "逢甲珍珠奶茶", desc: "珍奶發源地，Q彈珍珠", price: 75, cost: 32, research: 0, level: 1, county: "taichung", icon: "drink", pop: 1.8 },
  { id: "taichung-sun-cake", name: "台中太陽餅", desc: "酥皮麥芽，台中伴手禮", price: 70, cost: 29, research: 0, level: 1, county: "taichung", icon: "sweet", pop: 1.8 },
  { id: "taipei-shilin-sausage", name: "士林大香腸", desc: "炭烤大香腸，士林招牌", price: 105, cost: 44, research: 0, level: 1, county: "taipei", icon: "sausage", pop: 1.95 },
  { id: "taipei-big-small-cake", name: "大餅包小餅", desc: "士林夜市，酥脆雙層餅", price: 70, cost: 29, research: 0, level: 1, county: "taipei", icon: "sweet", pop: 1.8 },
  { id: "taipei-herbal-ribs", name: "藥燉排骨", desc: "士林藥燉，湯濃肉嫩", price: 110, cost: 46, research: 0, level: 1, county: "taipei", icon: "soup", pop: 1.8 },
];
const MENU_ALL: MenuItem[] = [
  ...MENU.map((m) => ({ ...m, county: "", icon: "", pop: 1 })),
  ...COUNTY_MENU,
];
const countyDishIds = (countyId: string): string[] =>
  COUNTY_MENU.filter((m) => m.county === countyId).map((m) => m.id);
/** 菜單正規化：移除非目前縣市的在地菜、補上目前縣市在地菜 */
function withCountyMenu(menu: string[], countyId: string): string[] {
  const keep = menu.filter((id) => {
    const item = MENU_ALL.find((m) => m.id === id);
    return item && (!item.county || item.county === countyId);
  });
  for (const id of countyDishIds(countyId)) {
    if (!keep.includes(id)) keep.push(id);
  }
  return keep.length > 0 ? keep : ["salted-chicken", "winter-melon", ...countyDishIds(countyId)];
}

const countyOf = (id: string): County =>
  COUNTIES.find((c) => c.id === id) ?? COUNTIES[0]!;
// 縣市差異：人潮多租金多；生活水準高（難度高）價格容忍度較高
// （定價彈性較寬、漲價扣口碑較慢、客人理想價格上移）。
const TIER_MOD = [
  null,
  { crowd: 0.8, rent: 0.6, priceTol: 0.9 },
  { crowd: 0.9, rent: 0.8, priceTol: 0.95 },
  { crowd: 1.0, rent: 1.0, priceTol: 1.0 },
  { crowd: 1.15, rent: 1.35, priceTol: 1.1 },
  { crowd: 1.3, rent: 1.7, priceTol: 1.2 },
] as const;
function countyMod(c: County) {
  const base = TIER_MOD[c.tier]!;
  // 同難度內依規模順序微調，順序越後人潮租金略高
  const step = (c.order - 1) * 0.004;
  return {
    crowd: base.crowd + step,
    rent: base.rent + step * 1.5,
    priceTol: base.priceTol,
  };
}
// 評級門檻（依難度縮放）：攤位等級 / 該縣市累計營業額 / 口碑（0–100）
type GradeReq = { level: number; revenue: number; rep: number };
const GRADE_REQS: Record<number, Record<"C" | "B" | "A" | "S", GradeReq>> = {
  1: { C: { level: 1, revenue: 3000, rep: 35 }, B: { level: 2, revenue: 8000, rep: 45 }, A: { level: 2, revenue: 14000, rep: 52 }, S: { level: 2, revenue: 20000, rep: 60 } },
  2: { C: { level: 1, revenue: 6000, rep: 40 }, B: { level: 2, revenue: 16000, rep: 52 }, A: { level: 3, revenue: 28000, rep: 62 }, S: { level: 3, revenue: 40000, rep: 70 } },
  3: { C: { level: 2, revenue: 12000, rep: 48 }, B: { level: 3, revenue: 32000, rep: 60 }, A: { level: 3, revenue: 56000, rep: 70 }, S: { level: 4, revenue: 80000, rep: 78 } },
  4: { C: { level: 3, revenue: 24000, rep: 55 }, B: { level: 4, revenue: 64000, rep: 68 }, A: { level: 4, revenue: 112000, rep: 78 }, S: { level: 5, revenue: 160000, rep: 86 } },
  5: { C: { level: 4, revenue: 48000, rep: 62 }, B: { level: 5, revenue: 128000, rep: 75 }, A: { level: 5, revenue: 224000, rep: 85 }, S: { level: 6, revenue: 320000, rep: 93 } },
};
type CountyStat = { revenue: number; customers: number; bestLevel: number; bestRep: number; sAt?: string };
const emptyCountyStat = (): CountyStat =>
  ({ revenue: 0, customers: 0, bestLevel: 1, bestRep: 0 });
function gradeOf(c: County, st: CountyStat | undefined): "" | "C" | "B" | "A" | "S" {
  if (!st) return "";
  const reqs = GRADE_REQS[c.tier]!;
  for (const g of ["S", "A", "B", "C"] as const) {
    const r = reqs[g];
    if (st.bestLevel >= r.level && st.revenue >= r.revenue && st.bestRep >= r.rep) return g;
  }
  return "";
}
// 客人出沒縣市：白卡常客全台出沒；藍卡起依稀有度分配到中高難度縣市，
// 稀有角色（金/暗金）只在難度 4–5 縣市出現。未列 = 全台。
const GUEST_COUNTY: Record<string, string> = {
  c9: "taoyuan",
  k4: "yilan", k5: "keelung", k7: "hsinchu-city", k9: "miaoli",
  k10: "yunlin", k12: "chiayi-city", k14: "pingtung", k19: "nantou",
  k20: "changhua", k23: "hsinchu-county", k24: "chiayi-county",
  k27: "yilan", k28: "keelung",
  k2: "taoyuan", k6: "hsinchu-city", k8: "chiayi-city", k13: "changhua",
  k16: "pingtung", k18: "taoyuan", k22: "newtaipei", k26: "tainan",
  k29: "kaohsiung", k30: "newtaipei",
  k1: "taipei", k3: "taichung", k11: "kaohsiung", k15: "tainan",
  k21: "newtaipei", k25: "taipei",
  k17: "taichung", bp1: "taipei", bp2: "taichung",
  bp3: "kaohsiung", bp4: "tainan",
};
function pickGuestCard(archetype: string, countyId = ""): string {
  const rawPool = ARCHETYPE_LOOKS[archetype] ?? ALL_LOOKS;
  // 縣市限定客人只在該縣市出現；池被濾空時退回全台常客
  const filtered = countyId
    ? rawPool.filter((id) => !GUEST_COUNTY[id] || GUEST_COUNTY[id] === countyId)
    : rawPool;
  const pool = filtered.length > 0 ? filtered
    : ALL_LOOKS.filter((id) => !GUEST_COUNTY[id]);
  const weights = pool.map((id) => RARITY_WEIGHT[GUEST_CARD_RARITY[id] ?? "white"] ?? 10);
  let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i] ?? 0;
    if (roll <= 0) return pool[i]!;
  }
  return pool[pool.length - 1] ?? "c1";
}

// ---------------------------------------------------------------- state

const settlementSchema = z.object({
  night: z.number(),
  eventTitle: z.string(),
  served: z.number(),
  demand: z.number(),
  waste: z.number(),
  revenue: z.number(),
  ingredientCost: z.number(),
  rent: z.number(),
  wages: z.number(),
  otherCost: z.number(),
  profit: z.number(),
  repDelta: z.number(),
  notes: z.array(z.string()),
  quote: z.string(),
  tasksDone: z.array(z.string()),
  taskBonus: z.number(),
  // Visual script for the client simulation (defaults keep old saves valid).
  arrivals: z.number().default(0),
  walkouts: z.number().default(0),
  soldOut: z.boolean().default(false),
  prep: z.number().default(0),
  capacity: z.number().default(0),
  // Per-customer baskets: who came, what each of them bought.
  itemsSold: z.number().default(0),
  avgBasket: z.number().default(0),
  salesBreakdown: z.array(z.object({
    dishId: z.string(), name: z.string(), qty: z.number(), amount: z.number(),
  })).default([]),
  addOnCounts: z.array(z.object({ label: z.string(), count: z.number() })).default([]),
  customerMix: z.array(z.object({ label: z.string(), count: z.number() })).default([]),
  orderPlan: z.array(z.object({
    items: z.array(z.string()),
    addOns: z.array(z.string()),
    archetype: z.string(),
    // Persona: rushed （急性子， fast walker, demanding, polarized reviews),
    // picky （挑剔）, chill （慢慢來）, normal.
    persona: z.string().default("normal"),
    // 客人收藏卡 id（造型）；mystery = 神秘客（暗金卡）
    cardId: z.string().default(""),
  })).default([]),
  // 逐品項備料（玩家自訂）：左側即時存量的初始值，點餐逐份扣
  prepByDish: z.array(z.object({ id: z.string(), qty: z.number() })).default([]),
  // 今晚新收集到的客人收藏卡 id
  newCards: z.array(z.string()).default([]),
  mysteryServed: z.boolean().default(false),
  cardLabel: z.string().default(""),
  speedMult: z.number().default(1),
  // 顧客評價明細：速度 / 品質 / 價格符合客群，三項都好才有好評。
  ratingGood: z.number().default(0),
  ratingOk: z.number().default(0),
  ratingBad: z.number().default(0),
  ratingSpeed: z.number().default(0),
  ratingQuality: z.number().default(0),
  ratingPrice: z.number().default(0),
  // 口碑歸因三項（好評/走掉/漲價）+ 其他（事件/羈絆/翻牌等）：
  // 四項總和 = repDelta，結算直接顯示，玩家看得懂口碑為什麼變。
  repGood: z.number().default(0),
  repWalkout: z.number().default(0),
  repPrice: z.number().default(0),
  repOther: z.number().default(0),
  // 今晚平均定價調整 %（漲價歸因的依據；負 = 降價）
  repPricePct: z.number().default(0),
  optionMoney: z.number().default(0),
  // 互動加成（叫賣 / 翻牌）：營業中玩家互動換來的額外成果。
  bonusShoutSuccess: z.number().default(0),
  bonusExtraServed: z.number().default(0),
  bonusCardMoney: z.number().default(0),
  bonusFlips: z.number().default(0),
  // 互動實際貢獻接待數：叫賣招來實際買到的 / 補給加速多接的
  bonusShoutServed: z.number().default(0),
  bonusTacticServed: z.number().default(0),
  bonusSootheCount: z.number().default(0),
  bonusSootheRep: z.number().default(0),
  rushedServed: z.number().default(0),
  rushedLost: z.number().default(0),
  // 舊版主打欄位（機制已移除，保留空值相容舊結算）
  signatureDishId: z.string().default(""),
  signatureName: z.string().default(""),
  signatureSold: z.number().default(0),
  // 熟客回訪：接待 5 次以上的客人回來，會給小費
  regularVisits: z.number().default(0),
  tipMoney: z.number().default(0),
  // 今晚觸發的員工羈絆名稱
  bondNames: z.array(z.string()).default([]),
  // 連續獲利氣勢（今晚結算後的連勝晚數）
  profitStreak: z.number().default(0),
  // 加成歸因：一行一個來源（人潮/口碑各由什麼造成），結算明細顯示
  attribution: z.array(z.string()).default([]),
  // 第 7 晚起的主題週名稱（地點/天氣/節慶輪替）
  themeName: z.string().default(""),
  // 今晚體力變化（上崗消耗 / 休息回復），結算顯示
  staminaChanges: z.array(z.object({
    id: z.string(), name: z.string(), role: z.string(),
    before: z.number(), after: z.number(), delta: z.number(),
  })).default([]),
  // 台灣地圖挑戰：今晚進駐縣市、結算後評級、剛解鎖的下一個縣市名稱
  countyName: z.string().default(""),
  countyGrade: z.string().default(""),
  countyUnlockedName: z.string().default(""),
  nightKingNow: z.boolean().default(false),
});

const stateSchema = z.object({
  stallName: z.string(),
  money: z.number(),
  reputation: z.number(),
  nightCount: z.number(),
  totalCustomers: z.number(),
  totalProfit: z.number(),
  bestProfit: z.number(),
  rainyBest: z.number(),
  menu: z.array(z.string()),
  // 舊版固定員工清單（只剩轉換用，轉完清空）
  staff: z.array(z.string()).default([]),
  // 抽卡員工名冊：copies = 抽到的總張數，星級 = min(5, copies)
  staffRoster: z.array(z.object({
    cardId: z.string(), copies: z.number(),
  })).default([]),
  // 分工：owner 與每位員工的崗位 cashier/cook/server/rest
  staffRoles: z.record(z.string(), z.string()).default({ owner: "cook" }),
  // 玩家手動排休名單：自動排班不會把這些人拉回崗位（取捨在玩家）
  staffManualRest: z.array(z.string()).default([]),
  // 體力 0-100：owner 與每位員工各自一條，缺欄位視為滿格（舊存檔）
  staffStamina: z.record(z.string(), z.number()).default({}),
  // 員工餐紀錄：memberId -> 買餐當下的 nightCount（每人每晚限一次）
  staffMealNight: z.record(z.string(), z.number()).default({}),
  // 賽季進度（每月重置）：本月累計利潤/晚數/已領階梯 index
  seasonKey: z.string().default(""),
  seasonProfit: z.number().default(0),
  seasonNights: z.number().default(0),
  seasonClaimed: z.array(z.number()).default([]),
  seasonNightClaimed: z.array(z.number()).default([]),
  // 長線留存：每日晚數 / 週任務 / 連續登入領獎 / 員工訓練 / 挑戰連勝
  dailyNightDate: z.string().default(""),
  dailyNightCount: z.number().default(0),
  weeklyKey: z.string().default(""),
  weeklyNights: z.number().default(0),
  weeklyProfit: z.number().default(0),
  weeklyServed: z.number().default(0),
  weeklyClaimed: z.array(z.string()).default([]),
  checkinClaimed: z.array(z.number()).default([]),
  staffTraining: z.record(z.string(), z.number()).default({}),
  challengeLastDate: z.string().default(""),
  challengeStreak: z.number().default(0),
  // 訪客每日挑戰試玩日期（一天一次，不上榜不領獎）
  challengeTrialDate: z.string().default(""),
  // 距上次抽到 SSR 的抽數（保底）
  gachaPity: z.number().default(0),
  decor: z.array(z.string()),
  stallLevel: z.number(),
  claimedMilestones: z.array(z.string()),
  streak: z.number(),
  lastDailyDate: z.string(),
  dailyTaskDate: z.string(),
  dailyTasksClaimed: z.array(z.string()),
  lastSeenAt: z.number(),
  seed: z.number(),
  history: z.array(settlementSchema),
  // Retained for compatibility; old saves are never reset on read.
  resetEpoch: z.number().default(0),
  // Night number whose interaction bonus was already applied.
  lastBonusNight: z.number().default(0),
  // 客人收藏卡收集次數：cardId -> 接待過幾次
  guestCards: z.record(z.string(), z.number()).default({}),
  // 逐晚解鎖上線前就存在的存檔沒有這個欄位 → default true = 老玩家全解鎖，
  // 不回鎖任何已玩到的功能；新帳號 freshState 明確設 false，照夜數解鎖。
  veteran: z.boolean().default(true),
  // 連續獲利晚數（氣勢：連勝帶來人潮）與最佳連勝
  profitStreak: z.number().default(0),
  bestProfitStreak: z.number().default(0),
  // 累計熟客小費
  totalTips: z.number().default(0),
  // 頂部小卡頭像：owner 或已抽到的員工 cardId，預設老闆
  avatarStaffId: z.string().default("owner"),
  // 前景換色：已擁有的配色與目前使用中的配色
  frontThemes: z.array(z.string()).default(["night-red"]),
  frontTheme: z.string().default("night-red"),
  // 逐擺設配色（2026-12-30）：decorId -> themeId，每個擺設各自換色；
  // seats 同步 frontTheme（前景桌椅）。未設定 = 夜市紅。
  decorColors: z.record(z.string(), z.string()).default({}),
  // 台灣地圖挑戰：目前進駐縣市、已解鎖到第幾個（1–22，依規模順序）、
  // 每縣市累計營業額/客人/最高攤位等級/最高口碑（評級依據，跨縣市保留）
  countyId: z.string().default("lienchiang"),
  countyUnlocked: z.number().default(1),
  countyStats: z.record(z.string(), z.object({
    revenue: z.number(), customers: z.number(),
    bestLevel: z.number(), bestRep: z.number(),
    sAt: z.string().optional(), // S 級徽章取得日期 YYYY-MM-DD
  })).default({}),
  // 22 縣市全 S = 台灣夜市王（稱號＋金招牌）
  nightKing: z.boolean().default(false),
});
type GameState = z.infer<typeof stateSchema>;
type Settlement = z.infer<typeof settlementSchema>;

const RESET_EPOCH = 1;

function freshState(): GameState {
  return {
    stallName: "小郭鹽酥雞",
    money: 3000,
    reputation: 20,
    nightCount: 0,
    totalCustomers: 0,
    totalProfit: 0,
    bestProfit: 0,
    rainyBest: 0,
    menu: ["salted-chicken", "winter-melon", ...countyDishIds("lienchiang")],
    staff: [],
    staffRoster: [],
    staffRoles: { owner: "cook" },
    staffManualRest: [],
    staffStamina: {},
    staffMealNight: {},
    seasonKey: "",
    seasonProfit: 0,
    seasonNights: 0,
    seasonClaimed: [],
    seasonNightClaimed: [],
    dailyNightDate: "",
    dailyNightCount: 0,
    weeklyKey: "",
    weeklyNights: 0,
    weeklyProfit: 0,
    weeklyServed: 0,
    weeklyClaimed: [],
    checkinClaimed: [],
    staffTraining: {},
    challengeLastDate: "",
    challengeStreak: 0,
    challengeTrialDate: "",
    gachaPity: 0,
    decor: [],
    stallLevel: 1,
    claimedMilestones: [],
    streak: 0,
    lastDailyDate: "",
    dailyTaskDate: "",
    dailyTasksClaimed: [],
    lastSeenAt: Date.now(),
    seed: Math.floor(Math.random() * 1_000_000),
    history: [],
    resetEpoch: RESET_EPOCH,
    lastBonusNight: 0,
    guestCards: {},
    veteran: false,
    profitStreak: 0,
    bestProfitStreak: 0,
    totalTips: 0,
    avatarStaffId: "owner",
    frontThemes: ["night-red"],
    frontTheme: "night-red",
    decorColors: {},
    countyId: "lienchiang",
    countyUnlocked: 1,
    countyStats: {},
    nightKing: false,
  };
}

// ------------------------------------------------------- 存檔防呆修復
// 舊版存檔、欄位缺漏或數值異常（負口碑、攤位等級爆表、菜單被清空、
// 名冊重複…）一律逐欄修復到合理範圍，不讓一份壞存檔把進度整份洗掉，
// 也不讓異常值流進結算公式造成卡死或爆數。
function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v)
    ? Math.min(max, Math.max(min, v)) : fallback;
}
function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  return Math.round(clampNum(v, min, max, fallback));
}
function sanitizeState(raw: unknown): GameState {
  const base = freshState();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
  const r = raw as Record<string, unknown>;
  const strArr = (v: unknown, allowed?: Set<string>): string[] => Array.isArray(v)
    ? [...new Set(v.filter((x): x is string =>
        typeof x === "string" && (!allowed || allowed.has(x))))]
    : [];
  const menuIds = new Set(MENU_ALL.map((m) => m.id));
  const menu = strArr(r.menu, menuIds);
  const staffIds = new Set(STAFF_CARDS.map((c) => c.id));
  const rosterMap = new Map<string, number>();
  if (Array.isArray(r.staffRoster)) {
    for (const row of r.staffRoster) {
      if (!row || typeof row !== "object") continue;
      const { cardId, copies } = row as Record<string, unknown>;
      if (typeof cardId !== "string" || !staffIds.has(cardId)) continue;
      rosterMap.set(cardId, clampInt(
        (rosterMap.get(cardId) ?? 0) + clampInt(copies, 0, 999, 1), 1, 999, 1));
    }
  }
  const staffRoles: Record<string, string> = { owner: "cook" };
  if (r.staffRoles && typeof r.staffRoles === "object" && !Array.isArray(r.staffRoles)) {
    for (const [id, role] of Object.entries(r.staffRoles as Record<string, unknown>)) {
      if ((id === "owner" || staffIds.has(id))
        && (role === "cashier" || role === "cook" || role === "server" || role === "rest")) {
        staffRoles[id] = role;
      }
    }
  }
  const staffStamina: Record<string, number> = {};
  if (r.staffStamina && typeof r.staffStamina === "object" && !Array.isArray(r.staffStamina)) {
    for (const [id, n] of Object.entries(r.staffStamina as Record<string, unknown>)) {
      if (id === "owner" || staffIds.has(id)) {
        staffStamina[id] = clampInt(n, 0, 100, 100);
      }
    }
  }
  const staffMealNight: Record<string, number> = {};
  if (r.staffMealNight && typeof r.staffMealNight === "object" && !Array.isArray(r.staffMealNight)) {
    for (const [id, n] of Object.entries(r.staffMealNight as Record<string, unknown>)) {
      if (id === "owner" || staffIds.has(id)) {
        staffMealNight[id] = clampInt(n, 0, 100_000, -1);
      }
    }
  }
  const staffTraining: Record<string, number> = {};
  if (r.staffTraining && typeof r.staffTraining === "object" && !Array.isArray(r.staffTraining)) {
    for (const [id, n] of Object.entries(r.staffTraining as Record<string, unknown>)) {
      if (id === "owner" || staffIds.has(id)) {
        const lv = clampInt(n, 0, TRAIN_MAX, 0);
        if (lv > 0) staffTraining[id] = lv;
      }
    }
  }
  const guestCards: Record<string, number> = {};
  if (r.guestCards && typeof r.guestCards === "object" && !Array.isArray(r.guestCards)) {
    for (const [id, n] of Object.entries(r.guestCards as Record<string, unknown>)) {
      if (!(id in GUEST_CARD_RARITY)) continue;
      const count = clampInt(n, 0, 100_000, 0);
      if (count > 0) guestCards[id] = count;
    }
  }
  const seenNights = new Set<number>();
  const history: Settlement[] = [];
  if (Array.isArray(r.history)) {
    for (const entry of r.history) {
      const parsed = settlementSchema.safeParse(entry);
      if (!parsed.success || seenNights.has(parsed.data.night)) continue;
      seenNights.add(parsed.data.night);
      history.push(parsed.data);
      if (history.length >= 14) break;
    }
  }
  const dateStr = (v: unknown): string =>
    typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "";
  const stallName = typeof r.stallName === "string"
    ? r.stallName.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 12)
    : "";
  const nightCount = clampInt(r.nightCount, 0, 100_000, 0);
  const profitStreak = clampInt(r.profitStreak, 0, 100_000, 0);
  const now = Date.now();
  const lastSeenAt = clampNum(r.lastSeenAt, 0, now + 5 * 60_000, now);
  return {
    stallName: stallName || base.stallName,
    money: clampInt(r.money, -1_000_000, 100_000_000, base.money),
    reputation: clampInt(r.reputation, 0, 100, base.reputation),
    nightCount,
    totalCustomers: clampInt(r.totalCustomers, 0, 1_000_000_000, 0),
    totalProfit: clampInt(r.totalProfit, -100_000_000, 100_000_000, 0),
    bestProfit: clampInt(r.bestProfit, -1_000_000, 100_000_000, 0),
    rainyBest: clampInt(r.rainyBest, 0, 100_000, 0),
    // menu 在下方縣市遷移段一併正規化（補目前縣市在地菜）
    staff: strArr(r.staff, new Set(Object.keys(LEGACY_STAFF_MAP))),
    staffRoster: [...rosterMap.entries()].map(([cardId, copies]) => ({ cardId, copies })),
    staffRoles,
    staffManualRest: Array.isArray(r.staffManualRest)
      ? [...new Set(r.staffManualRest.filter((x): x is string =>
          typeof x === "string" && x.length <= 40))]
      : [],
    staffStamina,
    staffMealNight,
    seasonKey: typeof r.seasonKey === "string" && /^\d{4}-\d{2}$/.test(r.seasonKey) ? r.seasonKey : "",
    seasonProfit: clampInt(r.seasonProfit, -1_000_000, 100_000_000, 0),
    seasonNights: clampInt(r.seasonNights, 0, 100_000, 0),
    seasonClaimed: Array.isArray(r.seasonClaimed)
      ? [...new Set(r.seasonClaimed.filter((x): x is number =>
          typeof x === "number" && Number.isInteger(x) && x >= 0 && x < SEASON_TIERS.length))]
      : [],
    seasonNightClaimed: Array.isArray(r.seasonNightClaimed)
      ? [...new Set(r.seasonNightClaimed.filter((x): x is number =>
          typeof x === "number" && Number.isInteger(x) && x >= 0 && x < SEASON_NIGHT_TIERS.length))]
      : [],
    dailyNightDate: dateStr(r.dailyNightDate),
    dailyNightCount: clampInt(r.dailyNightCount, 0, 10_000, 0),
    weeklyKey: typeof r.weeklyKey === "string" && /^\d{4}-W\d{2}$/.test(r.weeklyKey) ? r.weeklyKey : "",
    weeklyNights: clampInt(r.weeklyNights, 0, 100_000, 0),
    weeklyProfit: clampInt(r.weeklyProfit, -1_000_000, 100_000_000, 0),
    weeklyServed: clampInt(r.weeklyServed, 0, 1_000_000, 0),
    weeklyClaimed: strArr(r.weeklyClaimed, new Set(WEEKLY_TASKS.map((t) => t.id))),
    checkinClaimed: Array.isArray(r.checkinClaimed)
      ? [...new Set(r.checkinClaimed.filter((x): x is number =>
          typeof x === "number" && CHECKIN_TIERS.some((t) => t.days === x)))]
      : [],
    staffTraining,
    challengeLastDate: dateStr(r.challengeLastDate),
    challengeStreak: clampInt(r.challengeStreak, 0, 10_000, 0),
    challengeTrialDate: dateStr(r.challengeTrialDate),
    gachaPity: clampInt(r.gachaPity, 0, GACHA.pitySsr - 1, 0),
    decor: strArr(r.decor, new Set(DECOR.map((d) => d.id))),
    stallLevel: clampInt(r.stallLevel, 1, STALL_LEVELS.length, 1),
    claimedMilestones: strArr(r.claimedMilestones, new Set(MILESTONES.map((m) => m.id))),
    streak: clampInt(r.streak, 0, 10_000, 0),
    lastDailyDate: dateStr(r.lastDailyDate),
    dailyTaskDate: dateStr(r.dailyTaskDate),
    dailyTasksClaimed: strArr(r.dailyTasksClaimed, new Set(DAILY_TASKS.map((t) => t.id))),
    lastSeenAt: lastSeenAt > 0 ? lastSeenAt : now,
    seed: clampInt(r.seed, 0, 2_147_483_647, base.seed),
    history,
    resetEpoch: clampInt(r.resetEpoch, 0, 999, 0),
    lastBonusNight: clampInt(r.lastBonusNight, 0, nightCount, 0),
    guestCards,
    // 缺欄位的舊存檔 = 逐晚解鎖上線前的老玩家，全解鎖不回鎖
    veteran: typeof r.veteran === "boolean" ? r.veteran : true,
    profitStreak,
    bestProfitStreak: Math.max(profitStreak, clampInt(r.bestProfitStreak, 0, 100_000, 0)),
    totalTips: clampInt(r.totalTips, 0, 100_000_000, 0),
    avatarStaffId: typeof r.avatarStaffId === "string"
      && (r.avatarStaffId === "owner"
        || [...rosterMap.keys()].includes(r.avatarStaffId))
      ? r.avatarStaffId : "owner",
    frontThemes: (() => {
      const owned = strArr(r.frontThemes, new Set(FRONT_THEMES.map((t) => t.id)));
      return owned.includes("night-red") ? owned : ["night-red", ...owned];
    })(),
    frontTheme: typeof r.frontTheme === "string"
      && FRONT_THEMES.some((t) => t.id === r.frontTheme)
      && strArr(r.frontThemes, new Set(FRONT_THEMES.map((t) => t.id)))
        .includes(r.frontTheme)
      ? r.frontTheme : "night-red",
    decorColors: (() => {
      const out: Record<string, string> = {};
      const raw = (r.decorColors && typeof r.decorColors === "object")
        ? r.decorColors as Record<string, unknown> : {};
      const ownedThemes = new Set(strArr(r.frontThemes,
        new Set(FRONT_THEMES.map((t) => t.id))));
      ownedThemes.add("night-red");
      for (const d of DECOR) {
        const v = raw[d.id];
        if (typeof v === "string" && ownedThemes.has(v)) out[d.id] = v;
      }
      return out;
    })(),
    ...(() => {
      // 台灣地圖挑戰存檔遷移：舊存檔（無 countyStats）進度歸入
      // 第一個縣市（連江），員工與收藏不動。營業額以近 14 晚結算
      // 營收與累計淨利取大者估計，避免老玩家評級從零開始。
      const stats: Record<string, CountyStat> = {};
      if (r.countyStats && typeof r.countyStats === "object" && !Array.isArray(r.countyStats)) {
        for (const c of COUNTIES) {
          const v = (r.countyStats as Record<string, unknown>)[c.id];
          if (!v || typeof v !== "object") continue;
          const o = v as Record<string, unknown>;
          stats[c.id] = {
            revenue: clampInt(o.revenue, 0, 1_000_000_000, 0),
            customers: clampInt(o.customers, 0, 1_000_000_000, 0),
            bestLevel: clampInt(o.bestLevel, 1, STALL_LEVELS.length, 1),
            bestRep: clampInt(o.bestRep, 0, 100, 0),
            ...(typeof o.sAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.sAt)
              ? { sAt: o.sAt } : {}),
          };
        }
      }
      if (Object.keys(stats).length === 0 && nightCount > 0) {
        const histRevenue = history.reduce((a, h) => a + Math.max(0, h.revenue), 0);
        stats[COUNTIES[0]!.id] = {
          revenue: Math.max(histRevenue,
            clampInt(r.totalProfit, 0, 100_000_000, 0)),
          customers: clampInt(r.totalCustomers, 0, 1_000_000_000, 0),
          bestLevel: clampInt(r.stallLevel, 1, STALL_LEVELS.length, 1),
          bestRep: clampInt(r.reputation, 0, 100, base.reputation),
        };
      }
      // 分級解鎖：countyUnlocked = 已解鎖最高難度（1–5）。
      // 依已 S 最高難度推算（舊存檔 order 制自動轉換）：任一縣市
      // S 級開放下一難度全部縣市任選，開局難度 1 五縣市任選。
      let unlocked = 1;
      for (const c of COUNTIES) {
        if (gradeOf(c, stats[c.id]) === "S") {
          unlocked = Math.max(unlocked, Math.min(5, c.tier + 1));
        }
      }
      const countyId = typeof r.countyId === "string"
        && COUNTIES.some((c) => c.id === r.countyId)
        ? r.countyId : COUNTIES[0]!.id;
      const nightKing = COUNTIES.every((c) => gradeOf(c, stats[c.id]) === "S");
      return { countyId, countyUnlocked: unlocked, countyStats: stats, nightKing, menu: withCountyMenu(menu.length > 0 ? menu : base.menu, countyId) };
    })(),
  };
}
function parseStateJson(json: string): GameState {
  try {
    return sanitizeState(JSON.parse(json));
  } catch {
    return freshState();
  }
}

// ------------------------------------------------------- 逐晚解鎖
// 循序漸進：第1晚教學夜（備料+開攤）→ 第2晚叫賣 → 第3晚員工抽卡分工
// → 第4晚定價+專注 → 第5晚菜單/佈置/收藏卡/翻牌 → 第6晚里程碑+擴建。
// 老玩家依既有進度判定，已經玩到的功能不回鎖。
function unlocks(state: GameState) {
  const night = state.nightCount + 1;
  const progressed = state.menu.length > 2 || state.decor.length > 0;
  const v = state.veteran;
  return {
    night,
    tutorial: state.nightCount === 0 && !v,
    shout: v || night >= 2 || state.history.some((h) => h.bonusShoutSuccess > 0),
    staff: v || night >= 3 || state.staffRoster.length > 0,
    pricing: v || night >= 4 || progressed || state.stallLevel > 1,
    night5: v || night >= 5 || progressed,
    milestones: v || night >= 6 || state.claimedMilestones.length > 0 || state.stallLevel > 1,
  };
}

// ---------------------------------------------------------------- staff
// 分工與數值計算：點餐/給餐各 1 人、製作多人，老闆與員工都可休息。
// ensureStaff 把舊版固定員工轉成抽卡名冊並補齊崗位，回傳是否有改動。

function cardOf(id: string): StaffCard | undefined {
  return id === "owner" ? OWNER_CARD : STAFF_CARDS.find((c) => c.id === id);
}
function staffLevel(state: GameState, id: string): number {
  if (id === "owner") return 1;
  const row = state.staffRoster.find((r) => r.cardId === id);
  return row ? Math.max(1, Math.min(5, row.copies)) : 1;
}
/** 體力 0-100（舊存檔缺欄位 = 滿格） */
function staminaOf(state: GameState, id: string): number {
  const n = state.staffStamina[id];
  return typeof n === "number" && Number.isFinite(n)
    ? Math.max(0, Math.min(100, Math.round(n))) : 100;
}
/** 體力效率：60 以上全效，之後分段下降；歸零只剩 35%（老闆硬撐適用，
 *  一般員工歸零直接強制休息，根本上不了崗） */
function staminaFactor(stamina: number): number {
  // 歸零效率只剩 35%：老闆硬撐要付出速度代價，逼排班/休息取捨
  return stamina <= 0 ? 0.35
    : stamina >= 60 ? 1 : stamina >= 35 ? 0.86 : stamina >= 15 ? 0.72 : 0.58;
}
/** 體力歸零強制休息：一般員工不能上崗，老闆例外（效率 35% 硬撐） */
function isForcedRest(state: GameState, id: string): boolean {
  return id !== "owner" && staminaOf(state, id) <= 0;
}
/** 含星級加成與體力效率的實際數值 */
function staffStats(state: GameState, id: string) {
  const card = cardOf(id) ?? OWNER_CARD;
  const mult = (1 + (staffLevel(state, id) - 1) * 0.04)
    * staminaFactor(staminaOf(state, id));
  const train = (state.staffTraining[id] ?? 0) * 2;
  return {
    card,
    stamina: staminaOf(state, id),
    staminaFactor: staminaFactor(staminaOf(state, id)),
    speed: (card.speed + train) * mult,
    charm: (card.charm + train) * mult,
    quality: (card.quality + train) * mult,
    service: (card.service + train) * mult,
    wage: Math.round(card.wage * (1 + (staffLevel(state, id) - 1) * 0.1)),
  };
}
function roleOf(state: GameState, id: string): StaffRole {
  const role = state.staffRoles[id];
  return role === "cashier" || role === "cook" || role === "server" ? role : "rest";
}
/** 上崗名單（老闆休息就不在內）：[{id, role}]，點餐/給餐保證至多一人 */
function dutyStaff(state: GameState): { id: string; role: StaffRole }[] {
  const ids = ["owner", ...state.staffRoster.map((r) => r.cardId)];
  const seen = new Set<string>();
  const out: { id: string; role: StaffRole }[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    const role = roleOf(state, id);
    // 體力歸零強制休息（老闆例外）：就算崗位還沒被改休息也不上崗
    if (role !== "rest" && !isForcedRest(state, id)) out.push({ id, role });
  }
  // 防呆：點餐/給餐若因舊資料重複，只留第一位
  const taken = new Set<string>();
  return out.filter(({ role }) => {
    if (role === "cook") return true;
    if (taken.has(role)) return false;
    taken.add(role);
    return true;
  });
}
function ensureStaff(state: GameState, autoAssign = true): boolean {
  let changed = false;
  if (!state.staffRoles.owner) {
    state.staffRoles.owner = "cook";
    changed = true;
  }
  // 舊版員工轉換成抽卡名冊
  for (const legacyId of state.staff) {
    const cardId = LEGACY_STAFF_MAP[legacyId];
    if (!cardId) continue;
    if (!state.staffRoster.some((r) => r.cardId === cardId)) {
      state.staffRoster.push({ cardId, copies: 1 });
    }
    changed = true;
  }
  if (state.staff.length > 0) {
    state.staff = [];
    changed = true;
  }
  // 體力歸零強制休息：崗位直接改休息，回復（休息一晚/員工餐）後
  // 由玩家重新指派，不會在不知情下自動回崗搶位。老闆例外。
  for (const row of state.staffRoster) {
    if (isForcedRest(state, row.cardId) && roleOf(state, row.cardId) !== "rest") {
      state.staffRoles[row.cardId] = "rest";
      changed = true;
    }
  }
  // 自動排班只處理「從未被指派過」的人（新招募／舊存檔補齊）：
  // 玩家指派過的崗位一律以玩家為準——手動排休不會因體力回復被
  // 自動解除，玩家排休騰出的空缺也不會默默拉別人補點餐／給餐，
  // 否則畫面上看起來就是選了休息卻沒休息、別人崗位自己亂跳。
  // 要遞補由玩家手動指派，或按員工頁的一鍵輪休。
  const cap = MAX_DUTY[state.stallLevel - 1] ?? 3;
  const candidates = !autoAssign ? [] : state.staffRoster
    .filter((row) => !(row.cardId in state.staffRoles)
      && !state.staffManualRest.includes(row.cardId)
      && !isForcedRest(state, row.cardId))
    .sort((a, b) => staminaOf(state, b.cardId) - staminaOf(state, a.cardId));
  for (const row of candidates) {
    const duty = dutyStaff(state);
    const card = cardOf(row.cardId);
    if (duty.length >= cap || !card) {
      // 沒空位就明確記為休息：之後有人排休騰出空缺時，
      // 不會在玩家沒指派的情況下自己跳上點餐／給餐。
      state.staffRoles[row.cardId] = "rest";
      changed = true;
      continue;
    }
    const specialtyTaken = card.specialty !== "cook"
      && duty.some((d) => d.role === card.specialty);
    state.staffRoles[row.cardId] = specialtyTaken ? "cook" : card.specialty;
    changed = true;
  }
  return changed;
}
/** 今晚團隊效果：買氣（魅力）、產能、品質、薪水 */
function teamEffects(state: GameState, ownerOnly = false) {
  const duty = ownerOnly
    ? dutyStaff(state).filter((d) => d.id === "owner")
    : dutyStaff(state);
  const byRole = (role: StaffRole) => duty.filter((d) => d.role === role);
  const cooks = byRole("cook");
  const cashier = byRole("cashier")[0];
  const server = byRole("server")[0];
  const stats = (id: string) => staffStats(state, id);
  const cookSpeed = cooks.reduce((a, d) => a + stats(d.id).speed, 0);
  const cookQuality = cooks.length > 0
    ? cooks.reduce((a, d) => a + stats(d.id).quality, 0) / cooks.length : 45;
  // 買氣：點餐/給餐的人最被客人看見（帥/甜直接拉人流），製作的人次之
  const frontCharm = [cashier, server].filter(Boolean)
    .reduce((a, d) => a + stats(d!.id).charm, 0);
  const cookCharm = cooks.reduce((a, d) => a + stats(d.id).charm, 0);
  const charmScore = frontCharm + cookCharm * 0.35;
  // 買氣上限 +18%：訓練/升星後前台魅力可破 300，不設上限人潮會衝到
  // 產能 1.4 倍以上，走掉扣口碑扣到崩、升級門檻永遠到不了（100 晚實測）。
  const demandMult = 1 + Math.max(-0.06, Math.min(0.18, (charmScore - 60) / 420));
  // 攤位規模產能：每升一級 +12 位（擴建後動線/設備跟得上人潮）。
  // 舊版 +6 時後期人潮（佈置+菜單+等級）是產能 1.5 倍以上，
  // 佈置買越多走掉越多、口碑必崩，投資反而懲罰玩家。
  const capacity = duty.length === 0 ? 0 : 12 + cookSpeed / 8
    + (cashier ? stats(cashier.id).service / 14 : 0)
    + (server ? stats(server.id).service / 14 : 0)
    + (state.stallLevel - 1) * 12;
  // 場景出餐速度：製作總速度對照老闆一人基準
  const cookSpeedMult = Math.max(0.55, Math.min(2.4, cookSpeed / 62));
  const wages = duty.reduce((a, d) => a + stats(d.id).wage, 0);
  // 羈絆：兩人同時上崗才觸發（教學夜只有老闆，不觸發）
  const dutyIds = new Set(duty.map((d) => d.id));
  const bonds = ownerOnly ? [] : STAFF_BONDS.filter(
    (b) => dutyIds.has(b.members[0]) && dutyIds.has(b.members[1]));
  const bondDemandMult = bonds.reduce((a, b) => a * b.demandMult, 1);
  const bondCapacityAdd = bonds.reduce((a, b) => a + b.capacityAdd, 0);
  const bondQualityAdd = bonds.reduce((a, b) => a + b.qualityAdd, 0);
  const bondRepAdd = bonds.reduce((a, b) => a + b.repAdd, 0);
  return {
    duty, cooks, cashier, server, cookSpeed, cookQuality,
    frontCharm, charmScore, demandMult, capacity, cookSpeedMult, wages,
    bonds, bondDemandMult, bondCapacityAdd, bondQualityAdd, bondRepAdd,
  };
}

// ---------------------------------------------------------------- accounts
// Each account owns its own save. Passwords are salted SHA-256 hashes and
// the session token the client holds is stored only as a hash, so a leaked
// row never reveals either. The pre-account save (game_state row 1) can be
// claimed into the first account so existing progress is not lost.

const authFields = {
  accountId: z.string().min(1).max(64),
  token: z.string().min(1).max(128),
};

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Slow KDF for passwords (PBKDF2-HMAC-SHA256); session tokens are random
// 192-bit values, so a fast hash is fine for those.
async function hashPassword(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations: 120_000, hash: "SHA-256" },
    key, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomHex(bytes: number): string {
  return [...crypto.getRandomValues(new Uint8Array(bytes))]
    .map((b) => b.toString(16).padStart(2, "0")).join("");
}

type AccountRow = typeof schema.accounts.$inferSelect;

async function loadLegacyState(ctx: Ctx): Promise<GameState | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.gameState).where(eq(schema.gameState.id, 1));
  const row = rows[0];
  if (!row) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(row.stateJson);
  } catch {
    return null; // 壞掉的舊存檔不認領，也不讓它擋住建立帳號
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  return sanitizeState(raw);
}

const GUEST_PREFIX = "guest-";
const isGuestUsername = (username: string) => username.startsWith(GUEST_PREFIX);

async function issueToken(ctx: Ctx, accountId: string): Promise<string> {
  const token = randomHex(24);
  const db = ctx.db<typeof schema>();
  await db.update(schema.accounts)
    .set({ tokenHash: await sha256Hex(token), updatedAt: new Date() })
    .where(eq(schema.accounts.id, accountId));
  return token;
}

async function loadAccount(
  ctx: Ctx,
  auth: { accountId: string; token: string },
): Promise<{ account: AccountRow; state: GameState }> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.accounts)
    .where(eq(schema.accounts.id, auth.accountId));
  const account = rows[0];
  if (!account || !account.tokenHash
    || account.tokenHash !== await sha256Hex(auth.token)) {
    throw new Error("登入已失效，請重新登入");
  }
  return { account, state: parseStateJson(account.stateJson) };
}

// 樂觀併發防護：存檔時要求 DB 裡的 stateJson 還是讀取時的那一份。
// 兩個分頁/裝置同時操作（重複結算、重複抽卡扣款、里程碑領兩次）時，
// 後寫的那個會被擋下並提示重新整理，不會把先寫的進度默默蓋掉。
const CONFLICT_MESSAGE = "資料剛在其他分頁或裝置更新了，請重新整理後再試一次";
async function saveState(
  ctx: Ctx, account: AccountRow, state: GameState,
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .update(schema.accounts)
    .set({ stateJson: JSON.stringify(state), updatedAt: new Date() })
    .where(and(
      eq(schema.accounts.id, account.id),
      eq(schema.accounts.stateJson, account.stateJson),
    ))
    .returning({ id: schema.accounts.id });
  if (rows.length === 0) return false;
  ctx.invalidateQueries();
  return true;
}
async function mustSaveState(
  ctx: Ctx, account: AccountRow, state: GameState,
): Promise<void> {
  if (!await saveState(ctx, account, state)) throw new Error(CONFLICT_MESSAGE);
}

// ------------------------------------------------------------ diag captures
// 「擷取回報」：截圖存 blob、診斷存 DB，短編號給玩家轉告 Muse 讀回。
const CAPTURE_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function captureCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return [...bytes].map((b) => CAPTURE_CODE_ALPHABET[b % CAPTURE_CODE_ALPHABET.length]).join("");
}
function decodeBase64Image(base64: string): { bytes: Uint8Array; contentType: string } {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) throw new Error("截圖資料格式不正確");
  let binary: string;
  try {
    binary = atob(base64);
  } catch {
    throw new Error("截圖資料格式不正確");
  }
  if (binary.length < 1024 || binary.length > 1_500_000) {
    throw new Error("截圖大小不正確，請再擷取一次");
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (!isJpeg && !isPng) throw new Error("截圖格式不正確，只接受 JPEG/PNG");
  return { bytes, contentType: isJpeg ? "image/jpeg" : "image/png" };
}
async function sha256BytesHex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(bytes).buffer as ArrayBuffer);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Deterministic pseudo-random from (seed, n) so tonight's event is stable
// between page loads but changes every night.
function rand01(seed: number, n: number): number {
  let x = (seed ^ (n * 2654435761)) >>> 0;
  x = (x ^ (x >> 13)) >>> 0;
  x = Math.imul(x, 0x5bd1e995) >>> 0;
  x = (x ^ (x >> 15)) >>> 0;
  return x / 4294967296;
}

function eventForNight(state: GameState, night: number): GameEvent {
  // 同一事件兩晚內不重複（以實際抽到的為準，避免下雨連下三晚）。
  let prev = -1, prev2 = -1, idx = 0;
  for (let n = 0; n <= night; n++) {
    idx = Math.floor(rand01(state.seed, n) * EVENTS.length);
    let guard = 0;
    while ((idx === prev || idx === prev2) && guard++ < EVENTS.length) {
      idx = (idx + 1) % EVENTS.length;
    }
    prev2 = prev; prev = idx;
  }
  return EVENTS[idx] ?? EVENTS[0]!;
}

// 第 7 晚起的長期目標：主題週輪替（地點/天氣/節慶），每週客群與
// 人潮不同，逼玩家換策略（備料配比、定價、專注），不是一招打天下。
type ThemeWeek = {
  name: string; desc: string; demandMult: number;
  archetype: string; archetypeBoost: number; tip: string;
};
const THEME_WEEKS: ThemeWeek[] = [
  { name: "廟口週", desc: "廟會人潮，長輩與親子多", demandMult: 1.12, archetype: "elder", archetypeBoost: 2.2, tip: "長輩愛便宜，定價別太高" },
  { name: "學區週", desc: "學生放學湧入，價格敏感", demandMult: 1.15, archetype: "student", archetypeBoost: 2.4, tip: "學生套餐思維：降價衝量" },
  { name: "觀光週", desc: "觀光客多，捨得花錢", demandMult: 1.1, archetype: "tourist", archetypeBoost: 2.4, tip: "觀光客不在乎價，可小漲" },
  { name: "雨季週", desc: "連日下雨，人潮打折", demandMult: 0.85, archetype: "office", archetypeBoost: 1.6, tip: "少備料、顧品質，別浪費" },
  { name: "節慶週", desc: "節慶活動，人潮爆滿", demandMult: 1.3, archetype: "family", archetypeBoost: 2.0, tip: "多備料、衝速度，別售完" },
  { name: "宵夜週", desc: "深夜客群，急性子多", demandMult: 1.05, archetype: "office", archetypeBoost: 1.8, tip: "出餐速度決定評價" },
  { name: "美食週", desc: "美食客慕名而來，挑品質", demandMult: 1.0, archetype: "foodie", archetypeBoost: 2.6, tip: "品質專注，口碑衝刺週" },
  { name: "運動週", desc: "附近球場辦比賽，運動客食量驚人", demandMult: 1.08, archetype: "sport", archetypeBoost: 2.4, tip: "運動客吃得多，多備料衝量" },
  { name: "夜班週", desc: "醫院與工廠夜班交接，宵夜需求爆發", demandMult: 1.05, archetype: "nightshift", archetypeBoost: 2.6, tip: "夜班族趕時間，出餐速度決定評價" },
];
function themeForNight(nightCount: number): ThemeWeek | null {
  // nightCount = 已完成晚數；第 7 晚（nightCount 6）起每 7 晚換一個主題
  if (nightCount < 6) return null;
  const week = Math.floor((nightCount - 6) / 7);
  return THEME_WEEKS[week % THEME_WEEKS.length] ?? null;
}

// 食材行情：每晚一項食材漲價、一項跌價（依 seed+夜數固定，重新整理不變），
// 備料成本跟著浮動，玩家可以改備料/定價來因應。教學夜不波動。
type MarketMove = { dishId: string; name: string; costPct: number };
function marketForNight(state: GameState, night: number): MarketMove[] {
  if (night === 0 && !state.veteran) return [];
  const owned = MENU_ALL.filter((m) => state.menu.includes(m.id));
  if (owned.length < 2) return [];
  const upIdx = Math.floor(rand01(state.seed ^ 0x9e3779b9, night * 3 + 1) * owned.length);
  let downIdx = Math.floor(rand01(state.seed ^ 0x85ebca6b, night * 3 + 2) * owned.length);
  if (downIdx === upIdx) downIdx = (downIdx + 1) % owned.length;
  const up = owned[upIdx]!;
  const down = owned[downIdx]!;
  return [
    { dishId: up.id, name: up.name, costPct: 15 + Math.floor(rand01(state.seed, night * 7 + 3) * 16) },
    { dishId: down.id, name: down.name, costPct: -(10 + Math.floor(rand01(state.seed, night * 7 + 4) * 16)) },
  ];
}
function marketCostPct(market: MarketMove[], dishId: string): number {
  return market.find((m) => m.dishId === dishId)?.costPct ?? 0;
}

function tasksForDate(today: string) {
  const hash = [...today].reduce((a, c) => a + c.charCodeAt(0) * 31, 7);
  const picked: (typeof DAILY_TASKS)[number][] = [];
  let i = 0;
  while (picked.length < 3 && i < 50) {
    const t = DAILY_TASKS[Math.floor(rand01(hash, i) * DAILY_TASKS.length)];
    if (t && !picked.some((p) => p.id === t.id)) picked.push(t);
    i++;
  }
  return picked;
}

function metricValue(state: GameState, metric: string): number {
  switch (metric) {
    case "nights": return state.nightCount;
    case "customers": return state.totalCustomers;
    case "profit": return state.totalProfit;
    case "menu": return state.menu.length;
    case "rep": return state.reputation;
    case "streak": return state.streak;
    case "stall": return state.stallLevel;
    case "rainyBest": return state.rainyBest;
    case "bestProfit": return state.bestProfit;
    case "cards": return Object.values(state.guestCards).filter((n) => n > 0).length;
    case "regulars": return Object.values(state.guestCards).filter((n) => n >= 5).length;
    case "profitStreak": return state.bestProfitStreak;
    case "tips": return state.totalTips;
    default: return 0;
  }
}

const catalogSchema = z.object({
  menu: z.array(z.object({
    id: z.string(), name: z.string(), desc: z.string(),
    price: z.number(), cost: z.number(), research: z.number(), level: z.number(),
    county: z.string().default(""), icon: z.string().default(""),
    pop: z.number().default(1),
  })),
  staffCards: z.array(z.object({
    id: z.string(), name: z.string(), desc: z.string(), rarity: z.string(),
    speed: z.number(), charm: z.number(), quality: z.number(), service: z.number(),
    wage: z.number(), specialty: z.string(),
  })),
  ownerCard: z.object({
    id: z.string(), name: z.string(), desc: z.string(), rarity: z.string(),
    speed: z.number(), charm: z.number(), quality: z.number(), service: z.number(),
    wage: z.number(), specialty: z.string(),
  }),
  gacha: z.object({
    singleCost: z.number(), tenCost: z.number(),
    ssrRate: z.number(), srRate: z.number(), rRate: z.number(), pitySsr: z.number(),
  }),
  decor: z.array(z.object({
    id: z.string(), name: z.string(), desc: z.string(),
    cost: z.number(), demand: z.number(), level: z.number(),
  })),
  frontThemes: z.array(z.object({
    id: z.string(), name: z.string(), desc: z.string(),
    cost: z.number(), demand: z.number(), donateOnly: z.boolean(),
  })),
  stallLevels: z.array(z.object({
    level: z.number(), name: z.string(), rent: z.number(),
    upgradeCost: z.number(), needCustomers: z.number(), needRep: z.number(),
  })),
  milestones: z.array(z.object({
    id: z.string(), title: z.string(), desc: z.string(), metric: z.string(),
    target: z.number(), rewardMoney: z.number(), rewardRep: z.number(),
  })),
  bonds: z.array(z.object({
    id: z.string(), name: z.string(), members: z.array(z.string()), desc: z.string(),
  })),
  // 台灣地圖挑戰：22 縣市（依規模順序 1–22）＋評級門檻＋縣市係數
  counties: z.array(z.object({
    id: z.string(), order: z.number(), name: z.string(), market: z.string(),
    tier: z.number(), lat: z.number(), lng: z.number(), badge: z.string(),
    crowd: z.number(), rent: z.number(), priceTol: z.number(),
    reqs: z.record(z.string(), z.object({
      level: z.number(), revenue: z.number(), rep: z.number(),
    })),
  })).default([]),
  // 客人出沒縣市（guestCardId -> countyId；未列 = 全台出沒）
  guestCounty: z.record(z.string(), z.string()).default({}),
});

const tonightSchema = z.object({
  eventId: z.string(),
  title: z.string(),
  desc: z.string(),
  demandHint: z.string(),
  // 備料預測：預估人潮區間 / 團隊產能 / 建議備料份數（決策減負）
  forecast: z.object({
    demandLow: z.number(), demandHigh: z.number(),
    capacity: z.number(), suggestedPrep: z.number(), prepCap: z.number(),
    // 今晚租金（含週漲與等級累進），備料面板固定成本顯示用
    rentEstimate: z.number().default(0),
  }).default({ demandLow: 0, demandHigh: 0, capacity: 0, suggestedPrep: 0, prepCap: 140, rentEstimate: 0 }),
  // 第 7 晚起主題週（null = 還沒開始輪替）
  theme: z.object({
    name: z.string(), desc: z.string(), tip: z.string(),
  }).nullable().default(null),
  market: z.array(z.object({
    dishId: z.string(), name: z.string(), costPct: z.number(),
  })),
  dilemma: z.object({
    prompt: z.string(),
    options: z.array(z.object({
      label: z.string(), hint: z.string(),
      money: z.number(), rep: z.number(),
      demandMult: z.number(), speedMult: z.number(),
      prepDelta: z.number(),
    })),
  }),
});

function demandHint(mult: number): string {
  if (mult >= 1.6) return "人潮預估：爆滿";
  if (mult >= 1.25) return "人潮預估：熱鬧";
  if (mult >= 1.05) return "人潮預估：不錯";
  if (mult >= 0.9) return "人潮預估：普通";
  if (mult >= 0.8) return "人潮預估：偏冷清";
  return "人潮預估：冷清";
}

const todayArg = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

// 裝置日期防呆：today 是 client 傳的，改裝置日期或偽造日期不能刷
// 每日獎勵/任務。只接受真實存在、且與伺服器日期相差一天內的日期
// （涵蓋所有時區），其餘一律以伺服器日期為準。
function validToday(today: string): string {
  const [y = 1970, m = 1, d = 1] = today.split("-").map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  const isReal = parsed.getUTCFullYear() === y
    && parsed.getUTCMonth() === m - 1 && parsed.getUTCDate() === d;
  const now = new Date();
  const serverToday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const pad = (n: number) => String(n).padStart(2, "0");
  const serverStr = `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}`;
  if (!isReal) return serverStr;
  return Math.abs(parsed.getTime() - serverToday) <= 86_400_000 ? today : serverStr;
}

function yesterdayOf(today: string): string {
  const [y = 1970, m = 1, d = 1] = today.split("-").map(Number);
  const date = new Date(y, m - 1, d - 1);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// 帳號不能含空白（避免看起來一樣、實際不同的帳號）；招牌不能含
// 換行/控制字元（會把招牌版面撐壞）。
const usernameField = z.string().trim().min(2).max(16)
  .regex(/^\S+$/, "帳號不能有空白");
const stallNameField = z.string().trim().min(1).max(12)
  .regex(/^[^\u0000-\u001F\u007F]+$/, "招牌名稱不能有換行或特殊控制字元");

// ---------------------------------------------------------------- 排名
// 同夜數分組：依已完成晚數分組，跟進度相近的人比累計獲利。
const COHORTS = [
  { id: "rookie", max: 6, label: "新手組（第 1–7 晚）" },
  { id: "growing", max: 13, label: "成長組（第 8–14 晚）" },
  { id: "skilled", max: 27, label: "熟手組（第 15–28 晚）" },
  { id: "veteran", max: 55, label: "老手組（第 29–56 晚）" },
  { id: "legend", max: Number.POSITIVE_INFINITY, label: "傳奇組（第 57 晚起）" },
] as const;
function cohortOf(nightCount: number) {
  return COHORTS.find((c) => nightCount <= c.max) ?? COHORTS[COHORTS.length - 1]!;
}

const boardSchema = z.object({
  rows: z.array(z.object({
    rank: z.number(), stallName: z.string(), username: z.string(),
    value: z.number(), sub: z.string(), isMe: z.boolean(),
  })),
  myRank: z.number().nullable(),
  totalPlayers: z.number(),
});

// 每日挑戰：日期即種子，同一天所有人面對同一事件/人潮/產能/菜單，
// 結算完全確定性（不用 Math.random），差別只在備料/定價/專注決策。
/** 賽季 key：每月一季（YYYY-MM）；換月自動歸零進度 */
function seasonKeyOf(today: string): string { return today.slice(0, 7); }
function rollSeason(state: GameState, today: string): boolean {
  const key = seasonKeyOf(today);
  if (state.seasonKey === key) return false;
  state.seasonKey = key;
  state.seasonProfit = 0;
  state.seasonNights = 0;
  state.seasonClaimed = [];
  state.seasonNightClaimed = [];
  return true;
}
/** ISO 週鍵（週一為一週開始）：週任務重置依據 */
function weekKeyOf(today: string): string {
  const d = new Date(`${today}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThu = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const fday = (firstThu.getUTCDay() + 6) % 7;
  firstThu.setUTCDate(firstThu.getUTCDate() - fday + 3);
  const week = 1 + Math.round((d.getTime() - firstThu.getTime()) / (7 * 86_400_000));
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}
function rollWeekly(state: GameState, today: string): boolean {
  const key = weekKeyOf(today);
  if (state.weeklyKey === key) return false;
  state.weeklyKey = key;
  state.weeklyNights = 0;
  state.weeklyProfit = 0;
  state.weeklyServed = 0;
  state.weeklyClaimed = [];
  return true;
}
const CHALLENGE_REWARD = 100;
const CHALLENGE_MENU_IDS = ["salted-chicken", "sweet-potato", "bubble-tea"];
function challengeForDate(date: string) {
  const seed = [...date].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const event = EVENTS[Math.floor(rand01(seed, 1) * EVENTS.length)] ?? EVENTS[0]!;
  const menu = MENU.filter((m) => CHALLENGE_MENU_IDS.includes(m.id));
  return {
    seed,
    event,
    menu,
    demandBase: 30 + Math.floor(rand01(seed, 2) * 14), // 30–43 位
    capacityBase: 26 + Math.floor(rand01(seed, 3) * 10), // 26–35 位
    avgBasket: 1.45 + rand01(seed, 4) * 0.4, // 每位客人 1.45–1.85 份
    rent: 450,
    wages: 350,
  };
}
function simulateChallenge(
  date: string, prep: number, pricePct: number,
  focus: "quality" | "speed" | "balanced",
) {
  const cond = challengeForDate(date);
  const avgPrice = cond.menu.reduce((a, m) => a + m.price, 0) / cond.menu.length;
  const avgCost = cond.menu.reduce((a, m) => a + m.cost, 0) / cond.menu.length;
  let demand = cond.demandBase * cond.event.demandMult
    * Math.pow(1 + pricePct / 100, -1.6);
  if (focus === "quality") demand *= 0.98;
  const capacity = Math.round(cond.capacityBase
    * (focus === "speed" ? 1.25 : focus === "quality" ? 0.88 : 1.05));
  const served = Math.max(0, Math.min(
    Math.round(demand), capacity, Math.floor(prep / cond.avgBasket)));
  const itemsSold = Math.min(prep, Math.round(served * cond.avgBasket));
  const revenue = Math.round(itemsSold * avgPrice * (1 + pricePct / 100));
  const otherCost = focus === "quality" ? served * 4
    : focus === "balanced" ? served * 2 : 0;
  const profit = revenue - Math.round(prep * avgCost)
    - cond.rent - cond.wages - otherCost;
  return { profit, served, itemsSold, waste: prep - itemsSold, revenue };
}


// ---------------------------------------------------------------- 公開上線準備
// 隱私/條款在 client 內建；這裡管擁有者可維護的支援聯絡與上線清單，
// 以及玩家資料權利（匯出/刪除/改密碼）與久未遊玩訪客清理。
const GUEST_RETENTION_MS = 90 * 24 * 60 * 60_000;

async function getConfigMap(ctx: Ctx): Promise<Map<string, string>> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.appConfig);
  return new Map(rows.map((r) => [r.key, r.value]));
}

async function setConfigEntries(ctx: Ctx, entries: [string, string][]): Promise<void> {
  const db = ctx.db<typeof schema>();
  for (const [key, value] of entries) {
    await db.insert(schema.appConfig).values({ key, value })
      .onConflictDoUpdate({ target: schema.appConfig.key, set: { value } });
  }
}

async function cleanupStaleGuestAccounts(ctx: Ctx): Promise<number> {
  const db = ctx.db<typeof schema>();
  const cutoff = Date.now() - GUEST_RETENTION_MS;
  const rows = await db.select({
    id: schema.accounts.id,
    username: schema.accounts.username,
    updatedAt: schema.accounts.updatedAt,
  }).from(schema.accounts);
  const staleIds = rows
    .filter((r) => isGuestUsername(r.username) && r.updatedAt.getTime() < cutoff)
    .map((r) => r.id);
  if (staleIds.length === 0) return 0;
  await db.delete(schema.challengeEntries)
    .where(inArray(schema.challengeEntries.accountId, staleIds));
  await db.delete(schema.accounts)
    .where(inArray(schema.accounts.id, staleIds));
  ctx.invalidateQueries();
  return staleIds.length;
}

function validSupportContact(value: string): boolean {
  if (!value) return true;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- actions

export const Actions = {
  authStatus: defineAction({
    description: "查詢是否已有帳號、以及是否有可認領的舊攤位進度。",
    request: z.object({}),
    response: z.object({
      accountCount: z.number(),
      legacyStallName: z.string().nullable(),
      legacyNights: z.number(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select({ id: schema.accounts.id }).from(schema.accounts);
      // The pre-account save belongs to the Space owner; only they may see
      // or claim it. Other visitors just create a fresh stall.
      const legacy = ctx.viewer?.isOwner ? await loadLegacyState(ctx) : null;
      return {
        accountCount: rows.length,
        legacyStallName: legacy ? legacy.stallName : null,
        legacyNights: legacy ? legacy.nightCount : 0,
      };
    },
  }),

  createAccount: defineAction({
    description: "建立玩家帳號，自訂攤位名稱，可認領舊攤位進度。",
    request: z.object({
      username: usernameField,
      password: z.string().min(8).max(32),
      stallName: stallNameField,
      claimLegacy: z.boolean().default(false),
    }),
    response: z.object({
      ok: z.boolean(), message: z.string(),
      accountId: z.string(), token: z.string(), username: z.string(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      // 帳號一律小寫保存：Bob / bob 是同一個帳號，不會出現大小寫雙胞胎
      const username = args.username.toLowerCase();
      if (username.startsWith(GUEST_PREFIX)) {
        return { ok: false, message: "這個帳號開頭是訪客專用的，換一個吧", accountId: "", token: "", username: "" };
      }
      const existing = await db.select({ username: schema.accounts.username }).from(schema.accounts);
      if (existing.some((r) => r.username.toLowerCase() === username)) {
        return { ok: false, message: "這個帳號已經有人用了，換一個吧", accountId: "", token: "", username: "" };
      }
      if (args.claimLegacy && !ctx.viewer?.isOwner) {
        return { ok: false, message: "舊攤位進度只能由攤位主人認領", accountId: "", token: "", username: "" };
      }
      let state = freshState();
      let claimed = false;
      let claimedJson: string | null = null;
      if (args.claimLegacy) {
        const legacy = await loadLegacyState(ctx);
        if (legacy) {
          // 先刪舊存檔再建帳號：兩個分頁同時認領時只有一個拿得到，
          // 建帳號失敗會把舊存檔放回去，不會遺失也不會複製兩份。
          const deleted = await db.delete(schema.gameState)
            .where(eq(schema.gameState.id, 1))
            .returning({ stateJson: schema.gameState.stateJson });
          if (deleted.length > 0) {
            state = legacy;
            claimed = true;
            claimedJson = deleted[0]!.stateJson;
          }
        }
      }
      state.stallName = args.stallName;
      const accountId = randomHex(12);
      const salt = randomHex(8);
      try {
        await db.insert(schema.accounts).values({
          id: accountId,
          username,
          passwordHash: await hashPassword(args.password, salt),
          salt,
          stateJson: JSON.stringify(state),
        });
      } catch {
        if (claimedJson !== null) {
          await db.insert(schema.gameState)
            .values({ id: 1, stateJson: claimedJson })
            .onConflictDoNothing();
        }
        return { ok: false, message: "這個帳號已經有人用了，換一個吧", accountId: "", token: "", username: "" };
      }
      const token = await issueToken(ctx, accountId);
      ctx.invalidateQueries();
      return {
        ok: true,
        message: claimed ? "舊攤位進度已認領到這個帳號" : "帳號建立完成，開攤囉！",
        accountId, token, username,
      };
    },
  }),

  login: defineAction({
    description: "用帳號密碼登入，載入該帳號的攤位進度。",
    request: z.object({
      username: z.string().trim().min(1).max(16),
      password: z.string().min(1).max(32),
    }),
    response: z.object({
      ok: z.boolean(), message: z.string(),
      accountId: z.string(), token: z.string(), username: z.string(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.accounts);
      // 大小寫不分比對；舊資料若有大小寫雙胞胎帳號，逐一試密碼，
      // 不讓其中一個帳號永遠登不進去。
      const matches = rows.filter(
        (r) => r.username.toLowerCase() === args.username.toLowerCase());
      if (matches.length === 0) {
        return { ok: false, message: "帳號或密碼不正確", accountId: "", token: "", username: "" };
      }
      const unlocked = matches.filter((r) => r.lockedUntil <= Date.now());
      if (unlocked.length === 0) {
        return { ok: false, message: "登入失敗太多次，請 5 分鐘後再試", accountId: "", token: "", username: "" };
      }
      let account: AccountRow | null = null;
      for (const candidate of unlocked) {
        if (candidate.passwordHash === await hashPassword(args.password, candidate.salt)) {
          account = candidate;
          break;
        }
      }
      if (!account) {
        const first = unlocked[0]!;
        const failed = first.failedAttempts + 1;
        await db.update(schema.accounts)
          .set({
            failedAttempts: failed >= 5 ? 0 : failed,
            lockedUntil: failed >= 5 ? Date.now() + 5 * 60_000 : 0,
            updatedAt: new Date(),
          })
          .where(eq(schema.accounts.id, first.id));
        return { ok: false, message: "帳號或密碼不正確", accountId: "", token: "", username: "" };
      }
      if (account.failedAttempts > 0 || account.lockedUntil > 0) {
        await db.update(schema.accounts)
          .set({ failedAttempts: 0, lockedUntil: 0, updatedAt: new Date() })
          .where(eq(schema.accounts.id, account.id));
      }
      const token = await issueToken(ctx, account.id);
      return { ok: true, message: `歡迎回來，${account.username}！`, accountId: account.id, token, username: account.username };
    },
  }),

  guestPlay: defineAction({
    description: "訪客遊玩：免註冊直接開攤，進度存在這台裝置，可之後轉正式帳號。",
    request: z.object({
      stallName: stallNameField.default("訪客小攤"),
    }),
    response: z.object({
      ok: z.boolean(), message: z.string(),
      accountId: z.string(), token: z.string(), username: z.string(),
    }),
    async handler(ctx, args) {
      // 公開後訪客帳號會累積：新訪客進場時順手清掉 90 天沒玩的訪客存檔，
      // 正式帳號永遠不自動刪除。隱私說明有明示這個保留期限。
      await cleanupStaleGuestAccounts(ctx);
      const db = ctx.db<typeof schema>();
      const accountId = randomHex(12);
      const salt = randomHex(8);
      const state = freshState();
      state.stallName = args.stallName;
      // A guest account is a real save with an unguessable username and a
      // random password nobody knows; the device-held token is the only
      // way in until the player converts it to a formal account.
      await db.insert(schema.accounts).values({
        id: accountId,
        username: `${GUEST_PREFIX}${randomHex(6)}`,
        passwordHash: await hashPassword(randomHex(16), salt),
        salt,
        stateJson: JSON.stringify(state),
      });
      const token = await issueToken(ctx, accountId);
      ctx.invalidateQueries();
      return {
        ok: true, message: "訪客開攤！進度會存在這台裝置",
        accountId, token, username: "訪客",
      };
    },
  }),

  convertGuest: defineAction({
    description: "把訪客進度轉成正式帳號：設定帳號密碼，之後可跨裝置登入。",
    request: z.object({
      ...authFields,
      username: usernameField,
      password: z.string().min(8).max(32),
    }),
    response: z.object({ ok: z.boolean(), message: z.string(), username: z.string() }),
    async handler(ctx, args) {
      const { account } = await loadAccount(ctx, args);
      if (!isGuestUsername(account.username)) {
        return { ok: false, message: "這個已經是正式帳號了", username: account.username };
      }
      const username = args.username.toLowerCase();
      if (username.startsWith(GUEST_PREFIX)) {
        return { ok: false, message: "這個帳號開頭是訪客專用的，換一個吧", username: "" };
      }
      const db = ctx.db<typeof schema>();
      const existing = await db.select({ username: schema.accounts.username }).from(schema.accounts);
      if (existing.some((r) => r.username.toLowerCase() === username)) {
        return { ok: false, message: "這個帳號已經有人用了，換一個吧", username: "" };
      }
      const salt = randomHex(8);
      try {
        await db.update(schema.accounts)
        .set({
          username,
          passwordHash: await hashPassword(args.password, salt),
          salt,
          failedAttempts: 0,
          lockedUntil: 0,
          updatedAt: new Date(),
        })
        .where(eq(schema.accounts.id, account.id));
      } catch {
        return { ok: false, message: "這個帳號已經有人用了，換一個吧", username: "" };
      }
      ctx.invalidateQueries();
      return { ok: true, message: "轉成正式帳號了，進度完整保留！", username };
    },
  }),

  logout: defineAction({
    description: "登出目前帳號。",
    request: z.object({ ...authFields }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const { account } = await loadAccount(ctx, args);
      const db = ctx.db<typeof schema>();
      await db.update(schema.accounts)
        .set({ tokenHash: null, updatedAt: new Date() })
        .where(eq(schema.accounts.id, account.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getState: defineAction({
    description: "載入遊戲進度，並結算離線收益與每日登入獎勵。",
    request: z.object({ ...authFields, today: todayArg }),
    response: z.object({
      username: z.string(),
      isGuest: z.boolean(),
      recordsReset: z.boolean(),
      state: stateSchema,
      catalog: catalogSchema,
      tonight: tonightSchema,
      dailyTasks: z.array(z.object({ id: z.string(), title: z.string(), reward: z.number(), done: z.boolean() })),
      offlineEarned: z.number(),
      dailyBonus: z.number(),
      rescueMoney: z.number(),
      season: z.object({
        key: z.string(), profit: z.number(), nights: z.number(),
        claimed: z.array(z.number()),
        tiers: z.array(z.object({
          profit: z.number(), rewardMoney: z.number(), rewardRep: z.number(),
        })),
      }),
      retention: z.object({
        dailyNightCount: z.number(),
        dailyNightTiers: z.array(z.object({
          nights: z.number(), rewardMoney: z.number(), rewardRep: z.number(),
        })),
        weekly: z.object({
          key: z.string(), nights: z.number(), profit: z.number(),
          served: z.number(), claimed: z.array(z.string()),
          tasks: z.array(z.object({
            id: z.string(), title: z.string(), metric: z.string(),
            target: z.number(), rewardMoney: z.number(), rewardRep: z.number(),
          })),
        }),
        checkin: z.object({
          streak: z.number(), claimed: z.array(z.number()),
          tiers: z.array(z.object({
            days: z.number(), rewardMoney: z.number(), rewardRep: z.number(),
          })),
        }),
        seasonNights: z.object({
          nights: z.number(), claimed: z.array(z.number()),
          tiers: z.array(z.object({
            nights: z.number(), rewardMoney: z.number(), rewardRep: z.number(),
          })),
        }),
        challengeStreak: z.number(),
      }),
    }),
    async handler(ctx, args) {
      const today = validToday(args.today);
      const { account, state: loaded } = await loadAccount(ctx, args);
      const now = Date.now();
      let dirty = false;
      let state = loaded;

      // 舊版員工轉抽卡名冊 + 補齊分工
      if (ensureStaff(state)) dirty = true;
      if (rollSeason(state, today)) dirty = true;
      if (rollWeekly(state, today)) dirty = true;

      // Offline earnings: the stall keeps selling a little while you're away.
      let offlineEarned = 0;
      const elapsedHours = (now - state.lastSeenAt) / 3_600_000;
      if (state.nightCount > 0 && elapsedHours > 0.5 && dutyStaff(state).length > 0) {
        const perHour = 18 + state.stallLevel * 22 + Math.round(state.reputation * 0.6)
          + Math.max(0, dutyStaff(state).length - 1) * 30;
        offlineEarned = Math.round(Math.min(elapsedHours, 16) * perHour);
        state.money += offlineEarned;
        dirty = true;
      }
      state.lastSeenAt = now;

      // Daily login bonus + streak.
      let dailyBonus = 0;
      if (state.lastDailyDate !== today) {
        const consecutive = state.lastDailyDate === yesterdayOf(today);
        state.streak = consecutive ? state.streak + 1 : 1;
        if (!consecutive) state.checkinClaimed = []; // 斷簽：連續登入月曆重來
        state.lastDailyDate = today;
        dailyBonus = Math.min(150 + (state.streak - 1) * 50, 500);
        state.money += dailyBonus;
        dirty = true;
      }
      // 周轉金防呆：錢虧到連最低備料都買不起時，補到 200 元讓攤位
      // 能繼續營業，不會卡死在沒錢開攤（補貼上限就是 200 元餘額，
      // 拿去抽卡/買佈置都不夠，刷不出錢）。
      let rescueMoney = 0;
      if (state.nightCount > 0 && state.money < 200) {
        rescueMoney = 200 - state.money;
        state.money = 200;
        dirty = true;
      }
      if (dirty && !await saveState(ctx, account, state)) {
        // 另一分頁剛寫入（例如已領每日獎勵）：改用最新存檔回應，
        // 不重複發獎勵、也不報錯卡住載入。
        const fresh = await loadAccount(ctx, args);
        state = fresh.state;
        ensureStaff(state);
        offlineEarned = 0;
        dailyBonus = 0;
        rescueMoney = 0;
      }

      const event = eventForNight(state, state.nightCount);
      const tasks = tasksForDate(today);
      const isGuest = isGuestUsername(account.username);
      return {
        username: isGuest ? "訪客" : account.username,
        isGuest,
        recordsReset: false,
        state,
        catalog: {
          menu: MENU_ALL.map((m) => ({ ...m })), staffCards: STAFF_CARDS, ownerCard: OWNER_CARD,
          gacha: { ...GACHA }, decor: [...DECOR],
          frontThemes: FRONT_THEMES.map((t) => ({ ...t })),
          stallLevels: [...STALL_LEVELS], milestones: [...MILESTONES],
          bonds: STAFF_BONDS.map((b) => ({
            id: b.id, name: b.name, members: [...b.members], desc: b.desc,
          })),
          counties: COUNTIES.map((c) => ({
            ...c, ...countyMod(c),
            reqs: GRADE_REQS[c.tier] as Record<string, GradeReq>,
          })),
          guestCounty: { ...GUEST_COUNTY },
        },
        tonight: {
          eventId: event.id,
          title: event.title,
          desc: (() => {
            const unlock = unlocks(state);
            if (unlock.tutorial) return event.desc;
            const team = teamEffects(state, !unlock.staff);
            const cap = Math.max(1, Math.round(team.capacity * 1.05) + team.bondCapacityAdd);
            const decorDemand = DECOR.filter((d) => state.decor.includes(d.id))
              .reduce((a, d) => a + d.demand, 0) + themeDemand(state);
            let base = (14 + state.menu.length * 1.5 + decorDemand
              + state.reputation * 0.2 + (state.stallLevel - 1) * 6) * team.demandMult;
            base *= event.demandMult;
            base *= countyMod(countyOf(state.countyId)).crowd;
            const theme = themeForNight(state.nightCount);
            if (theme) base *= theme.demandMult;
            if (base > cap * 1.3) {
              return `${event.desc} ⚠ 今晚人潮預估約 ${Math.round(base)} 位、產能約 ${cap} 位，排隊會爆——多備料、專注速度或排滿員工應對。`;
            }
            return event.id === "rain"
              ? `${event.desc} 雨天備料建議抓預估下限，賣不完浪費要付處理費。`
              : event.desc;
          })(),
          demandHint: demandHint(event.demandMult
            * (themeForNight(state.nightCount)?.demandMult ?? 1)),
          forecast: (() => {
            // 與 playNight 同一套人潮公式（不含事件卡選擇/定價，
            // 隨機浮動 0.88–1.12 給區間）：玩家不用猜備多少。
            const unlock = unlocks(state);
            if (unlock.tutorial) {
              return { demandLow: 16, demandHigh: 16, capacity: 16, suggestedPrep: 24, prepCap: prepCapForLevel(state.stallLevel), rentEstimate: Math.round(rentFor(state.nightCount, state.stallLevel).rent * countyMod(countyOf(state.countyId)).rent) };
            }
            const team = teamEffects(state, !unlock.staff);
            const decorDemand = DECOR.filter((d) => state.decor.includes(d.id))
              .reduce((a, d) => a + d.demand, 0) + themeDemand(state);
            let base = (14 + state.menu.length * 1.5 + decorDemand
              + state.reputation * 0.2 + (state.stallLevel - 1) * 6) * team.demandMult;
            base *= event.demandMult;
            base *= countyMod(countyOf(state.countyId)).crowd;
            const theme = themeForNight(state.nightCount);
            if (theme) base *= theme.demandMult;
            base *= team.bondDemandMult;
            const collected = Object.values(state.guestCards).filter((n) => n > 0).length;
            base *= collected >= 51 ? 1.06 : collected >= 35 ? 1.04 : collected >= 20 ? 1.02 : 1;
            base *= 1 + Math.min(6, Math.max(0, state.profitStreak - 1)) / 100;
            const capacity = Math.max(0, Math.round(team.capacity * 1.05)
              + team.bondCapacityAdd);
            const queueCap = Math.round(capacity * 1.35);
            const demandLow = Math.max(1, Math.min(queueCap || 999, Math.round(base * 0.88)));
            const demandHigh = Math.max(demandLow, Math.min(queueCap || 999, Math.round(base * 1.12)));
            const servable = Math.min(Math.round(base * 1.05), capacity || Math.round(base));
            return {
              demandLow, demandHigh, capacity,
              // 每位客人實際約 1.85 份，舊係數 1.75 讓照建議備料的人
              // 天天售完撲空被扣口碑（100 晚實測浪費近乎 0、走掉 37 位/晚）。
              suggestedPrep: Math.max(10, Math.min(prepCapForLevel(state.stallLevel), Math.round(servable * 1.95))),
              prepCap: prepCapForLevel(state.stallLevel),
              rentEstimate: Math.round(rentFor(state.nightCount, state.stallLevel).rent * countyMod(countyOf(state.countyId)).rent),
            };
          })(),
          theme: (() => {
            const t = themeForNight(state.nightCount);
            return t ? { name: t.name, desc: t.desc, tip: t.tip } : null;
          })(),
          market: marketForNight(state, state.nightCount),
          dilemma: {
            prompt: event.dilemma.prompt,
            options: event.dilemma.options.map((o) => ({
              label: o.label, hint: o.hint, money: o.money, rep: o.rep,
              demandMult: o.demandMult, speedMult: o.speedMult,
              prepDelta: o.prepDelta,
            })),
          },
        },
        dailyTasks: tasks.map((t) => ({
          ...t,
          done: state.dailyTaskDate === today && state.dailyTasksClaimed.includes(t.id),
        })),
        offlineEarned,
        dailyBonus,
        rescueMoney,
        season: {
          key: state.seasonKey, profit: state.seasonProfit,
          nights: state.seasonNights, claimed: [...state.seasonClaimed],
          tiers: SEASON_TIERS.map((t) => ({ ...t })),
        },
        retention: {
          dailyNightCount: state.dailyNightDate === today ? state.dailyNightCount : 0,
          dailyNightTiers: DAILY_NIGHT_TIERS.map((t) => ({ ...t })),
          weekly: {
            key: state.weeklyKey, nights: state.weeklyNights,
            profit: state.weeklyProfit, served: state.weeklyServed,
            claimed: [...state.weeklyClaimed],
            tasks: WEEKLY_TASKS.map((t) => ({ ...t })),
          },
          checkin: {
            streak: state.streak, claimed: [...state.checkinClaimed],
            tiers: CHECKIN_TIERS.map((t) => ({ ...t })),
          },
          seasonNights: {
            nights: state.seasonNights, claimed: [...state.seasonNightClaimed],
            tiers: SEASON_NIGHT_TIERS.map((t) => ({ ...t })),
          },
          challengeStreak: state.challengeStreak,
        },
      };
    },
  }),

  playNight: defineAction({
    description: "依玩家的逐品項備料、逐品項定價調整百分比、專注與事件選擇，結算一晚營業。",
    request: z.object({
      ...authFields,
      today: todayArg,
      prepPortions: z.number().int().min(10).max(290),
      // 逐品項備料份數（有送就以此為準，總和 = 今晚備料；沒送用 prepPortions）
      prepByDish: z.array(z.object({
        id: z.string().min(1).max(40),
        qty: z.number().int().min(0).max(60),
      })).max(24).default([]),
      // 逐品項定價：每道菜各自在原價上加減 %（沒送的品項視為原價）
      pricePcts: z.array(z.object({
        id: z.string().min(1).max(40),
        pct: z.number().int().min(-30).max(40),
      })).max(24),
      focus: z.enum(["quality", "speed", "balanced"]),
      eventChoice: z.union([z.literal(0), z.literal(1), z.literal(2)]),
      // 防重複結算：client 開攤時記下的今晚夜數。同一晚被兩個分頁
      // 或網路重送結算第二次時直接擋下，不會默默多結算一晚。
      expectedNight: z.number().int().min(1).max(100_001).optional(),
    }),
    response: z.object({ settlement: settlementSchema }),
    async handler(ctx, args) {
      const today = validToday(args.today);
      const { account, state } = await loadAccount(ctx, args);
      if (args.expectedNight !== undefined
        && args.expectedNight !== state.nightCount + 1) {
        throw new Error("今晚已經結算過了，請重新整理看最新進度");
      }
      const unlock = unlocks(state);
      const event = eventForNight(state, state.nightCount);
      // 教學夜不跳事件卡：效果中性，只專心備料開攤賣完 20 份。
      const option = unlock.tutorial
        ? { ...event.dilemma.options[0]!, demandMult: 1, speedMult: 1, rep: 0, money: 0, prepDelta: 0, label: "教學夜" }
        : event.dilemma.options[args.eventChoice];
      // 定價與專注第 4 晚才解鎖，之前一律原價 + 均衡。
      const focus = unlock.pricing ? args.focus : "balanced" as const;

      const ownedMenu = MENU_ALL.filter((m) => state.menu.includes(m.id));
      const avgPrice = ownedMenu.reduce((a, m) => a + m.price, 0) / Math.max(ownedMenu.length, 1);
      const avgCost = ownedMenu.reduce((a, m) => a + m.cost, 0) / Math.max(ownedMenu.length, 1);
      const decorDemand = DECOR.filter((d) => state.decor.includes(d.id))
        .reduce((a, d) => a + d.demand, 0) + themeDemand(state);
      ensureStaff(state);
      const team = teamEffects(state, !unlock.staff);
      if (team.duty.length === 0) {
        throw new Error("今晚沒人上崗，攤位開不了。先到員工頁指派至少一位上崗（老闆休息也可以）");
      }
      const wages = team.wages;
      // 食材行情（今晚成本浮動）
      const market = marketForNight(state, state.nightCount);
      // 逐品項備料：玩家自訂每道菜備幾份（例如珍珠奶茶 20 份），
      // 左側存量欄就從這個數字開始，客人點一份就扣一份。
      // 沒送逐品項時（舊版 client）才用總份數依熱門程度分配。
      // 重複送同一品項只取第一筆，未擁有的品項直接忽略。
      const prepStock = new Map<string, number>();
      if (args.prepByDish.length > 0) {
        for (const m of ownedMenu) {
          prepStock.set(m.id, args.prepByDish.find((x) => x.id === m.id)?.qty ?? 0);
        }
      } else {
        const weights = ownedMenu.map((m) => Math.max(2, 14 - m.price / 9) * m.pop);
        const wSum = weights.reduce((a, b) => a + b, 0);
        let assigned = 0;
        ownedMenu.forEach((m, i) => {
          const qty = Math.floor((args.prepPortions * (weights[i] ?? 1)) / wSum);
          prepStock.set(m.id, qty);
          assigned += qty;
        });
        for (let i = 0; assigned < args.prepPortions && ownedMenu.length > 0; i++) {
          const m = ownedMenu[i % ownedMenu.length]!;
          prepStock.set(m.id, (prepStock.get(m.id) ?? 0) + 1);
          assigned += 1;
        }
      }
      const prepByDishList = ownedMenu.map((m) => ({ id: m.id, qty: prepStock.get(m.id) ?? 0 }));
      const prepPlanned = prepByDishList.reduce((a, r) => a + r.qty, 0);
      const prepCap = prepCapForLevel(state.stallLevel);
      if (prepPlanned < 10 || prepPlanned > prepCap) {
        throw new Error(`備料總份數要在 10–${prepCap} 份之間（上限隨攤位等級放大）`);
      }
      // 備料透支防呆：可以賒帳 1,000 元周轉，但不能備到遠超資金的量
      // 把自己一次虧到爬不起來（介面會先擋並提示，這裡是最後防線）。
      const ingredientCost = Math.round(prepByDishList.reduce(
        (a, r) => a + r.qty * (ownedMenu.find((m) => m.id === r.id)?.cost ?? avgCost)
          * (1 + marketCostPct(market, r.id) / 100), 0));
      if (ingredientCost > state.money + 1000) {
        throw new Error(
          `備料成本約 ${ingredientCost} 元，超過目前資金加賒帳額度（${state.money + 1000} 元），請減少備料`);
      }
      // 事件卡備料增減：緊急補貨把份數依現有備料比例加進各品項，
      // 耗庫存（招待/買一送一/清倉）依比例扣掉、扣到 0 為止。
      // 食材錢已在 option.money 結算，這裡只動今晚能賣的份數。
      if (option.prepDelta !== 0 && ownedMenu.length > 0) {
        let left = Math.abs(option.prepDelta);
        const stocked = ownedMenu.filter((m) => (prepStock.get(m.id) ?? 0) > 0);
        const targets = stocked.length > 0 ? stocked : ownedMenu;
        let guard = 0;
        while (left > 0 && guard < 500) {
          guard += 1;
          let moved = false;
          for (const m of targets) {
            if (left <= 0) break;
            const cur = prepStock.get(m.id) ?? 0;
            if (option.prepDelta > 0) {
              prepStock.set(m.id, cur + 1); left -= 1; moved = true;
            } else if (cur > 0) {
              prepStock.set(m.id, cur - 1); left -= 1; moved = true;
            }
          }
          if (!moved) break;
        }
        for (const row of prepByDishList) row.qty = prepStock.get(row.id) ?? 0;
      }
      const prep = prepByDishList.reduce((a, r) => a + r.qty, 0);

      // 熟客判定用今晚開始前的接待次數（接待 5 次以上 = 熟客）
      const priorCardCounts = { ...state.guestCards };

      // Demand — arriving customers. Each one carries their own basket
      // (1–3 items, shaped by who they are), so no two orders look alike
      // and the scene can show exactly what each person bought.
      // 員工魅力（帥/甜）直接拉買氣：點餐/給餐的人最有效。
      let demand = (14 + state.menu.length * 1.5 + decorDemand
        + state.reputation * 0.2 + (state.stallLevel - 1) * 6) * team.demandMult;
      const county = countyOf(state.countyId);
      const cMod = countyMod(county);
      demand *= event.demandMult * option.demandMult;
      demand *= cMod.crowd; // 縣市人潮：大夜市人多、小夜市人少
      const theme = themeForNight(state.nightCount);
      if (theme) demand *= theme.demandMult;
      // 逐品項定價：每道菜各自加減 %；整體人流看平均調整幅度
      // （降價招客、漲價客少，彈性約 -1.35）。
      const pctOf = (id: string) => unlock.pricing
        ? args.pricePcts.find((x) => x.id === id)?.pct ?? 0
        : 0;
      const avgPricePct = ownedMenu.length > 0
        ? ownedMenu.reduce((a, m) => a + pctOf(m.id), 0) / ownedMenu.length
        : 0;
      // 價格容忍度：生活水準高地區彈性較寬（漲價掉客較少）
      demand *= Math.pow(1 + avgPricePct / 100, -1.6 / cMod.priceTol);
      if (focus === "quality") demand *= 0.98;
      // 羈絆買氣 + 連續獲利氣勢（連勝 2 晚起，每晚 +1%，上限 +6%）
      demand *= team.bondDemandMult;
      // 收藏加成：集卡不只是好看，熟客口碑帶來人潮。
      const collectedCount = Object.values(state.guestCards).filter((n) => n > 0).length;
      const collectionMult = collectedCount >= 51 ? 1.06
        : collectedCount >= 35 ? 1.04 : collectedCount >= 20 ? 1.02 : 1;
      demand *= collectionMult;
      const momentumPct = Math.min(6, Math.max(0, state.profitStreak - 1));
      demand *= 1 + momentumPct / 100;
      demand *= 0.88 + Math.random() * 0.24;
      // 教學夜客人少一點（16 位），但足夠買完目標的 20 份。
      const demandRounded = unlock.tutorial ? 16 : Math.max(1, Math.round(demand));

      // Capacity (customers the team can get through) & prep (portions).
      // 製作崗位的速度總和是產能主因，點餐/給餐的服務值輔助消化隊伍。
      let capacity = team.capacity;
      // 專注取捨：速度衝量、品質求好、均衡兼顧。
      if (focus === "speed") capacity = Math.round(capacity * 1.25);
      if (focus === "quality") capacity = Math.round(capacity * 0.88);
      if (focus === "balanced") capacity = Math.round(capacity * 1.05);
      // The chosen event card's 出餐速度 effect scales how many
      // customers the team can get through tonight.
      capacity = Math.max(5, Math.round(capacity * option.speedMult) + team.bondCapacityAdd);
      // 老闆體力歸零硬撐：產能再打八折，客人流失看得見（不罰錢，罰速度）
      const ownerZeroDuty = team.duty.some((d) => d.id === "owner")
        && staminaOf(state, "owner") <= 0;
      if (ownerZeroDuty) capacity = Math.max(5, Math.round(capacity * 0.8));
      // 前期尖峰上限：第 2–3 晚事件人潮不超過產能 1.7 倍，
      // 員工還沒解鎖前不被廟會直接淹沒；之後照常考驗排班。
      // 排隊上限：隊伍超過產能 1.35 倍，路人看到長龍根本不會加入，
      // 不算「走掉」扣口碑。沒有這條，佈置/菜單/魅力把人潮堆到產能
      // 1.4 倍以上時口碑必然崩盤、升級門檻永遠到不了（100 晚實測）。
      const queueCap = Math.round(capacity * 1.35);
      const demandCapped = state.nightCount >= 1 && state.nightCount < 3
        ? Math.min(demandRounded, Math.round(capacity * 1.7), queueCap)
        : Math.min(demandRounded, queueCap);

      const ARCHETYPES = [
        { id: "student", label: "學生", weight: 18, big: 0.25 },
        { id: "office", label: "上班族", weight: 16, big: 0.4 },
        { id: "tourist", label: "觀光客", weight: 13, big: 0.75 },
        { id: "couple", label: "情侶組", weight: 11, big: 0.8 },
        { id: "family", label: "親子", weight: 10, big: 0.85 },
        { id: "elder", label: "長輩", weight: 7, big: 0.2 },
        { id: "foodie", label: "美食客", weight: 7, big: 0.65 },
        { id: "sport", label: "運動客", weight: 7, big: 0.85 },
        { id: "nightshift", label: "夜班族", weight: 6, big: 0.45 },
        { id: "trendy", label: "潮流客", weight: 6, big: 0.6 },
        { id: "bluecollar", label: "藍領客", weight: 6, big: 0.8 },
        { id: "health", label: "養生客", weight: 5, big: 0.35 },
        { id: "delivery", label: "外送員", weight: 4, big: 0.3 },
      ] as const;
      const DRINKS = new Set(MENU_ALL.filter((m) => ["winter-melon", "bubble-tea", "mango-ice"].includes(m.id) || m.icon === "drink" || m.icon === "ice").map((m) => m.id));
      const ADD_ONS: { label: string; price: number; chance: number }[] = [
        { label: "加辣", price: 0, chance: 0.3 },
        { label: "九層塔多一點", price: 0, chance: 0.22 },
        { label: "少冰", price: 0, chance: 0.18 },
        { label: "加蒜", price: 0, chance: 0.15 },
        { label: "大份", price: 20, chance: 0.16 },
        { label: "加蛋", price: 15, chance: 0.12 },
      ];
      // 有傳 stock 時只挑還有存量的品項（點餐逐份扣庫存的依據）；
      // 全部賣完回傳 null。沒傳 stock（不會被接待的客人）照菜單挑。
      const pickWeightedDish = (
        excludeDrink: boolean | null,
        stock?: Map<string, number>,
      ) => {
        let pool = ownedMenu.filter((m) =>
          excludeDrink === null ? true : DRINKS.has(m.id) !== excludeDrink);
        if (stock) pool = pool.filter((m) => (stock.get(m.id) ?? 0) > 0);
        const use = pool.length > 0 ? pool
          : stock ? ownedMenu.filter((m) => (stock.get(m.id) ?? 0) > 0)
          : ownedMenu;
        if (use.length === 0) return null;
        const weights = use.map((m) => Math.max(2, 14 - (m.price * (1 + pctOf(m.id) / 100)) / 9) * m.pop);
        let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
        for (let i = 0; i < use.length; i++) {
          roll -= weights[i] ?? 0;
          if (roll <= 0) return use[i]!;
        }
        return use[use.length - 1]!;
      };
      // 依到場順序保留庫存：前 capacity 位客人（會被接待的人）的籃子
      // 逐份從逐品項備料裡扣，賣完的品項不會再被點到；之後的客人
      // 只是排隊看熱鬧，籃子照菜單產生（最後多半走人）。
      const remainingStock = new Map(prepStock);
      let reservedCustomers = 0;
      const orderPlan = Array.from({ length: demandCapped }, () => {
        const weightOf = (t: (typeof ARCHETYPES)[number]) =>
          t.weight * (theme && t.id === theme.archetype ? theme.archetypeBoost : 1);
        let roll = Math.random() * ARCHETYPES.reduce((a, t) => a + weightOf(t), 0);
        let archetype: (typeof ARCHETYPES)[number] = ARCHETYPES[0];
        for (const t of ARCHETYPES) { roll -= weightOf(t); if (roll <= 0) { archetype = t; break; } }
        // Persona: rushed customers walk fast, order more, demand more
        // add-ons, and review in extremes. Office workers and students
        // rush most; elders almost never do.
        const rushChance = archetype.id === "delivery" ? 0.45
          : archetype.id === "office" ? 0.38
          : archetype.id === "nightshift" ? 0.3
          : archetype.id === "student" ? 0.26
          : archetype.id === "sport" ? 0.2
          : archetype.id === "foodie" ? 0.2
          : archetype.id === "bluecollar" ? 0.18
          : archetype.id === "trendy" ? 0.14
          : archetype.id === "family" ? 0.1
          : archetype.id === "health" ? 0.05
          : archetype.id === "elder" ? 0.03 : 0.16;
        const personaRoll = Math.random();
        const persona = personaRoll < rushChance ? "rushed"
          : personaRoll < rushChance + (archetype.id === "foodie" ? 0.3
              : archetype.id === "health" ? 0.22
              : archetype.id === "trendy" ? 0.18 : 0.12) ? "picky"
          : personaRoll > 0.86 ? "chill" : "normal";
        const demanding = persona === "rushed" || persona === "picky";
        const sizeRoll = Math.random();
        const size = sizeRoll < 0.52 - archetype.big * 0.28 - (demanding ? 0.14 : 0) ? 1
          : sizeRoll < 0.9 - archetype.big * 0.08 ? 2 : 3;
        const canReserve = reservedCustomers < capacity
          && [...remainingStock.values()].some((v) => v > 0);
        const items: string[] = [];
        for (let i = 0; i < size; i++) {
          // Pair food with a drink when the menu allows it.
          const wantDrink = i > 0 && ownedMenu.some((m) => DRINKS.has(m.id))
            && !items.some((id) => DRINKS.has(id)) && Math.random() < 0.55;
          const dish = pickWeightedDish(
            i === 0 ? null : !wantDrink,
            canReserve ? remainingStock : undefined,
          );
          if (!dish) break; // 備料全賣完了，這位客人點不到東西
          items.push(dish.id);
          if (canReserve) remainingStock.set(dish.id, (remainingStock.get(dish.id) ?? 0) - 1);
        }
        if (canReserve && items.length > 0) reservedCustomers += 1;
        const addOns = ADD_ONS
          .filter((a) => Math.random() < a.chance * (demanding ? 1.15 : persona === "chill" ? 0.35 : 0.55))
          .slice(0, demanding ? 3 : 2).map((a) => a.label);
        return {
          items, addOns, archetype: archetype.id as string, persona,
          cardId: pickGuestCard(archetype.id, state.countyId),
        };
      });

      // Couples queue as a pair: make sure some show up every busy night.
      const wantCouples = demandCapped >= 10 ? 2 : demandCapped >= 6 ? 1 : 0;
      let coupleCount = orderPlan.filter((pl) => pl.archetype === "couple").length;
      for (const plan of orderPlan) {
        if (coupleCount >= wantCouples) break;
        if (plan.archetype === "couple" || plan.archetype === "elder") continue;
        plan.archetype = "couple";
        if (plan.items.length < 2) {
          const extra = pickWeightedDish(false, remainingStock);
          if (extra) {
            plan.items.push(extra.id);
            remainingStock.set(extra.id, (remainingStock.get(extra.id) ?? 0) - 1);
          }
        }
        coupleCount += 1;
      }

      // 神秘客（暗金卡）：極少數夜晚悄悄出現，口碑越高越容易被吸引。
      // 出現在會被接待的客人裡，挑剔、評價毫不留情，但接待成功口碑 +2。
      const mysteryChance = state.reputation >= 50 ? 0.05
        : state.reputation >= 25 ? 0.035 : 0.02;
      if (unlock.night5 && demandCapped >= 8 && Math.random() < mysteryChance) {
        const idx = Math.floor(
          Math.random() * Math.min(demandCapped, Math.max(1, capacity)));
        const plan = orderPlan[idx];
        if (plan && plan.items.length > 0) {
          plan.archetype = "mystery";
          plan.persona = "picky";
          plan.cardId = "mystery";
        }
      }

      // Serve in arrival order until the team or the prep runs out.
      let served = 0;
      let itemsSold = 0;
      for (const plan of orderPlan) {
        if (served >= capacity) break;
        if (itemsSold + plan.items.length > prep) break;
        served += 1;
        itemsSold += plan.items.length;
      }
      const waste = prep - itemsSold;
      const soldOutEarly = served < demandCapped && served < capacity;

      // 體力結算：上崗依崗位與忙碌程度消耗（製作最累、獨自顧攤更累、
      // 排隊爆滿再加），休息的人回復。老闆與員工同一套。
      const workload = Math.max(0, Math.min(1.25, served / Math.max(1, capacity)));
      // 前期體力平衡：第 1–2 晚消耗 ×0.7、第 3–7 晚 ×0.8，人少時
      // 不會兩晚就見底變稅金；第 8 晚起回正常消耗逼輪休排班。
      const drainScale = state.nightCount < 2 ? 0.7
        : state.nightCount < 7 ? 0.8 : 1;
      const staminaChanges: Settlement["staminaChanges"] = [];
      {
        const dutyRole = new Map(team.duty.map((d) => [d.id, d.role]));
        const memberIds = ["owner", ...state.staffRoster.map((r) => r.cardId)];
        for (const id of memberIds) {
          const before = staminaOf(state, id);
          const role = dutyRole.get(id);
          const after = role
            ? Math.max(0, before - Math.round((
                (role === "cook" ? 30 : 24)
                + 10 * workload
                + (demandCapped > capacity ? 4 : 0)
                + (team.duty.length === 1 ? 6 : 0)) * drainScale))
            : Math.min(100, before + STAMINA_REST_RECOVER);
          state.staffStamina[id] = after;
          staminaChanges.push({
            id, name: cardOf(id)?.name ?? id, role: role ?? "rest",
            before, after, delta: after - before,
          });
        }
      }

      // 客人收藏卡：被接待的客人收集該造型卡（神秘客 = 暗金卡）
      const mysteryServed = orderPlan.slice(0, served)
        .some((pl) => pl.cardId === "mystery");
      const newCards: string[] = [];
      for (const plan of orderPlan.slice(0, served)) {
        if (!plan.cardId) continue;
        if ((state.guestCards[plan.cardId] ?? 0) === 0 && !newCards.includes(plan.cardId)) {
          newCards.push(plan.cardId);
        }
        state.guestCards[plan.cardId] = (state.guestCards[plan.cardId] ?? 0) + 1;
      }

      // Money — revenue is the sum of the actual baskets sold.
      const seatBonus = state.decor.includes("seats") ? 1.06 : 1;
      const priceOf = (id: string) => ownedMenu.find((m) => m.id === id)?.price ?? avgPrice;
      const addOnPrice = (label: string) => ADD_ONS.find((a) => a.label === label)?.price ?? 0;
      let basketSubtotal = 0;
      let addOnSubtotal = 0;
      const breakdownMap = new Map<string, { dishId: string; name: string; qty: number; amount: number }>();
      const addOnMap = new Map<string, number>();
      const mixMap = new Map<string, number>();
      for (const plan of orderPlan.slice(0, served)) {
        const label = plan.archetype === "mystery" ? "神秘客"
          : ARCHETYPES.find((t) => t.id === plan.archetype)?.label ?? "客人";
        mixMap.set(label, (mixMap.get(label) ?? 0) + 1);
        for (const id of plan.items) {
          const adjusted = Math.round(priceOf(id) * (1 + pctOf(id) / 100));
          basketSubtotal += adjusted;
          const row = breakdownMap.get(id) ?? {
            dishId: id, name: ownedMenu.find((m) => m.id === id)?.name ?? id, qty: 0, amount: 0,
          };
          row.qty += 1;
          row.amount += adjusted;
          breakdownMap.set(id, row);
        }
        for (const label2 of plan.addOns) {
          addOnSubtotal += addOnPrice(label2);
          addOnMap.set(label2, (addOnMap.get(label2) ?? 0) + 1);
        }
      }
      const revenue = Math.round((basketSubtotal + addOnSubtotal) * seatBonus);
      const salesBreakdown = [...breakdownMap.values()].sort((a, b) => b.qty - a.qty);
      const addOnCounts = [...addOnMap.entries()]
        .map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
      const customerMix = [...mixMap.entries()]
        .map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
      // 熟客回訪：接待 5 次以上的客人今晚又來了，結帳時多給小費
      // （小費最多算 6 位，避免造型池小、次數累積快時小費失控）
      // 熟客上限（B 取捨）：熟客最多佔接待四成（漲價 15% 以上降到三成），
      // 其餘保底新客；超額熟客照常消費但不給小費/口碑加成。
      const regularRaw = orderPlan.slice(0, served)
        .filter((pl) => pl.cardId && (priorCardCounts[pl.cardId] ?? 0) >= 5).length;
      const regularCap = Math.max(1, Math.ceil(served * (avgPricePct >= 15 ? 0.3 : 0.4)));
      const regularVisits = Math.min(regularRaw, regularCap);
      const tipMoney = regularVisits > 0
        ? Math.round(Math.min(regularVisits, 6) * (8 + Math.random() * 12)) : 0;
      // 失敗壓力：租金累進（週漲 × Lv.4 起等級加成，見 rentFor），
      // 原地踏步會被成本追上，逼玩家擴建/調價/換策略。
      const rentBase = rentFor(state.nightCount, state.stallLevel);
      const rent = Math.round(rentBase.rent * cMod.rent); // 縣市租金
      const rentMult = rentBase.mult * cMod.rent;
      let otherCost = 0;
      // 品質專注用更好的食材，均衡次之；速度專注省下這筆。
      // 品質食材成本隨等級上升（名店的客人嘴更刁，Lv.6 每位 +7 元）
      if (focus === "quality") otherCost += Math.round(served * (4 + Math.max(0, state.stallLevel - 3)));
      if (focus === "balanced") otherCost += Math.round(served * 2);
      // 浪費超過 10 份要付處理費（每份 8 元），備料抓不準有實際代價。
      // 併入 otherCost 進利潤明細，結算數字與實際入帳永遠對得起來
      // （舊版在明細外另扣，利潤看起來比實際多）。
      const wasteFee = unlock.tutorial ? 0 : Math.max(0, waste - 10) * 8;
      otherCost += wasteFee;
      let optionMoney = option.money;
      // Inspection special case: quality focus passes with honors.
      let inspectionRep = 0;
      if (!unlock.tutorial && event.id === "inspection" && args.eventChoice === 0) {
        // 卡面口碑 +2 是基本盤：重品質再 +2（共 +4）、均衡維持 +2、
        // 衝速度被挑毛病 -3 並罰款（淨 -1）。
        if (focus === "quality") inspectionRep = 2;
        else if (focus === "balanced") inspectionRep = 0;
        else { optionMoney = -250; inspectionRep = -3; }
      }
      const profit = revenue + tipMoney - ingredientCost - rent - wages - otherCost + optionMoney;

      // ---- 顧客評價：速度、品質、價格符合客群，三項都好才有好評 ----
      // 品質由專注決定（品質>均衡>速度），忙不過來時品質被拖下水；
      // 速度看產能對需求的餘裕與事件卡；價格符合度看客群：
      // 學生/長輩希望便宜，上班族/觀光客不太在乎價格。
      const overload = Math.max(0, demandCapped / Math.max(1, capacity) - 1);
      const qualityBase = (focus === "quality" ? 0.92
        : focus === "balanced" ? 0.74 : 0.56)
        + (team.cookQuality - 62) / 320
        + team.bondQualityAdd
        - Math.min(0.18, overload * 0.22);
      const speedBase = Math.max(0.15, Math.min(1,
        0.55 + (capacity - demandCapped) / Math.max(10, capacity) * 0.7
        + (option.speedMult - 1) * 0.8
        + (focus === "speed" ? 0.14 : focus === "quality" ? -0.1 : 0.03)));
      const PRICE_IDEAL: Record<string, number> = {
        student: -12, elder: -10, bluecollar: -10, delivery: -8,
        family: -5, sport: -4, couple: 0, health: 0,
        nightshift: 2, trendy: 4, foodie: 6, office: 10, tourist: 12,
      };
      let ratingGood = 0, ratingOk = 0, ratingBad = 0;
      let sumSpeed = 0, sumQuality = 0, sumPrice = 0;
      for (const plan of orderPlan.slice(0, served)) {
        const ideal = (PRICE_IDEAL[plan.archetype] ?? 0)
          + (cMod.priceTol - 1) * 20; // 高生活水準地區理想價格上移
        const basketPct = plan.items.length > 0
          ? plan.items.reduce((a, id) => a + pctOf(id), 0) / plan.items.length
          : avgPricePct;
        const priceFit = Math.max(0, Math.min(1, 1 - Math.abs(basketPct - ideal) / 42));
        // 急性子最看速度、挑剔最看品質、學生最看價格。
        let wSpeed = 0.34, wQuality = 0.36, wPrice = 0.3;
        if (plan.persona === "rushed") { wSpeed = 0.55; wQuality = 0.25; wPrice = 0.2; }
        if (plan.persona === "picky") { wSpeed = 0.2; wQuality = 0.55; wPrice = 0.25; }
        if (plan.archetype === "student") { wPrice = 0.45; wSpeed = 0.27; wQuality = 0.28; }
        if (plan.archetype === "office") { wPrice = 0.14; wSpeed = 0.46; wQuality = 0.4; }
        const jitter = (Math.random() - 0.5) * 0.14;
        const score = speedBase * wSpeed + qualityBase * wQuality + priceFit * wPrice + jitter;
        sumSpeed += speedBase; sumQuality += qualityBase; sumPrice += priceFit;
        if (score >= 0.76) ratingGood += 1;
        else if (score < 0.46) ratingBad += 1;
        else ratingOk += 1;
      }
      const ratingSpeed = served > 0 ? Math.round(sumSpeed / served * 100) : 0;
      const ratingQuality = served > 0 ? Math.round(sumQuality / served * 100) : 0;
      const ratingPrice = served > 0 ? Math.round(sumPrice / served * 100) : 0;

      // Reputation 歸因三項：好評（評價分佈）/走掉（排不到、售完撲空）/
      // 漲價（平均定價上調），其餘（事件、浪費、羈絆…）歸「其他」。
      // 四項總和必須 = repDelta，結算三格直接對帳。
      let repGood = 0;
      let repWalkout = 0;
      let repPrice = 0;
      let repOther = option.rep + inspectionRep;
      if (served > 0) {
        repGood += Math.round(((ratingGood - ratingBad * 1.6) / served) * 7);
      }
      if (!unlock.tutorial && waste > prep * 0.3) repOther -= 1;
      if (!unlock.tutorial && soldOutEarly && demandCapped > served + 6) repWalkout -= 1;
      if (!unlock.tutorial && served >= capacity - 2 && demandCapped > capacity + 5) repWalkout -= 1;
      if (profit > 700) repOther += 1;
      // Rushed （急性子） customers review in extremes: served fast they
      // rave, kept waiting or turned away they savage you.
      const rushedServed = orderPlan.slice(0, served).filter((pl) => pl.persona === "rushed").length;
      const rushedLost = orderPlan.slice(served).filter((pl) => pl.persona === "rushed").length;
      const pickyServed = orderPlan.slice(0, served).filter((pl) => pl.persona === "picky").length;
      const fastService = focus === "speed" || option.speedMult >= 1.15 || demandCapped <= capacity + 3;
      if (rushedServed >= 2 && fastService) repGood += 2;
      else if (rushedServed >= 3 && !fastService) repGood -= 1;
      if (!unlock.tutorial && rushedLost >= 2) repWalkout -= 2;
      else if (!unlock.tutorial && rushedLost === 1) repWalkout -= 1;
      if (pickyServed >= 2 && focus === "quality") repGood += 1;
      // 爆量代價：等不到走掉的人越多口碑掉越多（每 8 人 -1，上限 -6），
      // 口碑又直接影響之後的人潮——爆量賺一晚、賠後面幾晚。
      if (!unlock.tutorial) {
        const walkoutCount = Math.max(0, demandCapped - served);
        repWalkout -= Math.min(6, Math.round(walkoutCount / 8));
        if (served > 0 && ratingBad >= served * 0.3) repGood -= 2;
      }
      if (mysteryServed) repOther += 2;
      // 熟客回訪拉口碑（算好評項）、羈絆默契歸其他
      if (regularVisits >= 2) repGood += 1;
      // 漲價取捨：口碑慢慢掉（平均 +5% 約 -1、+10% -2、+20% -4），
      // 長期漲價拿口碑換利潤；降價不直接加口碑（靠價格符合拉好評）。
      if (!unlock.tutorial && avgPricePct > 0) {
        repPrice -= Math.round(avgPricePct / (5 * cMod.priceTol));
      }
      repOther += team.bondRepAdd;
      // 走掉總扣分封頂 -6：人潮爆量、急性子走人、售完、產能滿是同一件事，
      // 四重疊加一晚 -10 會讓口碑崩到 1 且永遠爬不回升級門檻（100 晚實測）。
      repWalkout = Math.max(-6, repWalkout);
      // 口碑收益遞減（2026-12-30）：口碑越高，好評越難再往上推
      // （口碑 50 時好評分 ×0.75、85 時 ×0.58、100 時 ×0.5），
      // 品質專注＋降價不能十晚衝滿，維持口碑要持續顧走掉與定價。
      // 只縮放正的好評分，扣分不打折；歸因總和仍 = repDelta。
      if (!unlock.tutorial && repGood > 0) {
        repGood = Math.max(0, Math.round(repGood * (1 - state.reputation / 200)));
      }
      let repDelta = repGood + repWalkout + repPrice + repOther;
      // 教學夜只給正回饋：第一晚售完/配比猜錯不扣口碑，先讓新手成功。
      // 歸因同步收斂：走掉/漲價不顯示扣分，淨變化全記好評項。
      if (unlock.tutorial) {
        repDelta = Math.max(0, repDelta);
        repGood = repDelta;
        repWalkout = 0;
        repPrice = 0;
        repOther = 0;
      }

      // Daily tasks
      const tasks = tasksForDate(today);
      if (state.dailyTaskDate !== today) {
        state.dailyTaskDate = today;
        state.dailyTasksClaimed = [];
      }
      const checks: Record<string, boolean> = {
        "serve-18": served >= 18,
        "serve-28": served >= 28,
        "profit-400": profit >= 400,
        "quality": focus === "quality",
        "cheap": avgPricePct <= -10,
        "premium": avgPricePct >= 15,
        "low-waste": waste < 6,
        "rep-up": repDelta > 0,
        "sold-30": itemsSold >= 30,
        "regular-visit": regularVisits >= 1,
        "bond-active": team.bonds.length > 0,
      };
      const tasksDone: string[] = [];
      let taskBonus = 0;
      for (const t of tasks) {
        if (checks[t.id] && !state.dailyTasksClaimed.includes(t.id)) {
          tasksDone.push(t.title);
          taskBonus += t.reward;
          state.dailyTasksClaimed.push(t.id);
        }
      }

      // 每日 10 晚階梯：今天第幾晚，跨過階梯自動發獎（再玩一晚的理由）
      if (state.dailyNightDate !== today) {
        state.dailyNightDate = today;
        state.dailyNightCount = 0;
      }
      state.dailyNightCount += 1;
      let dailyNightBonus = 0;
      let dailyNightRep = 0;
      let dailyNightNote = "";
      for (const tier of DAILY_NIGHT_TIERS) {
        if (state.dailyNightCount === tier.nights) {
          dailyNightBonus += tier.rewardMoney;
          dailyNightRep += tier.rewardRep;
          dailyNightNote = tier.nights >= 10
            ? `今日滿 10 晚！每日目標達成，獎勵 +${tier.rewardMoney} 元、口碑 +${tier.rewardRep}。`
            : `今日已玩 ${tier.nights} 晚，階梯獎勵 +${tier.rewardMoney} 元${tier.rewardRep ? `、口碑 +${tier.rewardRep}` : ""}（玩滿 10 晚再領 500 元）。`;
        }
      }
      rollWeekly(state, today);
      state.weeklyNights += 1;
      state.weeklyProfit += profit;
      state.weeklyServed += served;

      // Notes & quote
      const notes: string[] = [];
      if (dailyNightNote) notes.push(dailyNightNote);
      if (soldOutEarly && demandCapped > served + 4) notes.push("太早賣完了！後來的客人看到售完牌失望離開，下次多備一點料。");
      if (waste > prep * 0.3) notes.push(`剩了 ${waste} 份沒賣掉，食材浪費有點多。`);
      if (demandCapped > capacity + 5) notes.push("排隊太長，有客人等到生氣走掉。僱幫手站站台、或專注出餐速度能改善。");
      if (profit > 900) notes.push("今晚賺翻了，錢包明顯變厚。");
      if (profit < 0) notes.push("今晚虧本了，檢討一下備料與定價吧。");
      if (rushedServed >= 2 && fastService) notes.push(`${rushedServed} 位急性子客人被你的速度收服，評價直接給滿分。`);
      if (rushedServed >= 3 && !fastService) notes.push("急性子客人雖然買到了，但等太久，評價給得很不客氣。");
      if (rushedLost >= 1) notes.push(`有 ${rushedLost} 位急性子客人等不了走人，回去寫了很兇的評價。`);
      if (option.speedMult >= 1.2) notes.push(`「${option.label}」讓出餐快了不少，隊伍消化得很順。`);
      if (served > 0 && ratingGood >= served * 0.55) notes.push(`好評 ${ratingGood} 位！速度、品質、價格今晚都對了客人的胃口。`);
      else if (served > 0 && ratingBad >= served * 0.3) {
        const worst = ratingSpeed <= ratingQuality && ratingSpeed <= ratingPrice ? "出餐太慢"
          : ratingQuality <= ratingPrice ? "品質沒跟上" : "價格不符合今晚的客群";
        notes.push(`差評 ${ratingBad} 位，主因是${worst}（速度 ${ratingSpeed}／品質 ${ratingQuality}／價格符合 ${ratingPrice}）。`);
      }
      else if (option.speedMult <= 0.9) notes.push(`「${option.label}」拖慢了出餐節奏，客人等得比較久。`);
      if (option.demandMult >= 1.15) notes.push(`「${option.label}」把人潮拉進來了，攤前明顯更熱鬧。`);
      if (team.frontCharm >= 150) notes.push("點餐與給餐的員工魅力爆棚，不少客人是衝著他們來的。");
      else if (team.frontCharm >= 85) notes.push("前台員工的笑容招來不少路過客人，買氣明顯變好。");
      if (team.cooks.length >= 2) notes.push(`${team.cooks.length} 位製作分工合作，出餐節奏明顯跟得上人潮。`);
      if (mysteryServed) notes.push("神秘客今晚悄悄來訪，在筆記本上打了分數——口碑 +2，暗金卡到手！");
      if (newCards.length > 0) {
        notes.push(unlock.night5
          ? `收集到新客人收藏卡：${newCards.map((id) => GUEST_CARD_NAME[id] ?? id).join("、")}（成長頁可看收藏）。`
          : `有新客人來訪，先幫你記下來了（第 5 晚解鎖收藏卡後可看）。`);
      }
      // 收藏規則明示（2027-01-02 使用者）：沒被服務到的新客人
      // 不算收藏，成功買到才收進收藏卡。
      const unservedNewCount = new Set(
        orderPlan.slice(served).map((pl) => pl.cardId)
          .filter((id) => id && (state.guestCards[id] ?? 0) === 0),
      ).size;
      if (unservedNewCount > 0) {
        notes.push(`有 ${unservedNewCount} 位新客人今晚沒買到，這次不算收藏——成功買到才會收進客人收藏卡。`);
      }
      if (regularVisits > 0) {
        notes.push(`${regularVisits} 位熟客今晚回訪，還多給了 ${tipMoney} 元小費——老客人就是最好的廣告。`);
      }
      if (team.bonds.length > 0) {
        notes.push(`員工羈絆「${team.bonds.map((b) => b.name).join("、")}」觸發：${team.bonds.map((b) => b.desc).join("；")}。`);
      }
      const forcedRest = staminaChanges.filter(
        (c) => c.role !== "rest" && c.after <= 0 && c.id !== "owner");
      if (forcedRest.length > 0) {
        notes.push(`${forcedRest.map((c) => c.name).join("、")}體力歸零，明晚強制休息不能上崗——休息一晚回復 ${STAMINA_REST_RECOVER}，或到員工頁買員工餐（${STAMINA_MEAL_COST} 元回復 ${STAMINA_MEAL_RECOVER}）立刻回崗。`);
      }
      const ownerEmpty = staminaChanges.some(
        (c) => c.id === "owner" && c.role !== "rest" && c.after <= 0);
      if (ownerEmpty) {
        notes.push(`老闆體力歸零，明晚硬撐效率只剩 35%——建議休息一晚或買員工餐回復。`);
      }
      const tired = staminaChanges.filter(
        (c) => c.role !== "rest" && c.after > 0 && c.after < 30);
      if (tired.length > 0) {
        notes.push(`${tired.map((c) => `${c.name}體力剩 ${c.after}`).join("、")}，已進疲勞警告區，效率明顯下降，考慮輪休或買員工餐。`);
      }
      const rested = staminaChanges.filter((c) => c.role === "rest" && c.delta > 0);
      if (rested.length > 0) {
        notes.push(`${rested.map((c) => c.name).join("、")}今晚休息，體力回復到 ${rested.map((c) => c.after).join("、")}。`);
      }
      if (momentumPct > 0) {
        notes.push(`連續獲利氣勢正旺（連勝 ${state.profitStreak} 晚），人潮 +${momentumPct}%。`);
      }
      for (const move of market) {
        if (move.costPct >= 25) notes.push(`食材行情：${move.name}成本漲了 ${move.costPct}%，今晚備料錢比較傷。`);
        if (move.costPct <= -20) notes.push(`食材行情：${move.name}成本跌了 ${-move.costPct}%，多備一點很划算。`);
      }
      if (notes.length === 0) notes.push("穩穩的一晚，節奏抓得不錯。");

      const goodQuotes = [
        "「這家鹽酥雞是我吃過最好吃的！」— 觀光客",
        "「老闆，九層塔多一點，謝謝！」— 熟客阿伯",
        "「排了二十分鐘，值得。」— 大學生",
        "「下次帶我爸媽來吃。」— 年輕媽媽",
      ];
      const mehQuotes = [
        "「還可以啦，就是等有點久。」— 路人",
        "「今天味道好像淡了一點？」— 熟客",
        "「嗯…跟隔壁差不多。」— 學生",
      ];
      const rushedGood = [
        "「趕時間還能這麼快拿到，給五星！」— 急性子上班族",
        "「我走路超快的人都服了，出餐比我還快。」— 急性子客人",
      ];
      const rushedBad = [
        "「等到我都想自己下廚了，一星。」— 急性子客人",
        "「排隊排到天荒地老，再也不來！」— 急性子上班族",
      ];
      const extraQuotes = [
        "「老闆，照舊！」— 熟客", "「這攤我從學生吃到出社會。」— 上班族",
        "「鹽酥雞要九層塔多一點才對味。」— 阿伯", "「排隊也甘願，真的好吃。」— 情侶",
        "「下次帶全家來。」— 年輕媽媽", "「這味道跟我阿嬤做的一樣。」— 學生",
        "「老闆今天生意很好喔！」— 隔壁攤", "「吃完這份，明天再減肥。」— 上班族",
      ];
      const quote = Math.random() < 0.35
        ? extraQuotes[Math.floor(Math.random() * extraQuotes.length)]!
        : rushedLost >= 2
        ? rushedBad[Math.floor(Math.random() * rushedBad.length)]!
        : rushedServed >= 2 && fastService
          ? rushedGood[Math.floor(Math.random() * rushedGood.length)]!
          : repDelta >= 1
            ? goodQuotes[Math.floor(Math.random() * goodQuotes.length)]!
            : mehQuotes[Math.floor(Math.random() * mehQuotes.length)]!;

      // 加成歸因：每個百分比都標明來源，玩家看得懂人潮/口碑為什麼變。
      const pct = (m: number) => `${m >= 1 ? "+" : ""}${Math.round((m - 1) * 100)}%`;
      const attribution: string[] = [];
      if (!unlock.tutorial) {
        attribution.push(`人潮：事件「${event.title}」${pct(event.demandMult)}、你的選擇「${option.label}」${pct(option.demandMult)}`);
        if (theme) attribution.push(`人潮：${theme.name}（${theme.desc}）${pct(theme.demandMult)}`);
        if (Math.abs(team.demandMult - 1) >= 0.01) attribution.push(`人潮：前台員工買氣 ${pct(team.demandMult)}`);
        if (team.bondDemandMult !== 1) attribution.push(`人潮：員工羈絆 ${pct(team.bondDemandMult)}`);
        if (momentumPct > 0) attribution.push(`人潮：連續獲利氣勢 +${momentumPct}%`);
        if (avgPricePct !== 0) attribution.push(`人潮：平均定價 ${avgPricePct > 0 ? "+" : ""}${Math.round(avgPricePct)}%（${avgPricePct > 0 ? "漲價客變少" : "降價招客"}）`);
        attribution.push(`出餐速度：事件選擇 ${pct(option.speedMult)}、製作團隊 ${pct(team.cookSpeedMult)}`);
        const lowStamina = team.duty
          .map((d) => ({ name: cardOf(d.id)?.name ?? d.id, stamina: staminaChanges.find((c) => c.id === d.id)?.before ?? 100 }))
          .filter((d) => d.stamina < 60);
        if (lowStamina.length > 0) {
          attribution.push(`體力：${lowStamina.map((d) => `${d.name} ${d.stamina}${d.stamina <= 0 ? "（歸零，效率 35%）" : ""}`).join("、")}，低於 60 效率下降`);
        }
        const signedRep = (v: number) => `${v > 0 ? "+" : ""}${v}`;
        attribution.push(`口碑：好評 ${signedRep(repGood)}（好評 ${ratingGood}／差評 ${ratingBad}）・走掉 ${signedRep(repWalkout)}（${Math.max(0, demandCapped - served)} 位沒買到）・漲價 ${signedRep(repPrice)}（平均定價 ${avgPricePct > 0 ? "+" : ""}${Math.round(avgPricePct)}%）${repOther !== 0 ? `・其他 ${signedRep(repOther)}` : ""}＝${signedRep(repDelta)}`);
        if (option.rep !== 0) attribution.push(`口碑其他：事件選擇 ${option.rep > 0 ? "+" : ""}${option.rep}`);
        if (team.bondRepAdd !== 0) attribution.push(`口碑其他：員工羈絆 +${team.bondRepAdd}`);
        if (rentMult > 1) attribution.push(`成本：租金已漲至基礎的 ${Math.round(rentMult * 100)}%（每週微漲${state.stallLevel >= 4 ? "＋等級累進" : ""}，擴建與調價要跟上）`);
      } else {
        attribution.push("教學夜：售完與浪費都不扣口碑，安心練手");
      }

      // 台灣地圖挑戰：今晚營業額/客人記入進駐縣市，更新評級；
      // 拿到 S 級解鎖下一個縣市並給特色徽章，22 全 S = 夜市王。
      const cStat = state.countyStats[county.id] ?? emptyCountyStat();
      const gradeBefore = gradeOf(county, cStat);
      cStat.revenue += Math.max(0, revenue);
      cStat.customers += served;
      cStat.bestLevel = Math.max(cStat.bestLevel, state.stallLevel);
      cStat.bestRep = Math.max(cStat.bestRep,
        Math.max(0, Math.min(100, state.reputation + repDelta)));
      state.countyStats[county.id] = cStat;
      const countyGrade = gradeOf(county, cStat);
      let countyUnlockedName = "";
      if (countyGrade === "S" && gradeBefore !== "S") {
        if (!cStat.sAt) cStat.sAt = today;
        notes.push(`🏅 ${county.name}・${county.market} 拿到 S 級！獲得「${county.badge}」`);
        if (county.tier >= state.countyUnlocked && county.tier < 5) {
          state.countyUnlocked = county.tier + 1;
          countyUnlockedName = `難度 ${county.tier + 1} 縣市`;
          const names = COUNTIES.filter((c) => c.tier === county.tier + 1)
            .map((c) => c.name).join("、");
          notes.push(`🗺️ 難度 ${county.tier + 1} 解鎖：${names} 任選進駐，到地圖頁切換（切換等同重新開始，員工與收藏保留）`);
        }
      }
      const nightKingNow = !state.nightKing
        && COUNTIES.every((c) => gradeOf(c, state.countyStats[c.id]) === "S");
      if (nightKingNow) {
        state.nightKing = true;
        notes.push("👑 22 縣市全 S 級——台灣夜市王誕生！金招牌掛起來了");
      }
      attribution.push(`縣市：${county.name}・${county.market}（難度 ${county.tier}，人潮 ×${cMod.crowd.toFixed(2)}、租金 ×${cMod.rent.toFixed(2)}、價格容忍 ×${cMod.priceTol.toFixed(2)}）${countyGrade ? `，目前評級 ${countyGrade}` : ""}`);

      const settlement: Settlement = {
        night: state.nightCount + 1,
        eventTitle: unlock.tutorial ? "教學夜" : event.title,
        served, demand: demandCapped, waste,
        revenue, ingredientCost, rent, wages, otherCost,
        profit, repDelta, notes, quote, tasksDone, taskBonus,
        arrivals: demandCapped,
        walkouts: Math.max(0, demandCapped - served),
        soldOut: soldOutEarly,
        itemsSold,
        avgBasket: served > 0 ? Math.round((itemsSold / served) * 10) / 10 : 0,
        salesBreakdown,
        addOnCounts,
        customerMix,
        orderPlan,
        cardLabel: option.label,
        // 場景出餐速度 = 事件卡 × 製作團隊速度
        speedMult: option.speedMult * team.cookSpeedMult,
        ratingGood, ratingOk, ratingBad,
        ratingSpeed, ratingQuality, ratingPrice,
        repGood, repWalkout, repPrice, repOther,
        repPricePct: Math.round(avgPricePct),
        optionMoney,
        bonusShoutSuccess: 0, bonusExtraServed: 0, bonusShoutServed: 0, bonusTacticServed: 0, bonusSootheCount: 0, bonusSootheRep: 0, bonusCardMoney: 0, bonusFlips: 0,
        rushedServed,
        rushedLost,
        prep,
        capacity,
        prepByDish: prepByDishList,
        newCards,
        mysteryServed,
        signatureDishId: "",
        signatureName: "",
        signatureSold: 0,
        regularVisits,
        tipMoney,
        bondNames: team.bonds.map((b) => b.name),
        profitStreak: profit > 0 ? state.profitStreak + 1 : 0,
        attribution,
        themeName: theme?.name ?? "",
        staminaChanges,
        countyName: `${county.name}・${county.market}`,
        countyGrade,
        countyUnlockedName,
        nightKingNow,
      };

      if (wasteFee > 0) notes.push(`浪費 ${waste} 份，處理費 -${wasteFee} 元（超過 10 份每份 8 元，已計入其他支出）`);
      state.money += profit + taskBonus + dailyNightBonus;
      state.reputation = Math.max(0, Math.min(100, state.reputation + repDelta + dailyNightRep));
      rollSeason(state, today);
      state.seasonProfit += profit;
      state.seasonNights += 1;
      state.nightCount += 1;
      state.totalCustomers += served;
      state.totalProfit += profit;
      state.bestProfit = Math.max(state.bestProfit, profit);
      state.profitStreak = settlement.profitStreak;
      state.bestProfitStreak = Math.max(state.bestProfitStreak, state.profitStreak);
      state.totalTips += tipMoney;
      if (event.id === "rain") state.rainyBest = Math.max(state.rainyBest, served);
      state.lastSeenAt = Date.now();
      state.history = [settlement, ...state.history].slice(0, 14);
      await mustSaveState(ctx, account, state);
      return { settlement };
    },
  }),

  applyNightBonus: defineAction({
    description: "結算營業中的玩家互動加成：叫賣招來的額外客人與翻牌卡獎勵，併入今晚結算。",
    request: z.object({
      ...authFields,
      night: z.number().int().min(1),
      shoutSuccess: z.number().int().min(0).max(24),
      cardMoney: z.number().int().min(-900).max(1500),
      cardRep: z.number().int().min(-8).max(14),
      cardExtraCustomers: z.number().int().min(0).max(12),
      cardPrepBonus: z.number().int().min(-24).max(36),
      flipsUsed: z.number().int().min(0).max(5),
      // 營業中補給：一顆按鈕冷卻制可多次使用，成本併入結算（rep 欄保留相容）
      tacticMoney: z.number().int().min(-600).max(0).default(0),
      tacticRep: z.number().int().min(-3).max(3).default(0),
      // 今晚補給次數（每次一筆 supply；舊版三招值保留相容）
      tacticsUsed: z.array(z.enum(["supply", "water", "calorie", "surge"])).max(8).default([]),
      // 安撫次數：每按一次，買不到/等太久客人給負評的機率 -10%（疊加封頂 100%）
      sootheCount: z.number().int().min(0).max(10).default(0),
    }),
    response: z.object({ settlement: settlementSchema }),
    async handler(ctx, args) {
      const { account, state } = await loadAccount(ctx, args);
      const current = state.history[0];
      if (!current) throw new Error("今晚還沒有結算紀錄");
      if (current.night !== args.night || state.lastBonusNight === args.night) {
        // Already applied: return as-is (idempotent).
        return { settlement: current };
      }
      // 解鎖前不給互動加成：叫賣第 2 晚、翻牌第 5 晚才生效。
      // 以「結算的那一晚」判斷，不用現在的 nightCount——結算完第 4 晚
      // nightCount 已變 4，unlocks 會誤判第 5 晚已解鎖而放行翻牌獎勵。
      const flipUnlocked = state.veteran || current.night >= 5;
      const shoutSuccess = current.night >= 2 || state.veteran ? args.shoutSuccess : 0;
      const cardMoney = flipUnlocked ? args.cardMoney : 0;
      const cardRep = flipUnlocked ? args.cardRep : 0;
      const cardExtra = flipUnlocked ? args.cardExtraCustomers : 0;
      const cardPrepBonus = flipUnlocked ? args.cardPrepBonus : 0;
      const flipsUsed = flipUnlocked ? args.flipsUsed : 0;
      // 互動直接改變實際接待數：叫賣招來的人 1:1 變客人、補給加速
      // 讓隊伍多消化幾位、翻牌額外客人照算——上限是今晚還沒被接待
      // 的人潮（demand - served，叫賣可再多招）與剩餘備料份數，
      // 不能無中生有，但操作真的救得回爆隊/售完邊緣。
      // 補給可多次使用（次數照算）；舊版三招每招只算一次。
      const tacticsUsedEarly = current.night >= 2 || state.veteran
        ? [
            ...args.tacticsUsed.filter((t) => t === "supply").slice(0, 8),
            ...new Set(args.tacticsUsed.filter((t) => t !== "supply")),
          ]
        : [];
      const tacticCapacity = tacticsUsedEarly.reduce(
        (a, t) => a + TACTIC_EXTRA_SERVED[t], 0);
      // 翻牌扣備料（負 prepBonus）扣到 0 為止，不能讓剩餘備料變負數
      // 把已賣份數倒扣回去。
      const remainingPrep = Math.max(0,
        Math.max(0, current.prep - current.itemsSold) + cardPrepBonus);
      const unserved = Math.max(0, current.demand - current.served);
      const shoutPotential = shoutSuccess;
      const tacticPotential = Math.min(tacticCapacity, unserved);
      const cardPotential = cardExtra;
      const potential = shoutPotential + tacticPotential + cardPotential;
      const extraServed = Math.max(0, Math.min(
        potential,
        Math.floor(remainingPrep / 1.3),
        unserved + shoutSuccess + cardExtra,
        20));
      const extraItems = Math.max(0,
        Math.min(remainingPrep, Math.round(extraServed * 1.5)));
      // 貢獻拆分（依比例分配實際接待數，結算明示給玩家看）
      const share = potential > 0 ? extraServed / potential : 0;
      const bonusShoutServed = Math.round(shoutPotential * share);
      // 收藏規則一致化（2027-01-02）：叫賣/補給/翻牌多接待而成功
      // 買到的劇本客人（orderPlan 接續的幾位）也要收藏；沒買到的
      // 新客人不收藏（playNight 只收 slice(0, served)）。
      const bonusNewCards: string[] = [];
      let bonusMysteryServed = false;
      for (const plan of current.orderPlan.slice(
        current.served, current.served + extraServed)) {
        if (!plan.cardId) continue;
        if ((state.guestCards[plan.cardId] ?? 0) === 0
          && !current.newCards.includes(plan.cardId)
          && !bonusNewCards.includes(plan.cardId)) {
          bonusNewCards.push(plan.cardId);
        }
        state.guestCards[plan.cardId] = (state.guestCards[plan.cardId] ?? 0) + 1;
        if (plan.cardId === "mystery") bonusMysteryServed = true;
      }
      const bonusTacticServed = Math.round(tacticPotential * share);
      const ownedMenu = MENU_ALL.filter((m) => state.menu.includes(m.id));
      const avgPrice = ownedMenu.reduce((a, m) => a + m.price, 0) / Math.max(ownedMenu.length, 1);
      const avgRevenue = current.served > 0 ? current.revenue / current.served : avgPrice * 1.6;
      const extraRevenue = Math.round(extraServed * avgRevenue);
      const tacticMoney = current.night >= 2 || state.veteran ? args.tacticMoney : 0;
      const tacticRep = current.night >= 2 || state.veteran ? args.tacticRep : 0;
      // 補給回復體力：今晚上崗的人（以結算崗位為準，歸零被改休息的
      // 也算）依用過的戰術回復，封頂 100；結算的體力變化同步更新。
      const tacticsUsed = tacticsUsedEarly;
      const tacticRecover = tacticsUsed.reduce(
        (a, t) => a + STAMINA_TACTIC_RECOVER[t], 0);
      let tacticRecovered = 0;
      const staminaChanges = current.staminaChanges.map((c) => {
        if (c.role === "rest" || tacticRecover <= 0) return c;
        const after = Math.min(100, c.after + tacticRecover);
        tacticRecovered = Math.max(tacticRecovered, after - c.after);
        state.staffStamina[c.id] = after;
        return { ...c, after, delta: after - c.before };
      });
      // 加成多賣掉的份數會減少浪費，翻牌增減備料也改變總備料：
      // 重算浪費與處理費，差額併入利潤（舊版浪費停在結算當下，
      // 剩料被叫賣賣掉還照收處理費、明細也對不起來）。
      const newPrep = Math.max(0, current.prep + cardPrepBonus);
      const newWaste = Math.max(0, newPrep - (current.itemsSold + extraItems));
      const feeOf = (w: number) => (current.night === 1 && !state.veteran)
        ? 0 : Math.max(0, w - 10) * 8;
      const feeDelta = feeOf(newWaste) - feeOf(current.waste);
      const profitDelta = extraRevenue + cardMoney + tacticMoney - feeDelta;
      const newProfit = current.profit + profitDelta;
      // 連勝以加成後利潤為準：虧轉盈至少記 1 晚，盈轉虧歸零。
      const newStreak = newProfit > 0
        ? Math.max(1, current.profitStreak) : 0;
      // 多賣的份數依原銷售比例分回各品項明細，金額用原單價估算。
      const salesBreakdown = current.salesBreakdown.map((r) => ({ ...r }));
      const soldQty = salesBreakdown.reduce((a, r) => a + r.qty, 0);
      if (extraItems > 0 && soldQty > 0) {
        let assigned = 0;
        salesBreakdown.forEach((r, i) => {
          const add = i === salesBreakdown.length - 1
            ? extraItems - assigned
            : Math.round(extraItems * r.qty / soldQty);
          assigned += add;
          if (add > 0 && r.qty > 0) {
            r.amount += Math.round(add * r.amount / r.qty);
            r.qty += add;
          }
        });
      }
      // 安撫功能已移除（2026-12-29 使用者）：sootheCount 入參保留相容舊 client，一律忽略。
      // 神秘客靠加成多接待才買到：口碑 +2 同步進歸因「其他」項
      const bonusMysteryRep = bonusMysteryServed && !current.mysteryServed ? 2 : 0;
      const repDelta = cardRep + tacticRep + (extraServed >= 3 ? 1 : 0)
        + bonusMysteryRep;
      const repGoodFinal = current.repGood + (extraServed >= 3 ? 1 : 0);
      const repOtherFinal = current.repOther + cardRep + tacticRep + bonusMysteryRep
        + (current.repGood + current.repWalkout + current.repPrice + current.repOther === current.repDelta
          ? 0
          : current.repDelta
            - (current.repGood + current.repWalkout + current.repPrice + current.repOther));
      const signedRep = (v: number) => `${v > 0 ? "+" : ""}${v}`;
      const finalWalkouts = Math.max(0, current.walkouts - extraServed);

      const updated: Settlement = {
        ...current,
        served: current.served + extraServed,
        itemsSold: current.itemsSold + extraItems,
        revenue: current.revenue + extraRevenue,
        prep: newPrep,
        waste: newWaste,
        otherCost: current.otherCost + feeDelta,
        salesBreakdown,
        profit: newProfit,
        profitStreak: newStreak,
        repDelta: current.repDelta + repDelta,
        // 歸因同步：多接待滿 3 位算好評項，翻牌/補給口碑歸其他，
        // 四項總和維持 = repDelta（舊結算無歸因欄位時以其他補齊）。
        repGood: repGoodFinal,
        repOther: repOtherFinal,
        walkouts: finalWalkouts,
        // 明細歸因文字同步加成後數字，不留結算當下舊值
        attribution: current.attribution.map((line) => line.startsWith("口碑：好評")
          ? `口碑：好評 ${signedRep(repGoodFinal)}（好評 ${current.ratingGood}／差評 ${current.ratingBad}）・走掉 ${signedRep(current.repWalkout)}（剩 ${finalWalkouts} 位沒買到）・漲價 ${signedRep(current.repPrice)}（平均定價 ${current.repPricePct > 0 ? "+" : ""}${current.repPricePct}%）${repOtherFinal !== 0 ? `・其他 ${signedRep(repOtherFinal)}` : ""}＝${signedRep(current.repDelta + repDelta)}`
          : line),
        newCards: [...current.newCards, ...bonusNewCards],
        mysteryServed: current.mysteryServed || bonusMysteryServed,
        bonusShoutSuccess: shoutSuccess,
        bonusExtraServed: extraServed,
        bonusShoutServed,
        bonusTacticServed,
        bonusSootheCount: 0,
        bonusSootheRep: 0,
        bonusCardMoney: cardMoney,
        bonusFlips: flipsUsed,
        staminaChanges,
        notes: [
          // 浪費相關說明以加成後數字重寫，不留結算當下的舊數字
          ...current.notes.filter((n) => !n.startsWith("穩穩的一晚")
            && !n.includes("處理費") && !n.startsWith("剩了 ")
            && !n.includes("不算收藏")),
          ...(feeOf(newWaste) > 0
            ? [`浪費 ${newWaste} 份，處理費 -${feeOf(newWaste)} 元（超過 10 份每份 8 元，已計入其他支出）`]
            : []),
          ...(shoutSuccess > 0
            ? [`你親自叫賣招來了 ${shoutSuccess} 位路人，其中 ${bonusShoutServed} 位真的買了${bonusShoutServed < shoutSuccess ? "（其餘受備料/產能限制）" : ""}。`]
            : []),
          ...(bonusTacticServed > 0
            ? [`補給加速消化隊伍，今晚多接待了 ${bonusTacticServed} 位客人。`]
            : tacticsUsed.length > 0
              ? ["補給已生效，但今晚人潮/備料已到上限，沒有多接到客人。"]
              : []),
          ...(tacticRecovered > 0
            ? [`補給補了體力：上崗全員回復 ${tacticRecovered} 點。`]
            : []),
          ...(flipsUsed > 0
            ? [`今晚翻了 ${flipsUsed} 次牌${cardMoney !== 0 ? `，卡牌${cardMoney > 0 ? "獎勵 +" : "花費 "}${cardMoney} 元` : ""}${cardRep !== 0 ? `，評價 ${cardRep > 0 ? "+" : ""}${cardRep}` : ""}。`]
            : []),
          ...(bonusNewCards.length > 0
            ? [`多接待的客人成功買到了，新收藏卡入手：${bonusNewCards.map((id) => GUEST_CARD_NAME[id] ?? id).join("、")}。`]
            : []),
          ...(bonusMysteryRep > 0
            ? ["神秘客靠你的叫賣/補給成功買到了——口碑 +2，暗金卡到手！"]
            : []),
          ...(() => {
            const stillUnservedNew = new Set(
              current.orderPlan.slice(current.served + extraServed)
                .map((pl) => pl.cardId)
                .filter((id) => id && (state.guestCards[id] ?? 0) === 0),
            ).size;
            return stillUnservedNew > 0
              ? [`有 ${stillUnservedNew} 位新客人今晚沒買到，這次不算收藏——成功買到才會收進客人收藏卡。`]
              : [];
          })(),
        ],
      };
      state.history = [updated, ...state.history.slice(1)];
      state.money += profitDelta;
      state.reputation = Math.max(0, Math.min(100, state.reputation + repDelta));
      state.totalCustomers += extraServed;
      state.totalProfit += profitDelta;
      state.seasonProfit += profitDelta;
      // 週任務利潤也要算互動加成（舊版漏了，週榜與週任務少算）
      state.weeklyProfit += profitDelta;
      state.weeklyServed += extraServed;
      state.profitStreak = newStreak;
      state.bestProfitStreak = Math.max(state.bestProfitStreak, newStreak);
      state.bestProfit = Math.max(state.bestProfit, updated.profit);
      state.lastBonusNight = args.night;
      state.lastSeenAt = Date.now();
      await mustSaveState(ctx, account, state);
      return { settlement: updated };
    },
  }),

  buyUpgrade: defineAction({
    description: "研發菜單、購買佈置或前景換色、升級攤位。",
    request: z.object({
      ...authFields,
      kind: z.enum(["menu", "staff", "decor", "stall", "frontTheme"]),
      id: z.string().min(1).max(40),
      // frontTheme 時指定要換色的擺設（逐項目配色）
      decorId: z.string().min(1).max(40).optional(),
    }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      const { account, state } = await loadAccount(ctx, args);
      const fail = (message: string) => ({ ok: false, message });
      let message = "完成！";

      const unlock = unlocks(state);
      if (args.kind === "menu") {
        if (!unlock.night5) return fail("菜單研發第 5 晚解鎖");
        const item = MENU_ALL.find((m) => m.id === args.id);
        if (!item) return fail("找不到這個品項");
        if (item.county && item.county !== state.countyId) {
          return fail(`「${item.name}」是${countyOf(item.county).name}在地菜，進駐該縣市才賣得到`);
        }
        if (state.menu.includes(item.id)) return fail("已經研發過了");
        if (state.stallLevel < item.level) return fail(`需要攤位 Lv.${item.level} 才能研發`);
        if (state.money < item.research) return fail("錢不夠，先多賣幾晚吧");
        state.money -= item.research;
        state.menu.push(item.id);
      } else if (args.kind === "staff") {
        return fail("員工改用抽卡招募了，去成長頁抽卡吧");
      } else if (args.kind === "decor") {
        if (!unlock.night5) return fail("攤位佈置第 5 晚解鎖");
        const item = DECOR.find((d) => d.id === args.id);
        if (!item) return fail("找不到這個佈置");
        if (state.decor.includes(item.id)) return fail("已經佈置好了");
        if (state.stallLevel < item.level) return fail(`需要攤位 Lv.${item.level} 才能佈置`);
        if (state.money < item.cost) return fail("錢不夠");
        state.money -= item.cost;
        state.decor.push(item.id);
      } else if (args.kind === "frontTheme") {
        if (!unlock.night5) return fail("攤位佈置第 5 晚解鎖");
        const theme = FRONT_THEMES.find((t) => t.id === args.id);
        if (!theme) return fail("找不到這個配色");
        const decorItem = args.decorId
          ? DECOR.find((d) => d.id === args.decorId) : undefined;
        if (args.decorId && !decorItem) return fail("找不到這個擺設");
        const applyColor = () => {
          if (decorItem) {
            state.decorColors = { ...state.decorColors, [decorItem.id]: theme.id };
            if (decorItem.id === "seats") state.frontTheme = theme.id;
          } else {
            state.frontTheme = theme.id;
          }
        };
        if (state.frontThemes.includes(theme.id)) {
          // 已擁有 = 免費切換，不重複扣款
          applyColor();
          message = decorItem
            ? `${decorItem.name}換上「${theme.name}」了`
            : `前景換上「${theme.name}」了`;
        } else if (theme.donateOnly) {
          return fail("「贊助金」是支持老闆專屬換色，贊助後解鎖");
        } else {
          if (state.money < theme.cost) return fail("錢不夠");
          state.money -= theme.cost;
          state.frontThemes.push(theme.id);
          applyColor();
          message = decorItem
            ? `買下「${theme.name}」並換到${decorItem.name}上了，吸引客人 +${theme.demand}`
            : `買下「${theme.name}」並換上了，吸引客人 +${theme.demand}`;
        }
      } else {
        if (!unlock.milestones) return fail("攤位擴建第 6 晚解鎖");
        const next = STALL_LEVELS[state.stallLevel]; // index = current level → next level
        if (!next) return fail("已經是最高等級了");
        // id 必須是畫面上看到的下一級：重複點擊/舊分頁送來的擴建
        // 不會在不知情下連升兩級、扣兩次錢。
        if (args.id !== String(next.level)) {
          return fail("攤位等級已變更，請重新整理後再確認擴建");
        }
        // 擴建門檻看本縣市累計客人（切換縣市重新開始，逐縣市挑戰）
        const countyCustomers = state.countyStats[state.countyId]?.customers ?? 0;
        if (countyCustomers < next.needCustomers) return fail(`需要本縣市累計 ${next.needCustomers} 位客人（目前 ${countyCustomers}）`);
        if (state.reputation < next.needRep) return fail(`需要口碑 ${next.needRep}`);
        if (state.money < next.upgradeCost) return fail("升級費用不夠");
        state.money -= next.upgradeCost;
        state.stallLevel = next.level;
        state.reputation = Math.min(100, state.reputation + 3);
        const cs = state.countyStats[state.countyId] ?? emptyCountyStat();
        cs.bestLevel = Math.max(cs.bestLevel, state.stallLevel);
        cs.bestRep = Math.max(cs.bestRep, state.reputation);
        state.countyStats[state.countyId] = cs;
      }
      await mustSaveState(ctx, account, state);
      return { ok: true, message };
    },
  }),

  switchCounty: defineAction({
    description: "切換進駐縣市（台灣地圖挑戰）：攤位等級、錢、菜單、佈置與口碑重新開始，員工與客人收藏跨縣市保留。",
    request: z.object({ ...authFields, countyId: z.string().min(1).max(40) }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      const { account, state } = await loadAccount(ctx, args);
      const fail = (message: string) => ({ ok: false, message });
      const target = COUNTIES.find((c) => c.id === args.countyId);
      if (!target) return fail("找不到這個縣市");
      if (target.tier > state.countyUnlocked) {
        return fail(`「${target.name}」是難度 ${target.tier}，先把任一難度 ${target.tier - 1} 縣市挑戰到 S 級解鎖`);
      }
      if (target.id === state.countyId) return fail("已經進駐這個縣市了");
      // 開局選縣市（還沒開攤過）：只換進駐地，不重置任何東西
      if (state.nightCount === 0) {
        state.countyId = target.id;
        state.menu = withCountyMenu(state.menu, target.id);
        await mustSaveState(ctx, account, state);
        return { ok: true, message: `進駐${target.name}・${target.market}，在地菜單解鎖，開攤大吉！` };
      }
      // 切換等同重新開始：攤位/錢/菜單/佈置/口碑重置；
      // 員工名冊、訓練、客人收藏、里程碑、累計晚數跨縣市保留。
      state.countyId = target.id;
      state.money = 3000;
      state.reputation = 20;
      state.stallLevel = 1;
      state.menu = ["salted-chicken", "winter-melon", ...countyDishIds(target.id)];
      state.decor = [];
      state.decorColors = {};
      state.profitStreak = 0;
      const cs = state.countyStats[target.id] ?? emptyCountyStat();
      cs.bestLevel = Math.max(cs.bestLevel, 1);
      state.countyStats[target.id] = cs;
      await mustSaveState(ctx, account, state);
      return {
        ok: true,
        message: `進駐第 ${target.order} 站 ${target.name}・${target.market}！攤位重新開始，員工與收藏都跟著你`,
      };
    },
  }),

  drawStaff: defineAction({
    description: "抽員工卡：單抽或十連抽，抽到不同數值的員工，重複抽到升星，5 星後重複卡自動分解兌換金錢。",
    request: z.object({
      ...authFields,
      count: z.union([z.literal(1), z.literal(10)]),
    }),
    response: z.object({
      ok: z.boolean(),
      message: z.string(),
      results: z.array(z.object({
        cardId: z.string(), rarity: z.string(),
        isNew: z.boolean(), level: z.number(),
        decomposed: z.number().default(0),
      })),
    }),
    async handler(ctx, args) {
      const { account, state } = await loadAccount(ctx, args);
      if (!unlocks(state).staff) {
        return { ok: false, message: "員工抽卡第 3 晚解鎖", results: [] };
      }
      ensureStaff(state);
      // 全員滿星也能繼續抽：重複卡自動分解兌換，不再是純浪費。
      const cost = args.count === 10 ? GACHA.tenCost : GACHA.singleCost;
      if (state.money < cost) {
        return { ok: false, message: `錢不夠，${args.count === 10 ? "十連抽" : "單抽"}需要 ${cost} 元`, results: [] };
      }
      state.money -= cost;
      const poolOf = (rarity: string) => STAFF_CARDS.filter((c) => c.rarity === rarity);
      const drawOne = (forceRarity?: string): StaffCard => {
        let rarity = forceRarity;
        if (!rarity) {
          if (state.gachaPity + 1 >= GACHA.pitySsr) rarity = "SSR";
          else {
            const roll = Math.random();
            rarity = roll < GACHA.ssrRate ? "SSR"
              : roll < GACHA.ssrRate + GACHA.srRate ? "SR"
              : roll < GACHA.ssrRate + GACHA.srRate + GACHA.rRate ? "R" : "N";
          }
        }
        const pool = poolOf(rarity);
        return pool[Math.floor(Math.random() * pool.length)] ?? STAFF_CARDS[0]!;
      };
      const drawn: StaffCard[] = [];
      for (let i = 0; i < args.count; i++) {
        const card = drawOne();
        drawn.push(card);
        state.gachaPity = card.rarity === "SSR" ? 0 : state.gachaPity + 1;
      }
      // 十連保底至少一張 SR 以上
      if (args.count === 10 && !drawn.some((c) => c.rarity === "SSR" || c.rarity === "SR")) {
        drawn[drawn.length - 1] = drawOne("SR");
      }
      const results = drawn.map((card) => {
        const row = state.staffRoster.find((r) => r.cardId === card.id);
        const isNew = !row;
        let decomposed = 0;
        if (row && row.copies >= 5) {
          // 已滿 5 星：重複卡分解兌換金錢（N80/R150/SR300/SSR600）
          decomposed = DECOMPOSE_VALUE[card.rarity] ?? 80;
          state.money += decomposed;
        } else if (row) row.copies += 1;
        else state.staffRoster.push({ cardId: card.id, copies: 1 });
        return {
          cardId: card.id, rarity: card.rarity, isNew,
          level: staffLevel(state, card.id), decomposed,
        };
      });
      ensureStaff(state); // 新員工自動上崗（有空位時）
      await mustSaveState(ctx, account, state);
      const ssr = results.filter((r) => r.rarity === "SSR").length;
      const decomposedTotal = results.reduce((a, r) => a + r.decomposed, 0);
      return {
        ok: true,
        message: (ssr > 0 ? `抽到 ${ssr} 張 SSR！` : "招募完成！")
          + (decomposedTotal > 0 ? `重複卡分解 +${decomposedTotal} 元` : ""),
        results,
      };
    },
  }),

  assignStaffRole: defineAction({
    description: "指派員工分工崗位：點餐與給餐各限一人，製作可多人，老闆與員工都可休息回復體力。",
    request: z.object({
      ...authFields,
      memberId: z.string().min(1).max(40),
      role: z.enum(["cashier", "cook", "server", "rest"]),
    }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      const { account, state } = await loadAccount(ctx, args);
      // 手動指派時不跑自動排班：先讓系統補位會搶走玩家要給的空缺、
      // 也會讓其他人的崗位在玩家沒選的情況下自己變動。
      ensureStaff(state, false);
      const fail = (message: string) => ({ ok: false, message });
      if (!unlocks(state).staff) return fail("員工分工第 3 晚解鎖");
      const isOwner = args.memberId === "owner";
      if (!isOwner && !state.staffRoster.some((r) => r.cardId === args.memberId)) {
        return fail("找不到這位員工");
      }
      const current = roleOf(state, args.memberId);
      if (current === args.role) return { ok: true, message: "已經在這個崗位了" };
      if (args.role !== "rest" && isForcedRest(state, args.memberId)) {
        return fail(`${cardOf(args.memberId)?.name ?? "員工"}體力歸零強制休息中，休息一晚或買員工餐回復後才能上崗`);
      }
      const cap = MAX_DUTY[state.stallLevel - 1] ?? 3;
      const duty = dutyStaff(state);
      if (current === "rest" && args.role !== "rest" && duty.length >= cap) {
        // 點餐/給餐有人時用交換，不受上限影響；製作新增才擋
        const holder = duty.find((d) => d.role === args.role);
        if (args.role === "cook" || !holder) {
          return fail(`上崗人數已滿（最多同時 ${cap} 人），先讓一位休息或升級攤位`);
        }
      }
      // 點餐/給餐限一人：原崗位的人與指派者交換崗位
      let holderId: string | null = null;
      if (args.role === "cashier" || args.role === "server") {
        const holder = duty.find((d) => d.role === args.role && d.id !== args.memberId);
        if (holder) {
          holderId = holder.id;
          state.staffRoles[holder.id] = current;
        }
      }
      state.staffRoles[args.memberId] = args.role;
      // 手動排休要記住：自動排班不拉回；指派上崗則解除排休標記。
      // 交換後被換到休息的人同樣記為排休，不會被系統默默拉回崗位。
      state.staffManualRest = args.role === "rest"
        ? [...new Set([...state.staffManualRest, args.memberId])]
        : state.staffManualRest.filter((id) => id !== args.memberId);
      if (holderId) {
        state.staffManualRest = current === "rest"
          ? [...new Set([...state.staffManualRest, holderId])]
          : state.staffManualRest.filter((id) => id !== holderId);
      }
      await mustSaveState(ctx, account, state);
      const roleLabel = { cashier: "點餐", cook: "製作", server: "給餐", rest: "休息" }[args.role];
      return {
        ok: true,
        message: args.role === "rest"
          ? `${cardOf(args.memberId)?.name ?? "員工"} 今晚休息，體力會回復`
          : `${cardOf(args.memberId)?.name ?? "員工"} 改負責${roleLabel}`,
      };
    },
  }),

  buyStaffMeal: defineAction({
    description: "花錢買員工餐立即回復體力：80 元回復 45 點，每人每晚限一次，歸零強制休息的員工吃完可重新上崗。",
    request: z.object({ ...authFields, memberId: z.string().min(1).max(40) }),
    response: z.object({ ok: z.boolean(), message: z.string(), stamina: z.number() }),
    async handler(ctx, args) {
      const { account, state } = await loadAccount(ctx, args);
      ensureStaff(state);
      const fail = (message: string) => ({
        ok: false, message, stamina: staminaOf(state, args.memberId),
      });
      if (!unlocks(state).staff) return fail("員工餐第 3 晚解鎖");
      if (args.memberId !== "owner"
        && !state.staffRoster.some((r) => r.cardId === args.memberId)) {
        return fail("找不到這位員工");
      }
      const before = staminaOf(state, args.memberId);
      const name = cardOf(args.memberId)?.name ?? "員工";
      if (before >= 100) return fail(`${name}體力全滿，不用吃員工餐`);
      if (state.staffMealNight[args.memberId] === state.nightCount) {
        return fail(`${name}今晚吃過員工餐了，明晚再買`);
      }
      if (state.money < STAMINA_MEAL_COST) {
        return fail(`錢不夠，員工餐要 ${STAMINA_MEAL_COST} 元`);
      }
      state.money -= STAMINA_MEAL_COST;
      const after = Math.min(100, before + STAMINA_MEAL_RECOVER);
      state.staffStamina[args.memberId] = after;
      state.staffMealNight[args.memberId] = state.nightCount;
      await mustSaveState(ctx, account, state);
      return {
        ok: true,
        stamina: after,
        message: before <= 0 && args.memberId !== "owner"
          ? `${name}吃了員工餐，體力 ${before}→${after}，可以重新上崗了`
          : `${name}吃了員工餐，體力 ${before}→${after}`,
      };
    },
  }),

  setAvatar: defineAction({
    description: "設定頂部小卡頭像：可選老闆或已抽到的員工。",
    request: z.object({ ...authFields, staffId: z.string().min(1).max(40) }),
    response: z.object({ ok: z.boolean(), message: z.string(), avatarStaffId: z.string() }),
    async handler(ctx, args) {
      const { account, state } = await loadAccount(ctx, args);
      ensureStaff(state);
      if (args.staffId !== "owner"
        && !state.staffRoster.some((r) => r.cardId === args.staffId)) {
        return { ok: false, message: "這位員工還沒抽到", avatarStaffId: state.avatarStaffId };
      }
      state.avatarStaffId = args.staffId;
      await mustSaveState(ctx, account, state);
      const name = args.staffId === "owner" ? "老闆" : (cardOf(args.staffId)?.name ?? "員工");
      return { ok: true, message: `頭像換成${name}了`, avatarStaffId: state.avatarStaffId };
    },
  }),
  decomposeStaff: defineAction({
    description: "分解 5 星員工的多餘重複卡兌換金錢（舊存檔累積的超額張數）。",
    request: z.object({ ...authFields, memberId: z.string().min(1).max(40) }),
    response: z.object({ ok: z.boolean(), message: z.string(), gained: z.number() }),
    async handler(ctx, args) {
      const { account, state } = await loadAccount(ctx, args);
      const row = state.staffRoster.find((r) => r.cardId === args.memberId);
      const card = cardOf(args.memberId);
      if (!row || !card) return { ok: false, message: "找不到這位員工", gained: 0 };
      const excess = row.copies - 5;
      if (excess <= 0) return { ok: false, message: "沒有多餘的重複卡可分解", gained: 0 };
      const gained = excess * (DECOMPOSE_VALUE[card.rarity] ?? 80);
      row.copies = 5;
      state.money += gained;
      await mustSaveState(ctx, account, state);
      return {
        ok: true, gained,
        message: `${card.name}多餘 ${excess} 張分解兌換 +${gained} 元`,
      };
    },
  }),

  claimSeasonTier: defineAction({
    description: "領取本月賽季利潤階梯獎勵（每月重置，Lv4 後的長期目標）。",
    request: z.object({ ...authFields, today: todayArg, tier: z.number().int().min(0).max(7) }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      const { account, state } = await loadAccount(ctx, args);
      rollSeason(state, validToday(args.today));
      const tier = SEASON_TIERS[args.tier];
      if (!tier) return { ok: false, message: "找不到這個賽季階梯" };
      if (state.seasonClaimed.includes(args.tier)) {
        return { ok: false, message: "這個階梯已經領過了" };
      }
      if (state.seasonProfit < tier.profit) {
        return { ok: false, message: `本月利潤還差 ${tier.profit - state.seasonProfit} 元` };
      }
      state.seasonClaimed.push(args.tier);
      state.money += tier.rewardMoney;
      state.reputation = Math.min(100, state.reputation + tier.rewardRep);
      await mustSaveState(ctx, account, state);
      return {
        ok: true,
        message: `賽季獎勵 +${tier.rewardMoney} 元、口碑 +${tier.rewardRep}！`,
      };
    },
  }),

  claimSeasonNights: defineAction({
    description: "領取本月開攤晚數階梯獎勵（50/100/200/300 晚，每月重置）。",
    request: z.object({ ...authFields, today: todayArg, tier: z.number().int().min(0).max(3) }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      const { account, state } = await loadAccount(ctx, args);
      rollSeason(state, validToday(args.today));
      const tier = SEASON_NIGHT_TIERS[args.tier];
      if (!tier) return { ok: false, message: "找不到這個晚數階梯" };
      if (state.seasonNightClaimed.includes(args.tier)) {
        return { ok: false, message: "這個階梯已經領過了" };
      }
      if (state.seasonNights < tier.nights) {
        return { ok: false, message: `本月還差 ${tier.nights - state.seasonNights} 晚` };
      }
      state.seasonNightClaimed.push(args.tier);
      state.money += tier.rewardMoney;
      state.reputation = Math.min(100, state.reputation + tier.rewardRep);
      await mustSaveState(ctx, account, state);
      return { ok: true, message: `本月 ${tier.nights} 晚達成！獎勵 +${tier.rewardMoney} 元、口碑 +${tier.rewardRep}！` };
    },
  }),

  claimWeekly: defineAction({
    description: "領取本週週任務獎勵（每週重置）。",
    request: z.object({ ...authFields, today: todayArg, id: z.string().min(1).max(40) }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      const { account, state } = await loadAccount(ctx, args);
      rollWeekly(state, validToday(args.today));
      const task = WEEKLY_TASKS.find((t) => t.id === args.id);
      if (!task) return { ok: false, message: "找不到這個週任務" };
      if (state.weeklyClaimed.includes(task.id)) {
        return { ok: false, message: "這個週任務已經領過了" };
      }
      const value = task.metric === "nights" ? state.weeklyNights
        : task.metric === "profit" ? state.weeklyProfit : state.weeklyServed;
      if (value < task.target) {
        return { ok: false, message: `還差 ${task.target - value}` };
      }
      state.weeklyClaimed.push(task.id);
      state.money += task.rewardMoney;
      state.reputation = Math.min(100, state.reputation + task.rewardRep);
      await mustSaveState(ctx, account, state);
      return { ok: true, message: `週任務「${task.title}」完成！+${task.rewardMoney} 元、口碑 +${task.rewardRep}！` };
    },
  }),

  claimCheckin: defineAction({
    description: "領取連續登入天數階梯獎勵（3/7/14/21/30 天，斷簽重來）。",
    request: z.object({ ...authFields, days: z.number().int().min(1).max(30) }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      const { account, state } = await loadAccount(ctx, args);
      const tier = CHECKIN_TIERS.find((t) => t.days === args.days);
      if (!tier) return { ok: false, message: "找不到這個登入階梯" };
      if (state.checkinClaimed.includes(tier.days)) {
        return { ok: false, message: "這個階梯已經領過了" };
      }
      if (state.streak < tier.days) {
        return { ok: false, message: `連續登入還差 ${tier.days - state.streak} 天` };
      }
      state.checkinClaimed.push(tier.days);
      state.money += tier.rewardMoney;
      state.reputation = Math.min(100, state.reputation + tier.rewardRep);
      await mustSaveState(ctx, account, state);
      return { ok: true, message: `連續登入 ${tier.days} 天！獎勵 +${tier.rewardMoney} 元${tier.rewardRep ? `、口碑 +${tier.rewardRep}` : ""}！` };
    },
  }),

  trainStaff: defineAction({
    description: "訓練員工：花錢提升一位員工的四項數值（每級 +2，上限 20 級，10 級後費用陡升）。",
    request: z.object({ ...authFields, memberId: z.string().min(1).max(40) }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      const { account, state } = await loadAccount(ctx, args);
      ensureStaff(state);
      const card = cardOf(args.memberId);
      const owned = args.memberId === "owner"
        || state.staffRoster.some((r) => r.cardId === args.memberId);
      if (!card || !owned) return { ok: false, message: "找不到這位員工" };
      const level = state.staffTraining[args.memberId] ?? 0;
      if (level >= TRAIN_MAX) return { ok: false, message: `${card.name}已經訓練到滿級了` };
      const cost = trainCost(level);
      if (state.money < cost) return { ok: false, message: `訓練費還差 ${cost - state.money} 元` };
      state.money -= cost;
      state.staffTraining[args.memberId] = level + 1;
      await mustSaveState(ctx, account, state);
      return {
        ok: true,
        message: `${card.name}訓練 Lv.${level + 1}！速度/魅力/品質/服務各 +2（累計 +${(level + 1) * 2}）`,
      };
    },
  }),

  claimMilestone: defineAction({
    description: "領取已達成里程碑的獎勵。",
    request: z.object({ ...authFields, id: z.string().min(1).max(40) }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      const { account, state } = await loadAccount(ctx, args);
      if (!unlocks(state).milestones) return { ok: false, message: "里程碑第 6 晚解鎖" };
      const milestone = MILESTONES.find((m) => m.id === args.id);
      if (!milestone) return { ok: false, message: "找不到這個里程碑" };
      if (state.claimedMilestones.includes(milestone.id)) return { ok: false, message: "已經領過了" };
      if (metricValue(state, milestone.metric) < milestone.target) {
        return { ok: false, message: "還沒達成喔" };
      }
      state.claimedMilestones.push(milestone.id);
      state.money += milestone.rewardMoney;
      state.reputation = Math.min(100, state.reputation + milestone.rewardRep);
      await mustSaveState(ctx, account, state);
      return { ok: true, message: `領取 ${milestone.rewardMoney} 元獎勵！` };
    },
  }),

  renameStall: defineAction({
    description: "更改攤位招牌名稱。",
    request: z.object({ ...authFields, name: stallNameField }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const { account, state } = await loadAccount(ctx, args);
      state.stallName = args.name;
      await mustSaveState(ctx, account, state);
      return { ok: true };
    },
  }),

  // ---------------------------------------------------------- 排名與每日挑戰
  // 排名只計正式帳號（訪客可看榜、不能上榜，避免洗榜）；分數一律
  // 伺服器結算，client 只送決策（備料/定價/專注），偽造不了成績。
  // 每日挑戰：同一天所有人同一組固定種子條件（事件/人潮/產能/菜單），
  // 差別只在玩家決策；一人一天一筆，DB 唯一索引擋重打刷分。
  getLeaderboards: defineAction({
    description: "查詢排名：每日挑戰榜、同夜數分組榜、收藏榜、口碑榜與今日挑戰條件。",
    request: z.object({ ...authFields, today: todayArg }),
    response: z.object({
      isGuest: z.boolean(),
      challenge: z.object({
        date: z.string(),
        eventTitle: z.string(),
        eventDesc: z.string(),
        demandHint: z.string(),
        menuNames: z.array(z.string()),
        reward: z.number(),
        myEntry: z.object({
          score: z.number(), served: z.number(), itemsSold: z.number(),
          waste: z.number(), prep: z.number(), pricePct: z.number(),
          focus: z.string(), rank: z.number(),
        }).nullable(),
        yesterdayChampion: z.object({
          stallName: z.string(), username: z.string(), score: z.number(),
        }).nullable(),
        trialDoneToday: z.boolean().default(false),
      }),
      boards: z.object({
        challenge: boardSchema,
        cohort: boardSchema,
        collection: boardSchema,
        reputation: boardSchema,
        weekly: boardSchema,
      }),
      cohortLabel: z.string(),
      myStats: z.object({
        challengePlays: z.number(),
        challengeBest: z.number().nullable(),
      }),
    }),
    async handler(ctx, args) {
      const today = validToday(args.today);
      const { account, state } = await loadAccount(ctx, args);
      const db = ctx.db<typeof schema>();
      const isGuest = isGuestUsername(account.username);
      const all = await db.select().from(schema.accounts);
      const formal = all
        .filter((a) => !isGuestUsername(a.username))
        .map((a) => ({ id: a.id, username: a.username, state: parseStateJson(a.stateJson) }));
      // 累計型榜單要玩過至少一晚才入榜（新帳號口碑 20 不佔榜）；
      // 每日挑戰榜看的是成績本身，沒玩過主線也能上榜。
      const players = formal.filter((p) => p.state.nightCount >= 1);
      const byId = new Map(formal.map((p) => [p.id, p]));
      const row = (
        p: (typeof players)[number], value: number, sub: string,
      ) => ({
        stallName: p.state.stallName, username: p.username,
        value, sub, isMe: p.id === account.id,
      });
      const board = (
        sorted: ReturnType<typeof row>[],
      ): z.infer<typeof boardSchema> => {
        const myIdx = sorted.findIndex((r) => r.isMe);
        return {
          rows: sorted.slice(0, 20).map((r, i) => ({ rank: i + 1, ...r })),
          myRank: myIdx >= 0 ? myIdx + 1 : null,
          totalPlayers: sorted.length,
        };
      };

      // 每日挑戰榜（今日）
      const entries = await db.select().from(schema.challengeEntries)
        .where(eq(schema.challengeEntries.date, today))
        .orderBy(desc(schema.challengeEntries.score), desc(schema.challengeEntries.served));
      const challengeRows = entries
        .filter((e) => byId.has(e.accountId))
        .map((e) => row(byId.get(e.accountId)!, e.score,
          `接待 ${e.served} 位・備料 ${e.prep} 份`));
      const myEntryRow = entries.find((e) => e.accountId === account.id);
      const myChallengeIdx = challengeRows.findIndex((r) => r.isMe);
      const cond = challengeForDate(today);
      const yesterday = await db.select().from(schema.challengeEntries)
        .where(eq(schema.challengeEntries.date, yesterdayOf(today)))
        .orderBy(desc(schema.challengeEntries.score)).limit(1);
      const champ = yesterday[0] && byId.get(yesterday[0].accountId)
        ? {
            stallName: byId.get(yesterday[0].accountId)!.state.stallName,
            username: byId.get(yesterday[0].accountId)!.username,
            score: yesterday[0].score,
          }
        : null;
      const myEntries = await db.select().from(schema.challengeEntries)
        .where(eq(schema.challengeEntries.accountId, account.id));

      // 同夜數分組榜：跟進度相近的人比累計獲利，老手不碾壓新手
      const myCohort = cohortOf(state.nightCount);
      const cohortRows = players
        .filter((p) => cohortOf(p.state.nightCount).id === myCohort.id)
        .sort((a, b) => b.state.totalProfit - a.state.totalProfit
          || b.state.nightCount - a.state.nightCount)
        .map((p) => row(p, p.state.totalProfit,
          `第 ${p.state.nightCount + 1} 晚・口碑 ${p.state.reputation}`));
      const cardsOf = (p: (typeof players)[number]) =>
        Object.values(p.state.guestCards).filter((n) => n > 0).length;
      const collectionRows = [...players]
        .sort((a, b) => cardsOf(b) - cardsOf(a)
          || b.state.totalCustomers - a.state.totalCustomers)
        .map((p) => row(p, cardsOf(p), `累計接待 ${p.state.totalCustomers} 位`));
      const reputationRows = [...players]
        .sort((a, b) => b.state.reputation - a.state.reputation
          || b.state.nightCount - a.state.nightCount)
        .map((p) => row(p, p.state.reputation,
          `第 ${p.state.nightCount + 1} 晚・收藏 ${cardsOf(p)} 張`));

      const thisWeek = weekKeyOf(today);
      const weeklyRows = players
        .filter((p) => p.state.weeklyKey === thisWeek && p.state.weeklyNights > 0)
        .sort((a, b) => b.state.weeklyProfit - a.state.weeklyProfit)
        .map((p) => row(p, p.state.weeklyProfit,
          `本週 ${p.state.weeklyNights} 晚・服務 ${p.state.weeklyServed} 位`));
      return {
        isGuest,
        challenge: {
          date: today,
          eventTitle: cond.event.title,
          eventDesc: cond.event.desc,
          demandHint: demandHint(cond.event.demandMult * cond.demandBase / 36),
          menuNames: cond.menu.map((m) => m.name),
          reward: CHALLENGE_REWARD,
          myEntry: myEntryRow ? {
            score: myEntryRow.score, served: myEntryRow.served,
            itemsSold: myEntryRow.itemsSold, waste: myEntryRow.waste,
            prep: myEntryRow.prep, pricePct: myEntryRow.pricePct,
            focus: myEntryRow.focus,
            rank: myChallengeIdx >= 0 ? myChallengeIdx + 1 : challengeRows.length + 1,
          } : null,
          yesterdayChampion: champ,
          trialDoneToday: state.challengeTrialDate === today,
        },
        boards: {
          challenge: board(challengeRows),
          cohort: board(cohortRows),
          collection: board(collectionRows),
          reputation: board(reputationRows),
          weekly: board(weeklyRows),
        },
        cohortLabel: myCohort.label,
        myStats: {
          challengePlays: myEntries.length,
          challengeBest: myEntries.length > 0
            ? Math.max(...myEntries.map((e) => e.score)) : null,
        },
      };
    },
  }),

  playChallenge: defineAction({
    description: "挑戰今日每日挑戰：固定種子同條件、伺服器結算利潤上榜，一人一天一次；訪客可試玩一次不上榜不領獎。",
    request: z.object({
      ...authFields,
      today: todayArg,
      prep: z.number().int().min(15).max(90),
      pricePct: z.number().int().min(-20).max(30),
      focus: z.enum(["quality", "speed", "balanced"]),
    }),
    response: z.object({
      score: z.number(), served: z.number(), itemsSold: z.number(),
      waste: z.number(), revenue: z.number(), rank: z.number(),
      totalPlayers: z.number(), reward: z.number(),
      trial: z.boolean().default(false),
    }),
    async handler(ctx, args) {
      const today = validToday(args.today);
      const { account, state } = await loadAccount(ctx, args);
      const db = ctx.db<typeof schema>();
      if (isGuestUsername(account.username)) {
        // 訪客試玩：同一組條件、一天一次，不上榜、不領參賽獎勵；
        // 名次是「若上榜約第幾名」，引導轉正式帳號正式挑戰。
        if (state.challengeTrialDate === today) {
          throw new Error("今天試玩過了，轉正式帳號就能正式挑戰上榜（進度完整保留）");
        }
        const trialResult = simulateChallenge(today, args.prep, args.pricePct, args.focus);
        state.challengeTrialDate = today;
        state.lastSeenAt = Date.now();
        await mustSaveState(ctx, account, state);
        const trialEntries = await db.select().from(schema.challengeEntries)
          .where(eq(schema.challengeEntries.date, today));
        const trialRank = trialEntries.filter((e) => e.score > trialResult.profit).length + 1;
        return {
          score: trialResult.profit, served: trialResult.served,
          itemsSold: trialResult.itemsSold, waste: trialResult.waste,
          revenue: trialResult.revenue, rank: trialRank,
          totalPlayers: trialEntries.length, reward: 0, trial: true,
        };
      }
      const existing = await db.select().from(schema.challengeEntries)
        .where(and(
          eq(schema.challengeEntries.accountId, account.id),
          eq(schema.challengeEntries.date, today),
        ));
      if (existing.length > 0) {
        throw new Error("今天已經挑戰過了，明天換一組新條件再來");
      }
      const result = simulateChallenge(today, args.prep, args.pricePct, args.focus);
      // 每日挑戰連勝：連續天數挑戰獎勵加成（每天回來挑戰的理由）
      state.challengeStreak = state.challengeLastDate === yesterdayOf(today)
        ? state.challengeStreak + 1 : 1;
      state.challengeLastDate = today;
      const challengeReward = CHALLENGE_REWARD
        + Math.min(state.challengeStreak - 1, 10) * 20;
      // 參賽獎勵先入帳（樂觀併發擋雙分頁重複領），再寫成績；
      // 成績有唯一索引，競態下第二筆寫不進去。
      state.money += challengeReward;
      state.lastSeenAt = Date.now();
      await mustSaveState(ctx, account, state);
      try {
        await db.insert(schema.challengeEntries).values({
          id: randomHex(12), accountId: account.id, date: today,
          score: result.profit, served: result.served,
          itemsSold: result.itemsSold, waste: result.waste,
          prep: args.prep, pricePct: args.pricePct, focus: args.focus,
        });
      } catch {
        throw new Error("今天已經挑戰過了，明天換一組新條件再來");
      }
      const entries = await db.select().from(schema.challengeEntries)
        .where(eq(schema.challengeEntries.date, today))
        .orderBy(desc(schema.challengeEntries.score), desc(schema.challengeEntries.served));
      const rank = entries.findIndex((e) => e.accountId === account.id) + 1;
      ctx.invalidateQueries();
      return {
        score: result.profit, served: result.served,
        itemsSold: result.itemsSold, waste: result.waste,
        revenue: result.revenue, rank,
        totalPlayers: entries.length, reward: challengeReward, trial: false,
      };
    },
  }),

  // Donate（支持老闆）：連結/目標/已募由 Space 擁有者在遊戲內維護，
  // 所有玩家讀同一份；還沒設定連結時面板顯示「即將開放」與完整規劃。
  getDonate: defineAction({
    description: "讀取支持老闆（Donate）設定：贊助連結、目標與已募金額。",
    request: z.object({}),
    response: z.object({
      url: z.string(), goal: z.number(), raised: z.number(),
      note: z.string(), isOwner: z.boolean(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.appConfig);
      const get = (key: string) => rows.find((r) => r.key === key)?.value ?? "";
      const num = (key: string) => {
        const n = Number(get(key));
        return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
      };
      return {
        url: get("donate_url"), goal: num("donate_goal"),
        raised: num("donate_raised"), note: get("donate_note"),
        isOwner: ctx.viewer?.isOwner === true,
      };
    },
  }),

  setDonate: defineAction({
    description: "設定支持老闆（Donate）連結、目標與已募金額，僅 Space 擁有者可改。",
    request: z.object({
      url: z.string().trim().max(500),
      goal: z.number().int().min(0).max(10_000_000),
      raised: z.number().int().min(0).max(10_000_000),
      note: z.string().trim().max(200),
    }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      if (ctx.viewer?.isOwner !== true) {
        return { ok: false, message: "只有 Space 擁有者能改贊助設定" };
      }
      if (args.url) {
        let parsed: URL;
        try { parsed = new URL(args.url); } catch {
          return { ok: false, message: "連結格式不對，貼上完整的 https:// 網址" };
        }
        if (parsed.protocol !== "https:") {
          return { ok: false, message: "贊助連結必須是 https:// 開頭" };
        }
      }
      const db = ctx.db<typeof schema>();
      const entries: [string, string][] = [
        ["donate_url", args.url],
        ["donate_goal", String(args.goal)],
        ["donate_raised", String(args.raised)],
        ["donate_note", args.note],
      ];
      for (const [key, value] of entries) {
        await db.insert(schema.appConfig).values({ key, value })
          .onConflictDoUpdate({ target: schema.appConfig.key, set: { value } });
      }
      ctx.invalidateQueries();
      return {
        ok: true,
        message: args.url ? "贊助連結已上線，玩家看得到了" : "已存檔（連結空白 = 即將開放）",
      };
    },
  }),

  getLaunchInfo: defineAction({
    description: "讀取公開上線資訊：支援聯絡方式、贊助是否開通，以及擁有者上線清單與帳號統計。",
    request: z.object({}),
    response: z.object({
      supportContact: z.string(),
      donateConfigured: z.boolean(),
      domainReady: z.boolean(),
      backupChecked: z.boolean(),
      isOwner: z.boolean(),
      formalAccounts: z.number(),
      guestAccounts: z.number(),
      staleGuestAccounts: z.number(),
      challengeEntries: z.number(),
    }),
    async handler(ctx) {
      const cfg = await getConfigMap(ctx);
      const isOwner = ctx.viewer?.isOwner === true;
      let formalAccounts = 0;
      let guestAccounts = 0;
      let staleGuestAccounts = 0;
      let challengeEntries = 0;
      if (isOwner) {
        const db = ctx.db<typeof schema>();
        const rows = await db.select({
          username: schema.accounts.username,
          updatedAt: schema.accounts.updatedAt,
        }).from(schema.accounts);
        const cutoff = Date.now() - GUEST_RETENTION_MS;
        for (const row of rows) {
          if (isGuestUsername(row.username)) {
            guestAccounts += 1;
            if (row.updatedAt.getTime() < cutoff) staleGuestAccounts += 1;
          } else {
            formalAccounts += 1;
          }
        }
        challengeEntries = (await db.select({ id: schema.challengeEntries.id })
          .from(schema.challengeEntries)).length;
      }
      return {
        supportContact: cfg.get("support_contact") ?? "",
        donateConfigured: Boolean(cfg.get("donate_url")),
        domainReady: cfg.get("launch_domain_ready") === "1",
        backupChecked: cfg.get("launch_backup_checked") === "1",
        isOwner,
        formalAccounts,
        guestAccounts,
        staleGuestAccounts,
        challengeEntries,
      };
    },
  }),

  setLaunchInfo: defineAction({
    description: "設定支援聯絡方式與公開上線清單勾選，僅 Space 擁有者可改。",
    request: z.object({
      supportContact: z.string().trim().max(200),
      domainReady: z.boolean(),
      backupChecked: z.boolean(),
    }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      if (ctx.viewer?.isOwner !== true) {
        return { ok: false, message: "只有 Space 擁有者能改上線設定" };
      }
      if (!validSupportContact(args.supportContact)) {
        return { ok: false, message: "支援聯絡請填 Email 或 https:// 開頭的網址" };
      }
      await setConfigEntries(ctx, [
        ["support_contact", args.supportContact],
        ["launch_domain_ready", args.domainReady ? "1" : "0"],
        ["launch_backup_checked", args.backupChecked ? "1" : "0"],
      ]);
      ctx.invalidateQueries();
      return { ok: true, message: "上線設定已儲存" };
    },
  }),

  cleanupStaleGuests: defineAction({
    description: "立即清除超過 90 天未遊玩的訪客存檔，僅 Space 擁有者可執行。",
    request: z.object({}),
    response: z.object({ ok: z.boolean(), message: z.string(), deleted: z.number() }),
    async handler(ctx) {
      if (ctx.viewer?.isOwner !== true) {
        return { ok: false, message: "只有 Space 擁有者能清理訪客存檔", deleted: 0 };
      }
      const deleted = await cleanupStaleGuestAccounts(ctx);
      return {
        ok: true,
        message: deleted > 0 ? `已清除 ${deleted} 個久未遊玩的訪客存檔` : "沒有需要清除的訪客存檔",
        deleted,
      };
    },
  }),

  changePassword: defineAction({
    description: "正式帳號更改密碼：驗證目前密碼後換新密碼，並讓其他裝置的登入失效。",
    request: z.object({
      ...authFields,
      currentPassword: z.string().min(1).max(72),
      newPassword: z.string().min(8).max(72),
    }),
    response: z.object({ ok: z.boolean(), message: z.string(), token: z.string() }),
    async handler(ctx, args) {
      const { account } = await loadAccount(ctx, args);
      if (isGuestUsername(account.username)) {
        return { ok: false, message: "訪客還沒有密碼，先轉成正式帳號", token: "" };
      }
      if (account.passwordHash !== await hashPassword(args.currentPassword, account.salt)) {
        return { ok: false, message: "目前密碼不正確", token: "" };
      }
      if (args.currentPassword === args.newPassword) {
        return { ok: false, message: "新密碼不能和目前密碼一樣", token: "" };
      }
      const db = ctx.db<typeof schema>();
      const salt = randomHex(8);
      await db.update(schema.accounts)
        .set({
          passwordHash: await hashPassword(args.newPassword, salt),
          salt,
          failedAttempts: 0,
          lockedUntil: 0,
          updatedAt: new Date(),
        })
        .where(eq(schema.accounts.id, account.id));
      // 換新 session token：目前裝置用新 token 繼續，其他裝置舊 token 失效。
      const token = await issueToken(ctx, account.id);
      ctx.invalidateQueries();
      return { ok: true, message: "密碼已更新，其他裝置需要重新登入", token };
    },
  }),

  exportMyData: defineAction({
    description: "匯出自己的帳號與遊戲資料 JSON（不含密碼雜湊與登入 token）。",
    request: z.object({ ...authFields }),
    response: z.object({
      filename: z.string(),
      content: z.string(),
      exportedAt: z.string(),
    }),
    async handler(ctx, args) {
      const { account, state } = await loadAccount(ctx, args);
      const db = ctx.db<typeof schema>();
      const entries = await db.select().from(schema.challengeEntries)
        .where(eq(schema.challengeEntries.accountId, account.id))
        .orderBy(desc(schema.challengeEntries.date));
      const exportedAt = new Date().toISOString();
      const payload = {
        game: "老闆來一份",
        exportVersion: 1,
        exportedAt,
        account: {
          username: isGuestUsername(account.username) ? "訪客" : account.username,
          isGuest: isGuestUsername(account.username),
          createdAt: account.createdAt.toISOString(),
          updatedAt: account.updatedAt.toISOString(),
        },
        state,
        challengeEntries: entries.map((e) => ({
          date: e.date,
          score: e.score,
          served: e.served,
          itemsSold: e.itemsSold,
          waste: e.waste,
          prep: e.prep,
          pricePct: e.pricePct,
          focus: e.focus,
          createdAt: e.createdAt.toISOString(),
        })),
        note: "這是個人資料備份紀錄，不含密碼或登入憑證；為避免竄改排行榜，匯出檔不能直接匯入覆蓋進度。",
      };
      return {
        filename: `laoban-backup-${exportedAt.slice(0, 10)}.json`,
        content: JSON.stringify(payload, null, 2),
        exportedAt,
      };
    },
  }),

  deleteAccount: defineAction({
    description: "永久刪除自己的帳號、遊戲進度與每日挑戰成績，無法復原。",
    request: z.object({
      ...authFields,
      password: z.string().max(72).default(""),
      confirmText: z.string().trim().max(20).default(""),
    }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      const { account } = await loadAccount(ctx, args);
      if (isGuestUsername(account.username)) {
        if (args.confirmText !== "刪除帳號") {
          return { ok: false, message: "請輸入「刪除帳號」確認" };
        }
      } else if (account.passwordHash !== await hashPassword(args.password, account.salt)) {
        return { ok: false, message: "密碼不正確，帳號未刪除" };
      }
      const db = ctx.db<typeof schema>();
      await db.delete(schema.challengeEntries)
        .where(eq(schema.challengeEntries.accountId, account.id));
      await db.delete(schema.accounts)
        .where(eq(schema.accounts.id, account.id));
      ctx.invalidateQueries();
      return { ok: true, message: "帳號與遊戲資料已永久刪除" };
    },
  }),

  submitDiagCapture: defineAction({
    description: "上傳一張問題回報截圖與顯示診斷，回傳短編號，玩家把編號告訴 Muse 即可憑編號讀回。",
    request: z.object({
      ...authFields,
      imageBase64: z.string().min(1000).max(2_100_000),
      diagJson: z.string().max(20_000).default("{}"),
    }),
    response: z.object({ ok: z.boolean(), code: z.string(), message: z.string() }),
    async handler(ctx, args) {
      const { account } = await loadAccount(ctx, args);
      const db = ctx.db<typeof schema>();
      const recent = await db.select().from(schema.diagCaptures)
        .where(eq(schema.diagCaptures.accountId, account.id))
        .orderBy(desc(schema.diagCaptures.createdAt)).limit(1);
      if (recent[0] && Date.now() - recent[0].createdAt.getTime() < 5000) {
        return { ok: false, code: recent[0].id, message: "剛擷取過，5 秒後再試" };
      }
      const { bytes, contentType } = decodeBase64Image(args.imageBase64);
      let diagJson = "{}";
      try {
        const parsed: unknown = JSON.parse(args.diagJson);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          diagJson = JSON.stringify(parsed);
        }
      } catch { /* 診斷壞掉不擋截圖，存空物件 */ }
      const imageSha256 = await sha256BytesHex(bytes);
      let code = captureCode();
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const exists = await db.select({ id: schema.diagCaptures.id })
          .from(schema.diagCaptures).where(eq(schema.diagCaptures.id, code));
        if (exists.length === 0) break;
        code = captureCode();
      }
      const blobKey = `diag-captures/${code}.${contentType === "image/png" ? "png" : "jpg"}`;
      await ctx.blobs.put(blobKey, bytes, { contentType });
      await db.insert(schema.diagCaptures).values({
        id: code,
        accountId: account.id,
        username: isGuestUsername(account.username) ? "訪客" : account.username,
        imageBlobKey: blobKey,
        imageSha256,
        diagJson,
      });
      // 每個帳號只留最近 10 張，舊截圖連 blob 一起清掉不佔空間。
      const mine = await db.select().from(schema.diagCaptures)
        .where(eq(schema.diagCaptures.accountId, account.id))
        .orderBy(desc(schema.diagCaptures.createdAt));
      for (const old of mine.slice(10)) {
        await db.delete(schema.diagCaptures).where(eq(schema.diagCaptures.id, old.id));
        try { await ctx.blobs.delete(old.imageBlobKey); } catch { /* blob 已不在也沒關係 */ }
      }
      ctx.invalidateQueries();
      return { ok: true, code, message: `已擷取，編號 ${code}` };
    },
  }),

  analyzeDiagCapture: defineAction({
    description: "判讀一張已上傳的回報截圖（人物是否可見），結果存回該編號；僅 Space 擁有者觸發。",
    request: z.object({
      ...authFields,
      code: z.string().trim().min(4).max(12),
      imageBase64: z.string().min(1000).max(2_100_000),
    }),
    response: z.object({ ok: z.boolean(), summary: z.string() }),
    async handler(ctx, args) {
      const { account } = await loadAccount(ctx, args);
      if (ctx.viewer?.isOwner !== true) return { ok: false, summary: "" };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.diagCaptures)
        .where(eq(schema.diagCaptures.id, args.code.toUpperCase()));
      const row = rows[0];
      if (!row || row.accountId !== account.id) return { ok: false, summary: "" };
      if (row.verdictJson) {
        try {
          const v = JSON.parse(row.verdictJson) as { summary?: unknown };
          return { ok: true, summary: typeof v.summary === "string" ? v.summary : "" };
        } catch { /* 壞掉就重判 */ }
      }
      const { bytes, contentType } = decodeBase64Image(args.imageBase64);
      if (await sha256BytesHex(bytes) !== row.imageSha256) {
        return { ok: false, summary: "" };
      }
      try {
        const verdict = await ctx.inference.complete(
          "這是夜市攤位經營遊戲的場景截圖（3D 攤位＋像素人物立牌，底部有一條診斷文字）。"
          + "請判讀：畫面中有沒有看得到像素人物身體（櫃檯後員工、攤位前排隊/走動客人）？"
          + "大約幾位？有沒有只有圖示/泡泡浮著卻沒有人物身體、整片黑或空白、人物被切一半等異常？"
          + "summary 用繁體中文一句話講結論，anomalies 列出異常（沒有就寫「無」）。",
          {
            schema: z.object({
              charactersVisible: z.boolean(),
              approxCount: z.number(),
              summary: z.string(),
              anomalies: z.string(),
            }),
            images: [{
              dataBase64: args.imageBase64,
              mimeType: contentType === "image/png" ? "image/png" : "image/jpeg",
              filename: `capture-${row.id}.${contentType === "image/png" ? "png" : "jpg"}`,
            }],
            timeout_secs: 60,
          },
        );
        const stored = {
          charactersVisible: verdict.charactersVisible,
          approxCount: Math.max(0, Math.min(99, Math.round(verdict.approxCount))),
          summary: verdict.summary.slice(0, 300),
          anomalies: verdict.anomalies.slice(0, 300),
        };
        await db.update(schema.diagCaptures)
          .set({ verdictJson: JSON.stringify(stored) })
          .where(eq(schema.diagCaptures.id, row.id));
        ctx.invalidateQueries();
        return { ok: true, summary: stored.summary };
      } catch {
        return { ok: false, summary: "" };
      }
    },
  }),

  listDiagCaptures: defineAction({
    description: "讀回問題回報擷取（截圖網址＋診斷＋判讀）；擁有者看全部，玩家只看自己的，可用編號篩選。",
    request: z.object({
      accountId: z.string().min(1).max(64).optional(),
      token: z.string().min(1).max(128).optional(),
      code: z.string().trim().max(12).optional(),
    }),
    response: z.object({
      captures: z.array(z.object({
        code: z.string(),
        username: z.string(),
        createdAt: z.string(),
        imageUrl: z.string(),
        diagJson: z.string(),
        verdictJson: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      let rows: (typeof schema.diagCaptures.$inferSelect)[];
      if (args.code) {
        // 編號本身就是鑰匙：玩家把編號告訴 Muse，Muse 憑編號讀回，
        // 不依賴呼叫者身分；沒編號不能列清單（下方擁有者/本人限定）。
        rows = await db.select().from(schema.diagCaptures)
          .where(eq(schema.diagCaptures.id, args.code.toUpperCase()));
      } else if (ctx.viewer?.isOwner === true) {
        rows = args.code
          ? await db.select().from(schema.diagCaptures)
            .where(eq(schema.diagCaptures.id, args.code.toUpperCase()))
          : await db.select().from(schema.diagCaptures)
            .orderBy(desc(schema.diagCaptures.createdAt)).limit(20);
      } else if (args.accountId && args.token) {
        const { account } = await loadAccount(ctx, { accountId: args.accountId, token: args.token });
        rows = args.code
          ? await db.select().from(schema.diagCaptures)
            .where(and(
              eq(schema.diagCaptures.id, args.code.toUpperCase()),
              eq(schema.diagCaptures.accountId, account.id),
            ))
          : await db.select().from(schema.diagCaptures)
            .where(eq(schema.diagCaptures.accountId, account.id))
            .orderBy(desc(schema.diagCaptures.createdAt)).limit(20);
      } else {
        return { captures: [] };
      }
      const captures = [];
      for (const row of rows) {
        let imageUrl = "";
        try { imageUrl = await ctx.blobs.getUrl(row.imageBlobKey); } catch { /* 截圖遺失仍回診斷 */ }
        captures.push({
          code: row.id,
          username: row.username,
          createdAt: row.createdAt.toISOString(),
          imageUrl,
          diagJson: row.diagJson,
          verdictJson: row.verdictJson ?? "",
        });
      }
      return { captures };
    },
  }),

  resetGame: defineAction({
    description: "重置遊戲，從一人小攤重新開始。",
    request: z.object({ ...authFields }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const { account, state: old } = await loadAccount(ctx, args);
      const state = freshState();
      state.stallName = old.stallName; // keep the custom sign on reset
      // 每日登入是帳號層級的：重置不重領今日獎勵、連續天數不歸零
      state.lastDailyDate = old.lastDailyDate;
      state.streak = old.streak;
      state.lastSeenAt = Date.now();
      await mustSaveState(ctx, account, state);
      // 重置連挑戰成績一起清：不讓舊成績佔榜，也能當天重新挑戰
      const db = ctx.db<typeof schema>();
      await db.delete(schema.challengeEntries)
        .where(eq(schema.challengeEntries.accountId, account.id));
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
