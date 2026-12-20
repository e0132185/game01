// 描画の重さに合わせて解像度を自動で上下させる（最適化）。iPhone で重いときは画素数を減らしてなめらかさを優先する。
// 2秒ごとの平均で判断し、遅ければ 0.15 ずつ下げ（下限 minRatio）、十分速ければ少しずつ戻す（上限は設定値）。
export function createAutoResolution(renderer, maxRatio, { minRatio = 0.75, low = 45, high = 57, window = 2 } = {}) {
  let ratio = renderer.getPixelRatio(), t = 0, n = 0, good = 0, last = 0, hidden = false;
  document.addEventListener('visibilitychange', () => { if (document.hidden) hidden = true; });
  const set = r => { ratio = r; renderer.setPixelRatio(r); renderer.setSize(innerWidth, innerHeight, false); };
  // 実時間で測る（sim 用に上限をかけた dt では重い瞬間を見逃すため、#85 レビュー）
  return function tick() {
    const now = performance.now() / 1000, dt = last ? now - last : 0; last = now;
    if (!(dt > 0)) return;
    if (hidden) { hidden = false; return; } // 裏に回っていた間の飛びだけ捨てる。重いだけの長いフレームは数える（#85 レビュー）
    t += dt; n++;
    if (t < window) return;
    const fps = n / t; t = 0; n = 0;
    if (fps < low && ratio > minRatio + 0.01) { set(Math.max(minRatio, ratio - 0.15)); good = 0; }
    else if (fps > high && ratio < maxRatio - 0.01) { if (++good >= 2) { set(Math.min(maxRatio, ratio + 0.1)); good = 0; } }
    else good = 0;
  };
}
