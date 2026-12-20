// sim の状態を読んで描画し、sim のイベントに演出（エフェクト・音・揺れ・HUD）で応える。
// view は sim の状態を書き換えない。
import { winding } from './threat.js';
import { createCameraRig } from './camera.js';
import { createScene, addM } from './scene.js';
import { makePlayer, makeOni, makeWisp, makeOpeningRing, makeBar } from './models.js';
import { preloadMonsters, makeMonster, clipFor } from './monster-models.js';
import { makeHero } from './hero.js';
import { makeHeroModel } from './hero-model.js';
import { makeHeroSprite } from './hero-sprite.js';
import { createFx } from './fx.js';
import { createGroundAlert } from './ground-alert.js';
import { createShowcase } from './showcase.js';
import { createLockMarker } from './lock-marker.js';
import { addStageProps } from './stage-props.js';
import { createAutoResolution } from './perf.js';
import { createHud } from './hud.js';
import { sfx } from './audio.js';
import { makeProjectile, syncProjectile } from './projectile.js';
import './dev-hud.js';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import * as THREE from 'three';
const PI = Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

export function createView(stage, fxCfg, combatCfg, content) {
  const { renderer, scene, cam, petals, sky, hideObstructions } = createScene(stage, fxCfg, combatCfg.arena);
  addStageProps(scene, combatCfg.arena); // 岩（#71）
  preloadMonsters(); // 敵の CC0 モデル（#71）。読み込み前に出た敵は従来の見た目のまま
  const autoRes = createAutoResolution(renderer, Math.min(devicePixelRatio, fxCfg.pixelRatioMax)); // 重いときは解像度を自動で下げる
  // 輪郭線（トゥーン調の縁取り）。キャラが背景に沈まないようにする
  const outline = new OutlineEffect(renderer, { defaultThickness: 0.0045, defaultColor: [0.08, 0.03, 0.12] });
  let devHud = null;
  try { devHud = globalThis.Game01Diagnostics?.install(); } catch (err) { console.warn('Development HUD unavailable', err); }
  const fx = createFx(scene);
  const groundAlert = createGroundAlert(scene, fxCfg.warning); // 足元の危険矢印（#46）
  const showcase = createShowcase(cam); // キャラを見せるカメラ演出（#54）
  const lockMarker = createLockMarker(scene); // ロックオンの印（#73）
  const hud = createHud(content, fxCfg.warning);
  // 主人公：段階 5 の比較。A＝手続き生成 3D（hero.js）、C＝2D スプライト（hero-sprite.js）。
  // 画面右上のボタンで切り替える（選んだ方は次回も使う）。?hero=c / ?hero=a でも指定できる。
  // A は Codex 制作の関節つきモデル（hero-model.js、#39/#41）。前の仮モデルは ?hero=a0 で見比べられる。
  // ?hero=v0 または #hero-v0 で v0 のモデルと見比べられる（ボタンは出さない）
  const q = new URLSearchParams(location.search).get('hero');
  const heroV0 = q === 'v0' || location.hash === '#hero-v0';
  const heroes = heroV0 ? { v0: makePlayer() } : { A: makeHeroModel(), A0: makeHero(), C: makeHeroSprite(combatCfg) };
  let heroKey = heroV0 ? 'v0' : (q || '').toUpperCase();
  if (!heroes[heroKey]) { try { heroKey = localStorage.getItem('game01.hero'); } catch { heroKey = null; } }
  if (!heroes[heroKey]) heroKey = 'A';
  let player = heroes[heroKey]; scene.add(player.g);
  const heroBtn = document.getElementById('heroMode');
  const heroLabel = () => { if (!heroBtn) return; heroBtn.textContent = heroKey === 'C' ? '主人公 C 絵 ⇄' : '主人公 A 3D ⇄'; heroBtn.setAttribute('aria-label', heroBtn.textContent + '。タップで切替'); };
  heroLabel();
  if (heroBtn && !heroV0) heroBtn.addEventListener('click', () => {
    const prev = player;
    heroKey = heroKey === 'A' ? 'C' : 'A'; player = heroes[heroKey];
    scene.remove(prev.g); scene.add(player.g);
    player.g.position.copy(prev.g.position); player.g.visible = prev.g.visible; player.reset?.();
    try { localStorage.setItem('game01.hero', heroKey); } catch { /* 保存できなくても切替は効く */ }
    heroLabel(); heroBtn.blur();
  });
  const meshes = new Map(); // 敵 id → 見た目
  const projs = new Map();  // 弾 id → mesh
  const rig = createCameraRig(cam, fxCfg.camera);
  let shake = 0, T = 0, world = null;
  const S = fxCfg.shake, C = fxCfg.camera;
  scene.fog.near = C.fogNear;
  scene.fog.far = C.fogFar;
  const addShake = v => { shake = Math.max(shake, v); };

  const opening = fxCfg.wispOpening;
  const ring = makeOpeningRing(opening);
  // 全個体で扇形を共有。親モデルの倍率は射程に含めない。
  const W = fxCfg.warning, O = combatCfg.oni;
  const half = Math.acos(O.frontDot);
  const fan = new THREE.Group();
  for (const [inner, opacity] of [[0, W.fill], [1 - W.rim, 0.94]]) {
    const part = new THREE.Mesh(new THREE.RingGeometry(inner, 1, 48, 1, -PI / 2 - half, half * 2),
      new THREE.MeshBasicMaterial({ color: W.color, transparent: true, opacity, depthWrite: false }));
    part.rotation.x = -PI / 2;
    fan.add(part);
  }
  function addEnemy(id, kind, x, z) {
    const KS = { red: 1, blue: 1.15, boss: 2.3 };
    const m = kind === 'wisp' ? makeWisp(ring.clone()) : makeMonster(kind, KS[kind] ?? 1) || makeOni(kind);
    if (kind === 'wisp') { // 人魂：光の玉の中身を幽霊のモデルに。予兆の色（光輪・尾）はそのまま残す
      const ghost = makeMonster('wisp', 1);
      if (ghost) { m.inner.children[0].visible = false; ghost.g.position.y = -0.55; m.inner.add(ghost.g); m.ghost = ghost; }
    }
    if (kind !== 'wisp') {
      m.fan = fan.clone();
      m.fan.visible = false;
      m.fan.position.y = W.height / m.scale;
      m.g.add(m.fan);
    }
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
    scene.remove(m.root);
    m.root.traverse(part => { if (part.isMesh) { part.geometry.dispose(); part.material.dispose(); } });
  }

  function reset(w) {
    rig.reset(); player.reset?.(); showcase.stop();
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
        case 'waveClear': hud.banner(content.text.waveClear, 1.6); fx.pillar(ev.x, ev.z, 0x9fffc0, 0.8, 0.8); showcase.play('pose'); player.act?.('pose'); break;
        case 'enemySpawn':
          addEnemy(ev.id, ev.kind, ev.x, ev.z);
          fx.puff(ev.x, ev.z, ev.kind === 'boss' ? 5 : 1.6, 0xb070ff);
          if (ev.kind === 'boss') { hud.bossBar(true); addShake(S.bossSpawn); sfx(70, 1, 'sawtooth', 0.08, 0.5); }
          break;
        case 'swing': fx.slash(ev.x, ev.z, ev.face, ev.combo === 2); sfx(ev.combo === 2 ? 380 : 560, 0.1, 'triangle', 0.05, 0.45); break;
        case 'swingHit': {
          const HF = fxCfg.hit;
          addShake(ev.big ? S.finisherHit : S.swingHit);
          sfx(...(ev.big ? HF.bigThudSound : HF.thudSound)); sfx(...HF.sliceSound);
          break;
        }
        case 'hit': {
          const HF = fxCfg.hit, col = ev.crit ? HF.crit : P.combo === 2 ? HF.finisher : HF.color;
          hud.pop(ev.x, ev.z, ev.h * 0.85, ev.dmg, ev.crit ? 'crit' : '');
          fx.shatter(ev.x, ev.z, HF, col);
          fx.cut(ev.x, ev.z, P.face, HF, col, Math.min(HF.height + 0.2, ev.h * 0.45));
          break;
        }
        case 'enemyDie': {
          const m = meshes.get(ev.id);
          if (m) { if (m.bar) m.bar.g.visible = false; if (m.tele) { scene.remove(m.tele); m.tele = null; } }
          if (ev.kind === 'boss') { hud.bossBar(false); addShake(S.bossDeath); fx.pillar(ev.x, ev.z, 0xffe9a8, 3, 1.4); fx.ring(ev.x, ev.z, 1, 14, 0xff9ad0, 1.2); sfx(60, 1.2, 'sawtooth', 0.1, 0.3); }
          else { fx.ring(ev.x, ev.z, 0.3, 2.2, 0xff9ad0, 0.45); fx.shatter(ev.x, ev.z, fxCfg.hit, fxCfg.hit.killBurst); addShake(S.kill); }
          break;
        }
        case 'enemyRemoved': removeEnemy(ev.id); break;
        case 'xpGain': hud.pop(ev.x, ev.z, 1.2, '+' + ev.amount + content.text.xp, 'xp'); break;
        case 'levelUp':
          hud.banner(content.text.levelUp + ev.lv, 1.5, 'gold'); fx.pillar(ev.x, ev.z, 0xf0c060, 0.9, 0.9);
          sfx(660, 0.15, 'triangle', 0.06, 1.5); setTimeout(() => sfx(990, 0.25, 'triangle', 0.06, 1.3), 130);
          break;
        case 'playerHurt': player.act?.('hurt'); addShake(S.hurt); hud.hurtFlash(); hud.pop(ev.x, ev.z, 2.4, '-' + ev.dmg, 'hurt'); sfx(120, 0.25, 'sawtooth', 0.07, 0.4); break;
        case 'dodge': fx.ring(ev.x, ev.z, 0.3, 1.6, 0xbcd6ff, 0.35); sfx(900, 0.12, 'sine', 0.03, 0.4); break;
        case 'special':
          showcase.play('special'); player.act?.('special');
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
          const m = makeProjectile(D);
          scene.add(m.root);
          projs.set(ev.id, m);
          sfx(820, 0.15, 'sine', 0.03, 0.5);
          break;
        }
        case 'projCut':
          fx.shatter(ev.x, ev.z, D);
          sfx(...D.cutSound);
          break;
        case 'projReflect': {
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
        case 'win': showcase.play('win'); player.act?.('win'); setTimeout(() => hud.showEnd(true, w), fxCfg.winDelayMs); break;
      }
    }
  }

  function syncPlayer(dt) {
    const P = world.player, g = player.g, arm = player.arm;
    // 倒れ：3D は体を倒す。スプライトは down のコマに任せる（傾けない）
    if (P.dead) { g.rotation.x = player.sprite || player.ownFall ? 0 : -Math.min(PI / 2, P.deadT * 3); g.position.set(P.x, 0, P.z); g.visible = true; player.update?.(dt, P, cam); return; }
    if (P.swing > 0) {
      const k = clamp(1 - P.swing / P.swingDur, 0, 1), ez = 1 - (1 - k) ** 3;
      if (P.combo === 2) { g.rotation.y = P.face + ez * PI * 2; arm.rotation.set(0.1, 1.4, 0); }
      else { g.rotation.y = P.face; const a = P.combo === 0 ? 1.7 : -1.7; arm.rotation.set(0.2, a - 2 * a * ez, 0); }
    } else { g.rotation.y = P.face; arm.rotation.set(0.9 + (P.moving ? Math.sin(P.walk) * 0.12 : 0), -0.35, 0); }
    g.rotation.x = P.dash > 0 ? 0.35 : 0;
    g.position.set(P.x, P.moving && P.swing <= 0 && P.dash <= 0 ? Math.abs(Math.sin(P.walk)) * 0.09 : 0, P.z);
    g.visible = P.blink > 0 ? Math.floor(T * 20) % 2 === 0 : true;
    player.update?.(dt, P, cam);
  }

  function syncEnemies() {
    for (const e of world.enemies) {
      const m = meshes.get(e.id); if (!m) continue;
      const g = m.g;
      if (m.fan) {
        m.fan.visible = !e.dead && !world.player.dead && world.phase === 'play' && winding(e);
        if (m.fan.visible) m.fan.scale.setScalar((e.range + O.reachBonus) / m.scale);
      }
      if (m.ring) m.ring.visible = !e.dead && (e.tired > 0 || e.stun > 0);
      // 打撃の命中（strike の始まり）をクリップの 55% に合わせ、振りかぶりは 0〜55%、打撃は 55〜100% で進める
      const HIT = 0.55;
      if (m.pose && !e.dead && e.state === 'wind') m.pose('Punch', HIT * Math.min(1, e.t / e.windup));
      else if (m.pose && !e.dead && e.state === 'strike') m.pose('Punch', HIT + (1 - HIT) * Math.min(1, e.t / 0.3));
      else if (m.pose && !e.dead && e.state === 'slam') m.pose('Punch', HIT * (e.slamK ?? 0));
      else if (m.play) m.play(clipFor(e.kind, e));
      if (m.ghost) m.ghost.play(clipFor('wisp', e));
      if (e.dead) { g.scale.setScalar(Math.max(0.01, 1 - e.t / 0.5) * m.scale); g.position.set(e.x, e.y, e.z); continue; }
      for (const mt of m.mats) e.flash > 0 ? mt.emissive.setRGB(0.55, 0.22, 0.12) : mt.emissive.setScalar(0);
      g.rotation.y = e.rot;
      if (m.inner) {
        const open = m.ring.visible;
        if (open) m.ring.scale.setScalar(opening.radius + opening.pulse * Math.sin(e.bob * opening.frequency));
        m.inner.position.y = 1.5 + Math.sin(e.bob) * 0.25 - (open ? opening.drop : 0);
        m.halo.material.color.set(e.cool < combatCfg.enemies.wisp.aimHold ? D.danger : open ? opening.color : 0x3fc8ff);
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
        g.position.set(e.x, m.gltf && e.state === 'chase' ? 0 : y, e.z); // モデルは歩きの上下だけ消し、ボスの跳び上がり（slam の e.y）は残す（#78 レビュー）
      }
      if (m.bar) {
        m.bar.g.position.set(e.x, e.h, e.z); m.bar.g.quaternion.copy(cam.quaternion);
        m.bar.f.scale.x = Math.max(0.001, e.hp / e.maxHp); m.bar.g.visible = e.hp < e.maxHp;
      }
    }
    let signal = false;
    for (const p of world.proj) {
      const m = projs.get(p.id);
      if (!m) continue;
      const ready = p.owner === 'enemy' && p.reflectable && world.phase === 'play' && !world.player.dead;
      syncProjectile(m, p, D, T, ready);
      if (ready && world.player.dash <= 0 && world.player.swing <= 0) signal = true;
    }
    document.getElementById('bA').classList.toggle('reflect-now', signal);
  }

  // 毎フレーム呼ぶ。dt は実時間。
  function frame(dt) {
    T += dt; autoRes();
    const ts = world ? world.timeScale : 1;
    const cx = world ? world.player.x : 0, cz = world ? world.player.z : 0;
    petals.update(dt, T, cx, cz);
    fx.update(dt * ts);
    for (const m of meshes.values()) { m.mixer?.update(dt * ts); m.ghost?.mixer.update(dt * ts); }
    if (heroBtn) heroBtn.hidden = heroV0 || !world || world.phase !== 'play';
    if (world) {
      rig.update(world, dt, shake * C.shakeAmp);
      if (world.player.moving) showcase.release(); // 動いたら寄りカメラをすぐ戻し、操作の向きと画面をそろえる
      showcase.apply(dt, world.player, world.player.face);
      hideObstructions(world.player);
      syncPlayer(dt);
      syncEnemies();
    }
    else { const a = T * C.titleOrbit; cam.position.set(Math.sin(a) * 24, 9, Math.cos(a) * 24); cam.lookAt(0, 2, -6); }
    shake = Math.max(0, shake - dt * C.shakeDecay);
    sky.position.copy(cam.position);
    cam.updateMatrixWorld();
    groundAlert(world, T, cam);
    lockMarker(world, cam, T); // カメラ確定後に、画面内の相手だけを足元の矢印で示す（#68）
    hud.update(dt, world, cam, C.indicatorRadius);
    outline.render(scene, cam);
    devHud?.frame(performance.now());
  }

  return { reset, handle, frame, worldMove: rig.move };
}
