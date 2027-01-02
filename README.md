# 老闆來一份

**從一人小攤・賣成夜市傳說**

一款台灣夜市攤位經營遊戲：白天備料、晚上開攤，在人來人往的夜市裡招呼客人、調度員工、擴充攤位，從最小的縣市一路挑戰到全台 22 縣市，拚下「台灣夜市王」的稱號。

- 畫面：HD-2D（Three.js / WebGL）場景＋粗顆粒復古像素角色，手機與電腦皆可玩
- 角色：51 種客人、51 種員工，圖鑑收集
- 存檔：訪客遊玩（進度存在該裝置）或建立帳號（跨裝置保存）

---

## 遊戲說明

### 目標

經營你的夜市攤位賺錢、累積聲望、升級攤位與菜單，並在縣市挑戰中逐一拿下全台 22 個縣市的 S 級評價，成為台灣夜市王。

### 一晚的流程

1. **調整備料**：開攤前決定今晚備多少份、賣什麼、定什麼價。備太多賣不完會浪費成本，備太少客人排到沒東西買；定價太高客人會走掉，太低賺不到錢——取捨就是這遊戲的核心。
2. **開攤營業**：客人會走進畫面排隊點餐，看他們頭上的需求與表情（開心、不耐煩、想走）判斷狀況。員工依分工（點餐／製作／給餐）自動工作，體力會隨忙碌消耗。
3. **即時操作**：營業中可以按「補給」幫員工回體力加速；按住（或連點）畫面「叫賣」拉客人進來。隨機事件與翻牌會在過程中出現，三張翻牌全開、選一張生效，好壞都要接。
4. **收攤結算**：看今晚賣了多少、賺賠多少、好評與走掉的客人各多少，再決定明天怎麼調整。

### 長期經營

- **成長**：賺錢升級攤位等級、解鎖新菜色與佈置，攤位外觀會跟著變好。
- **員工**：招募與訓練員工、安排崗位；員工體力歸零會被迫休息，老闆本人可以硬撐但效率下降。
- **圖鑑**：客人與員工各 51 種，稀有客人有專屬卡面；未收集的是剪影，成功交易後才點亮。
- **里程碑與任務**：每日／每週任務、登入月曆、里程碑獎勵，推著你一晚一晚玩下去。
- **每日挑戰與排行榜**：固定條件的每日挑戰（正式帳號），成績上排行榜。

### 縣市挑戰

全台 22 縣市依夜市規模由小到大分成 5 個難度級距，從連江、澎湖、金門等小縣市起步，最後挑戰台中、台北等大夜市。

- 每個縣市有自己的代表夜市、人潮、租金與價格容忍度。
- 在該縣市達到 S 級評價（依攤位等級、縣市營收與聲望評定）即可解鎖下一個縣市，並獲得該縣市的 S 徽章。
- 每個縣市有 3 道在地代表小吃（例如基隆鼎邊銼、台南牛肉湯、彰化肉圓、宜蘭三星蔥油餅），進駐該縣市自動解鎖、只能在當地賣；換縣市就換在地菜單。
- 換縣市等於在新地點重新開始經營，但員工與圖鑑收藏會保留。
- 22 縣市全部 S 級 = **台灣夜市王**。

### 操作

| 操作 | 方式 |
| --- | --- |
| 備料／定價 | 開攤前點「調整備料」，用滑桿決定份量與價格 |
| 開攤 | 點畫面下方「開攤」按鈕 |
| 補給 | 營業中點「補給」（花錢回員工體力並加速，有冷卻時間） |
| 叫賣 | 營業中按住／連點畫面（手機在右下角） |
| 翻牌 | 三張全開，點一張選定，不用二次確認 |
| 功能面板 | 畫面上方圖示：成長／員工／菜單／佈置／縣市地圖；右上齒輪為設定 |

---

## 安裝說明

> **先看這段**：這份原始碼是 **Muse Space 版**，原本跑在 Muse 平台裡，由平台提供主機、資料庫與前後端通訊（`@hatch/space-sdk`）。它不是下載下來就能直接 `bun install && bun run dev` 的獨立專案——`package.json` 裡沒有 `dev`／`start` 指令，且部分相依套件指向 Muse 環境內的本機路徑（`file:/opt/hatch/...`、`file:/home/hatch/workspace/space-deps/...`），在一般電腦上安裝會失敗。差異與處理方式見下方「Muse Space 版與獨立版的差異」。

