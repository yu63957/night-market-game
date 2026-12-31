import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

// Legacy single save (row id=1). Kept so an existing stall can be claimed
// into the first account instead of being lost when accounts arrive.
export const gameState = sqliteTable("game_state", {
  id: integer("id").primaryKey(),
  stateJson: text("state_json").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// One row per player account: credentials (salted hash + session token
// hash) and that account's own game save as JSON.
export const accounts = sqliteTable("accounts", {
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  salt: text("salt").notNull(),
  tokenHash: text("token_hash"),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: integer("locked_until").notNull().default(0),
  stateJson: text("state_json").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// 全站設定（key/value）：Donate 連結/目標/已募金額由 Space 擁有者
// 在遊戲內「支持老闆」面板維護，所有玩家讀同一份。
export const appConfig = sqliteTable("app_config", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// 每日挑戰成績：固定種子同條件、伺服器結算分數，一人一天一筆。
// 唯一索引擋重複挑戰（洗榜/重打刷分），只計正式帳號（action 層檢查）。
export const challengeEntries = sqliteTable("challenge_entries", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  date: text("date").notNull(), // YYYY-MM-DD（玩家當地日期，伺服器驗證 ±1 天）
  score: integer("score").notNull(), // 挑戰當晚利潤（伺服器結算）
  served: integer("served").notNull(),
  itemsSold: integer("items_sold").notNull(),
  waste: integer("waste").notNull(),
  prep: integer("prep").notNull(),
  pricePct: integer("price_pct").notNull(),
  focus: text("focus").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
}, (t) => [uniqueIndex("challenge_entries_account_date").on(t.accountId, t.date)]);

// 問題回報擷取：玩家按「擷取回報」時把場景截圖（blob）＋顯示診斷
// 一起存進來，給一組短編號；玩家把編號告訴 Muse 就能憑編號讀回
// 截圖與診斷（例如 PC 人物消失時，不用自己截圖貼上）。
// verdictJson 是伺服器視覺判讀結果（人物是否可見等），可能為空。
export const diagCaptures = sqliteTable("diag_captures", {
  id: text("id").primaryKey(), // 短編號，如 K7QX2M
  accountId: text("account_id").notNull(),
  username: text("username").notNull(),
  imageBlobKey: text("image_blob_key").notNull(),
  imageSha256: text("image_sha256").notNull(),
  diagJson: text("diag_json").notNull(),
  verdictJson: text("verdict_json"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
