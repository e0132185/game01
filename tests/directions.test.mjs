import test from 'node:test';
import assert from 'node:assert/strict';
import { createDirections } from '../src/view/directions.js';

test('画面外だけを表示し、同方向の人魂を優先。死亡・終了時に解除', () => {
  const elements = [];
  globalThis.document = {
    createElement: () => ({ style: {}, setAttribute() {} }),
    getElementById: () => ({ appendChild: el => elements.push(el) }),
  };
  globalThis.innerWidth = 390;
  globalThis.innerHeight = 844;
  try {
    const draw = createDirections({ set(x, y, z) {
      return { project: () => ({ x, y: z, z: 0 }) };
    } });
    const enemies = [
      { kind: 'red', x: 0, z: 0 },
      { kind: 'red', x: 3, z: 0 },
      { kind: 'wisp', x: 5, z: 0 },
      { kind: 'red', x: 0, z: -3 },
    ];
    const w = { phase: 'play', player: { x: 0, z: 0 }, enemies };
    const visible = () => {
      draw(w, { matrixWorld: { elements: [1,0,0,0,0,0,-1] } }, 0.26);
      return elements.filter(el => !el.hidden);
    };
    assert.equal(visible().length, 2);
    assert.equal(visible().filter(el => el.style.borderLeft).length, 1);
    enemies[2].dead = true;
    assert.equal(visible().filter(el => el.style.borderLeft).length, 0);
    w.phase = 'over';
    assert.equal(visible().length, 0);
  } finally {
    delete globalThis.document;
    delete globalThis.innerWidth;
    delete globalThis.innerHeight;
  }
});
