// レンダラー・ライト・境内の背景・桜の花びら。THREE は ES Modules（r187）。
import * as THREE from 'three';
import { courtyard, paintMap, petal } from './courtyard.js';
import { makeSky } from './sky.js';
const PI = Math.PI;
const rnd = (a, b) => a + Math.random() * (b - a);

export const M = c => new THREE.MeshLambertMaterial({ color: c });
export const box = (w, h, d, c) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c));
export const addM = (c, o) => new THREE.MeshBasicMaterial(Object.assign({ color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }, o || {}));
const shM = new THREE.MeshBasicMaterial({ color: 0x10091c, transparent: true, opacity: 0.85, depthWrite: false });
function shadowMap(c) {
  const fade = c.createRadialGradient(32,32,0,32,32,32);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(.48, 'rgba(255,255,255,.78)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = fade;
  c.fillRect(0,0,64,64);
}
const shG = new THREE.CircleGeometry(1, 20);
export function shadow(r) { const m = new THREE.Mesh(shG, shM); m.rotation.x = -PI / 2; m.position.y = 0.03; m.scale.setScalar(r*1.38); return m; }

export function createScene(stage, fxCfg, ARENA) {
  shM.map ??= paintMap(64, shadowMap);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setPixelRatio(Math.min(devicePixelRatio, fxCfg.pixelRatioMax));
  renderer.setSize(innerWidth, innerHeight);
  stage.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1d1233);
  scene.fog = new THREE.Fog(0x1d1233, 24, 62);
  const cam = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 200);
  cam.position.set(0, 10, 24);
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); });
  scene.add(new THREE.HemisphereLight(0x9a88e0, 0x2a1a20, 0.95 * PI));
  const moonL = new THREE.DirectionalLight(0xffe2c8, 0.75 * PI); moonL.position.set(-20, 30, 10); scene.add(moonL);
  const foreground = buildShrine(scene, ARENA);
  const sight = new THREE.Line3(), closest = new THREE.Vector3();
  function hideObstructions(player) {
    sight.start.copy(cam.position);
    sight.end.set(player.x, 1, player.z);
    // 低い視点で外周の桜・灯籠・鳥居が主人公にかぶる時だけ退避する。
    for (const { group, center, radius } of foreground) {
      sight.closestPointToPoint(center, true, closest);
      group.visible = closest.distanceToSquared(center) > radius * radius;
    }
  }
  const petals = createPetals(scene, fxCfg.petals);
  const sky = makeSky(scene);
  return { renderer, scene, cam, petals, sky, hideObstructions };
}