### 專案結構

```
client/          React 前端（src/ 含遊戲畫面、HD-2D 場景、圖集素材）
server/          後端 actions 與資料庫 schema（src/actions.ts、src/schema.ts）
drizzle/         資料庫 migrations（0001–0007）
docs/            開發紀錄（DATA-PLAN.md、AGENTS.md）
package.json     相依套件與指令
space.json       Muse Space 設定（名稱、進入點）
icon.webp        遊戲圖示
```

角色素材已打包成 12 張圖集（`client/src/assets/atlas/`，客人 51×10 幀＋員工 51×8 幀），其餘為事件／翻牌插圖、縣市徽章、場景圖與台灣地圖。匯出不含玩家存檔、帳號資料與資料庫檔案，第一次啟動會是全新進度。

### 需求

- [Bun](https://bun.sh/)（`package.json` 的 `packageManager` 為 `bun@1.3.10`）
- 現代瀏覽器（需支援 WebGL；手機或電腦皆可）
- 若要在 Muse 以外執行：需自行處理下方「差異」一節的相依與後端接線

### 安裝與指令

`package.json` 實際定義的指令只有以下四個（沒有 `dev`、`start`、`test`）：

```bash
bun install          # 安裝相依套件（見下方注意事項）
bun run build        # 建置後端 + 前端
bun run build:server # 只建置後端（server/src/actions.ts → server/dist/actions.js）
bun run build:client # 只建置前端（client/build.mjs → client/dist/）
bun run typecheck    # TypeScript 型別檢查（client + server）
```

注意事項：

- `bun install` 在 Muse 環境外會因為 `file:` 本機路徑相依（`@hatch/space-sdk`、`three`、`lucide-react`、`@types/three` 及 `overrides` 內的套件）找不到檔案而失敗。`three`、`lucide-react`、`@types/three` 可改回 npm registry 的一般版本號；`@hatch/space-sdk` 沒有公開版本，是 Muse 平台專屬套件。
- 前端建置（`client/build.mjs`）呼叫的是 `@hatch/space-sdk/build` 的 `buildClient()`，同樣依賴 Muse SDK。
- 後端 `server/src/actions.ts` 以 `defineAction` 定義所有遊戲邏輯（帳號、存檔、結算、縣市挑戰、排行榜等），資料庫為 SQLite，結構在 `server/src/schema.ts`，建表 SQL 在 `drizzle/`。Muse 平台負責執行這些 actions 並提供資料庫；獨立執行時需要自己接一層 HTTP API 與資料庫連線。
- 前端透過 `@hatch/space-sdk/client` 的 `createActionClient` 呼叫後端 actions（見 `client/src/api.ts`），獨立版需改成一般的 `fetch` 呼叫。

### Muse Space 版與獨立版的差異

| 項目 | Muse Space 版（本匯出） | 獨立版（GitHub repo） |
| --- | --- | --- |
| 執行環境 | Muse 平台內（Space） | 自己的電腦／伺服器，瀏覽器開 `localhost` |
| 前後端通訊 | `@hatch/space-sdk` 的 actions 機制 | 自建 HTTP API（`server/src/http.ts` 等） |
| 資料庫 | 平台提供的 SQLite（`app.db`，不含在本匯出） | 本機 SQLite 檔，自行備份／migration |
| 相依套件 | 部分為 Muse 環境 `file:` 路徑 | 一般 npm 版本，可直接 `bun install` |
| 啟動方式 | 在 Muse 開啟 Space 即可玩 | 依 repo 的 README（`play` 等指令） |

獨立版在 GitHub：<https://github.com/yu63957/night-market-game>。若要把本匯出的最新內容（縣市挑戰、在地菜單、新角色圖集等）帶進獨立版，需要把 `client/src`、`server/src/actions.ts` 的遊戲邏輯合併過去，並保留獨立版的 HTTP API 接線與 `package.json` 設定，不要直接覆蓋。

### 授權

未授權公開使用。原始碼公開僅供檢視，遊戲素材與程式碼權利歸作者所有。
