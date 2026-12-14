// 画面外の敵を主人公の周囲に集約する。画面下の操作部や端末の切り欠きから離す。
const count = 12;
const turn = 2 * Math.PI;
export function sector(angle) {
  return (Math.round(angle * count / turn) + count) % count;
}

export function createDirections(vector) {
  const slots = Array.from({ length: count }, () => {
    const el = document.createElement('div');
    el.hidden = true;
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;filter:drop-shadow(0 1px 2px #170c22)';
    el.innerHTML = '<div style="width:20px;height:18px;background:currentColor;clip-path:polygon(100% 50%,0 0,23% 50%,0 100%)"></div>';
    document.getElementById('hud').appendChild(el);
    return { el };
  });
  return (world, cam, radius) => {
    for (const s of slots) s.enemy = null;
    if (world?.phase === 'play' && !world.player.dead) {
      const p = world.player;
      for (const e of world.enemies) {
        if (e.dead) continue;
        vector.set(e.x, e.h / 2, e.z).project(cam);
        if (vector.z >= -1 && vector.z <= 1 && Math.abs(vector.x) < 0.97 && Math.abs(vector.y) < 0.97) continue;
        // 投影後の座標はカメラ後方で反転する。地面上の方向をカメラの軸に投影。
        const dx = e.x - p.x, dz = e.z - p.z, m = cam.matrixWorld.elements;
        const angle = Math.atan2(-dx * m[4] - dz * m[6], dx * m[0] + dz * m[2]);
        const s = slots[sector(angle)], distance = dx * dx + dz * dz;
        if (s.enemy && (s.enemy.kind === 'wisp') !== (e.kind === 'wisp')) {
          if (e.kind !== 'wisp') continue;
        } else if (s.enemy && s.distance <= distance) continue;
        s.enemy = e;
        s.distance = distance;
        s.angle = angle;
      }
    }
    const r = Math.min(innerWidth, innerHeight) * radius;
    const ry = Math.max(r, innerHeight * 0.19);
    for (const { el, enemy, angle } of slots) {
      el.hidden = !enemy;
      if (!enemy) continue;
      const wisp = enemy.kind === 'wisp';
      el.style.color = wisp ? '#75edff' : '#ff9885';
      el.style.transform = 'translate(' + (innerWidth / 2 + r * Math.cos(angle)) + 'px,' +
        (innerHeight * 0.57 + ry * Math.sin(angle)) + 'px) translate(-50%,-50%) rotate(' + angle + 'rad)';
      el.style.borderLeft = wisp ? '3px solid white' : '';
    }
  };
}