function buildShrine(scene, ARENA) {
  const foreground = [];
  function track(group, height, radius) {
    const center = group.position.clone();
    center.y = height;
    foreground.push({ group, center, radius });
  }
  const g1 = new THREE.Mesh(new THREE.CircleGeometry(90, 48), M(0x1f2a1c)); g1.rotation.x = -PI / 2; scene.add(g1);
  const g2 = new THREE.Mesh(new THREE.CircleGeometry(ARENA + 1, 64), new THREE.MeshLambertMaterial({ map: courtyard(ARENA+1) })); g2.rotation.x = -PI / 2; g2.position.y = 0.01; scene.add(g2);
  const rope = new THREE.Mesh(new THREE.TorusGeometry(ARENA + 0.2, 0.1, 6, 120), M(0xdccb98)); rope.rotation.x = PI / 2; rope.position.y = 0.45; scene.add(rope);
  // 個別に退避する灯籠や桜は対象外。固定物だけを形ごとに一括描画する。
  const papers = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.25, 0.5),
    new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), 36
  );
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < papers.count; i++) {
    const a = i / papers.count * PI * 2;
    matrix.makeRotationY(-a + PI / 2);
    matrix.setPosition(Math.cos(a) * (ARENA + 0.2), 0.15, Math.sin(a) * (ARENA + 0.2));
    papers.setMatrixAt(i, matrix);
  }
  const steps = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.08, 1.7), M(0x77706a), 9);
  for (let i = 0; i < steps.count; i++) {
    steps.setMatrixAt(i, matrix.makeTranslation(0, 0.05, -ARENA - 1 - i * 2));
  }
  scene.add(papers, steps);
  const torii = (z, s) => {
    const g = new THREE.Group(), red = 0xc8321e;
    for (const x of [-1.7, 1.7]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 4.3, 10), M(red)); p.position.set(x, 2.15, 0); g.add(p); }
    const n = box(4.1, 0.26, 0.26, red); n.position.y = 3.35; g.add(n);
    const s2 = box(4.6, 0.22, 0.34, red); s2.position.y = 4.05; g.add(s2);
    const k = box(5.1, 0.3, 0.44, 0x1b1414); k.position.y = 4.32; g.add(k);
    g.position.set(0, 0, z); g.scale.setScalar(s); scene.add(g); track(g, 2.6 * s, 2.7 * s);
  };
  torii(-ARENA - 1, 1.35); torii(-ARENA - 8, 1.1);
  const sh = new THREE.Group();
  const base = box(11, 0.9, 7.5, 0x4a2a20); base.position.y = 0.45; sh.add(base);
  const bd = box(8.5, 3.6, 5.2, 0x8a2c1e); bd.position.y = 2.7; sh.add(bd);
  const door = box(3, 2.6, 0.1, 0x2a1410); door.position.set(0, 2.2, 2.65); sh.add(door);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(7.6, 3.4, 4), M(0x2b2632)); roof.position.y = 6.1; roof.rotation.y = PI / 4; roof.scale.z = 0.78; sh.add(roof);
  sh.position.set(0, 0, -ARENA - 17); scene.add(sh);
  const glow = new THREE.MeshBasicMaterial({ color: 0xffb05a });
  const lantern = (x, z) => {
    const g = new THREE.Group(), st = 0x8b8680;
    const a = box(0.75, 0.16, 0.75, st); a.position.y = 0.08; g.add(a);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.1, 8), M(st)); p.position.y = 0.7; g.add(p);
    const b = box(0.8, 0.12, 0.8, st); b.position.y = 1.31; g.add(b);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.46, 0.52), glow); l.position.y = 1.6; g.add(l);
    const r = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.48, 4), M(st)); r.position.y = 2.07; r.rotation.y = PI / 4; g.add(r);
    g.position.set(x, 0, z); scene.add(g); track(g, 1.4, 1.15);
  };
  for (let i = 0; i < 12; i++) { const a = i * PI / 6 + PI / 12; lantern(Math.cos(a) * (ARENA + 1.4), Math.sin(a) * (ARENA + 1.4)); }
  for (const x of [-3.4, 3.4]) { lantern(x, -ARENA - 4); const pl = new THREE.PointLight(0xffa040, 1.3 * PI, 18, 0); pl.position.set(x, 2, -ARENA - 3); scene.add(pl); }
  const pl2 = new THREE.PointLight(0xff9ad0, 0.6 * PI, 40, 0); pl2.position.set(0, 8, 0); scene.add(pl2);
  const pinks = [0xf6b3cf, 0xef97bf, 0xfbd0e0];
  const sakura = (x, z, s) => {
    const g = new THREE.Group();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.42, 3.2, 7), M(0x3b2620)); t.position.y = 1.6; g.add(t);
    for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(1.3, 2), 0), M(pinks[i % 3])); c.position.set(rnd(-1.5, 1.5), rnd(3.3, 4.7), rnd(-1.5, 1.5)); g.add(c); }
    g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = rnd(0, 6); scene.add(g); track(g, 3.8 * s, 3.3 * s);
  };
  let n = 0;
  while (n < 26) { const a = rnd(0, PI * 2), r = rnd(ARENA + 4, ARENA + 16), x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x) < 6 && z < 0) continue; sakura(x, z, rnd(0.9, 1.4)); n++; }
  return foreground;
}

function createPetals(scene, PN) {
  const pos = new Float32Array(PN * 3);
  for (let i = 0; i < PN; i++) { pos[i * 3] = rnd(-30, 30); pos[i * 3 + 1] = rnd(0, 15); pos[i * 3 + 2] = rnd(-30, 30); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ map: paintMap(64, petal), depthWrite: false, color: 0xffc6dc, size: 0.24, transparent: true, opacity: 0.9 })));
  return {
    update(dt, T, cx, cz) {
      const a = geo.attributes.position.array;
      for (let i = 0; i < PN; i++) {
        const j = i * 3;
        a[j + 1] -= dt * (0.6 + (i % 3) * 0.25); a[j] += Math.sin(T * 0.8 + i) * dt * 0.5; a[j + 2] += dt * 0.3;
        if (a[j + 1] < 0) { a[j + 1] = rnd(10, 15); a[j] = cx + rnd(-30, 30); a[j + 2] = cz + rnd(-34, 26); }
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
