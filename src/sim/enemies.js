// 敵（鬼・鬼火・大鬼）と弾。状態遷移とダメージ判定だけを持ち、見た目は view が決める。
import { angLerp, angDiff, clamp, PI } from './util.js';
import { emit } from './world.js';
import { hurtPlayer, gainXp } from './player.js';

export function spawnEnemy(w, kind, at) {
  const s = w.cfg.enemies[kind], O = w.cfg.oni, W = w.cfg.waves, P = w.player, rng = w.rng, ARENA = w.cfg.arena;
  let x, z;
  if (at) { x = at[0]; z = at[1]; }
  else {
    for (let i = 0; i < 25; i++) {
      const a = rng.range(0, PI * 2), r = rng.range(ARENA - W.spawnRing[0], ARENA - W.spawnRing[1]);
      x = Math.cos(a) * r; z = Math.sin(a) * r;
      if (Math.hypot(x - P.x, z - P.z) > W.spawnMinDist) break;
    }
  }
  const e = {
    id: w.nextId++, kind, x, z, y: 0, rot: 0,
    hp: s.hp, maxHp: s.hp, spd: s.spd, dmg: s.dmg, range: s.range, xp: s.xp, r: s.r, h: s.h,
    state: 'chase', t: 0, windup: O.windup, cool: rng.range(O.spawnCool[0], O.spawnCool[1]),
    flash: 0, kbx: 0, kbz: 0, dead: false, hitDone: false, slamCd: kind === 'boss' ? s.slamFirst : 0, slamK: 0,
    walk: rng.range(0, 6), bob: rng.range(0, 6), s1: false, s2: false,
  };
  w.enemies.push(e);
  if (kind === 'boss') w.bossId = e.id;
  emit(w, 'enemySpawn', { id: e.id, kind, x, z });
  return e;
}

function clampArena(w, e) {
  const r = Math.hypot(e.x, e.z), lim = w.cfg.arena - 0.5;
  if (r > lim) { e.x *= lim / r; e.z *= lim / r; }
}
function moveE(w, e, x, z) { e.x += x; e.z += z; clampArena(w, e); }

export function hurtEnemy(w, e, d, dirx, dirz, pow, crit) {
  if (e.dead) return;
  const s = w.cfg.enemies[e.kind];
  e.hp -= d; e.flash = 0.12;
  if (s.hurtStun) e.stun = s.hurtStun;
  emit(w, 'hit', { id: e.id, dmg: d, crit: !!crit, x: e.x, z: e.z, h: e.h });
  e.kbx += dirx * pow * s.knockbackTaken; e.kbz += dirz * pow * s.knockbackTaken;
  if (e.kind === 'boss') {
    s.summons.forEach((sm, i) => {
      const flag = i === 0 ? 's1' : 's2';
      if (!e[flag] && e.hp < e.maxHp * sm.at) {
        e[flag] = true;
        if (i === 0) emit(w, 'bossRage', { id: e.id });
        for (const [kind, ox, oz] of sm.spawn) spawnEnemy(w, kind, ox === undefined ? null : [e.x + ox, e.z + oz]);
      }
    });
  }
  if (e.hp <= 0) {
    e.dead = true; e.t = 0; e.state = 'dead';
    gainXp(w, e.xp, e);
    if (e.kind === 'boss') w.bossId = null;
    emit(w, 'enemyDie', { id: e.id, kind: e.kind, x: e.x, z: e.z });
  }
}

export function updateEnemies(w, dt) {
  const P = w.player, O = w.cfg.oni, rng = w.rng;
  for (let i = w.enemies.length - 1; i >= 0; i--) {
    const e = w.enemies[i];
    if (e.dead) {
      e.t += dt; e.y -= dt * 1.5;
      if (e.t > 0.5) { w.enemies.splice(i, 1); emit(w, 'enemyRemoved', { id: e.id }); }
      continue;
    }
    e.flash = Math.max(0, e.flash - dt);
    if (e.state !== 'slam') {
      e.x += e.kbx * dt; e.z += e.kbz * dt;
      const damp = Math.exp(-dt * 8); e.kbx *= damp; e.kbz *= damp;
      clampArena(w, e);
    }
    const sep = e.kind === 'boss' ? w.cfg.enemies.boss.separationWeight : 1;
    for (const o of w.enemies) {
      if (o === e || o.dead) continue;
      const dx = e.x - o.x, dz = e.z - o.z, d = Math.hypot(dx, dz), min = e.r + o.r;
      if (d < min && d > 0.001) { const push = (min - d) * 0.5 * sep; moveE(w, e, dx / d * push, dz / d * push); }
    }
    const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 0.001, face = Math.atan2(dx, dz);
    if (P.dead && e.state !== 'slam') e.state = 'chase';
    if (e.kind === 'wisp') updateWisp(w, e, dt, dx, dz, d);
    else updateOni(w, e, dt, dx, dz, d, face);
  }
}

