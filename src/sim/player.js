// 主人公の移動・攻撃・回避・必殺技・被弾・成長。
import { clamp, angDiff, angLerp, PI } from './util.js';
import { emit } from './world.js';
import { lockTarget } from './lock.js';
import { hurtEnemy } from './enemies.js';

export function createPlayer(cfg) {
  const c = cfg.player;
  return {
    x: c.start[0], z: c.start[1], face: PI,
    hp: c.hp, maxHp: c.hp, atk: c.atk, lv: 1, xp: 0, next: c.xpFirst, sp: 0,
    swing: 0, swingDur: cfg.attack.swingDur, combo: 0, comboT: 0, hitDone: false, queued: false,
    dash: 0, dashVx: 0, dashVz: 0, dodgeCd: 0, inv: 0, blink: 0,
    dead: false, deadT: 0, walk: 0, moving: false, lock: null,
  };
}

export function attack(w) {
  const P = w.player;
  if (P.dead || P.dash > 0) return;
  if (P.swing > 0) { if (P.swing < P.swingDur * w.cfg.attack.queueWindow) P.queued = true; return; }
  startSwing(w);
}

function startSwing(w) {
  const P = w.player, A = w.cfg.attack;
  P.combo = P.comboT > 0 ? (P.combo + 1) % 3 : 0;
  P.swingDur = P.combo === 2 ? A.finisherDur : A.swingDur;
  P.swing = P.swingDur; P.hitDone = false;
  // ロック中はその敵を狙う（#69）。いなければ従来どおり最寄りの敵へ自動照準
  const locked = lockTarget(w);
  let best = locked, bd = locked ? -1 : A.autoAimRange;
  for (const e of locked ? [] : w.enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - P.x, e.z - P.z);
    if (d < bd) { bd = d; best = e; }
  }
  if (best && P.combo !== 2) P.face = Math.atan2(best.x - P.x, best.z - P.z);
  emit(w, 'swing', { combo: P.combo, x: P.x, z: P.z, face: P.face });
}

function doHit(w) {
  const P = w.player, A = w.cfg.attack, rng = w.rng;
  const big = P.combo === 2;
  const R = big ? A.finisherRange : A.range, arc = big ? A.finisherArc : A.arc, mult = big ? A.finisherMult : 1;
  let n = 0, anyCrit = false;
  for (const e of w.enemies) {
    if (e.dead) continue;
    const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz);
    if (d > R + e.r) continue;
    if (Math.abs(angDiff(Math.atan2(dx, dz), P.face)) > arc) continue;
    const crit = rng.next() < A.critChance;
    const dmg = Math.round(P.atk * mult * rng.range(A.spread[0], A.spread[1]) * (crit ? A.critMult : 1));
    hurtEnemy(w, e, dmg, dx / (d || 1), dz / (d || 1), big ? A.finisherKnockback : A.knockback, crit);
    n++; if (crit) anyCrit = true;
  }
  if (n) {
    P.sp = Math.min(100, P.sp + A.spGain * n);
    // 当たった瞬間の止め：三段目と会心は長めに（爽快感、#44）
    const H = w.cfg.hitStop;
    w.hitStop = big ? (H.finisher ?? H.hit) : anyCrit ? (H.crit ?? H.hit) : H.hit;
    emit(w, 'swingHit', { count: n, big, crit: anyCrit, face: P.face });
  }
}

export function dodge(w, input) {
  const P = w.player, D = w.cfg.dodge;
  if (P.dead || P.dodgeCd > 0) return;
  const { mx, mz, m } = normMove(input);
  let dx = mx, dz = mz;
  if (m < 0.15) { dx = Math.sin(P.face); dz = Math.cos(P.face); }
  const l = Math.hypot(dx, dz) || 1;
  P.dashVx = dx / l * D.speed; P.dashVz = dz / l * D.speed;
  P.face = Math.atan2(dx, dz);
  P.dash = D.dur; P.inv = Math.max(P.inv, D.inv); P.dodgeCd = D.cooldown; P.swing = 0; P.queued = false;
  emit(w, 'dodge', { x: P.x, z: P.z });
}

