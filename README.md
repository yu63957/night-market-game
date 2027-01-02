# 老闆來一份

**從一人小攤・賣成夜市傳說**

![主視覺](docs/images/hero.webp)

一款台灣夜市攤位經營遊戲：備料、定價、開攤、招呼客人、調度員工、擴充攤位，從最小的縣市一路挑戰全台 22 縣市，拚下「台灣夜市王」。

- HD-2D 場景（Three.js / WebGL）＋粗顆粒復古像素角色，手機、平板、電腦皆可玩
- 51 種客人、51 種員工圖鑑收集，稀有客人專屬卡面
- 22 縣市分級挑戰，每縣市 3 道在地小吃、專屬 S 徽章
- 訪客直接玩，或建立帳號跨裝置保存（存檔在你自己的伺服器）

| 主畫面 | 備料定價 | 縣市地圖挑戰 |
| --- | --- | --- |
| ![主畫面](docs/images/main.jpg) | ![備料](docs/images/prep.jpg) | ![地圖](docs/images/map.jpg) |


> **2027-01-02g 更新（Windows 修復）**：移除 Tailwind native plugin（Bun 1.5 Windows 建置 `Attempted to assign to readonly property`），CSS 改預先編譯靜態檔，安裝/建置零 native binding；`play.cmd` 改純 ASCII，避免中文亂碼被當指令。請重新下載 ZIP、解壓到新資料夾、雙擊 `play.cmd`，等黑窗顯示 Server ready，不要關黑窗。
>
> **2027-01-02e 更新**：22 縣市各有專屬夜市背景（連江石屋藍眼淚、澎湖跨海大橋、台北 101 士林牌樓等），進駐哪個縣市場景就換哪張，地圖有背景預覽與地標說明。
>
> **2027-01-02d 更新**：員工手動排休不再被自動排班解除、成長面板背景與體力條修復、開攤設定不自動跳出、36 筆標記圖（225 幀）與白邊第二階段去背（918 幀）同步、第一晚小朋友引導（指引泡泡＋賣出進度＋2x 提前開放）、紫卡特寫人名牌、沒買到不收藏、叫賣即時回饋、左側卡人修復。

---

## 🚀 一鍵安裝遊玩

