// 足元の危険矢印：攻撃してくる敵・飛んでくる弾の方向を、主人公の足元の赤い矢印で示す（#46）。
// 文字の「！ 左後方から攻撃」に代わる表示。画面端の矢印と赤い光はそのまま残す。
import * as THREE from 'three';
import { incoming, winding } from './threat.js';

const MAX = 3;

export function createGroundAlert(scene, warning) {
  const color = new THREE.Color(warning.color);
  // 矢じり形（先端が +Z）。地面に寝かせて使う
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.55); shape.lineTo(0.42, -0.05); shape.lineTo(0.17, -0.05); shape.lineTo(0.17, -0.4);
  shape.lineTo(-0.17, -0.4); shape.lineTo(-0.17, -0.05); shape.lineTo(-0.42, -0.05); shape.closePath();
  const geo = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).rotateY(Math.PI); // 先端を +Z、表を上へ
  const arrows = Array.from({ length: MAX }, () => {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false });
    const edge = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false });
    const g = new THREE.Group();
    const rim = new THREE.Mesh(geo, edge); rim.scale.setScalar(1.18); rim.position.y = 0.055; rim.renderOrder = 5;
    const fill = new THREE.Mesh(geo, mat); fill.position.y = 0.06; fill.renderOrder = 6;
    g.add(rim, fill); g.visible = false; scene.add(g);
    return { g, mat, edge };
  });

  function targets(world) {
    const p = world.player, wisp = world.cfg.enemies.wisp, out = [];
    for (const e of world.enemies) {
      if (e.dead) continue;
      if (winding(e) || e.state === 'slam' || (e.kind === 'wisp' && e.cool < wisp.aimHold)) out.push(e);
    }
    for (const s of world.proj) if (incoming(s, p, wisp.projHitRadius, warning.lead)) out.push(s);
    return out.map(t => ({ t, d: (t.x - p.x) ** 2 + (t.z - p.z) ** 2 })).sort((a, b) => a.d - b.d).slice(0, MAX);
  }

  return function update(world, T) {
    const list = world && world.phase === 'play' && !world.player.dead ? targets(world) : [];
    const p = world?.player, pulse = 0.5 + 0.5 * Math.sin(T * 14);
    arrows.forEach((a, i) => {
      const hit = list[i];
      a.g.visible = !!hit;
      if (!hit) return;
      const ang = Math.atan2(hit.t.x - p.x, hit.t.z - p.z), r = 1.25 + pulse * 0.15;
      a.g.position.set(p.x + Math.sin(ang) * r, 0, p.z + Math.cos(ang) * r);
      a.g.rotation.y = ang;
      const s = (i === 0 ? 1.25 : 0.9) * (1 + pulse * 0.12);
      a.g.scale.setScalar(s);
      a.mat.opacity = i === 0 ? 0.95 : 0.7; a.edge.opacity = (i === 0 ? 0.9 : 0.6) * (0.6 + pulse * 0.4);
    });
  };
}