function updateWisp(w, e, dt, dx, dz, d) {
  const s = w.cfg.enemies.wisp, P = w.player, rng = w.rng;
  e.bob += dt * 3;
  e.stun = Math.max(0, (e.stun || 0) - dt);
  e.tired = Math.max(0, (e.tired || 0) - dt);
  // 斬られた直後・撃つ直前（予兆中）・逃げ疲れた間は動かない。追い詰めれば斬れる隙を作る
  const hold = e.stun > 0 || e.tired > 0 || (!P.dead && e.cool < s.aimHold);
  let vx = 0, vz = 0, flee = false;
  if (!hold) {
    if (d > s.far) { vx = dx / d; vz = dz / d; }
    else if (d < s.near) { vx = -dx / d * s.fleeMult; vz = -dz / d * s.fleeMult; flee = true; }
    const side = Math.sin(e.bob * 0.3) > 0 ? 1 : -1;
    vx += dz / d * s.strafe * side; vz += -dx / d * s.strafe * side;
    moveE(w, e, vx * e.spd * dt, vz * e.spd * dt);
  }
  e.fleeT = flee ? (e.fleeT || 0) + dt : 0;
  if (e.fleeT >= s.fleeMax) { e.fleeT = 0; e.tired = s.tiredTime; emit(w, 'wispTired', { id: e.id }); }
  if (!P.dead) e.cool -= dt;
  if (e.cool <= 0) {
    e.cool = rng.range(s.fireCool[0], s.fireCool[1]);
    const p = { id: w.nextId++, from: e.id, owner: 'enemy', x: e.x, z: e.z, vx: dx / d * s.projSpeed, vz: dz / d * s.projSpeed, life: s.projLife, dmg: e.dmg };
    w.proj.push(p);
    emit(w, 'wispFire', { id: p.id, from: e.id, x: p.x, z: p.z });
  }
}

function updateOni(w, e, dt, dx, dz, d, face) {
  const O = w.cfg.oni, P = w.player, rng = w.rng;
  const boss = e.kind === 'boss', B = w.cfg.enemies.boss;
  const rage = boss && e.hp < e.maxHp * B.rageAt, sp = e.spd * (rage ? B.rageSpeed : 1);
  // 叩きつけの待ち時間は殴っている間も進める（連続攻撃中に叩きつけが来なくなるのを防ぐ）
  if (boss && e.state !== 'slam') e.slamCd -= dt;
  if (e.state === 'chase') {
    e.rot = angLerp(e.rot, face, Math.min(1, dt * O.turnRate));
    if (d > e.range * O.approach && !P.dead) { moveE(w, e, dx / d * sp * dt, dz / d * sp * dt); e.walk += dt * sp * 2.5; }
    e.cool -= dt;
    if (boss) {
      if (e.slamCd <= 0 && d < B.slamRange && !P.dead) {
        e.state = 'slam'; e.t = 0; e.slamK = 0;
        emit(w, 'slamStart', { id: e.id, x: e.x, z: e.z, r: B.slamRadius });
        return;
      }
    }
    if (d < e.range && e.cool <= 0 && !P.dead) {
      // 主人公の背中側からの攻撃は振りかぶりを長くし、警告に気づいて避ける時間を作る
      // 固定視点 A の画面手前側（+Z に cameraSideZ 以上、画面外になりやすい）にいる敵も同じ扱いにする（spec §2 基準 1、#28）
      const behind = (Math.sin(P.face) * -dx + Math.cos(P.face) * -dz) / d < O.behindDot || -dz >= O.cameraSideZ;
      e.state = 'wind'; e.t = 0; e.windMul = behind ? O.behindWindup : 1;
    }
  } else if (e.state === 'wind') {
    e.t += dt;
    e.windup = (boss ? (rage ? B.rageWindup : B.windup) : O.windup) * (e.windMul || 1);
    e.rot = angLerp(e.rot, face, Math.min(1, dt * O.windupTurnRate));
    if (e.t >= e.windup) { e.state = 'strike'; e.t = 0; e.hitDone = false; }
  } else if (e.state === 'strike') {
    e.t += dt;
    if (!e.hitDone && e.t >= O.strikeHitAt) {
      e.hitDone = true;
      const dot = (dx * Math.sin(e.rot) + dz * Math.cos(e.rot)) / d;
      if (d < e.range + O.reachBonus && dot > O.frontDot) hurtPlayer(w, e.dmg);
      if (boss) emit(w, 'bossStrike', { id: e.id, x: e.x + Math.sin(e.rot) * B.strikeFxDist, z: e.z + Math.cos(e.rot) * B.strikeFxDist });
    }
    if (e.t >= O.strikeDur) { e.state = 'chase'; e.cool = rng.range(O.cool[0], O.cool[1]) * (rage ? B.rageCool : 1); }
  } else if (e.state === 'slam') {
    e.t += dt;
    const TT = rage ? B.rageSlamTime : B.slamTime;
    e.slamK = Math.min(1, e.t / TT);
    e.y = Math.sin(e.slamK * PI) * B.slamHeight;
    if (e.t >= TT) {
      e.y = 0;
      if (d < B.slamRadius) hurtPlayer(w, Math.round(e.dmg * B.slamMult));
      emit(w, 'slamImpact', { id: e.id, x: e.x, z: e.z });
      e.state = 'chase'; e.slamCd = rage ? B.rageSlamCd : B.slamCd; e.cool = 0.8;
    }
  }
}

