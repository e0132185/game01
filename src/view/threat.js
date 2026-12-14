// 通常攻撃の判定が済むまで、現在の向きと射程を予告する。
export function winding(e) {
  return e.state === 'wind' || (e.state === 'strike' && !e.hitDone);
}

export function incoming(p, player, radius, lead) {
  if (p.owner !== 'enemy') return false;
  const dx = player.x - p.x, dz = player.z - p.z;
  const speed2 = p.vx ** 2 + p.vz ** 2;
  const dot = dx * p.vx + dz * p.vz;
  if (dot <= 0) return false;
  const t = Math.min(dot / speed2, lead, p.life);
  return Math.hypot(dx - t * p.vx, dz - t * p.vz) <= radius;
}
