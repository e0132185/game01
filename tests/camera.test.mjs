import { test } from 'node:test';
import assert from 'node:assert/strict';
import { followYaw, worldMove } from '../src/view/camera.js';
import { readFileSync } from 'node:fs';

const cfg = JSON.parse(readFileSync(new URL('../data/fx.json', import.meta.url))).camera;
test('固定時の入力、背後視点の前進、全方向の入力強度', () => {
  const move = { mx: 0.3, mz: -0.4 };
  assert.deepEqual(worldMove(move, 0), move);
  assert.equal(worldMove({ mx: 0, mz: -1 }, -Math.PI / 2).mx, 1);
  for (let a = -4; a < 4; a += 0.1) {
    const { mx, mz } = worldMove(move, a);
    assert.ok(Math.abs(Math.hypot(mx, mz) - 0.5) < 1e-10);
  }
});
test('背後への追従は角度の境界を最短で越え、後退中は旋回しない', () => {
  // 走りながら少し向きを変えると、最短の向きへゆっくり回る
  const p = { face: -Math.PI + 0.5, moving: true };
  const yaw = followYaw(0, p, 0.01, cfg);
  assert.ok(yaw > 0 && yaw <= cfg.turnRate * 0.01);
  // 立ち止まり・斬撃中・回避中は回さない（#48 目が回る）
  assert.equal(followYaw(0, { face: -Math.PI + 0.5, moving: false }, 0.1, cfg), 0);
  assert.equal(followYaw(0, { face: -Math.PI + 0.5, moving: true, swing: 0.1 }, 0.1, cfg), 0);
  assert.equal(followYaw(0, { face: -Math.PI + 0.5, moving: true, dash: 0.1 }, 0.1, cfg), 0);
  assert.equal(followYaw(0, { face: 0, moving: true }, 0.1, cfg), 0);
  // 横へ走るとき（90°）は背後へ回り込む（#46）
  const side = followYaw(0, { face: -Math.PI / 2, moving: true }, 0.1, cfg);
  assert.ok(side > 0 && side <= cfg.turnRate * 0.1);
});
