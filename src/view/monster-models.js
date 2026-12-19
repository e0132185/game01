// 敵の見た目を Quaternius の CC0 モデル（assets/third_party/quaternius、#72）に差し替える（#71）。
// 読み込みは非同期。読み込み前・失敗時は、これまでのコードで組んだ鬼（models.js）をそのまま使う。
// 当たり判定・大きさの基準（sim の値）は変えない。見た目の高さだけを合わせる。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { shadow } from './scene.js';

const BASE = 'assets/third_party/quaternius/monsters/';
// kind → モデルと、kind の拡大率 1 のときの見た目の高さ（前の鬼とそろえる）
export const MONSTERS = {
  red:  { file: 'Demon.gltf',     height: 2.65 },
  blue: { file: 'BlueDemon.gltf', height: 2.65 },
  boss: { file: 'Orc_Skull.gltf', height: 2.65 },
  wisp: { file: 'Ghost.gltf',     height: 1.25 },
};
const loaded = {};

export function preloadMonsters() {
  const loader = new GLTFLoader();
  return Promise.all(Object.entries(MONSTERS).map(([kind, m]) => new Promise(res => {
    loader.load(BASE + m.file, gltf => { loaded[kind] = gltf; res(true); }, undefined, () => res(false));
  })));
}
export const monsterReady = kind => !!loaded[kind];

// sim の状態 → 再生するクリップ名（モデルにないときは近いものへ）
export function clipFor(kind, e) {
  if (e.dead) return 'Death';
  if (kind === 'wisp') return e.cool < 0.5 ? 'Headbutt' : e.stun > 0 || e.tired > 0 ? 'HitReact' : 'Flying_Idle';
  if (e.state === 'wind' || e.state === 'strike' || e.state === 'slam') return 'Punch';
  if (e.stun > 0 || e.tired > 0) return 'HitReact';
  if (e.state === 'chase') return 'Walk';
  return 'Idle';
}

// 1体ぶんを作る。返り値は models.js の鬼と同じ形（g・mats・club・scale）に、mixer と play を足したもの
export function makeMonster(kind, scaleOfKind) {
  const src = loaded[kind]; if (!src) return null;
  const g = new THREE.Group(), body = cloneSkinned(src.scene), mats = [];
  body.traverse(o => {
    if (!o.isMesh) return;
    // 軽量化：PBR（MeshStandard）をスマホで軽い Lambert に置き換える。色・テクスチャはそのまま。個体ごとに作るので被弾の光り方も個別
    const src = o.material;
    o.material = new THREE.MeshLambertMaterial({ color: src.color, map: src.map, transparent: src.transparent, opacity: src.opacity, side: src.side, alphaTest: src.alphaTest });
    if (o.material.emissive) mats.push(o.material);
    o.frustumCulled = false; // スキンの境界がずれて消えないように
  });
  const box = new THREE.Box3().setFromObject(body), h = box.max.y - box.min.y || 1;
  const s = MONSTERS[kind].height / h;
  body.scale.setScalar(s); body.position.y = -box.min.y * s;
  g.add(body);
  if (kind !== 'wisp') g.add(shadow(0.8));
  g.scale.setScalar(scaleOfKind);
  const mixer = new THREE.AnimationMixer(body), actions = {};
  for (const c of src.animations) actions[c.name] = mixer.clipAction(c);
  let cur = null;
  function play(name, speed = 1) {
    const a = actions[name] || actions.Idle || actions.Flying_Idle; if (!a) return;
    a.timeScale = speed; a.paused = false;
    if (a === cur) return;
    if (name === 'Death') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    a.reset().fadeIn(0.15).play();
    cur?.fadeOut(0.15); cur = a;
  }
  // 攻撃は sim の進み具合（0〜1）でクリップの位置を決める。命中の瞬間と見た目の拳を合わせる（#78 レビュー）
  function pose(name, k) {
    const a = actions[name]; if (!a) return;
    if (a !== cur) { a.reset().play(); a.setEffectiveWeight(1); cur?.stop(); cur = a; }
    a.paused = true; a.time = Math.max(0, Math.min(1, k)) * a.getClip().duration;
  }
  play(kind === 'wisp' ? 'Flying_Idle' : 'Idle');
  return { g, body, mats, club: new THREE.Group(), scale: scaleOfKind, mixer, play, pose, gltf: true };
}
