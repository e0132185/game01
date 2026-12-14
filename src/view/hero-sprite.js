// 段階 5 の比較「C：3D 背景＋2D スプライト」の主人公。
// 正式な絵（ChatGPT が作成）は assets/hero/sprites.json と画像で渡す。無いあいだは、コードで描いた仮の絵を使う。
// 仮の絵は docs/character.md の巫女剣士（仮キャラ）のシルエットだけを表す。
//
// sprites.json の形（右向きの絵、1 行に 1 つの動き。contact は刀が当たるコマ番号、0 始まり）：
// { "image": "hero.png", "frameW": 256, "frameH": 256, "foot": 0.94, "height": 2.7,
//   "anims": { "idle": { "row": 0, "frames": 4, "fps": 5 }, "run": { "row": 1, "frames": 6 },
//     "slash1": { "row": 2, "frames": 6, "contact": 2 }, "slash2": { "row": 3, "frames": 6, "contact": 2 },
//     "slash3": { "row": 4, "frames": 8, "contact": 3 }, "dodge": { "row": 5, "frames": 3 }, "down": { "row": 6, "frames": 1 } } }
// foot：コマの上端から足元までの割合。height：コマの高さを世界の何 m で表示するか。
import { shadow } from './scene.js';
import { DEFAULT_ANIMS, pickFrame, facingLeft, checkSheet } from './sprite-frames.js';
import * as THREE from 'three';

const D2R = Math.PI / 180;
const COL = { white: '#f3efe6', red: '#b3202c', redDark: '#7d1520', hair: '#15101a', skin: '#f1d2b6', gold: '#c9a040', steel: '#f6f8fc' };

// 仮の絵のポーズ。sword：刀の角度（度。0 で前、-90 で真上、90 で真下）、lean：前傾（度）、
// sleeve：袖の翻り（0〜1）、hair：髪の流れ（0〜1）、step：脚の開き（-1〜1）、crouch：沈み（0〜1）、back：背中を見せる
const P = (sword, lean = 0, sleeve = 0.2, hair = 0.2, step = 0, crouch = 0, back = false) => ({ sword, lean, sleeve, hair, step, crouch, back });
const POSES = {
  idle: [P(70, 0, 0.1, 0.1), P(68, 0, 0.14, 0.14), P(70, 0, 0.1, 0.18), P(72, 0, 0.06, 0.12)],
  run: [P(150, 14, 0.5, 0.7, 1), P(150, 16, 0.6, 0.8, 0.3), P(150, 14, 0.5, 0.7, -0.4),
        P(150, 14, 0.5, 0.7, -1), P(150, 16, 0.6, 0.8, -0.3), P(150, 14, 0.5, 0.7, 0.4)],
  slash1: [P(-120, -4, 0.3, 0.3, 0.4), P(-70, 4, 0.5, 0.4, 0.7), P(5, 16, 0.9, 0.6, 1, 0.3),
           P(45, 18, 1, 0.6, 1, 0.35), P(60, 12, 0.7, 0.5, 0.8, 0.25), P(65, 6, 0.4, 0.4, 0.5, 0.1)],
  slash2: [P(75, 10, 0.3, 0.3, 0.6, 0.3), P(40, 12, 0.5, 0.4, 0.8, 0.25), P(-10, 10, 0.9, 0.6, 1, 0.1),
           P(-70, 2, 1, 0.7, 0.9), P(-100, -2, 0.8, 0.6, 0.6), P(-60, 0, 0.4, 0.4, 0.4)],
  slash3: [P(150, 6, 0.4, 0.4, 0.3, 0.4), P(170, 8, 0.6, 0.6, 0.5, 0.5, true), P(-170, 10, 0.9, 0.9, 0.8, 0.5, true),
           P(0, 14, 1, 1, 1, 0.45), P(10, 14, 1, 1, 1, 0.45, true), P(20, 12, 1, 0.9, 1, 0.4),
           P(40, 8, 0.7, 0.7, 0.8, 0.3), P(60, 4, 0.4, 0.4, 0.5, 0.15)],
  dodge: [P(160, 30, 0.8, 0.9, 1, 0.6), P(165, 34, 1, 1, 1, 0.7), P(160, 22, 0.7, 0.8, 0.8, 0.5)],
  down: [P(90, -70, 0.4, 0.4, 0, 0.8)],
};

