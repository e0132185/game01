import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld } from '../src/sim/world.js';
import { toggleLock, updateLock } from '../src/sim/lock.js';
import { attack } from '../src/sim/player.js';

const combat = JSON.parse(readFileSync(new URL('../data/combat.json', import.meta.url)));

test('ロックオン：最寄り→次の敵→解除、倒したら次へ、攻撃はロック先を向く（#73）', () => {
  const w = createWorld(combat, 1);
  const P = w.player; P.x = 0; P.z = 0;
  w.enemies = [{ id: 1, x: 0, z: 3 }, { id: 2, x: 4, z: 0 }, { id: 3, x: 30, z: 30 }];
  toggleLock(w); assert.equal(P.lock, 1);
  toggleLock(w); assert.equal(P.lock, 2);
  w.enemies.push({ id: 5, x: 0, z: -6 }); toggleLock(w); assert.equal(P.lock, 5); // 3体目まで順に回る（#74 レビュー）
  toggleLock(w); assert.equal(P.lock, null); // 最後の次は解除
  toggleLock(w); toggleLock(w); assert.equal(P.lock, 2);
  w.enemies.pop();
  w.enemies[1].dead = true; updateLock(w);
  assert.equal(P.lock, 1); // 倒したら次に近い敵へ
  P.face = Math.PI; attack(w);
  assert.ok(Math.abs(P.face - 0) < 1e-9); // ロック先（真正面 +Z）を向く
  w.enemies[0].dead = true; updateLock(w);
  assert.equal(P.lock, null); // 範囲内にいなければ解除
  w.enemies.push({ id: 4, x: 0, z: 5 }); toggleLock(w); assert.equal(P.lock, 4);
  w.enemies[3].x = 30; updateLock(w); assert.equal(P.lock, null); // 離れすぎたら外す
});
