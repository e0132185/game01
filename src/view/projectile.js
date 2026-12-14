import * as THREE from 'three';
import { addM } from './scene.js';

// 白い芯と色のついた外殻。発光部だけが脈動し、弾の芯は拡大しない。
export function makeProjectile(d) {
  const root = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(d.core, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff6dc }));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(d.halo, 14, 10),
    new THREE.MeshBasicMaterial({ color: d.danger, transparent: true, opacity: d.opacity, depthWrite: false }));
  const geo = new THREE.ConeGeometry(d.trailWidth, d.trailLength, 8);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, -d.trailLength / 2);
  const trail = new THREE.Mesh(geo, addM(d.danger, { opacity: d.trailOpacity }));
  root.add(core, halo, trail);
  return { root, halo, trail };
}

export function syncProjectile(m, p, d, time, ready) {
  const returned = p.owner === 'player';
  const color = returned || ready ? d.gold : d.danger;
  m.root.position.set(p.x, d.height, p.z);
  m.root.rotation.y = Math.atan2(p.vx, p.vz);
  m.halo.scale.setScalar(ready ? d.signalScale : 1 + Math.sin(time * d.pulseRate) * d.pulse);
  m.halo.material.color.set(color);
  m.trail.material.color.set(color);
  m.trail.scale.z = returned ? 1 : d.enemyTrail;
}