export function special(w) {
  const P = w.player, S = w.cfg.special, rng = w.rng;
  if (P.dead || P.sp < S.cost) return;
  P.sp = 0; P.inv = Math.max(P.inv, S.inv);
  w.hitStop = w.cfg.hitStop.special;
  emit(w, 'special', { x: P.x, z: P.z });
  for (const e of w.enemies) {
    if (e.dead) continue;
    const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz);
    if (d < S.radius + e.r) hurtEnemy(w, e, Math.round(P.atk * S.mult * rng.range(S.spread[0], S.spread[1])), dx / (d || 1), dz / (d || 1), S.knockback, true);
  }
}

export function hurtPlayer(w, d) {
  const P = w.player;
  if (P.inv > 0 || P.dead || w.phase !== 'play') return;
  P.hp -= d; P.inv = w.cfg.player.hurtInv; P.blink = w.cfg.player.hurtInv;
  emit(w, 'playerHurt', { dmg: d, x: P.x, z: P.z });
  if (P.hp <= 0) { P.hp = 0; P.dead = true; P.deadT = 0; P.swing = 0; emit(w, 'playerDie'); }
}

export function gainXp(w, x, at) {
  const P = w.player, c = w.cfg.player;
  if (!x) return;
  P.xp += x;
  emit(w, 'xpGain', { amount: x, x: at.x, z: at.z });
  while (P.xp >= P.next) {
    P.xp -= P.next; P.lv++; P.next = Math.round(P.next * c.xpGrowth + c.xpAdd);
    P.maxHp += c.levelHp; P.atk += c.levelAtk; P.hp = Math.min(P.maxHp, P.hp + Math.round(P.maxHp * c.levelHeal));
    emit(w, 'levelUp', { lv: P.lv, x: P.x, z: P.z });
  }
}

function normMove(input) {
  let mx = input ? input.mx || 0 : 0, mz = input ? input.mz || 0 : 0;
  const m = Math.hypot(mx, mz);
  if (m > 1) { mx /= m; mz /= m; }
  return { mx, mz, m: Math.min(1, m) };
}

export function updatePlayer(w, input, dt) {
  const P = w.player, c = w.cfg.player, A = w.cfg.attack, ARENA = w.cfg.arena;
  P.inv = Math.max(0, P.inv - dt); P.blink = Math.max(0, P.blink - dt);
  P.dodgeCd = Math.max(0, P.dodgeCd - dt); P.comboT = Math.max(0, P.comboT - dt);
  if (P.dead) {
    P.deadT += dt;
    if (P.deadT > c.deathDelay && w.phase === 'play') { w.phase = 'over'; emit(w, 'gameOver'); }
    return;
  }
  const { mx, mz, m } = normMove(input);
  P.moving = m > 0.15;
  if (P.dash > 0) { P.dash -= dt; P.x += P.dashVx * dt; P.z += P.dashVz * dt; }
  else if (P.swing > 0) {
    const k = 1 - P.swing / P.swingDur;
    if (k < A.lungeUntil) { P.x += Math.sin(P.face) * dt * A.lungeSpeed; P.z += Math.cos(P.face) * dt * A.lungeSpeed; }
  } else if (P.moving) {
    P.x += mx * c.speed * dt; P.z += mz * c.speed * dt;
    P.face = angLerp(P.face, Math.atan2(mx, mz), Math.min(1, dt * c.turnRate));
    P.walk += dt * 12 * m;
  }
  const r = Math.hypot(P.x, P.z), lim = ARENA - 0.6;
  if (r > lim) { P.x *= lim / r; P.z *= lim / r; }
  for (const e of w.enemies) {
    if (e.dead) continue;
    const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz), min = e.r + c.radius;
    if (d < min && d > 0.001 && P.dash <= 0) { P.x += dx / d * (min - d) * 0.5; P.z += dz / d * (min - d) * 0.5; }
  }
  if (P.swing > 0) {
    P.swing -= dt;
    const k = clamp(1 - P.swing / P.swingDur, 0, 1);
    if (!P.hitDone && k >= A.hitAt) { P.hitDone = true; doHit(w); }
    if (P.swing <= 0) { P.comboT = A.comboWindow; if (P.queued) { P.queued = false; startSwing(w); } }
  }
}
