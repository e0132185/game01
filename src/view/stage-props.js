// ステージの飾り：Quaternius の CC0 の岩・茂み（assets/third_party/quaternius/nature、#72）を土俵の外に置く（#71）。
// 読み込みは非同期で、失敗しても遊ぶのには影響しない。位置は固定の乱数で毎回同じにする。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = 'assets/third_party/quaternius/nature/';
const PROPS = [
  { file: 'Rock_Medium_1.gltf', n: 5, s: [1.2, 2.0] },
  { file: 'Rock_Medium_2.gltf', n: 4, s: [1.0, 1.8] },
  { file: 'Rock_Medium_3.gltf', n: 4, s: [0.9, 1.6] },
  // 茂みは夜の照明で黒っぽい塊に見えたため、いったん外す
];

function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

export function addStageProps(scene, ARENA) {
  const loader = new GLTFLoader(), r = rng(1234);
  const spots = [];
  // 土俵のすぐ外の輪（ARENA+2.5〜+9）。社への参道（手前 −Z の中央）は空ける
  const place = () => {
    for (let k = 0; k < 40; k++) {
      const a = r() * Math.PI * 2, d = ARENA + 2.5 + r() * 6.5, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.abs(x) < 6 && z < 0) continue;
      if (z > 0 && Math.abs(x) < ARENA * 0.9) continue; // 固定視点Aのカメラ側（+Z）には置かない：主人公を隠さないため（#80 レビュー）
      if (spots.some(p => Math.hypot(p[0] - x, p[1] - z) < 2.2)) continue;
      spots.push([x, z]); return [x, z];
    }
    return null;
  };
  for (const p of PROPS) {
    const pos = Array.from({ length: p.n }, place).filter(Boolean), sizes = pos.map(() => p.s[0] + r() * (p.s[1] - p.s[0])), rots = pos.map(() => r() * Math.PI * 2);
    loader.load(BASE + p.file, gltf => {
      // 軽量化：岩も Lambert に置き換え、影の計算をしない
      gltf.scene.traverse(o => { if (o.isMesh) { const m = o.material; o.material = new THREE.MeshLambertMaterial({ color: m.color, map: m.map }); } });
      pos.forEach(([x, z], i) => {
        const o = i ? gltf.scene.clone() : gltf.scene;
        o.position.set(x, 0, z); o.rotation.y = rots[i]; o.scale.setScalar(sizes[i]);
        scene.add(o);
      });
    }, undefined, () => {});
  }
}
