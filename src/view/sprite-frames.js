// 段階 5 の比較「C：3D 背景＋2D スプライト」の、どのコマを出すかの計算（描画なし。Node でテストできる）。
// 絵は右向きで描く。左を向くときは左右反転して使う。
// 接触姿勢（刀が当たる絵）は、動作時間の hitAt（0.4）の時点に来るようにする（docs/character.md §4）。

// 仮の絵（コードで描く）のコマ割り。正式な絵は assets/hero/sprites.json で同じ形に差し替える。
export const DEFAULT_ANIMS = {
  idle: { frames: 4, fps: 5 },
  run: { frames: 6 },             // 2 歩で 1 周（P.walk の 2π）
  slash1: { frames: 6, contact: 2 },
  slash2: { frames: 6, contact: 2 },
  slash3: { frames: 8, contact: 3 },
  dodge: { frames: 3 },
  down: { frames: 1 },
};

const clamp01 = v => Math.max(0, Math.min(1, v));

// 動作の進み具合 k（0〜1）からコマ番号へ。k = hitAt のとき、ちょうど contact のコマになる
export function actionFrame(k, frames, contact, hitAt = 0.4) {
  k = clamp01(k);
  if (contact == null) return Math.min(frames - 1, Math.floor(k * frames));
  if (k < hitAt) return Math.min(contact, Math.floor(k / hitAt * contact));
  return Math.min(frames - 1, contact + Math.floor((k - hitAt) / (1 - hitAt) * (frames - contact)));
}

// sim の主人公 P（読むだけ）と経過時間 t から、動きの名前とコマ番号を返す
export function pickFrame(P, anims, t, cfg) {
  const hitAt = cfg?.attack?.hitAt ?? 0.4;
  if (P.dead) return { anim: 'down', index: 0 };
  if (P.dash > 0) {
    const a = anims.dodge, dur = cfg?.dodge?.dur ?? 0.2;
    return { anim: 'dodge', index: actionFrame(1 - P.dash / dur, a.frames) };
  }
  if (P.swing > 0) {
    const name = ['slash1', 'slash2', 'slash3'][P.combo] || 'slash1', a = anims[name];
    return { anim: name, index: actionFrame(1 - P.swing / P.swingDur, a.frames, a.contact, hitAt) };
  }
  if (P.moving) {
    const a = anims.run, c = ((P.walk % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    return { anim: 'run', index: Math.min(a.frames - 1, Math.floor(c / (2 * Math.PI) * a.frames)) };
  }
  const a = anims.idle;
  return { anim: 'idle', index: Math.floor(t * (a.fps || 5)) % a.frames };
}

// 画面上で左を向いているか。face は sim の向き（+Z が 0）、yaw はカメラの水平の向き。
// カメラ正面に近い向き（|横成分| < 0.2）は、前の向きを保つ（ちらつき防止）
export function facingLeft(face, yaw, prev = false) {
  const side = Math.sin(face - yaw);
  if (Math.abs(side) < 0.2) return prev;
  return side < 0;
}

// 正式な絵の sprites.json を検証する。問題があれば理由（文字列）、なければ null
export function checkSheet(j, width, height) {
  const posInt = v => Number.isInteger(v) && v > 0, nonNeg = v => Number.isInteger(v) && v >= 0;
  if (!j || !posInt(j.frameW) || !posInt(j.frameH)) return 'frameW・frameH は正の整数';
  if (!posInt(width) || !posInt(height) || width % j.frameW || height % j.frameH) return '画像の幅・高さがコマの大きさで割り切れない';
  const cols = width / j.frameW, rows = height / j.frameH;
  for (const n of Object.keys(DEFAULT_ANIMS)) {
    const a = j.anims?.[n];
    if (!a) return n + ' がない';
    if (!nonNeg(a.row) || a.row >= rows) return n + ' の row が範囲外';
    if (!posInt(a.frames) || a.frames > cols) return n + ' の frames が範囲外';
    if (a.contact != null && (!nonNeg(a.contact) || a.contact >= a.frames)) return n + ' の contact が範囲外';
  }
  if (j.foot != null && !(j.foot > 0 && j.foot <= 1)) return 'foot は 0〜1';
  if (j.height != null && !(j.height > 0)) return 'height は正の数';
  return null;
}
