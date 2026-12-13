// 数学ヘルパーと乱数。Three.js・DOM には依存しない。
export const PI = Math.PI;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const angDiff = (a, b) => ((a - b + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;
export const angLerp = (a, b, t) => a - angDiff(a, b) * t;

// シード付き乱数（mulberry32）。同じシードなら同じ戦闘になる。
export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, range: (lo, hi) => lo + next() * (hi - lo) };
}
