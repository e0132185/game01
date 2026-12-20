import test from 'node:test';
import assert from 'node:assert/strict';
import base from '../assets/hero/model/hm08.js';

test('人体素体の三角形が存在する頂点だけを参照する', () => {
  for (const [data, width, faces] of [[base.torso,4,base.triangles],[base.thigh,3,base.legFaces]]) {
    assert.ok(data.length && faces.length);
    assert.equal(data.length % width, 0);
    assert.equal(faces.length % 3, 0);
    assert.ok(data.every(Number.isFinite));
    assert.ok(faces.every(i => Number.isInteger(i) && i >= 0 && i < data.length / width));
  }
});

test('左右の肩に胴と腕を補間する頂点があり、中心線は胴に固定する', () => {
  const blended = new Set();
  for (let i = 0; i < base.torso.length; i += 4) {
    const x = base.torso[i], w = base.torso[i + 3];
    assert.ok(w >= 0 && w <= 100);
    if (Math.abs(x) < 3500) assert.equal(w, 0);
    if (w > 0 && w < 100) blended.add(Math.sign(x));
  }
  assert.deepEqual(blended, new Set([-1,1]));
});