function drawPose(c, ox, fw, fh, p) {
  const s = fh / 160, fy = 150 * s, cx = ox + fw / 2;
  c.save();
  c.translate(cx, fy);
  c.scale(s, s);
  c.rotate(p.lean * D2R);
  const dy = p.crouch * 12; // 沈み込み
  const hipY = -58 + dy, shY = -92 + dy, headY = -106 + dy;
  c.lineJoin = 'round'; c.lineCap = 'round';
  // 後ろ髪：頭の後ろから背中へ。hair が大きいほど後ろへ流れる
  const hb = 18 + p.hair * 30;
  c.fillStyle = COL.hair;
  c.beginPath(); c.moveTo(-6, headY - 6);
  c.quadraticCurveTo(-14 - hb * 0.4, headY + 22, -10 - hb, headY + 40 + (1 - p.hair) * 20);
  c.lineTo(-4 - hb * 0.7, headY + 44 + (1 - p.hair) * 18);
  c.quadraticCurveTo(-6, headY + 22, 4, headY + 4); c.fill();
  // 奥の袖
  const sleeve = (dir, alpha) => {
    c.save(); c.translate(-2, shY + 4); c.rotate((-10 - p.sleeve * 55) * D2R * dir);
    c.globalAlpha = alpha; c.fillStyle = COL.white;
    c.beginPath(); c.moveTo(-4, 0); c.lineTo(14, 0); c.quadraticCurveTo(10, 24, 4, 40); c.lineTo(-18, 40); c.closePath(); c.fill();
    c.globalAlpha = 1; c.strokeStyle = COL.red; c.lineWidth = 3; c.beginPath(); c.moveTo(-18, 40); c.lineTo(4, 40); c.stroke();
    c.restore();
  };
  sleeve(1, 0.55);
  // 袴：裾が広がる。step で脚を開く
  const st = p.step * 14;
  c.fillStyle = COL.red;
  c.beginPath(); c.moveTo(-11, hipY); c.lineTo(11, hipY); c.lineTo(20 + st, -1); c.lineTo(-20 + Math.min(0, st) - Math.abs(st) * 0.5, -1); c.closePath(); c.fill();
  c.strokeStyle = COL.redDark; c.lineWidth = 2; c.beginPath(); c.moveTo(0, hipY + 4); c.lineTo(st * 0.4, -3); c.stroke();
  c.fillStyle = COL.white; // 足袋
  c.fillRect(13 + st, -4, 8, 4); c.fillRect(-20 - Math.abs(st) * 0.4, -4, 8, 4);
  // 上衣と腰板
  c.fillStyle = COL.white; c.beginPath(); c.moveTo(-10, shY); c.lineTo(10, shY); c.lineTo(12, hipY + 2); c.lineTo(-12, hipY + 2); c.closePath(); c.fill();
  c.fillStyle = COL.red; c.fillRect(-12, hipY - 3, 24, 6);
  c.strokeStyle = COL.red; c.lineWidth = 2; c.beginPath(); c.moveTo(4, shY); c.lineTo(-2, shY + 14); c.stroke(); // 半襟
  // 頭
  c.fillStyle = COL.skin; c.beginPath(); c.arc(2, headY, 9, 0, Math.PI * 2); c.fill();
  c.fillStyle = COL.hair;
  c.beginPath(); c.arc(0, headY - 1, 10, p.back ? -0.3 : Math.PI * 0.85, p.back ? Math.PI * 1.3 : Math.PI * 2.15); c.fill();
  if (!p.back) { c.fillRect(6, headY - 9, 6, 5); c.fillStyle = '#1a1020'; c.fillRect(7, headY - 1, 2, 2); }
  // 髪紐（朱の蝶結び）
  c.fillStyle = COL.red;
  c.beginPath(); c.ellipse(-11, headY - 4, 4, 7, -0.6, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.ellipse(-12, headY + 6, 3, 6, 0.5 + p.hair * 0.8, 0, Math.PI * 2); c.fill();
  // 腕と太刀（肩から）
  c.save(); c.translate(4, shY + 6); c.rotate(p.sword * D2R);
  c.strokeStyle = COL.skin; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(18, 0); c.stroke();
  c.fillStyle = '#2a1410'; c.fillRect(14, -2.5, 12, 5);       // 柄
  c.fillStyle = COL.gold; c.fillRect(25, -5, 3, 10);          // 鍔
  c.strokeStyle = COL.steel; c.lineWidth = 3.2;               // 刀身（わずかに反る）
  c.beginPath(); c.moveTo(28, 0); c.quadraticCurveTo(52, -2, 74, -7); c.stroke();
  c.restore();
  sleeve(-1, 0.85); // 手前の袖
  c.restore();
}

// 仮の絵をキャンバスに並べて、1 枚の絵（行＝動き、列＝コマ）にする
function makePlaceholder() {
  const fw = 160, fh = 160, names = Object.keys(DEFAULT_ANIMS);
  const cols = Math.max(...names.map(n => DEFAULT_ANIMS[n].frames));
  const cv = document.createElement('canvas'); cv.width = fw * cols; cv.height = fh * names.length;
  const c = cv.getContext('2d');
  const anims = {};
  names.forEach((n, row) => {
    anims[n] = { ...DEFAULT_ANIMS[n], row };
    POSES[n].forEach((p, i) => { c.save(); c.beginPath(); c.rect(i * fw, row * fh, fw, fh); c.clip(); c.translate(0, row * fh); drawPose(c, i * fw, fw, fh, p); c.restore(); });
  });
  const tex = new THREE.CanvasTexture(cv);
  return { tex, frameW: fw, frameH: fh, cols, rows: names.length, foot: 150 / 160, height: 2.6, anims };
}

async function loadSheet(base) {
  const r = await fetch(base + 'sprites.json'); if (!r.ok) throw new Error('no sprites');
  const j = await r.json();
  const tex = await new THREE.TextureLoader().loadAsync(base + j.image);
  const img = tex.image;
  const err = checkSheet(j, img.width, img.height);
  if (err) { console.warn('assets/hero/sprites.json を使わず仮の絵を表示します：' + err); throw new Error(err); }
  const anims = {};
  for (const n of Object.keys(DEFAULT_ANIMS)) anims[n] = { ...DEFAULT_ANIMS[n], ...j.anims[n] };
  return { tex, frameW: j.frameW, frameH: j.frameH, cols: img.width / j.frameW, rows: img.height / j.frameH,
    foot: j.foot ?? 0.94, height: j.height ?? 2.6, anims };
}

export function makeHeroSprite(combatCfg) {
  const g = new THREE.Group();
  const mat = new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.25, depthWrite: true, color: 0xe8e2ec });
  const sprite = new THREE.Sprite(mat); g.add(sprite); g.add(shadow(0.55));
  const arm = new THREE.Group(); // view.js が回すが、スプライトでは使わない
  let sheet = null, t = 0, left = false;

  function use(sh) {
    sheet = sh; sh.tex.colorSpace = THREE.SRGBColorSpace;
    sh.tex.magFilter = THREE.LinearFilter; sh.tex.generateMipmaps = false; sh.tex.minFilter = THREE.LinearFilter;
    mat.map = sh.tex; mat.needsUpdate = true;
    const aspect = sh.frameW / sh.frameH;
    sprite.scale.set(sh.height * aspect, sh.height, 1);
    sprite.center.set(0.5, 1 - sh.foot); // 足元を地面に
  }
  use(makePlaceholder());
  loadSheet('assets/hero/').then(use).catch(() => {}); // 正式な絵が無ければ仮の絵のまま

  function update(dt, Pl, cam) {
    t += dt;
    const { anim, index } = pickFrame(Pl, sheet.anims, t, combatCfg);
    const a = sheet.anims[anim] || sheet.anims.idle;
    left = facingLeft(Pl.face, cam ? cam.rotation.y : 0, left);
    const tex = sheet.tex, u = 1 / sheet.cols, v = 1 / sheet.rows;
    tex.repeat.set(left ? -u : u, v);
    tex.offset.set((Math.min(index, a.frames - 1) + (left ? 1 : 0)) * u, 1 - (a.row + 1) * v);
  }
  function reset() { t = 0; left = false; }
  return { g, arm, update, reset, sprite: true };
}
