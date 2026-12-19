// 正面は世界の -Z。回転中も画面上とスティックの上を一致させる。
export function worldMove({ mx, mz }, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { mx: mx * c + mz * s, mz: mz * c - mx * s };
}

export function followYaw(yaw, player, dt, cfg) {
  const diff = player.face - Math.PI - yaw;
  const delta = Math.atan2(Math.sin(diff), Math.cos(diff));
  // 目が回らないよう（#48）、回るのは「走っているとき」だけ。斬撃・回避中は自動で敵へ向き直るので回さない。
  // 立ち止まっているときも回さない。後退（カメラへ向かって走る）ときも回さない
  if (!player.moving || player.swing > 0 || player.dash > 0) return yaw;
  if (Math.abs(delta) > cfg.backLimit) return yaw;
  const limit = cfg.turnRate * dt, rate = cfg.follow * cfg.moveFollow;
  return yaw + Math.max(-limit, Math.min(limit, delta * (1 - Math.exp(-rate * dt))));
}

// ロックオン中（#73）：背後視点のカメラは、主人公の後ろから狙った敵が見える向きへゆっくり回る。
// 回る速さの上限は通常と同じ（目が回らないように）
export function lockYaw(yaw, player, target, dt, cfg) {
  const want = Math.atan2(target.x - player.x, target.z - player.z) - Math.PI;
  const diff = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)), limit = cfg.turnRate * dt;
  return yaw + Math.max(-limit, Math.min(limit, diff * (1 - Math.exp(-cfg.follow * cfg.moveFollow * dt))));
}

export function createCameraRig(cam, cfg) {
  let towardScreen = false;
  let yaw = 0, mode = cfg.mode, distance = 0, height = 0;
  const toggle = document.getElementById('cameraMode');
  function label() {
    toggle.textContent = mode === 'A' ? '視点 A 固定 ⇄' : '視点 B 背後 ⇄';
    toggle.setAttribute('aria-label', toggle.textContent + '。タップで切替');
  }
  label();
  toggle.addEventListener('click', () => {
    mode = mode === 'A' ? 'B' : 'A';
    if (mode === 'A') yaw = 0;
    label();
    toggle.blur();
  });
  function reset() {
    towardScreen = false;
    yaw = distance = height = 0;
    toggle.hidden = false;
  }
  function update(world, dt, shake) {
    const p = world.player;
    toggle.hidden = world.phase !== 'play';
    const lock = p.lock == null ? null : world.enemies.find(e => e.id === p.lock && !e.dead);
    if (mode === 'B' && (lock || !towardScreen)) yaw = lock ? lockYaw(yaw, p, lock, dt, cfg) : followYaw(yaw, p, dt, cfg);
    const portrait = innerWidth < innerHeight;
    const [h, d, lower] = cfg[mode][portrait ? 'portrait' : 'landscape'];
    const zoom = world.bossId ? cfg.bossZoom : 1;
    const k = distance ? 1 - Math.exp(-cfg.follow * dt) : 1;
    distance += (d * zoom - distance) * k;
    height += (h * zoom - height) * k;
    cam.position.set(p.x + Math.sin(yaw) * distance, height, p.z + Math.cos(yaw) * distance);
    if (shake) {
      cam.position.x += (Math.random() * 2 - 1) * shake;
      cam.position.y += (Math.random() * 2 - 1) * shake;
    }
    const pitch = Math.atan2(height - 1, distance) - lower;
    cam.rotation.set(-pitch, yaw, 0, 'YXZ');
  }
  function move(input) {
    // 向きの補間中にも回り込まないよう、画面座標の段階で判断する。
    towardScreen = input.mz > 0;
    return worldMove(input, yaw);
  }
  return { reset, update, move };
}
