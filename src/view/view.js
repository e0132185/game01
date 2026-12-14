// sim の状態を読んで描画し、sim のイベントに演出（エフェクト・音・揺れ・HUD）で応える。
// view は sim の状態を書き換えない。
import { createScene, addM } from './scene.js';
import { makePlayer, makeOni, makeWisp, makeOpeningRing, makeBar } from './models.js';
import { createFx } from './fx.js';
import { createHud } from './hud.js';
import { sfx } from './audio.js';
import './dev-hud.js';
import * as THREE from 'three';
const PI = Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

export function createView(stage, fxCfg, combatCfg, content) {
  const { renderer, scene, cam, petals } = createScene(stage, fxCfg, combatCfg.arena);
  let devHud = null;
  try { devHud = globalThis.Game01Diagnostics?.install(); } catch (err) { console.warn('Development HUD unavailable', err); }
  const fx = createFx(scene);
  const hud = createHud(content);
  const player = makePlayer(); scene.add(player.g);
  const meshes = new Map(); // 敵 id → 見た目
  const projs = new Map();  // 弾 id → mesh
  const camOff = new THREE.Vector3(), camLook = new THREE.Vector3(), tmp = new THREE.Vector3();
  let shake = 0, T = 0, world = null;
  const S = fxCfg.shake, C = fxCfg.camera;
  scene.fog.near = C.fogNear;
  scene.fog.far = C.fogFar;
  const addShake = v => { shake = Math.max(shake, v); };

  const opening = fxCfg.wispOpening;
  const ring = makeOpeningRing(opening);
  function addEnemy(id, kind, x, z) {
    const m = kind === 'wisp' ? makeWisp(ring.clone()) : makeOni(kind);
    m.g.position.set(x, 0, z); scene.add(m.g);
    if (kind !== 'boss') m.bar = makeBar(scene);
    meshes.set(id, m);
  }
  function removeEnemy(id) {
    const m = meshes.get(id); if (!m) return;
    scene.remove(m.g); if (m.bar) scene.remove(m.bar.g); if (m.tele) scene.remove(m.tele);
    meshes.delete(id);
  }

  const D = fxCfg.deflect;
  function removeProjectile(m) {
    scene.remove(m);
    m.traverse(part => { part.geometry.dispose(); part.material.dispose(); });
  }

  function reset(w) {
    for (const id of [...meshes.keys()]) removeEnemy(id);
    for (const m of projs.values()) removeProjectile(m); projs.clear();
    fx.clear(); hud.reset(); shake = 0; world = w;
    player.g.rotation.set(0, PI, 0); player.g.visible = true;
  }

  function handle(events) {
    const w = world, P = w.player;
    for (const ev of events) {
      switch (ev.type) {
        case 'waveStart': hud.banner(content.waves[ev.index].name, 2.2); hud.waveLabel(ev.index); break;
        case 'waveClear': hud.banner(content.text.waveClear, 1.6); fx.pillar(ev.x, ev.z, 0x9fffc0, 0.8, 0.8); break;
        case 'enemySpawn':
          addEnemy(ev.id, ev.kind, ev.x, ev.z);
          fx.puff(ev.x, ev.z, ev.kind === 'boss' ? 5 : 1.6, 0xb070ff);
          if (ev.kind === 'boss') { hud.bossBar(true); addShake(S.bossSpawn); sfx(70, 1, 'sawtooth', 0.08, 0.5); }
          break;
        case 'swing': fx.slash(ev.x, ev.z, ev.face, ev.combo === 2); sfx(ev.combo === 2 ? 380 : 560, 0.1, 'triangle', 0.05, 0.45); break;
        case 'swingHit': addShake(S.swingHit); sfx(170, 0.12, 'square', 0.06, 0.5); break;
        case 'hit': hud.pop(ev.x, ev.z, ev.h * 0.85, ev.dmg, ev.crit ? 'crit' : ''); break;
        case 'enemyDie': {
          const m = meshes.get(ev.id);
          if (m) { if (m.bar) m.bar.g.visible = false; if (m.tele) { scene.remove(m.tele); m.tele = null; } }
          if (ev.kind === 'boss') { hud.bossBar(false); addShake(S.bossDeath); fx.pillar(ev.x, ev.z, 0xffe9a8, 3, 1.4); fx.ring(ev.x, ev.z, 1, 14, 0xff9ad0, 1.2); sfx(60, 1.2, 'sawtooth', 0.1, 0.3); }
          else fx.ring(ev.x, ev.z, 0.3, 2.2, 0xff9ad0, 0.45);
          break;
        }
        case 'enemyRemoved': removeEnemy(ev.id); break;
        case 'xpGain': hud.pop(ev.x, ev.z, 1.2, '+' + ev.amount + content.text.xp, 'xp'); break;
        case 'levelUp':
          hud.banner(content.text.levelUp + ev.lv, 1.5, 'gold'); fx.pillar(ev.x, ev.z, 0xf0c060, 0.9, 0.9);
          sfx(660, 0.15, 'triangle', 0.06, 1.5); setTimeout(() => sfx(990, 0.25, 'triangle', 0.06, 1.3), 130);
          break;
        case 'playerHurt': addShake(S.hurt); hud.hurtFlash(); hud.pop(ev.x, ev.z, 2.4, '-' + ev.dmg, 'hurt'); sfx(120, 0.25, 'sawtooth', 0.07, 0.4); break;
        case 'dodge': fx.ring(ev.x, ev.z, 0.3, 1.6, 0xbcd6ff, 0.35); sfx(900, 0.12, 'sine', 0.03, 0.4); break;
        case 'special':
          addShake(S.special);
          fx.ring(ev.x, ev.z, 0.5, 8.5, 0xffe9a8, 0.7); fx.ring(ev.x, ev.z, 0.5, 6, 0xff9ad0, 0.55, 0.3); fx.pillar(ev.x, ev.z, 0xffe9a8, 1.6, 0.7);
          fx.talismans(() => ({ x: P.x, z: P.z }));
          sfx(220, 0.7, 'sine', 0.12, 4); sfx(110, 0.5, 'triangle', 0.08, 0.5);
          break;
        case 'bossRage': hud.banner(content.text.bossRage, 1.6); break;
        case 'bossStrike': addShake(S.bossStrike); fx.ring(ev.x, ev.z, 0.3, 2.5, 0xffb08a, 0.4); sfx(70, 0.3, 'square', 0.08, 0.4); break;
        case 'slamStart': {
          const m = meshes.get(ev.id); if (!m) break;
          const g = new THREE.Group();
          const ring = new THREE.Mesh(new THREE.RingGeometry(ev.r - 0.4, ev.r, 56), new THREE.MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
          const fill = new THREE.Mesh(new THREE.CircleGeometry(ev.r, 56), new THREE.MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: 0, depthWrite: false }));
          ring.rotation.x = fill.rotation.x = -PI / 2; g.add(fill, ring); g.position.set(ev.x, 0.07, ev.z); scene.add(g);
          m.tele = g; m.teleFill = fill;
          sfx(90, 0.9, 'sawtooth', 0.05, 1.6);
          break;
        }
        case 'slamImpact': {
          const m = meshes.get(ev.id); if (m && m.tele) { scene.remove(m.tele); m.tele = null; }
          addShake(S.slamImpact); fx.ring(ev.x, ev.z, 0.5, 7, 0xff7050, 0.6); fx.ring(ev.x, ev.z, 0.5, 4, 0xffd0a0, 0.4, 0.4); sfx(55, 0.5, 'square', 0.12, 0.3);
          break;
        }
        case 'wispFire': {
          const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), addM(0x9ff0ff, { opacity: 0.95 }));
          m.position.set(ev.x, D.height, ev.z); scene.add(m); projs.set(ev.id, m); sfx(820, 0.15, 'sine', 0.03, 0.5);
          break;
        }
        case 'projCut':
          fx.shatter(ev.x, ev.z, D);
          sfx(...D.cutSound);
          break;
        case 'projReflect': {
          const m = projs.get(ev.id);
          if (m) {
            m.material.color.set(D.gold);
            // ローカル +Z を進行方向に向け、先端が後ろへ細くなる残光を付ける。
            const geo = new THREE.ConeGeometry(D.trailWidth, D.trailLength, 8);
            geo.rotateX(-PI / 2);
            geo.translate(0, 0, -D.trailLength / 2);
            m.add(new THREE.Mesh(geo, addM(D.gold, { opacity: D.trailOpacity })));
          }
          fx.ring(ev.x, ev.z, 0.2, D.flashRadius, D.gold, D.duration, D.height);
          sfx(...D.reflectSound);
          break;
        }
        case 'projHit':
          if (ev.reflected) fx.shatter(ev.x, ev.z, D, D.gold);
          else fx.ring(ev.x, ev.z, 0.2, 1.2, 0x9ff0ff, 0.3, 1);
          break;
        case 'projGone': { const m = projs.get(ev.id); if (m) { removeProjectile(m); projs.delete(ev.id); } break; }
        case 'gameOver': hud.showEnd(false, w); break;
        case 'win': setTimeout(() => hud.showEnd(true, w), fxCfg.winDelayMs); break;
      }
    }
  }

  function syncPlayer() {
    const P = world.player, g = player.g, arm = player.arm;
    if (P.dead) { g.rotation.x = -Math.min(PI / 2, P.deadT * 3); g.position.set(P.x, 0, P.z); g.visible = true; return; }
    if (P.swing > 0) {
      const k = clamp(1 - P.swing / P.swingDur, 0, 1), ez = 1 - (1 - k) ** 3;
      if (P.combo === 2) { g.rotation.y = P.face + ez * PI * 2; arm.rotation.set(0.1, 1.4, 0); }
      else { g.rotation.y = P.face; const a = P.combo === 0 ? 1.7 : -1.7; arm.rotation.set(0.2, a - 2 * a * ez, 0); }
    } else { g.rotation.y = P.face; arm.rotation.set(0.9 + (P.moving ? Math.sin(P.walk) * 0.12 : 0), -0.35, 0); }
    g.rotation.x = P.dash > 0 ? 0.35 : 0;
    g.position.set(P.x, P.moving && P.swing <= 0 && P.dash <= 0 ? Math.abs(Math.sin(P.walk)) * 0.09 : 0, P.z);
    g.visible = P.blink > 0 ? Math.floor(T * 20) % 2 === 0 : true;
  }

  function syncEnemies() {
    for (const e of world.enemies) {
      const m = meshes.get(e.id); if (!m) continue;
      const g = m.g;
      if (m.ring) m.ring.visible = !e.dead && (e.tired > 0 || e.stun > 0);
      if (e.dead) { g.scale.setScalar(Math.max(0.01, 1 - e.t / 0.5) * m.scale); g.position.set(e.x, e.y, e.z); continue; }
      for (const mt of m.mats) mt.emissive.setScalar(e.flash > 0 ? 0.7 : 0);
      g.rotation.y = e.rot;
      if (m.inner) {
        const open = m.ring.visible;
        if (open) m.ring.scale.setScalar(opening.radius + opening.pulse * Math.sin(e.bob * opening.frequency));
        m.inner.position.y = 1.5 + Math.sin(e.bob) * 0.25 - (open ? opening.drop : 0);
        m.halo.material.color.set(open ? opening.color : 0x3fc8ff);
        m.tail.material.color.set(open ? opening.color : 0x3fa8ff);
        m.tail.scale.y = open ? opening.tailScale : 1;
        m.inner.scale.setScalar(e.cool < 0.5 ? 1 + (0.5 - Math.max(0, e.cool)) * 1.1 : e.flash > 0 ? 1.35 : 1);
        g.position.set(e.x, 0, e.z);
      } else {
        let y = e.y, club = 0.5;
        if (e.state === 'chase') { club = 0.5 + Math.sin(e.walk) * 0.15; y = Math.abs(Math.sin(e.walk)) * 0.06; }
        else if (e.state === 'wind') { const k = Math.min(1, e.t / e.windup); club = 0.5 - 1.9 * k; for (const mt of m.mats) mt.emissive.setRGB(k * 0.35, 0, 0); }
        else if (e.state === 'strike') club = -1.4 + 3.2 * Math.min(1, e.t / 0.12);
        else if (e.state === 'slam') { club = 0.5 - 1.9 * e.slamK; if (m.teleFill) m.teleFill.material.opacity = 0.35 * e.slamK; }
        m.club.rotation.x = club;
        g.position.set(e.x, y, e.z);
      }
      if (m.bar) {
        m.bar.g.position.set(e.x, e.h, e.z); m.bar.g.quaternion.copy(cam.quaternion);
        m.bar.f.scale.x = Math.max(0.001, e.hp / e.maxHp); m.bar.g.visible = e.hp < e.maxHp;
      }
    }
    for (const p of world.proj) { const m = projs.get(p.id); if (m) { m.position.set(p.x, D.height, p.z); if (p.owner === 'player') m.rotation.y = Math.atan2(p.vx, p.vz); m.scale.setScalar(1 + Math.sin(T * 30) * 0.15); } }
  }

  function updateCamera(dt) {
    const P = world.player, port = innerWidth < innerHeight, b = world.bossId ? C.bossZoom : 1;
    const base = port ? C.portrait : C.landscape;
    camOff.set(0, base[0] * b, base[1] * b);
    cam.position.lerp(tmp.set(P.x, 0, P.z).add(camOff), Math.min(1, dt * C.follow));
    if (shake > 0) { cam.position.x += rnd(-1, 1) * shake * C.shakeAmp; cam.position.y += rnd(-1, 1) * shake * C.shakeAmp; }
    camLook.set(P.x, 1, P.z); cam.lookAt(camLook);
  }

  // 毎フレーム呼ぶ。dt は実時間。
  function frame(dt) {
    T += dt;
    const ts = world ? world.timeScale : 1;
    const cx = world ? world.player.x : 0, cz = world ? world.player.z : 0;
    petals.update(dt, T, cx, cz);
    fx.update(dt * ts);
    if (world) { syncPlayer(); syncEnemies(); updateCamera(dt); }
    else { const a = T * C.titleOrbit; cam.position.set(Math.sin(a) * 24, 9, Math.cos(a) * 24); cam.lookAt(0, 2, -6); }
    shake = Math.max(0, shake - dt * C.shakeDecay);
    cam.updateMatrixWorld();
    hud.update(dt, world, cam, C.indicatorRadius);
    renderer.render(scene, cam);
    devHud?.frame(performance.now());
  }

  return { reset, handle, frame };
}
