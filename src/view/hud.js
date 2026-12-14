import { createDirections } from "./directions.js";

// HUD（体力・霊力・経験・ボス体力・バナー・ダメージ数字・終了画面）。DOM を扱う。
import * as THREE from 'three';
const $ = id => document.getElementById(id);

export function createHud(content, warning) {
  const pops = [];
  const tmp = new THREE.Vector3();
  const directions = createDirections(new THREE.Vector3(), warning);
  let bannerT = 0, flashT = 0;

  function banner(txt, dur, cls) { const b = $('banner'); b.textContent = txt; b.className = 'on ' + (cls || ''); bannerT = dur; }
  function pop(x, z, h, txt, cls) {
    const el = document.createElement('div'); el.className = 'pop ' + (cls || ''); el.textContent = txt; $('pops').appendChild(el);
    pops.push({ el, p: new THREE.Vector3(x + (Math.random() - 0.5) * 0.6, h, z), t: 0 });
  }
  function hurtFlash() { flashT = 0.3; }
  function waveLabel(i) { $('wv').textContent = content.waves[i].short; }
  function bossBar(show) { $('boss').hidden = !show; if (show) $('bn').textContent = content.bossName; }

  function update(dt, w, cam, radius) {
    directions(w, cam, radius);
    const P = w ? w.player : null;
    if (P) {
      $('lv').textContent = 'Lv.' + P.lv;
      $('hpb').style.width = (P.hp / P.maxHp * 100) + '%';
      $('hpt').textContent = Math.max(0, Math.ceil(P.hp)) + ' / ' + P.maxHp;
      $('spb').style.width = P.sp + '%';
      $('xpb').style.width = (P.xp / P.next * 100) + '%';
      const full = P.sp >= 100; $('spw').classList.toggle('full', full); $('bS').classList.toggle('ready', full);
      const boss = w.bossId && w.enemies.find(e => e.id === w.bossId);
      if (boss) $('bb').style.width = Math.max(0, boss.hp / boss.maxHp * 100) + '%';
    }
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').classList.remove('on'); }
    flashT = Math.max(0, flashT - dt); $('flash').style.opacity = flashT > 0 ? 1 : 0;
    for (let i = pops.length - 1; i >= 0; i--) {
      const q = pops[i]; q.t += dt; q.p.y += dt * 1.6;
      tmp.copy(q.p).project(cam);
      q.el.hidden = tmp.z > 1 || tmp.z < -1;
      const x = (tmp.x + 1) / 2 * innerWidth, y = (1 - tmp.y) / 2 * innerHeight;
      q.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${1 + Math.max(0, 0.15 - q.t) * 3})`;
      q.el.style.opacity = 1 - Math.max(0, q.t - 0.5) / 0.35;
      if (q.t > 0.85) { q.el.remove(); pops.splice(i, 1); }
    }
  }

  function showEnd(win, w) {
    const T = content.text, P = w.player;
    const m = Math.floor(w.playTime / 60), s = Math.floor(w.playTime % 60);
    $('et').textContent = win ? T.winTitle : T.loseTitle;
    $('em').textContent = win ? T.winBody : T.loseBody;
    $('es').textContent = (win ? '' : content.waves[Math.max(0, w.wave)].short + T.loseAt) + 'Lv.' + P.lv + ' ／ ' + m + '分' + String(s).padStart(2, '0') + '秒';
    $('end').hidden = false; $('again').focus();
  }

  function reset() { for (const q of pops) q.el.remove(); pops.length = 0; bossBar(false); }
  return { banner, pop, hurtFlash, waveLabel, bossBar, update, showEnd, reset };
}
