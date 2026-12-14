import test from 'node:test';
import assert from 'node:assert/strict';
import { createDirections } from '../src/view/directions.js';
import { incoming, winding } from '../src/view/threat.js';

test('画面外の敵・画面内の後方予兆・接近弾を優先順で表示し、死亡・終了時に解除', () => {
  const elements = [];
  const hud = { style: {}, appendChild: el => elements.push(el) };
  globalThis.document = {
    createElement: () => ({ style: { setProperty() {} }, setAttribute() {} }),
    getElementById: () => hud,
  };
  globalThis.innerWidth = 390;
  globalThis.innerHeight = 844;
  try {
    const draw = createDirections({ set(x, y, z) {
      return { project: () => Object.assign(this, { x, y: z, z: 0 }) };
    } }, { color: '#ff3147', lead: 0.85, sound: { interval: 0.28 } });
    const enemies = [
      { kind: 'red', x: 0, z: 0 },
      { kind: 'red', x: 3, z: 0 },
      { kind: 'wisp', x: 5, z: 0 },
      { kind: 'red', x: 0, z: -3 },
    ];
    const w = { time: 0, cfg: { enemies: { wisp: { aimHold: .5, projHitRadius: .7 } } }, proj: [], phase: 'play', player: { x: 0, z: 0 }, enemies };
    const visible = () => {
      draw(w, { matrixWorld: { elements: [1,0,0,0,0,0,-1] } }, 0.26);
      return elements.filter(el => !el.hidden && el.className.startsWith('bearing'));
    };
    assert.equal(visible().length, 2);
    assert.equal(visible().filter(el => el.style.borderLeft).length, 1);
    enemies[2].dead = true;
    assert.equal(visible().filter(el => el.style.borderLeft).length, 0);
    enemies[2].dead = false;
    enemies[1].state = 'wind';
    assert.equal(visible().filter(el => el.className.includes('danger')).length, 1);
    assert.match(hud.style.backgroundImage, /100% 50%/);
    enemies[1].state = 'strike';
    enemies[1].hitDone = true;
    enemies[2].cool = 0.4;
    assert.equal(visible().filter(el => el.className.includes('danger')).length, 1);
    enemies[2].cool = 1;
    enemies[0].z = .5;
    enemies[0].state = 'wind';
    visible();
    assert.match(hud.style.backgroundImage, /50% 100%/);
    assert.match(elements[0].textContent, /後方から攻撃/);
    enemies[0].dead = true;
    w.proj.push({ owner: 'enemy', x: 0, z: 5, vx: 0, vz: -9, life: 2 });
    visible();
    assert.match(hud.style.backgroundImage, /50% 100%/);
    assert.match(elements[0].textContent, /後方から弾/);
    w.proj[0].owner = 'player';
    visible();
    assert.equal(hud.style.backgroundImage, '');
    assert.ok(elements[0].hidden);
    w.phase = 'over';
    assert.equal(visible().length, 0);
  } finally {
    delete globalThis.document;
    delete globalThis.innerWidth;
    delete globalThis.innerHeight;
  }
});

test('打撃前だけ予告し、離れる弾・横を通る弾・手前で消える弾は除外', () => {
  assert.equal(winding({ state: 'wind' }), true);
  assert.equal(winding({ state: 'strike', hitDone: false }), true);
  assert.equal(winding({ state: 'strike', hitDone: true }), false);
  const p = { owner: 'enemy', x: 0, z: 5, vx: 0, vz: -9, life: 2 };
  const check = changes => incoming({ ...p, ...changes }, { x: 0, z: 0 }, 0.7, 0.85);
  assert.ok(check({}));
  for (const changes of [{ vz: 9 }, { x: 1 }, { life: 0.2 }, { z: 12 }, { owner: 'player' }]) {
    assert.equal(check(changes), false);
  }
});

test('左右の警告は一動作一回、同時攻撃は近い順、再戦で解除', async () => {
  const { createAlertSound } = await import('../src/view/audio.js');
  const heard = [];
  const warn = createAlertSound({ interval: 0.28 }, (_, pan) => heard.push(pan));
  const left = { state: 'wind' }, right = { state: 'wind' };
  const w = { phase: 'play', player: {}, enemies: [left, right], time: 0 };
  const slots = [{ enemy: right, pan: 1, distance: 10, priority: 2 },
    { enemy: left, pan: -1, distance: 3, priority: 2 }];
  warn(w, slots);
  w.time = .1;
  warn(w, slots);
  assert.deepEqual(heard, [-1]);
  w.time = .3;
  warn(w, slots);
  w.time = .7;
  warn(w, slots);
  assert.deepEqual(heard, [-1, 1]);
  left.state = 'chase';
  warn(w, []);
  left.state = 'wind';
  warn(w, slots);
  warn({ ...w, time: 0 }, slots);
  assert.deepEqual(heard, [-1, 1, -1, -1]);
});

test('固定視点の画面奥でも主人公の背中側なら、最初の判定まで0.8秒以上警告する', async () => {
  const { readFileSync } = await import('node:fs');
  const { createWorld } = await import('../src/sim/world.js');
  const { spawnEnemy, updateEnemies } = await import('../src/sim/enemies.js');
  const cfg = JSON.parse(readFileSync(new URL('../data/combat.json', import.meta.url)));
  const hud = { style: {}, appendChild() {} };
  globalThis.document = {
    createElement: () => ({ style: { setProperty() {} }, setAttribute() {} }),
    getElementById: () => hud,
  };
  globalThis.innerWidth = 844;
  globalThis.innerHeight = 390;
  try {
    for (const behind of [false, true]) {
      const w = createWorld(cfg);
      const p = w.player;
      p.face = behind ? 0 : Math.PI;
      const e = spawnEnemy(w, 'red', [p.x, p.z - 1.5]);
      e.cool = 0;
      const cam = { matrixWorld: { elements: [1, 0, 0] } };
      const draw = createDirections({ x: 0, y: 0, z: 0, set() { return this; }, project() {} },
        { color: '#ff3147', sound: { interval: 0.28 } });
      let frames = 0;
      do {
        updateEnemies(w, cfg.fixedStep);
        draw(w, cam, 0.26);
        assert.equal(Boolean(hud.style.backgroundImage), behind && !e.hitDone);
        if (behind) p.face = Math.PI; // 振り返っても開始時の判定を維持
        if (!e.hitDone) frames++;
      } while (!e.hitDone && frames < 120);
      assert.ok(e.hitDone);
      assert.ok(frames * cfg.fixedStep >= (behind ? 0.8 : 0.4));
    }
  } finally {
    delete globalThis.document;
    delete globalThis.innerWidth;
    delete globalThis.innerHeight;
  }
});
