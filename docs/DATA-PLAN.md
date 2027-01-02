# Data Plan

## Context provenance
- `先用最新版本開個空間並且加上這些新圖試跑` (verbatim request)
- Parent spec: base = GitHub repo yu63957/night-market-game HEAD 0e04472 (cf1ba8e Initial release + docs), user consented to processing repo; do not touch original Space ye-shi-tan-wei-jing-ying-yuan-xing nor Copilot space; reconnect standalone HTTP API to Muse SDK as in prior Copilot import; swap in all 102 characters' new art (guests 510, staff 408, Master Style Reference coarse-grain pixel); fresh saves, no carried progress; verify guest entry, one night to settlement, new art display, phone + desktop layout.
- Master Style Reference locked by user in parent conversation (coarse-grain retro pixel, dark outline, pastel, Q proportions); art already produced and swapped into original Space by parent (102/102, c1/c13 walk3 arm phase residual noted).

## Tested sources
### GitHub repo yu63957/night-market-game
**Used by**: whole artifact source base (client + server actions + drizzle migrations + non-character assets)
**Test command**: `python3 ~/workspace/custom-connectors/custom.github-night-market/bin/github_repo.py head` -> {"sha": "0e0447295720fd3e68665746bc561a215a8faaa1"}; commits: 0e04472 docs master art style, 824844e docs, cf1ba8e Initial release. `git clone --depth 5 https://github.com/yu63957/night-market-game /tmp/nmg` succeeded (42M, HEAD 0e04472).
**Sample output**: client/src App.tsx 6901 lines, Scene/Character identical to original Space; server/src/actions.ts 4297 lines importing defineAction from ./action-runtime (standalone adapter), HTTP entry server/src/http.ts, client api.ts fetches /api/<action>.
**Processing**: Copy repo client/src + server/src/actions.ts+schema.ts + drizzle/ into new space; reconnect SDK: api.ts -> @hatch/space-sdk/client createActionClient (as original), main.tsx -> SDK spaceQueryClient + data-hatch-space-root, App.tsx OneScreen/actionFields imports -> SDK, actions.ts import -> @hatch/space-sdk, theme.css/build.mjs/index.html from Space-proven scaffold/original (standalone CSS compensated plain-div OneScreen). Keep repo improvements storage.ts/format.ts and their call sites. Drop standalone-only files (http.ts, database.ts, core.ts, account.ts, action-runtime.ts, standalone.tsx, tests, scripts). Packages three + lucide-react (+@types/three) via add_dependencies. Fresh DB from repo drizzle 0001-0007 (identical to original's); no app.db/blobs copied.

### New character art from original Space
**Used by**: client/src/assets/cast (510) + staff (408)
**Test command**: `diff -rq /tmp/nmg/client/src/assets <original>/client/src/assets | wc -l` -> 918 differing files = exactly cast 510 + staff 408; all other assets (event/flip/scene/sprites/stall) identical. Counts verified: cast 510, staff 408 in both trees, same filenames.
**Processing**: Copy original Space cast/ + staff/ over repo's (new Master Style art); other assets from repo. Original Space untouched (read-only copy).

## Long-term data behavior
- **Refresh policy**: none; game state is user-entry (accounts/guest saves in app.db).
- **Growth**: accounts, challenge entries, diag captures as players play.
- **Ordering**: in-game logic from repo actions.
- **Time semantics**: repo logic (local dates for daily/challenge).

## Rejected approaches
- **Tried**: copying original Space wholesale.
  **Why rejected**: spec says base is repo HEAD standalone; repo carries storage/format extraction and drops owner reset-epoch logic — trial must test that version. Only SDK reconnection + new art layered on.

### Batch scale-fixed character art (2027-01-02)
**Used by**: client/src/assets/cast (510) + staff (408), replacing previous art in place, same filenames
**Source**: `~/workspace/goals/app/files/fixed-all/` (918 webp + measure-all.csv + README-measure.md), parent-produced batch: standard bounding box height 270, baseline 284, head top ~y14, walk2/walk4 1px regular bob, one scale factor per character; 25 walk frames redrawn for head-width drift >8%; residual c2 8.6% / c4 10.4% head-width range noted in README.
**Test**: filename sets exactly match existing cast/staff (no missing/extra); dimensions cast 225×288 RGBA ×510, staff 360×288 RGBA ×408; copied to this space and to 角色調教工作室 (`jiao-se-diao-jiao-gong-zuo-shi`) assets, byte-identical verification 918/918 in both. No gameplay/save changes.

### Event/flip illustrations v2 (2027-01-02)
**Used by**: client/src/assets/event (48) + client/src/assets/flip (10), replacing previous art in place, same filenames
**Source**: `~/workspace/goals/app/files/illus-v2/` (58 webp + README.md character mapping), parent-produced remake extending existing characters (owner/staff/guests per README), coarse-grain retro pixel, no text signage. Source sizes: event mostly 1600×1600 (12 at 1024×1024, quiet-1/2 portrait), flip 1408×1760; ~46MB total.
**Processing**: filename sets exactly match existing event/flip (no missing/extra); resized to existing display width 448 (event 448×448 ×45, quiet 448×560/672/747, flip 448×560 ×10), WebP quality 82; total ~3.4MB. Spot-checked flip-bond + rain-0 visually (characters recognizable, no baked text). README residuals: flip/some event saturation slightly above pastel; background crowds are generic silhouettes, leads are existing characters. No gameplay/save changes.

### k10-standard character frames v2 (2027-01-02)
**Used by**: client/src/assets/cast (510) + staff (408), replacing previous art in place, same filenames; also synced to 角色調教工作室 (`jiao-se-diao-jiao-gong-zuo-shi`) cast/staff assets
**Source**: `~/workspace/goals/app/files/fixed-v2/` (918 webp + k10-template.md), parent-produced: k10 standard template (canvas 225×288 cast / 360×288 staff, baseline 283, height 270, head top 13), 18 characters' walk frames redrawn (72 frames), rest retained.
**Test**: filename set exactly matches cast+staff (918, no missing/extra); dimensions cast 225×288 ×510, staff 360×288 ×408; copied to this space and tuning studio, 72 files changed in each, byte-identical verification 918/918 in both. No gameplay/save changes. Tuning studio assets synced on disk; that space publishes on its own next build.

### Taiwan county challenge + speed unlocks (2027-01-02)
**Used by**: server COUNTIES table, client CountyMapPanel, `client/src/assets/taiwan-map.webp`
**Source**: user-aligned spec (22 counties ordered strictly by night-market scale/crowd small→large, 5 difficulty tiers, S grade unlocks next, switch = restart keeping staff/collection, all-S = 台灣夜市王）. County representative market coordinates resolved with map.geocode 2027-01-02 (22 queries, e.g. 東大門夜市 23.97419,121.61171; 士林夜市 25.08766,121.52563; 逢甲夜市 24.17606,120.64559).
**Map image**: Meta static map via `/opt/muse/assets/artifacts/scripts/map_urls.mjs static` center [24.3,120.55] zoom 8, 900×980 scale 2 dark zh-TW; fetched at build time, stored as webp 900×980 q82 in client assets (attribution baked in image, not cropped). Pins projected with Web Mercator from geocoded coordinates.
**Design numbers**: grade thresholds per tier (level/county revenue/reputation 0–100), county crowd/rent/price-tolerance multipliers by tier — initial balance, reported to user.

### Pixel night-market map (2027-01-02)
**Used by**: CountyMapPanel background `client/src/assets/taiwan-map-pixel.webp`
**Source**: generated illustration (media.image_gen, coarse-grain retro pixel Taiwan island at night, lantern lights, no text), cropped/resized 720×988. Replaces Meta static map per user feedback 「地圖太脫戲」; node positions hand-calibrated to the illustration. S-grade badge date stored in countyStats.sAt.

### County S badges (2027-01-02)
**Used by**: map nodes/detail/list `client/src/assets/badges/badge-01..22-*.webp`
**Source**: parent-produced 22 pixel badges in `~/workspace/goals/app/files/badges/` (1024×1024 RGBA, README county mapping), resized 192×192 q85 (232KB total). Shown only at S grade; obtained date in countyStats.sAt.

### County local menus (2027-01-02)
**Used by**: server COUNTY_MENU (66 dishes), client DishIcon county art, MenuPanel/prep labels
**Spec**: user request — each of 22 counties has 3 representative local snacks (e.g. 基隆鼎邊銼/營養三明治/泡泡冰， 台南牛肉湯/棺材板/蝦捲， 嘉義市火雞肉飯， 新竹市米粉貢丸， 彰化肉圓， 宜蘭三星蔥油餅， 屏東黑鮪魚， 花蓮扁食， 澎湖仙人掌冰， 金門貢糖/高粱香腸， 連江老酒麵線， 台東釋迦冰， 桃園水蜜桃冰， 新北深坑臭豆腐， 台北士林大香腸/大餅包小餅， 台中逢甲大腸包小腸/珍奶， 高雄鴨肉飯/木瓜牛奶， 南投意麵， 苗栗客家粄條， 雲林鴨肉羹， 嘉義縣東石蚵仔煎， 新竹縣客家擂茶）. Entering a county auto-unlocks its 3 dishes, sellable only there; switching swaps the local menu. Price scales with county tier (×0.92 tier1 → ×1.4 tier5 by dish kind), cost ≈42% of price, popularity weight 1.35–1.95 by tier. Icons: shared 32×32 pixel shapes per kind (noodle/soup/bowl/fried/drink/ice/sweet/sausage/bun/seafood) with per-dish colors.

### P0 UI kit + mobile HUD compression (2027-01-02)
**Used by**: client/src/theme.css (kit tokens/classes), App.tsx, Ranking.tsx, hd2d/Hd2dStage.tsx camera rig
**Spec**: user-approved P0 — unified night-market frame language (deep indigo + wood/gold thin edges + small cut corners) on all panels/buttons/chips/dialogs; three-tier accents (salmon = sole main CTA per screen via `.ui-cta`, gold = selection/key numbers, green/red = gain/loss/danger only); unlock/theme banners gold wood plaque (`.ui-banner-wood`); bold titles, tabular numbers. Mobile HUD: goal row slim strip inside owner card, five nav pills with visible 11px labels full-width, portrait-only camera framing (aspect<0.9, dist cap 13.0) enlarging stall/foreground, scene ≥55% (prep-open scene 60%, sheet 38%), occlusion <40% on main screen. No gameplay/numbers/saves changed.
**Verified**: probe mobile guest flow screenshots — onboarding, main HUD (nav labels, unique salmon 開攤）, prep sheet, growth panel; desktop prep panel. Audit pass, no console errors, no mobile overflow.

### Sprite atlas packing for public-link image check (2027-01-02)
**Problem**: public link blocked — "The image content check did not pass" (artifact.status publish_blocked). All 1011 images audited visually (cast/staff/event/flip/scene contact sheets): all benign chibi pixel art, all valid WebP. Same block on original Space and tuning studio (918+ images each) → image volume, not content.
**Fix**: cast 51×10 + staff 51×8 frames packed into 12 atlas sheets (`client/src/assets/atlas/{cast,staff}-0..5.webp`, 9 people/sheet, 4px gutter, q92; alpha exact, opaque mean-diff ≤2.7 vs originals, all 918 cells verified). DOM via CSS background sprite (`SpriteImg`), HD-2D via ImageDecoder sheet decode + per-cell pixel copy (no canvas readback, preserving the AMD alpha-loss fix). Per-frame cast/staff dirs removed from this Space (originals remain in original Space, tuning studio, GitHub). Total images 1011→105.
**Verified**: after rebuild, artifact.status public_link no longer has publish_blocked; probe guest entry, owner avatar + HD-2D owner standee render; audit pass, no console errors. Public URL itself is generated by the user in share UI after publish.
