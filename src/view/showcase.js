// キャラを見せるカメラ演出（#54）：必殺技・ウェーブクリア・勝利のとき、カメラが主人公の正面へ寄る。
// 通常のカメラ（camera.js）の位置・向きから重みでなめらかに寄せ、終わると元へ戻す。sim には触れない。

export const SHOTS = {
  // 回らない（orbit 0）：ユーザー感想「キャラの周りを回るのは目が回る」
  // dur：長さ（秒）、dist：主人公からの距離、h：カメラの高さ、look：見る高さ、side：正面から横への角度、orbit：回る速さ（rad/秒）
  special: { dur: 0.85, dist: 3.4, h: 1.5, look: 1.25, side: 0.55, orbit: 0, inOut: [0.12, 0.25] },
  pose:    { dur: 1.7,  dist: 3.0, h: 1.4, look: 1.2,  side: 0.45, orbit: 0, inOut: [0.3, 0.4] },
  win:     { dur: Infinity, dist: 3.6, h: 1.6, look: 1.15, side: 0.3, orbit: 0, inOut: [0.6, 0] },
};

// 重み：入り・出をなめらかに（0〜1）
export function shotWeight(shot, t) {
  const [a, b] = shot.inOut, s = x => x * x * (3 - 2 * x);
  if (t < 0 || t > shot.dur) return 0;
  if (t < a) return s(t / a);
  if (shot.dur !== Infinity && t > shot.dur - b) return s(Math.max(0, (shot.dur - t) / b));
  return 1;
}

export function createShowcase(cam) {
  let cur = null, t = 0, rel = -1, relW = 0, lastW = 0;
  const RELEASE = 0.18; // 動き出したら、この秒数で通常のカメラへ戻す（操作の向きとカメラをずらさない）
  // three を直接読まず、カメラの Vector3 を複製して使う（node のテストから読めるように）
  const v = () => cam.position.clone(), fwd = v(), base = v(), look0 = v(), pos = v(), look = v();
  return {
    play(kind) { if (SHOTS[kind] && !(cur === SHOTS.win && kind !== 'win')) { cur = SHOTS[kind]; t = 0; rel = -1; } },
    stop() { cur = null; rel = -1; },
    // 移動の入力が来たら呼ぶ。勝利以外の演出を素早く終わらせる
    release() { if (cur && cur !== SHOTS.win && rel < 0) { rel = 0; relW = lastW; } },
    active() { return !!cur; },
    // 通常のカメラを置いたあとに呼ぶ。face は主人公の向き
    apply(dt, p, face) {
      if (!cur) return;
      t += dt;
      let w = shotWeight(cur, t);
      if (rel >= 0) { rel += dt; w = Math.min(w, relW * Math.max(0, 1 - rel / RELEASE)); if (rel >= RELEASE) { cur = null; rel = -1; lastW = 0; return; } }
      lastW = w;
      if (t > cur.dur) { cur = null; return; }
      if (w <= 0) return;
      cam.getWorldDirection(fwd);
      base.copy(cam.position);
      const d0 = Math.hypot(p.x - base.x, p.z - base.z);
      look0.copy(base).addScaledVector(fwd, d0);
      const a = face + cur.side + t * cur.orbit;
      pos.set(p.x + Math.sin(a) * cur.dist, cur.h, p.z + Math.cos(a) * cur.dist);
      look.set(p.x, cur.look, p.z);
      cam.position.lerpVectors(base, pos, w);
      cam.lookAt(look0.lerp(look, w));
    },
  };
}
