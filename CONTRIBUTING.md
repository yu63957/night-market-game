# 貢獻指南

歡迎一起改《老闆來一份》！

## 怎麼跑起來
- Windows：雙擊 `play.cmd`
- macOS / Linux：`./play.sh`
- Docker：`docker compose up -d --build`
- 開 http://localhost:3000

## 怎麼提修改
1. Fork 這個 repo
2. 開新 branch：`git checkout -b feat/你的功能`
3. 修改後確認能跑：`bun run typecheck`、`bun run build`
4. Commit 訊息寫清楚改了什麼
5. 開 Pull Request 到 `main`，說明改動與測試方式

## 注意
- 不要把存檔、資料庫（`data/`）、金鑰 commit 進來
- 角色圖保持粗顆粒復古像素風、比例與基準線一致
- 大改動先開 Issue 討論

## 授權
MIT License，見 [LICENSE](LICENSE)。
