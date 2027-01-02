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
