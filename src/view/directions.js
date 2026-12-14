import { incoming, winding } from './threat.js';

import { createAlertSound } from './audio.js';

const count = 12;
const turn = 2 * Math.PI;
export function sector(angle) {
  return (Math.round(angle * count / turn) + count) % count;
}

export function createDirections(vector, warning) {
  const hud = document.getElementById('hud');
  const sound = createAlertSound(warning.sound);
  const label = document.createElement('div');
  label.className = 'danger-label';
  label.hidden = true;
  hud.appendChild(label);
  const slots = Array.from({ length: count }, () => {
    const el = document.createElement('div');
    el.hidden = true;
    el.setAttribute('aria-hidden', 'true');
    el.className = 'bearing';
    hud.appendChild(el);
    return { el };
  });
  function mark(p, e, cam, danger) {
    const dx = e.x - p.x, dz = e.z - p.z, m = cam.matrixWorld.elements;
    // カメラの右軸を地面上で90度回し、浅い俯角でも後方を正しく示す。
    const right = dx * m[0] + dz * m[2], back = dz * m[0] - dx * m[2];
    // 固定視点では画面奥も主人公の背中側になり得る。振りかぶり開始時の sim 判定を使う。
    const behindPlayer = winding(e) && e.windMul > 1;
    if (!danger || (back <= 0 && !behindPlayer)) {
      vector.set(e.x, e.h ? e.h / 2 : 1, e.z).project(cam);
      if (vector.z >= -1 && vector.z <= 1 && Math.abs(vector.x) < 0.97 && Math.abs(vector.y) < 0.97) return;
    }
    const angle = Math.atan2(back, right);
    const s = slots[sector(angle)], distance = dx * dx + dz * dz;
    const priority = danger ? 2 : e.kind === 'wisp' ? 1 : 0;
    if (s.enemy && (s.priority > priority || (s.priority === priority && s.distance <= distance))) return;
    s.pan = Math.cos(angle);
    s.enemy = e;
    s.priority = priority;
    s.distance = distance;
    s.angle = sector(angle) * turn / count;
  }
  return (world, cam, radius) => {
    for (const s of slots) s.enemy = null;
    if (world?.phase === 'play' && !world.player.dead) {
      const p = world.player, wisp = world.cfg.enemies.wisp;
      for (const e of world.enemies) {
        if (e.dead) continue;
        const danger = winding(e) || e.state === 'slam' || (e.kind === 'wisp' && e.cool < wisp.aimHold);
        mark(p, e, cam, danger);
      }
      for (const shot of world.proj) {
        if (incoming(shot, p, wisp.projHitRadius, warning.lead)) mark(p, shot, cam, true);
      }
    }
    const r = Math.min(innerWidth, innerHeight) * radius;
    const ry = Math.max(r, innerHeight * 0.19);
    sound(world, slots);
    const edges = [];
    let nearest;
    for (const slot of slots) {
      const { el, enemy, angle, priority } = slot;
      el.hidden = !enemy;
      if (!enemy) continue;
      const x = Math.cos(angle), y = Math.sin(angle), danger = priority === 2;
      el.className = danger ? 'bearing danger' : 'bearing';
      el.style.color = danger ? warning.color : enemy.kind === 'wisp' ? '#75edff' : '#ff9885';
      el.style.transform = 'translate(' + (innerWidth / 2 + r * x) + 'px,' +
        (innerHeight * 0.57 + ry * y) + 'px) translate(-50%,-50%) rotate(' + angle + 'rad)';
      el.style.borderLeft = enemy.kind === 'wisp' ? '3px solid white' : '';
      if (danger) {
        el.style.setProperty('--upright', -angle + 'rad');
        if (!nearest || slot.distance < nearest.distance) nearest = slot;
        const scale = 50 / Math.max(Math.abs(x), Math.abs(y));
        const pos = Math.round(50 + x * scale) + '% ' + Math.round(50 + y * scale) + '%';
        edges.push('radial-gradient(ellipse 36% 32% at ' + pos +
          ', #fff5ce 0%, #ff5024 7%, ' + warning.color + 'e6 19%, #e0003570 49%, transparent 100%)');
      }
    }
    label.hidden = !nearest;
    if (nearest) {
      const x = Math.cos(nearest.angle), y = Math.sin(nearest.angle);
      const side = x < -0.25 ? '左' : x > 0.25 ? '右' : '';
      const direction = y > 0.25 ? side + '後方' : y < -0.25 ? side + '前方' : side;
      const message = '！ ' + direction + (nearest.enemy.owner === 'enemy' ? 'から弾' : 'から攻撃');
      if (label.textContent !== message) label.textContent = message;
    }
    hud.style.backgroundImage = edges.join(',');
  };
}