export function updateProjectiles(w, dt) {
  const P = w.player, s = w.cfg.enemies.wisp, D = w.cfg.deflect;
  for (let i = w.proj.length - 1; i >= 0; i--) {
    const p = w.proj[i];
    p.x += p.vx * dt; p.z += p.vz * dt; p.life -= dt;
    let gone = p.life <= 0;
    if (p.owner === 'player') {
      // 弾き返した弾：敵に当たる
      for (const e of w.enemies) {
        if (e.dead || gone) continue;
        const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
        if (d < e.r + D.reflectHitRadius) {
          hurtEnemy(w, e, p.dmg, p.vx / D.reflectSpeed, p.vz / D.reflectSpeed, D.reflectKnockback, true);
          emit(w, 'projHit', { id: p.id, x: p.x, z: p.z, reflected: true });
          gone = true;
        }
      }
    } else {
      const dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz);
      // 合図用：今から斬り始めれば弾き返せる距離か（斬撃が有効になるまでに弾が進む分を見込む）
      const sp = Math.hypot(p.vx, p.vz), lead = D.cutFrom * w.cfg.attack.swingDur;
      p.reflectable = d - sp * (lead + 2 * w.cfg.fixedStep) <= D.reflectDist && d - sp * lead > s.projHitRadius;
      if (!gone && canCut(w, P, dx, dz, d)) {
        if (d <= D.reflectDist) reflect(w, p); else gone = true;
        P.sp = Math.min(100, P.sp + D.spGain);
        if (gone) emit(w, 'projCut', { id: p.id, x: p.x, z: p.z });
      } else if (!gone && d < s.projHitRadius && !P.dead && P.dash <= 0 && P.inv <= 0) {
        hurtPlayer(w, p.dmg); gone = true;
        emit(w, 'projHit', { id: p.id, x: p.x, z: p.z });
      }
    }
    if (gone) { w.proj.splice(i, 1); emit(w, 'projGone', { id: p.id }); }
  }
}

// 斬撃の有効時間中で、正面の範囲内にある弾は斬れる（三段目は全方位）
function canCut(w, P, dx, dz, d) {
  const D = w.cfg.deflect;
  if (P.dead || P.swing <= 0) return false;
  const k = clamp(1 - P.swing / P.swingDur, 0, 1);
  if (k < D.cutFrom || k > D.cutTo || d > D.range) return false;
  if (P.combo === 2) return true; // 三段目は全方位（角度の境界誤差を避けるため判定しない）
  return Math.abs(angDiff(Math.atan2(dx, dz), P.face)) <= D.arc;
}

// 引きつけて斬った弾は、撃った人魂（いなければ一番近い敵）へ飛んでいく
function reflect(w, p) {
  const P = w.player, D = w.cfg.deflect;
  let t = w.enemies.find(e => e.id === p.from && !e.dead), bd = 1e9;
  if (!t) for (const e of w.enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d < bd) { bd = d; t = e; }
  }
  let vx = -p.vx, vz = -p.vz;
  if (t) { vx = t.x - p.x; vz = t.z - p.z; }
  const l = Math.hypot(vx, vz) || 1;
  p.owner = 'player'; p.vx = vx / l * D.reflectSpeed; p.vz = vz / l * D.reflectSpeed;
  p.life = D.reflectLife; p.dmg = Math.round(P.atk * D.reflectMult);
  w.hitStop = w.cfg.hitStop.hit;
  emit(w, 'projReflect', { id: p.id, x: p.x, z: p.z, target: t ? t.id : null });
}
