// 戦闘の世界。固定時間刻みで step() を呼び、起きたことは events で view に伝える。
// Three.js・DOM には依存しない（Node だけでテストできる）。
import { makeRng } from './util.js';
import { createPlayer, updatePlayer, attack, dodge, special } from './player.js';
import { spawnEnemy, updateEnemies, updateProjectiles } from './enemies.js';
import { toggleLock, updateLock } from './lock.js';

export function createWorld(cfg, seed = 1) {
  const w = {
    cfg,
    seed,
    rng: makeRng(seed),
    phase: 'play', // play / over / win
    time: 0,
    playTime: 0,
    hitStop: 0,
    timeScale: 1,
    wave: -1,
    spawnQ: [],
    spawnT: 0,
    between: 0,
    enemies: [],
    proj: [],
    nextId: 1,
    bossId: null,
    events: [],
    actions: [],
    player: null,
  };
  w.player = createPlayer(cfg);
  nextWave(w);
  return w;
}

export const emit = (w, type, data) => w.events.push(Object.assign({ type }, data || {}));
export function drainEvents(w) { const e = w.events; w.events = []; return e; }

// 入力された行動（'attack' / 'dodge' / 'special' / 'lock'）を次の step で処理する
export const queueAction = (w, a) => w.actions.push(a);

// input: { mx, mz }（-1〜1 の移動入力）。dt は実時間（固定刻み）。
export function step(w, input, dt) {
  const hs = w.cfg.hitStop;
  let sdt = dt;
  if (w.hitStop > 0) { w.hitStop -= dt; sdt = dt * hs.timeScale; w.timeScale = hs.timeScale; }
  else w.timeScale = 1;
  w.time += dt;
  const acts = w.actions; w.actions = [];
  if (w.phase === 'play') {
    w.playTime += dt;
    for (const a of acts) {
      if (a === 'attack') attack(w);
      else if (a === 'dodge') dodge(w, input);
      else if (a === 'special') special(w);
      else if (a === 'lock') toggleLock(w);
    }
  }
  updatePlayer(w, input, sdt);
  updateEnemies(w, sdt);
  updateLock(w);
  updateProjectiles(w, sdt);
  updateWave(w, sdt);
}

function nextWave(w) {
  w.wave++;
  const list = w.cfg.waves.list[w.wave];
  w.spawnQ = [];
  for (const [kind, n] of list) for (let i = 0; i < n; i++) w.spawnQ.push(kind);
  w.spawnT = w.cfg.waves.firstSpawnDelay;
  emit(w, 'waveStart', { index: w.wave });
}

function updateWave(w, dt) {
  const P = w.player, W = w.cfg.waves;
  if (w.phase !== 'play' || P.dead) return;
  if (w.spawnQ.length) {
    w.spawnT -= dt;
    if (w.spawnT <= 0) { spawnEnemy(w, w.spawnQ.shift()); w.spawnT = W.spawnInterval; }
    return;
  }
  if (w.between > 0) { w.between -= dt; if (w.between <= 0) nextWave(w); return; }
  if (!w.enemies.length) {
    if (w.wave >= W.list.length - 1) { w.phase = 'win'; emit(w, 'win'); return; }
    w.between = W.between;
    P.hp = Math.min(P.maxHp, P.hp + Math.round(P.maxHp * W.clearHeal));
    emit(w, 'waveClear', { x: P.x, z: P.z });
  }
}
