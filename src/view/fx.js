// 一時的なエフェクト（輪・柱・斬撃・煙）。
import { addM } from './scene.js';
import * as THREE from 'three';
const PI = Math.PI;

export function createFx(scene) {
  const list = [];
  function add(obj, life, upd) { scene.add(obj); list.push({ obj, t: 0, life, upd }); }
  function update(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const f = list[i]; f.t += dt;
      const k = Math.min(1, f.t / f.life); f.upd(f, k);
      if (f.t >= f.life) {
        scene.remove(f.obj);
        f.obj.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
        list.splice(i, 1);
      }
    }
  }
  function ring(x, z, r0, r1, col, life, y) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), addM(col, { opacity: 0.9 }));
    m.rotation.x = -PI / 2; m.position.set(x, y || 0.12, z);
    add(m, life, (f, k) => { const s = r0 + (r1 - r0) * (1 - (1 - k) ** 2); m.scale.set(s, s, s); m.material.opacity = 0.9 * (1 - k); });
  }
  function shatter(x, z, cfg, color = cfg.cut) {
    const burst = new THREE.Group();
    burst.position.set(x, cfg.height, z);
    for (let i = 0; i < cfg.shards; i++) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(1), addM(color));
      shard.rotation.y = i * 2 * PI / cfg.shards;
      burst.add(shard);
    }
    add(burst, cfg.duration, (_, k) => {
      const r = cfg.spread * k * (2 - k);
      for (const shard of burst.children) {
        const a = shard.rotation.y;
        shard.position.set(r * Math.sin(a), Math.sin(k * PI) * Math.cos(3 * a), r * Math.cos(a));
        shard.scale.set(0.09, 0.12, 0.48 * (1 - k));
        shard.material.opacity = 1 - k * k;
      }
    });
  }
  function puff(x, z, r, col) {
    ring(x, z, 0.3, r, col, 0.55);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 3, 16, 1, true), addM(col, { opacity: 0.5 }));
    c.position.set(x, 1.5, z);
    add(c, 0.5, (f, k) => { c.scale.set(1 + k, 1 - k * 0.5, 1 + k); c.material.opacity = 0.5 * (1 - k); });
  }
  function slash(x, z, face, big) {
    const len = big ? PI * 2 : 2.7, grp = new THREE.Group(), parts = [];
    for (const [r0, r1, col, op] of [[2.05, 2.95, big ? 0xff9ad0 : 0x8fd8ff, 0.28], [2.62, 2.9, 0xffffff, 1], [2.78, 2.86, 0xffffff, 1]]) {
      const mat = addM(col, { opacity: op }), m = new THREE.Mesh(new THREE.RingGeometry(r0 * (big ? 1.15 : 1), r1 * (big ? 1.15 : 1), 48, 1, -PI / 2 - len / 2, len), mat);
      m.rotation.x = -PI / 2; grp.add(m); parts.push([m, mat, op]);
    }
    grp.position.set(x, 1.15, z); grp.rotation.set(0, face, big ? 0 : (Math.random() < .5 ? 1 : -1) * 0.38, 'YXZ');
    add(grp, 0.2, (f, k) => { for (const [m, mat, op] of parts) { mat.opacity = op * (1 - k * k); m.scale.setScalar(0.9 + k * 0.18); m.rotation.z = -k * 0.5; } });
  }
  function pillar(x, z, col, r, life) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 10, 24, 1, true), addM(col, { opacity: 0.6 }));
    c.position.set(x, 5, z);
    add(c, life, (f, k) => { c.material.opacity = 0.6 * (1 - k); c.scale.set(1 - k * 0.6, 1, 1 - k * 0.6); });
  }
  // 必殺技の御札。follow() は主人公の現在位置を返す
  function talismans(follow) {
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * PI * 2, t = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.7), new THREE.MeshBasicMaterial({ color: 0xfff6e0, side: THREE.DoubleSide, transparent: true }));
      const p0 = follow(); t.position.set(p0.x, 1.2, p0.z);
      add(t, 0.7, (f, k) => { const p = follow(), r = k * 7.5; t.position.set(p.x + Math.cos(a) * r, 1.2 + Math.sin(k * PI) * 1.5, p.z + Math.sin(a) * r); t.rotation.y = k * 12; t.material.opacity = 1 - k * k; });
    }
  }
  // 斬り筋：敵の上を斜めに走る細い光。すぐ伸びて消える（#44）。
  // 板 1 枚だと視点によって真横から見えて消えるため、直交する 2 枚を重ねてどの向きからも見えるようにする
  function cut(x, z, face, cfg, color, h) {
    const grp = new THREE.Group(), tilt = (Math.random() < 0.5 ? 1 : -1) * (0.35 + Math.random() * 0.4), planes = [];
    for (const yaw of [face, face + PI / 2]) {
      const holder = new THREE.Group(); holder.rotation.y = yaw;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(cfg.cutLength, cfg.cutWidth), addM(color, { opacity: 1 }));
      m.rotation.z = tilt; holder.add(m); grp.add(holder); planes.push(m);
    }
    grp.position.set(x, h, z);
    add(grp, cfg.cutLife, (f, k) => { for (const m of planes) { m.scale.set(0.4 + k * 1.1, 1 - k * 0.7, 1); m.material.opacity = 1 - k * k; } });
  }
  function clear() { for (const f of list) scene.remove(f.obj); list.length = 0; }
  return { add, update, shatter, ring, puff, slash, pillar, talismans, cut, clear };
}
