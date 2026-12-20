import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCameraRig, followYaw, worldMove } from '../src/view/camera.js';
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

test('視点Bで手前へ切り返すと初動から旋回を止める。ロック時は追従する', t => {
  const toggle = { setAttribute() {}, addEventListener() {} };
  const camera = { position: { set() {} }, rotation: { set(x, y) { this.y = y; } } };
  const player = { x: 0, z: 0, moving: true, face: Math.PI / 2 };
  const world = { player, phase: 'play', enemies: [{ id: 1, x: 2, z: -2 }] };
  globalThis.document = { getElementById: () => toggle };
  globalThis.innerWidth = 844;
  globalThis.innerHeight = 390;
  t.after(() => {
    delete globalThis.document;
    delete globalThis.innerWidth;
    delete globalThis.innerHeight;
  });
  const rig = createCameraRig(camera, { ...cfg, mode: 'B' });
  const advance = (mx, mz) => {
    rig.move({ mx, mz });
    rig.update(world, 1 / 60, 0);
    return camera.rotation.y;
  };
  const start = advance(1, 0);
  assert.notEqual(start, 0);
  for (const mx of [-.8, 0, .8]) {
    for (let i = 0; i < 240; i++) assert.equal(advance(mx, .6), start);
  }
  player.lock = 1;
  assert.notEqual(advance(0, 1), start);
  player.lock = null;
  rig.reset();
  assert.equal(advance(0, 1), 0);
  assert.notEqual(advance(0, -1), 0);
});
