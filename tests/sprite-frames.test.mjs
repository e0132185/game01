import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULT_ANIMS, actionFrame, pickFrame, facingLeft } from '../src/view/sprite-frames.js';

const cfg = JSON.parse(readFileSync(new URL('../data/combat.json', import.meta.url)));
const base = { dead: false, dash: 0, swing: 0, moving: false, walk: 0, combo: 0, swingDur: cfg.attack.swingDur, face: 0 };

test('斬撃の接触姿勢は動作時間の hitAt（40%）に来る', () => {
  for (const [combo, name, dur] of [[0, 'slash1', cfg.attack.swingDur], [1, 'slash2', cfg.attack.swingDur], [2, 'slash3', cfg.attack.finisherDur]]) {
    const a = DEFAULT_ANIMS[name];
    const at = k => pickFrame({ ...base, combo, swingDur: dur, swing: dur * (1 - k) }, DEFAULT_ANIMS, 0, cfg);
    assert.equal(at(cfg.attack.hitAt).index, a.contact, name + ' 接触コマ');
    assert.ok(at(cfg.attack.hitAt - 0.01).index < a.contact, name + ' 接触より前');
    assert.equal(at(0.001).index, 0);
    assert.equal(at(0.999).index, a.frames - 1);
    assert.equal(at(0.5).anim, name);
  }
});

test('コマ番号は単調に進み、範囲を超えない', () => {
  let prev = -1;
  for (let k = 0; k <= 1; k += 0.01) { const i = actionFrame(k, 8, 3); assert.ok(i >= prev && i < 8); prev = i; }
});

test('状態ごとの動きの選択（死亡＞回避＞斬撃＞走り＞待機）', () => {
  assert.equal(pickFrame({ ...base, dead: true, dash: 0.1 }, DEFAULT_ANIMS, 0, cfg).anim, 'down');
  assert.equal(pickFrame({ ...base, dash: 0.1, swing: 0.1 }, DEFAULT_ANIMS, 0, cfg).anim, 'dodge');
  assert.equal(pickFrame({ ...base, moving: true, walk: 100 }, DEFAULT_ANIMS, 0, cfg).anim, 'run');
  const idle = pickFrame(base, DEFAULT_ANIMS, 123.4, cfg);
  assert.equal(idle.anim, 'idle'); assert.ok(idle.index < DEFAULT_ANIMS.idle.frames);
});

test('画面上の左右の向き（カメラ正面付近は前の向きを保つ）', () => {
  assert.equal(facingLeft(Math.PI / 2, 0), false); // +X＝画面右
  assert.equal(facingLeft(-Math.PI / 2, 0), true);
  assert.equal(facingLeft(Math.PI, 0, true), true); // 奥向き：前の向き
  assert.equal(facingLeft(0, 0, false), false);
  assert.equal(facingLeft(0, Math.PI / 2), true);   // カメラが回ると基準も回る
});

import { checkSheet } from '../src/view/sprite-frames.js';
test('正式な絵の sprites.json の検証（不正なら仮の絵のまま）', () => {
  const anims = {};
  Object.keys(DEFAULT_ANIMS).forEach((n, row) => { anims[n] = { row, frames: DEFAULT_ANIMS[n].frames, contact: DEFAULT_ANIMS[n].contact }; });
  const ok = { frameW: 256, frameH: 256, anims };
  assert.equal(checkSheet(ok, 2048, 1792), null);
  assert.match(checkSheet(ok, 2047, 1792), /割り切れ/);
  assert.match(checkSheet({ ...ok, frameW: 300 }, 2048, 1792), /割り切れ/);
  const { run, ...noRun } = anims;
  assert.match(checkSheet({ ...ok, anims: noRun }, 2048, 1792), /run/);
  assert.match(checkSheet({ ...ok, anims: { ...anims, idle: { row: 7, frames: 4 } } }, 2048, 1792), /row/);
  assert.match(checkSheet({ ...ok, anims: { ...anims, slash1: { row: 2, frames: 6, contact: 6 } } }, 2048, 1792), /contact/);
  assert.match(checkSheet({ ...ok, anims: { ...anims, run: { row: 1, frames: 9 } } }, 2048, 1792), /frames/);
});
