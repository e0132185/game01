import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHOTS, shotWeight } from '../src/view/showcase.js';

test('キャラ演出のカメラ：入りと出がなめらかで、終われば通常のカメラへ戻る（#54）', () => {
  const s = SHOTS.special;
  assert.equal(shotWeight(s, 0), 0);
  assert.equal(shotWeight(s, s.dur / 2), 1);
  assert.ok(shotWeight(s, s.inOut[0] / 2) > 0 && shotWeight(s, s.inOut[0] / 2) < 1);
  assert.ok(shotWeight(s, s.dur - 0.01) < 0.1);
  assert.equal(shotWeight(s, s.dur + 0.1), 0);
  assert.equal(shotWeight(SHOTS.win, 30), 1); // 勝利はリトライまで続く
});
