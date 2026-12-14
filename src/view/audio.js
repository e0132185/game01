// 効果音（WebAudio の簡易シンセ）。ユーザー操作後に unlock() を呼ぶ。
let ac = null;
export function unlock() {
  try {
    if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (C) ac = new C(); }
    if (ac && ac.resume) ac.resume();
  } catch (e) { ac = null; }
}
export function sfx(f, d, type, v, slide) {
  if (!ac) return;
  try {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
    g.gain.setValueAtTime(v || 0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d);
  } catch (e) { /* 音が出なくてもゲームは続ける */ }
}

// 振りかぶりから打撃までを一つの予兆として扱い、旋回や表示区分の移動で鳴らし直さない。
export function createAlertSound(cfg, play = alertTone) {
  let notified = new WeakSet(), last = -Infinity, previous;
  return (world, slots) => {
    if (world !== previous) {
      previous = world;
      notified = new WeakSet();
      last = -Infinity;
    }
    if (!world || world.phase !== 'play' || world.player.dead) return;
    for (const e of world.enemies) {
      if (e.state === 'chase' && (e.kind !== 'wisp' || e.cool >= world.cfg.enemies.wisp.aimHold)) notified.delete(e);
    }
    let nearest;
    for (const slot of slots) {
      if (!slot.enemy || slot.priority !== 2 || notified.has(slot.enemy)) continue;
      if (!nearest || slot.distance < nearest.distance) nearest = slot;
    }
    if (!nearest || world.time - last < cfg.interval) return;
    last = world.time;
    notified.add(nearest.enemy);
    play(cfg, nearest.pan);
  };
}

function alertTone(cfg, pan) {
  if (!ac || ac.state !== 'running') return;
  const out = ac.createStereoPanner?.();
  if (out) {
    out.pan.value = pan * cfg.pan;
    out.connect(ac.destination);
  }
  // 二連音。モノラル端末でも攻撃効果音と区別できるリズムを残す。
  cfg.notes.forEach((hz, i) => {
    const start = ac.currentTime + i * cfg.spacing;
    const osc = ac.createOscillator(), gain = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(cfg.volume, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + cfg.duration);
    osc.connect(gain);
    gain.connect(out || ac.destination);
    osc.start(start);
    osc.stop(start + cfg.duration);
    if (out && i === cfg.notes.length - 1) osc.onended = () => out.disconnect();
  });
}