### Windows
1. 下載本專案（GitHub 頁面 **Code → Download ZIP**，或 `git clone`）
2. 解壓縮後**雙擊 `play.cmd`**
3. 首次會自動安裝 [Bun](https://bun.sh/) 與相依套件、建置並啟動，瀏覽器自動開啟 <http://localhost:3000>

### macOS / Linux
```bash
git clone https://github.com/yu63957/night-market-game.git
cd night-market-game
./play.sh
```
首次會自動安裝 Bun 與相依套件，啟動後開啟 <http://localhost:3000>。

### Docker（一鍵部署）
```bash
git clone https://github.com/yu63957/night-market-game.git
cd night-market-game
docker compose up -d --build
```
開啟 <http://localhost:3000> 即可玩。存檔在 Docker volume `game-data`，重啟不遺失。停止：`docker compose down`（加 `-v` 會連存檔一起刪）。

### 手動安裝
需求：[Bun](https://bun.sh/) 1.3+、支援 WebGL 的現代瀏覽器。
```bash
bun install --frozen-lockfile   # 安裝相依（全部公開 registry，無本機路徑相依）
bun run build                   # 建置前端
bun run start                   # 建置 + 啟動（http://localhost:3000）
# 或開發模式：
bun run dev
```

| 指令 | 用途 |
| --- | --- |
| `bun run start` | 建置並啟動遊戲（埠 3000） |
| `bun run dev` | 開發模式（server 自動重啟） |
| `bun run build` | 只建置前端到 `client/dist/` |
| `bun run typecheck` | TypeScript 型別檢查 |
| `bun run db:backup` | 備份存檔資料庫到 `data/backups/` |

環境變數：`PORT`（預設 3000）、`HOST`（預設 0.0.0.0）、`DATA_DIR`（預設 `./data`）、`ADMIN_TOKEN`（選填；設定後帶 `x-admin-token` 標頭的請求可維護贊助/上線資訊）。

---

## 🎮 遊戲說明

![開場](docs/images/title.jpg)

### 目標
經營夜市攤位賺錢、累積聲望、升級攤位與菜單，在 22 縣市逐一拿下 S 級評價，成為**台灣夜市王**。

### 一晚流程
1. **調整備料**：決定今晚備多少份、賣什麼、定什麼價。備太多浪費成本、備太少客人買不到；定價太高客人走掉、太低賺不到——取捨是核心。
2. **開攤營業**：客人走進畫面排隊點餐，看頭上需求與表情判斷狀況；員工依分工（點餐／製作／給餐）自動工作，體力隨忙碌消耗。
3. **即時操作**：按「補給」回員工體力並加速；按住畫面「叫賣」拉客人。隨機事件與翻牌會出現，三張翻牌全開、選一張生效。
4. **收攤結算**：看賣了多少、賺賠、好評與走掉的客人，再決定明天怎麼調整。

### 長期經營
- **成長**：升級攤位（Lv1–Lv6）、解鎖菜色與佈置，外觀跟著變好
- **員工**：招募、訓練、排崗位；體力歸零強制休息，老闆可硬撐但效率下降
- **圖鑑**：客人與員工各 51 種，未收集是剪影，成功交易後點亮
- **任務**：每日／每週任務、登入月曆、里程碑、每日挑戰與排行榜

### 縣市挑戰
22 縣市依夜市規模分 5 個難度，從連江、澎湖、金門起步，最後挑戰台中逢甲、台北士林。同難度任一縣市拿到 **S 級**（攤位等級＋縣市營收＋聲望）解鎖下一級全部縣市，並獲得該縣市專屬像素徽章。每縣市有 3 道在地小吃（基隆鼎邊銼、台南牛肉湯、彰化肉圓、宜蘭三星蔥油餅…），進駐自動解鎖、只能當地賣。換縣市等於重新開始經營，員工與圖鑑保留。22 縣市全 S = 台灣夜市王。

### 操作
| 操作 | 方式 |
| --- | --- |
| 備料／定價 | 開攤前點「調整備料」，滑桿決定份量與價格 |
| 開攤 | 點下方「開攤」 |
| 補給 | 營業中點「補給」（花錢回體力＋加速，有冷卻） |
| 叫賣 | 營業中按住／連點畫面 |
| 翻牌 | 三張全開，點一張選定 |
| 面板 | 上方圖示：成長／員工／菜單／佈置／地圖；右上齒輪為設定 |
| 速度 | 第 3 晚解鎖 2 倍速、第 7 晚 4 倍速、第 10 晚跳過結算 |

---

## 💾 存檔與備份
- 資料庫自動建立在 `data/game.db`（SQLite），首次啟動自動跑 `drizzle/` migrations，不用手動建表
- 備份：`bun run db:backup` → `data/backups/game-<時間>.db`；還原把備份檔改名覆蓋 `data/game.db` 後重啟
- Docker 存檔在 volume `game-data`；備份可用 `docker compose exec game bun run db:backup`

## 🛠 疑難排解
| 問題 | 解法 |
| --- | --- |
| 埠 3000 被占用 | `PORT=3001 bun run start`，開 http://localhost:3001 |
| Windows 雙擊沒反應 | 右鍵 `play.cmd` → 以系統管理員身分執行；或先手動裝 [Bun](https://bun.sh/) 再雙擊 |
| Windows 開 localhost:3000 空白/沒東西 | 重新下載最新 ZIP 解壓到新資料夾再雙擊 `play.cmd`；等黑窗顯示「伺服器已就緒」才會自動開瀏覽器，**不要關黑窗**（關掉遊戲就停）。仍空白：開 <http://localhost:3000/api/health>，有回應就等 3 秒重新整理（Ctrl+Shift+R）；沒回應看黑窗與同資料夾 `server.log` 的錯誤，常見是埠 3000 被占用或防火牆擋住，截圖回報 |
| 解壓路徑 | 放一般資料夾即可（含空格/中文可）；不要直接在 ZIP 預覽裡雙擊，先完整解壓縮 |
| 畫面黑/人物不見 | 瀏覽器需支援 WebGL；更新瀏覽器、關閉省電模式，強制重新整理（Ctrl+Shift+R） |
| 想重置進度 | 遊戲內設定重置，或停掉伺服器刪 `data/game.db` 後重啟（全部帳號一起清） |
| 區網手機玩 | 電腦啟動後，手機開 `http://<電腦區網IP>:3000` |

## 專案結構
```
client/    React 前端（遊戲畫面、HD-2D 場景、圖集素材）
server/    Bun HTTP API（src/http.ts）＋遊戲邏輯（src/actions.ts）＋schema
drizzle/   SQLite migrations（自動套用）
scripts/   備份工具
docs/      README 圖片
play.cmd / play.sh   一鍵啟動（Windows / macOS・Linux）
Dockerfile / docker-compose.yml   一鍵部署
```

技術：Bun + React 19 + Three.js + Drizzle ORM + SQLite（bun:sqlite），無任何平台專屬相依。問題回報截圖的 AI 判讀在獨立版停用（不影響遊玩）。

## 授權
MIT License 開源，見 [LICENSE](LICENSE)。歡迎 Fork 與 Pull Request，見 [CONTRIBUTING.md](CONTRIBUTING.md)。
