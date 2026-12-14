// キャラクターと敵の見た目（v0 の手続き生成モデル）。
import { M, box, addM, shadow } from './scene.js';
import * as THREE from 'three';
const PI = Math.PI;

export function makePlayer() {
  const g = new THREE.Group(), arm = new THREE.Group();
  const hk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.58, 0.95, 12), M(0xb3202c)); hk.position.y = 0.48; g.add(hk);
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.33, 0.62, 12), M(0xf3efe6)); tr.position.y = 1.25; g.add(tr);
  for (const s of [-1, 1]) { const sl = box(0.32, 0.5, 0.42, 0xf3efe6); sl.position.set(s * 0.4, 1.2, 0); g.add(sl); }
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12), M(0xf1d2b6)); hd.position.y = 1.78; g.add(hd);
  const hr = new THREE.Mesh(new THREE.SphereGeometry(0.29, 16, 12, 0, PI * 2, 0, PI * 0.55), M(0x15101a)); hr.position.y = 1.8; hr.rotation.x = -0.35; g.add(hr);
  const tail = box(0.2, 0.8, 0.12, 0x15101a); tail.position.set(0, 1.45, -0.27); g.add(tail);
  const rib = box(0.36, 0.1, 0.1, 0xd8402c); rib.position.set(0, 1.82, -0.27); g.add(rib);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), new THREE.MeshBasicMaterial({ color: 0x1a1020 })); e.position.set(s * 0.1, 1.8, 0.25); g.add(e); }
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 1.35), new THREE.MeshLambertMaterial({ color: 0xe6eef8, emissive: 0x334455 })); blade.position.z = 0.85;
  const hilt = box(0.08, 0.08, 0.32, 0x2a1410); hilt.position.z = 0.05;
  const guard = box(0.22, 0.04, 0.06, 0xc9a040); guard.position.z = 0.2;
  arm.add(blade, hilt, guard); arm.position.set(-0.42, 1.25, 0.12); g.add(arm);
  g.add(shadow(0.6));
  return { g, arm };
}

export function makeOni(kind) {
  const g = new THREE.Group(), mats = [];
  const mm = c => { const m = M(c); mats.push(m); return m; };
  const col = kind === 'blue' ? 0x3466b8 : kind === 'boss' ? 0x8e1f2a : 0xc23b2c, cm = mm(col);
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.62, 8), cm); l.position.set(s * 0.25, 0.31, 0); g.add(l); }
  const pants = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.45, 0.36, 10), mm(0xe0b63c)); pants.position.y = 0.74; g.add(pants);
  for (let i = 0; i < 3; i++) { const st = box(0.08, 0.38, 0.06, 0x1a1210); const a = -0.6 + i * 0.6; st.position.set(Math.sin(a) * 0.49, 0.74, Math.cos(a) * 0.45); st.rotation.y = a; g.add(st); }
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.58, 14, 10), cm); body.scale.set(1, 1.05, 0.85); body.position.y = 1.28; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 10), cm); head.position.set(0, 2.06, 0.05); g.add(head);
  const hair = new THREE.Mesh(new THREE.IcosahedronGeometry(0.44, 0), mm(0x1a1214)); hair.position.set(0, 2.2, -0.12); hair.scale.set(1.1, 0.85, 1); g.add(hair);
  const hm = mm(0xf0e2bc);
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.4, 8), hm); h.position.set(s * 0.2, 2.45, 0.08); h.rotation.z = -s * 0.35; g.add(h);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffee66 })); e.position.set(s * 0.13, 2.12, 0.37); g.add(e);
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.13, 6), hm); f.position.set(s * 0.09, 1.9, 0.36); f.rotation.x = PI; g.add(f);
  }
  const la = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.8, 8), cm); la.position.set(-0.68, 1.25, 0); la.rotation.z = -0.35; g.add(la);
  const cp = new THREE.Group(); cp.position.set(0.66, 1.35, 0.12);
  const fist = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), cm); cp.add(fist);
  const club = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.08, 1.45, 8), mm(0x5b3a26)); club.position.y = 0.72; cp.add(club);
  for (let i = 0; i < 4; i++) { const sd = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 5), hm); const a = i * PI / 2; sd.position.set(Math.cos(a) * 0.15, 1.1, Math.sin(a) * 0.15); sd.rotation.z = -Math.cos(a) * 1.4; sd.rotation.x = Math.sin(a) * 1.4; cp.add(sd); }
  cp.rotation.x = 0.5; g.add(cp);
  g.add(shadow(0.8));
  const scale = kind === 'boss' ? 2.3 : kind === 'blue' ? 1.15 : 1;
  g.scale.setScalar(scale);
  return { g, mats, club: cp, scale };
}

// 形状と材質は全個体で共有。輪は発射予兆の拡大に巻き込まない。
export function makeOpeningRing(cfg) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(cfg.innerRadiusRatio, 1, 32),
    new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: cfg.opacity, depthWrite: false }));
  ring.rotation.x = -PI / 2;
  ring.position.y = cfg.groundY;
  ring.visible = false;
  return ring;
}

export function makeWisp(ring) {
  const g = new THREE.Group(), inner = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), new THREE.MeshBasicMaterial({ color: 0xe2fcff }));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), addM(0x3fc8ff, { opacity: 0.4 }));
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.1, 10), addM(0x3fa8ff, { opacity: 0.35 })); tail.position.y = 0.6;
  inner.add(core, halo, tail); inner.position.y = 1.5; g.add(inner, shadow(0.45), ring);
  return { g, mats: [], inner, halo, tail, ring, scale: 1 };
}

const barBg = new THREE.MeshBasicMaterial({ color: 0x1a0f1a, depthTest: false, transparent: true, opacity: 0.85 });
const barG = new THREE.PlaneGeometry(1.2, 0.13), barFG = new THREE.PlaneGeometry(1.2, 0.13); barFG.translate(0.6, 0, 0);
const barFM = new THREE.MeshBasicMaterial({ color: 0xff5a4a, depthTest: false, transparent: true });
export function makeBar(scene) {
  const g = new THREE.Group(), b = new THREE.Mesh(barG, barBg), f = new THREE.Mesh(barFG, barFM);
  f.position.x = -0.6; b.renderOrder = 10; f.renderOrder = 11; g.add(b, f); g.visible = false; scene.add(g);
  return { g, f };
}
