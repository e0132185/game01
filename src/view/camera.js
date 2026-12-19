// 正面は世界の -Z。回転中も画面上とスティックの上を一致させる。
export function worldMove({ mx, mz }, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { mx: mx * c + mz * s, mz: mz * c - mx * s };
}

export function followYaw(yaw, player, dt, cfg) {
  const diff = player.face - Math.PI - yaw;
  const delta = Math.atan2(Math.sin(diff), Math.cos(diff));
  // 後退（カメラへ向かって走る）ときだけ旋回しない。横へ走るときはゆっくり背後へ回り込む（#46「移動中にカメラが動かない」）
  if (player.moving && Math.abs(delta) > cfg.backLimit) return yaw;
  const limit = cfg.turnRate * dt, rate = player.moving ? cfg.follow * cfg.moveFollow : cfg.follow;
  return yaw + Math.max(-limit, Math.min(limit, delta * (1 - Math.exp(-rate * dt))));
}

export function createCameraRig(cam, cfg) {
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
    yaw = distance = height = 0;
    toggle.hidden = false;
  }
  function update(world, dt, shake) {
    const p = world.player;
    toggle.hidden = world.phase !== 'play';
    if (mode === 'B') yaw = followYaw(yaw, p, dt, cfg);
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
  return { reset, update, move: input => worldMove(input, yaw) };
}
