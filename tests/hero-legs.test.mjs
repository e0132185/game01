import { test } from 'node:test';
import assert from 'node:assert/strict';
import { legPose } from '../src/view/hero-legs.js';

function foot(phase, stride, side) {
  const scale = .0018;
  const guard = (side === 'R' ? .14 : -.20) * (1 - stride);
  const { thigh, shin, ankle, drop } = legPose(phase, stride, guard, scale, 191, 271, 3);
  const a = thigh + shin;
  assert.ok(shin >= 0 && shin < Math.PI);
  assert.ok(Math.abs(a + ankle) < 1e-8);
  return {
    height: scale * (462 - 191 * Math.cos(thigh) - 271 * Math.cos(a) - 3 * Math.sin(a)) - drop,
    forward: scale * (-191 * Math.sin(thigh) - 271 * Math.sin(a) + 3 * Math.cos(a) - 3)
  };
}

test('構えは右足を前にし、左右の靴底を同じ高さに置く', () => {
  for (const side of ['R', 'L']) {
    const p = foot(0, 0, side);
    assert.ok(Math.abs(p.height) < 1e-7);
    assert.ok(Math.abs(p.forward - (side === 'R' ? .14 : -.20)) < 1e-7);
  }
});

test('踏み替え・停止移行で地面に沈まず、支持脚と遊脚が交代する', () => {
  for (let i = 0; i < 120; i++) {
    for (let k = 0; k <= 10; k++) {
      for (const side of ['R', 'L']) {
        const p = foot(i * Math.PI / 60, k / 10, side);
        assert.ok(p.height >= -1e-7 && p.height < .23);
      }
    }
  }
  assert.ok(Math.abs(foot(Math.PI, 1, 'R').height) < 1e-7);
  assert.ok(foot(0, 1, 'L').height > .2);
});

test('開いた構えから走りへ移る間も外転による靴底の浮きを補正する', () => {
  const scale = .0018;
  for (const guard of [.14, -.20]) {
    for (let i = 0; i <= 20; i++) {
      const stride = i / 20, roll = .164 * (1 - stride);
      const pose = legPose(Math.PI, stride, guard * (1 - stride), scale, 191, 271, 3, roll, 14);
      const a = pose.thigh + pose.shin;
      const down = 191 * Math.cos(pose.thigh) + 271 * Math.cos(a) + 3 * Math.sin(a);
      const vertical = down * Math.cos(roll) - 14 * Math.sin(roll);
      assert.ok(Math.abs((462 - vertical) * scale - pose.drop) < 1e-7);
      assert.ok(Math.abs(a + pose.ankle) < 1e-8);
    }
  }
});
