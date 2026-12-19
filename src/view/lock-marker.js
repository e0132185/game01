// ロックオンの印（#73）：狙っている敵の頭上に、回る赤い輪と下向きの三角を出す。カメラの方を向く
import * as THREE from 'three';

export function createLockMarker(scene) {
  const g = new THREE.Group(), mat = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 32, 1, 0, Math.PI * 1.6), mat(0xff4a4a));
  const tri = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 3), mat(0xffe0a0));
  tri.rotation.x = Math.PI; tri.position.y = 0.75;
  ring.renderOrder = tri.renderOrder = 9;
  g.add(ring, tri); g.visible = false; scene.add(g);
  const btn = document.getElementById('bL');
  return function update(world, cam, T) {
    const p = world?.player, e = p && p.lock != null && world.phase === 'play' ? world.enemies.find(x => x.id === p.lock && !x.dead) : null;
    g.visible = !!e;
    btn?.classList.toggle('on', !!e);
    if (!e) return;
    g.position.set(e.x, (e.h || 2) + 0.5 + Math.sin(T * 4) * 0.06, e.z);
    g.quaternion.copy(cam.quaternion);
    ring.rotation.z = T * 2.5;
  };
}
