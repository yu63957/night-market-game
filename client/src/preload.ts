// 開場素材預載：loading 期間把全部素材暖進瀏覽器快取，進場後
// 零逐張載入、人物不閃爍。
//
// 人物幀圖只下載進瀏覽器快取、不保留解碼結果：舊版把 690 張解碼圖
// 常駐 JS 參照（約 210MB），桌面多分頁時記憶體吃緊、人物貼圖上傳
// 失敗整體消失。進場後每位角色出生時從快取解碼自己 8-10 幀拼
// atlas，用完即釋放。場景圖/表情同理只暖快取，貼圖在舞台掛載時
// 由快取建立。
export async function warmAssets(
  srcs: string[],
  onProgress: (ratio: number) => void,
): Promise<void> {
  const unique = [...new Set(srcs)];
  let done = 0;
  let lastReport = 0;
  let lastRatio = 0;
  const report = (force = false) => {
    const ratio = unique.length ? done / unique.length : 1;
    const now = performance.now();
    // 進度節流：每張圖都 setState 會讓 loading 期間整棵 React
    // 重繪數百次，反而拖慢載入；最多每 80ms 或 +2% 回報一次。
    if (!force && now - lastReport < 80 && ratio - lastRatio < 0.02) return;
    lastReport = now;
    lastRatio = ratio;
    onProgress(ratio);
  };
  const fetchWarm = async (src: string) => {
    try {
      const r = await fetch(src, { cache: "force-cache" });
      await r.arrayBuffer();
    } catch { /* 快取預熱失敗不擋進場，出生時照常載入 */ }
  };
  const queue = [...unique];
  const worker = async () => {
    for (;;) {
      const src = queue.shift();
      if (!src) return;
      // 單張卡住不擋全部：12 秒放行，該幀到達後 atlas 自動補畫
      await Promise.race([
        fetchWarm(src),
        new Promise<void>((r) => window.setTimeout(r, 12000)),
      ]);
      done += 1;
      report();
    }
  };
  // 小檔案為主（幀圖約 6KB），限制平行度避免 HTTP/2 連線壓力
  await Promise.all(Array.from({ length: 8 }, () => worker()));
  report(true);
  onProgress(1);
}
