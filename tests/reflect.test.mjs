import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, step, queueAction } from '../src/sim/world.js';

const cfg = JSON.parse(readFileSync(new URL('../data/combat.json', import.meta.url)));
test('静止・正面の通常斬りで合図と反射の刻みが一致する', () => {
  const signals = [];
  for (let n = 1; n <= 24; n++) {
    const w = createWorld(cfg, 2);
    const p = { id: 55, x: w.player.x, z: w.player.z - 4, vx: 0, vz: 9, life: 4, dmg: 9, owner: 'enemy' };
    w.proj.push(p);
    const tick = () => step(w, { mx: 0, mz: 0 }, cfg.fixedStep);
    for (let i = 0; i < n; i++) tick();
    const signal = w.proj.includes(p) && p.reflectable;
    if (signal) signals.push(n);
    queueAction(w, 'attack');
    for (let i = 0; i < 6; i++) tick();
    assert.equal(signal, p.owner === 'player', '入力刻み ' + n);
  }
  assert.ok(signals.length > 0);
});
