// ロックオン（#73）：狙う敵を1体に固定する。攻撃の自動照準と、背後視点のカメラが使う。
// ボタンを押すと、近い順で次の敵へ切り替える。範囲内にいなければ解除する。倒したら次に近い敵へ自動で移る。
import { emit } from './world.js';

const alive = (w, id) => w.enemies.find(e => e.id === id && !e.dead);
const near = (w, skip) => {
  const P = w.player, R = w.cfg.lock.range;
  return w.enemies.filter(e => !e.dead && e.id !== skip && Math.hypot(e.x - P.x, e.z - P.z) <= R)
    .sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z));
};

// ボタン：未ロックなら最寄り。ロック中は距離順の一覧で次の敵へ進み、いちばん遠い敵の次は解除する
export function toggleLock(w) {
  const P = w.player, list = near(w, null), i = list.findIndex(e => e.id === P.lock);
  const next = P.lock == null || i < 0 ? list[0] : list[i + 1];
  P.lock = next ? next.id : null;
  emit(w, 'lock', { id: P.lock });
}

// 毎 step：ロック先が倒れた・離れすぎたら、次に近い敵へ移るか解除する
export function updateLock(w) {
  const P = w.player;
  if (P.lock == null) return;
  const e = alive(w, P.lock);
  if (e && Math.hypot(e.x - P.x, e.z - P.z) <= w.cfg.lock.range * w.cfg.lock.keep) return;
  const next = w.cfg.lock.retarget ? near(w, P.lock)[0] : null;
  P.lock = next ? next.id : null;
  emit(w, 'lock', { id: P.lock });
}

export const lockTarget = w => (w.player.lock == null ? null : alive(w, w.player.lock));
