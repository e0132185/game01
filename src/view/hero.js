// 主人公（仮キャラ）の手続き生成 3D モデル。設計は docs/character.md。
// 段階 5 の比較「A：手続き生成 3D」。v0 のモデルは ?hero=v0 で表示できる（view.js）。
// 揺れもの（後ろ髪・髪紐・千早の袖）は見た目だけのばねで動かす。sim の判定には関係しない。
import { M, shadow } from './scene.js';
import * as THREE from 'three';
const PI = Math.PI;

const C = { white: 0xf3efe6, red: 0xb3202c, hair: 0x15101a, skin: 0xf1d2b6, gold: 0xc9a040, wrap: 0x2a1410 };
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
const veil = (o = 0.62) => new THREE.MeshLambertMaterial({ color: C.white, transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false });

// 1 自由度のばね（角度）。目標へ引き戻され、速度で遅れて揺れる
function spring(k = 60, d = 9) {
  return { a: 0, v: 0, step(target, dt) { this.v += ((target - this.a) * k - this.v * d) * dt; this.a += this.v * dt; return this.a; } };
}

export function makeHero() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const red = M(C.red), white = M(C.white), hair = M(C.hair), skin = M(C.skin), gold = M(C.gold);

  // 袴：裾に向かって大きく広がる。前の中心に襞の影
  const hakama = mesh(new THREE.CylinderGeometry(0.22, 0.44, 0.98, 18, 1, true), red, 0, 0.51, 0);
  hakama.material = red.clone(); hakama.material.side = THREE.DoubleSide; body.add(hakama);
  body.add(mesh(new THREE.BoxGeometry(0.03, 0.9, 0.02), M(0x7d1520), 0, 0.5, 0.36));
  body.add(mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.1, 18), red, 0, 1.02, 0)); // 腰板

  // 上衣（白）と、襟の朱（半襟）
  body.add(mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.52, 14), white, 0, 1.3, 0));
  for (const s of [-1, 1]) { const c = mesh(new THREE.BoxGeometry(0.03, 0.26, 0.02), red, s * 0.05, 1.46, 0.17); c.rotation.z = s * 0.45; body.add(c); }

  // 千早（半透明の羽織）と胸の朱の飾り紐
  const chihaya = mesh(new THREE.CylinderGeometry(0.21, 0.3, 0.62, 14, 1, true), veil(), 0, 1.24, 0); body.add(chihaya);
  for (const s of [-1, 1]) body.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), red, s * 0.07, 1.36, 0.2));

  // 袖：肩から下がる大きな薄衣。ばねで翻る
  const sleeves = [-1, 1].map(s => {
    const p = new THREE.Group(); p.position.set(s * 0.25, 1.5, 0);
    const sl = mesh(new THREE.BoxGeometry(0.04, 0.72, 0.56), veil(0.82), s * 0.06, -0.36, -0.03); p.add(sl);
    const edge = mesh(new THREE.BoxGeometry(0.05, 0.05, 0.56), red, s * 0.06, -0.72, -0.03); p.add(edge); // 袖口の朱
    body.add(p); return { p, s, x: spring(40, 6), z: spring(40, 6) };
  });

  // 頭：小さめの顔、黒髪、前髪と横髪、目
  const head = new THREE.Group(); head.position.y = 1.6; body.add(head);
  head.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8), skin, 0, 0.03, 0)); // 首
  head.add(mesh(new THREE.SphereGeometry(0.16, 18, 14), skin, 0, 0.2, 0.01));
  const cap = mesh(new THREE.SphereGeometry(0.175, 18, 12, 0, PI * 2, 0, PI * 0.62), hair, 0, 0.22, -0.015); cap.rotation.x = -0.3; head.add(cap);
  const bang = mesh(new THREE.BoxGeometry(0.3, 0.08, 0.06), hair, 0, 0.31, 0.13); bang.rotation.x = 0.35; head.add(bang);
  for (const s of [-1, 1]) head.add(mesh(new THREE.BoxGeometry(0.05, 0.3, 0.06), hair, s * 0.15, 0.12, 0.07));
  for (const s of [-1, 1]) head.add(mesh(new THREE.SphereGeometry(0.022, 6, 6), new THREE.MeshBasicMaterial({ color: 0x1a1020 }), s * 0.06, 0.2, 0.155));

  // 後ろ髪：4 節の鎖。根元から先へ細くなり、走ると後ろへ流れる
  const hairSegs = []; let parent = head, len = [0.34, 0.32, 0.3, 0.26];
  const root = new THREE.Group(); root.position.set(0, 0.12, -0.17); head.add(root); parent = root;
  len.forEach((L, i) => {
    const seg = new THREE.Group(); if (i) seg.position.y = -len[i - 1];
    const w = 0.2 - i * 0.03; seg.add(mesh(new THREE.BoxGeometry(w, L, 0.06), hair, 0, -L / 2, 0));
    parent.add(seg); hairSegs.push({ seg, x: spring(55, 7), y: spring(55, 7) }); parent = seg;
  });

  // 大きな朱の髪紐：輪 2 つと、垂れる 2 本
  const bow = new THREE.Group(); bow.position.set(0, 0.1, -0.19); head.add(bow);
  for (const s of [-1, 1]) { const loop = mesh(new THREE.TorusGeometry(0.09, 0.03, 6, 12), red, s * 0.11, 0.03, 0); loop.scale.set(1.3, 0.7, 1); loop.rotation.z = s * 0.35; bow.add(loop); }
  bow.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), red));
  const tails = [-1, 1].map(s => {
    const p = new THREE.Group(); p.position.set(s * 0.04, 0, -0.01); bow.add(p);
    const t = mesh(new THREE.BoxGeometry(0.07, 0.42, 0.015), red, 0, -0.21, 0); t.rotation.z = s * 0.12; p.add(t);
    return { p, s, x: spring(50, 5) };
  });

  // 太刀を持つ腕：view.js が斬撃でこのグループを回す（v0 と同じ位置関係）
  const arm = new THREE.Group(); arm.position.set(-0.3, 1.3, 0.1);
  arm.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), skin, 0, 0, 0)); // 手
  arm.add(mesh(new THREE.BoxGeometry(0.05, 0.05, 0.26), M(C.wrap), 0, 0, 0.02)); // 柄
  arm.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.025, 12), gold, 0, 0, 0.16).rotateX(PI / 2)); // 鍔
  const steel = new THREE.MeshLambertMaterial({ color: 0xf6f8fc, emissive: 0x6a6048 });
  const b1 = mesh(new THREE.BoxGeometry(0.04, 0.09, 0.7), steel, 0, 0.005, 0.52); arm.add(b1);
  const b2 = mesh(new THREE.BoxGeometry(0.036, 0.08, 0.62), steel, 0, 0.035, 1.17); b2.rotation.x = -0.09; arm.add(b2); // 反り
  g.add(arm);
  g.add(shadow(0.55));

  // 揺れの更新。dt は実時間、P は sim の主人公（読むだけ）
  let px = 0, pz = 0, pyaw = 0, t = 0, ready = false;
  function update(dt, P) {
    if (!dt) return; t += dt;
    const vx = ready ? (P.x - px) / dt : 0, vz = ready ? (P.z - pz) / dt : 0;
    let dyaw = g.rotation.y - pyaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    const yawRate = ready ? dyaw / dt : 0; px = P.x; pz = P.z; pyaw = g.rotation.y; ready = true;
    // 体の向きから見た前後・左右の速さ
    const fy = g.rotation.y, fwd = vx * Math.sin(fy) + vz * Math.cos(fy), side = vx * Math.cos(fy) - vz * Math.sin(fy);
    const run = Math.min(1, Math.hypot(vx, vz) / 6.4), swing = P.swing > 0 ? 1 : 0, dash = P.dash > 0 ? 1 : 0;
    body.rotation.x = P.dead ? 0 : run * 0.16 * (1 - swing);
    const breathe = Math.sin(t * 2.2) * 0.03;
    hairSegs.forEach((h, i) => {
      const flow = Math.min(1.3, Math.max(0, fwd) * 0.14 + dash * 0.6 + swing * 0.25);
      h.seg.rotation.x = h.x.step((i ? 0.06 : 0.28) + flow * (0.45 + i * 0.12) + breathe * (i + 1), dt); // 正で背中側へ流れる
      h.seg.rotation.z = h.y.step(Math.max(-0.9, Math.min(0.9, -yawRate * 0.06 - side * 0.05)) * (0.4 + i * 0.25) + Math.sin(t * 1.7 + i) * 0.03, dt);
    });
    tails.forEach(tl => { tl.p.rotation.x = tl.x.step(0.15 + Math.max(0, fwd) * 0.12 + dash * 0.5 + Math.sin(t * 3 + tl.s) * 0.06, dt); });
    sleeves.forEach(sl => {
      sl.p.rotation.x = sl.x.step(Math.max(0, fwd) * 0.09 + dash * 0.5 + Math.sin(t * 2.6 + sl.s) * 0.04, dt);
      sl.p.rotation.z = sl.z.step(sl.s * (0.2 + swing * 0.6 + Math.min(0.8, Math.abs(yawRate) * 0.05)), dt);
    });
  }
  // 再戦・リセット時：前回の位置と向き、ばねの角度と速度を初期化し、新しく作った直後と同じ姿勢に戻す
  function reset() {
    ready = false; t = 0; px = pz = pyaw = 0;
    const springs = [...hairSegs.flatMap(h => [h.x, h.y]), ...tails.map(tl => tl.x), ...sleeves.flatMap(sl => [sl.x, sl.z])];
    for (const sp of springs) { sp.a = 0; sp.v = 0; }
    for (const h of hairSegs) h.seg.rotation.set(0, 0, 0);
    for (const tl of tails) tl.p.rotation.set(0, 0, 0);
    for (const sl of sleeves) sl.p.rotation.set(0, 0, 0);
    body.rotation.set(0, 0, 0);
  }
  return { g, arm, update, reset };
}
