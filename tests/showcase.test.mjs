import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHOTS, shotWeight, createShowcase } from '../src/view/showcase.js';

test('キャラ演出のカメラ：入りと出がなめらかで、終われば通常のカメラへ戻る（#54）', () => {
  const s = SHOTS.special;
  assert.equal(shotWeight(s, 0), 0);
  assert.equal(shotWeight(s, s.dur / 2), 1);
  assert.ok(shotWeight(s, s.inOut[0] / 2) > 0 && shotWeight(s, s.inOut[0] / 2) < 1);
  assert.ok(shotWeight(s, s.dur - 0.01) < 0.1);
  assert.equal(shotWeight(s, s.dur + 0.1), 0);
  assert.equal(shotWeight(SHOTS.win, 30), 1); // 勝利はリトライまで続く
});

test('動き出したら寄りカメラは短時間で通常のカメラへ戻る（#55 レビュー）', () => {
  const vec = () => ({ x: 0, y: 5, z: 10, clone() { return vec(); }, copy(o) { Object.assign(this, { x: o.x, y: o.y, z: o.z }); return this; },
    set(x, y, z) { Object.assign(this, { x, y, z }); return this; }, addScaledVector() { return this; },
    lerp(o, w) { return this; }, lerpVectors(a, b, w) { this.x = a.x + (b.x - a.x) * w; this.y = a.y + (b.y - a.y) * w; this.z = a.z + (b.z - a.z) * w; return this; } });
  const cam = { position: vec(), getWorldDirection(v) { return v.set(0, 0, -1); }, lookAt() {} };
  const sc = createShowcase(cam), p = { x: 0, z: 0 };
  sc.play('pose');
  for (let i = 0; i < 30; i++) sc.apply(1 / 60, p, 0);
  assert.ok(sc.active());
  sc.release();
  for (let i = 0; i < 15; i++) sc.apply(1 / 60, p, 0);
  assert.equal(sc.active(), false);
  sc.play('win'); sc.release(); sc.apply(1 / 60, p, 0);
  assert.ok(sc.active()); // 勝利の演出は動いても続ける
});
