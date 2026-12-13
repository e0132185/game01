// sim の自動テスト。描画なし・Node だけで動く。
// 実行：node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, step, queueAction, drainEvents } from '../src/sim/world.js';

const cfg = JSON.parse(readFileSync(new URL('../data/combat.json', import.meta.url)));
const DT = cfg.fixedStep;

// 簡単な自動プレイヤー：近くの敵へ寄って斬る。予備動作・叩きつけ・弾が近いと回避する。
function bot(w) {
  const P = w.player;
  let best = null, bd = 1e9;
  for (const e of w.enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - P.x, e.z - P.z);
    if (d < bd) { bd = d; best = e; }
  }
  if (!best) return { mx: 0, mz: 0 };
  const dx = best.x - P.x, dz = best.z - P.z, d = Math.hypot(dx, dz) || 1;
  const danger = w.enemies.some(e => !e.dead && (
    (e.state === 'wind' && e.t > e.windup * 0.6 && Math.hypot(e.x - P.x, e.z - P.z) < e.range + 1) ||
    (e.state === 'slam' && e.slamK > 0.5 && Math.hypot(e.x - P.x, e.z - P.z) < 7)
  )) || w.proj.some(p => Math.hypot(p.x - P.x, p.z - P.z) < 1.6);
  if (danger) {
    const input = { mx: -dx / d, mz: -dz / d };
    queueAction(w, 'dodge');
    return input;
  }
  if (P.sp >= 100 && bd < 5) queueAction(w, 'special');
  if (bd < 2.6 + best.r) { queueAction(w, 'attack'); return { mx: 0, mz: 0 }; }
  return { mx: dx / d, mz: dz / d };
}

function play(seed, maxSeconds = 900) {
  const w = createWorld(cfg, seed);
  const log = [];
  let t = 0;
  while (w.phase === 'play' && t < maxSeconds) {
    step(w, bot(w), DT);
    for (const ev of drainEvents(w)) log.push(ev.type);
    t += DT;
  }
  return { w, log, t };
}

test('sim は Three.js や DOM なしで読み込める', () => {
  assert.equal(typeof globalThis.THREE, 'undefined');
  assert.equal(typeof globalThis.document, 'undefined');
});

test('最初のウェーブが始まり、敵が出現する', () => {
  const w = createWorld(cfg, 1);
  const types = drainEvents(w).map(e => e.type);
  assert.ok(types.includes('waveStart'));
  for (let i = 0; i < 300; i++) step(w, { mx: 0, mz: 0 }, DT);
  assert.ok(w.enemies.length > 0, '5 秒以内に敵が出ること');
});

test('同じシードと同じ入力なら、同じ結果になる（再現性）', () => {
  const a = play(42, 120), b = play(42, 120);
  assert.equal(a.w.player.hp, b.w.player.hp);
  assert.equal(a.w.player.lv, b.w.player.lv);
  assert.equal(a.w.wave, b.w.wave);
  assert.deepEqual(a.log, b.log);
});

test('ヒットストップ中は戦闘時間が遅くなる', () => {
  const w = createWorld(cfg, 3);
  w.hitStop = 0.05;
  const before = w.player.comboT = 1;
  step(w, { mx: 0, mz: 0 }, DT);
  assert.ok(Math.abs((before - w.player.comboT) - DT * cfg.hitStop.timeScale) < 1e-9);
  assert.equal(w.timeScale, cfg.hitStop.timeScale);
});

test('自動プレイでボスまで倒してクリアできる（複数シード）', () => {
  const results = [];
  for (const seed of [1, 2, 3, 4, 5]) {
    const { w, log, t } = play(seed);
    results.push({ seed, phase: w.phase, wave: w.wave, lv: w.player.lv, hp: w.player.hp, sec: Math.round(t) });
    if (w.phase === 'win') {
      assert.ok(log.includes('bossRage'), 'ボスの怒り（召喚）が起きること');
      assert.ok(log.includes('slamImpact'), 'ボスの叩きつけが起きること');
      assert.ok(log.includes('levelUp'), 'レベルアップが起きること');
    }
  }
  console.log(results);
  const wins = results.filter(r => r.phase === 'win').length;
  assert.ok(wins >= 3, `5 回中 3 回以上クリアできること（実際 ${wins} 回）`);
});
