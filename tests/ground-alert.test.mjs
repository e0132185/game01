import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// three を読まずに、足元の矢印と画面端のサインが同じ相手に重ならないことを、判定式の対応で確かめる（#68）
test('足元の矢印は、画面端のサインが出ない相手だけに出す（重複しない）', () => {
  const g = readFileSync(new URL('../src/view/ground-alert.js', import.meta.url), 'utf8');
  const d = readFileSync(new URL('../src/view/directions.js', import.meta.url), 'utf8');
  // 背中側の判定式と、画面内の判定（0.97）が両方で同じであること
  assert.match(d, /back = dz \* m\[0\] - dx \* m\[2\]/);
  assert.match(g, /back = dz \* m\[0\] - dx \* m\[2\]/);
  assert.match(d, /Math\.abs\(vector\.x\) < 0\.97 && Math\.abs\(vector\.y\) < 0\.97/);
  assert.match(g, /Math\.abs\(v\.x\) < 0\.97 && Math\.abs\(v\.y\) < 0\.97/);
  assert.match(d, /winding\(e\) && e\.windMul > 1/);
  assert.match(g, /winding\(t\) && t\.windMul > 1/);
});
