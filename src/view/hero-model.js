// 主人公 A：Codex 制作の関節つき 3D モデル（assets/hero/model/hero.js、#40/#41）をゲームにつなぐ。
// 造形には手を入れない。ここでは姿勢（斬撃・走り）と揺れもの（袖・帯の垂れ・髪）の動きだけを付ける。
// view.js との約束は hero.js と同じ { g, arm, update(dt, P), reset() }。
// view.js は arm.rotation を斬撃で回すが、このモデルは刀身が局所 −Y で向きが違うため、
// arm は姿勢の受け口（シーンに置かない空のグループ）にして、実際の腕は P から直接動かす。
import { shadow } from './scene.js';
import { createHeroModel } from '../../assets/hero/model/hero.js';
import * as THREE from 'three';
const PI = Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

// 1 自由度のばね（角度）。目標へ引き戻され、速度で遅れて揺れる
function spring(k = 60, d = 9) {
  return { a: 0, v: 0, step(target, dt) { this.v += ((target - this.a) * k - this.v * d) * dt; this.a += this.v * dt; return this.a; } };
}

export const DEAD_TAIL = -1.4; // 仰向けのとき、髪を頭の上側へ逃がして地面に埋めない
export const FALL_LIFT = 0.24; // 仰向けのとき、背中・髪の厚み分だけ持ち上げる
export const HERO_MODEL_SCALE = 0.9; // 髪込み約 2 → 既存の主人公と同じ約 1.8 に合わせる

export function makeHeroModel() {
  const g = new THREE.Group(), model = createHeroModel(), inner = new THREE.Group();
  inner.scale.setScalar(HERO_MODEL_SCALE); inner.add(model.root); g.add(inner);
  g.add(shadow(0.55));
  const J = model.joints;
  for (const s of ['R', 'L']) J['arm' + s].rotation.order = 'YXZ'; // 先に前へ上げ（X）、そのあと体の周りで振る（Y）
  const swordRest = { R: J.swordR.rotation.z, L: J.swordL.rotation.z };
  const arm = new THREE.Group(); // view.js の受け口（見た目には使わない）

  // 腕の姿勢（x：負で前へ上がる、y：振りの向き）
  const pose = { R: { x: -0.25, y: 0 }, L: { x: -0.25, y: 0 } };
  const sleeves = { R: { x: spring(38, 6), z: spring(38, 6) }, L: { x: spring(38, 6), z: spring(38, 6) } };
  const sashes = { R: spring(30, 5), L: spring(30, 5) };
  const tail = { x: spring(45, 6), z: spring(45, 6) };
  let px = 0, pz = 0, pyaw = 0, t = 0, ready = false, prevArm = { R: 0, L: 0 };

  function armTargets(P) {
    if (P.swing > 0) {
      const k = clamp(1 - P.swing / P.swingDur, 0, 1), ez = 1 - (1 - k) ** 3, up = -PI / 2 + 0.15;
      if (P.combo === 2) return { R: { x: up, y: -1.3 }, L: { x: up, y: 1.3 }, snap: true }; // 三段目：両手を広げて回転
      // 一段目は右手で左→右、二段目は左手で右→左。もう片方は脇に構える
      const a = 1.5, y = a - 2 * a * ez;
      return P.combo === 0
        ? { R: { x: up, y }, L: { x: -0.5, y: 0.3 }, snap: true }
        : { L: { x: up, y: -y }, R: { x: -0.5, y: -0.3 }, snap: true };
    }
    const sw = P.moving ? Math.sin(P.walk) * 0.35 : 0;
    return { R: { x: -0.35 + sw, y: -0.15 }, L: { x: -0.35 - sw, y: 0.15 } };
  }

  // 倒れ：view.js は g（影を含む）を傾けない（ownFall）。モデルだけを向きに対して後ろへ倒し、
  // 背中・髪の厚みで地面に埋まらないよう少し持ち上げる。影は地面に残る
  function fall(P) {
    const a = P.dead ? Math.min(PI / 2, P.deadT * 3) : 0, k = a / (PI / 2);
    inner.rotation.x = -a; inner.position.y = k * FALL_LIFT;
  }

  function update(dt, P) {
    fall(P);
    if (!dt) return; t += dt;
    const vx = ready ? (P.x - px) / dt : 0, vz = ready ? (P.z - pz) / dt : 0;
    let dyaw = g.rotation.y - pyaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    const yawRate = ready ? dyaw / dt : 0; px = P.x; pz = P.z; pyaw = g.rotation.y; ready = true;
    const fy = g.rotation.y, fwd = vx * Math.sin(fy) + vz * Math.cos(fy), side = vx * Math.cos(fy) - vz * Math.sin(fy);
    const run = Math.min(1, Math.hypot(vx, vz) / 6.4), dash = P.dash > 0 ? 1 : 0, swing = P.swing > 0 ? 1 : 0;

    // 腕：斬撃中はその場で目標へ（遅れると判定とずれる）、それ以外はなめらかに戻す
    const tg = armTargets(P);
    for (const s of ['R', 'L']) {
      const p = pose[s], rate = tg.snap ? 40 : 10;
      p.x = ease(p.x, tg[s].x, rate, dt); p.y = ease(p.y, tg[s].y, rate, dt);
      J['arm' + s].rotation.x = P.dead ? 0 : p.x; J['arm' + s].rotation.y = P.dead ? 0 : p.y;
      // 刀：振るときは刀身を腕の延長にそろえ、構えでは少し外へ開く
      J['sword' + s].rotation.z = swordRest[s] * (swing ? 0.3 : 1);
    }

    // 胴：走ると少し前傾。脚：歩きの周期で振る
    J.body.rotation.x = P.dead ? 0 : run * 0.12 * (1 - swing);
    const step = P.moving && !P.dead && !dash ? Math.sin(P.walk) : 0, amp = 0.5 * Math.min(1, run + 0.3);
    J.thighR.rotation.x = -step * amp; J.thighL.rotation.x = step * amp;
    J.shinR.rotation.x = Math.max(0, step) * amp * 1.1; J.shinL.rotation.x = Math.max(0, -step) * amp * 1.1;

    // 袖：腕を上げても下へ垂れるよう打ち消し、腕の速さ・走り・旋回で遅れて翻る
    for (const s of ['R', 'L']) {
      const ax = J['arm' + s].rotation.x, av = (ax - prevArm[s]) / dt; prevArm[s] = ax;
      const sl = sleeves[s], sign = s === 'R' ? -1 : 1;
      J['sleeve' + s].rotation.x = sl.x.step(-ax * 0.85 + clamp(av * 0.04, -0.6, 0.6) + Math.max(0, fwd) * 0.08 + dash * 0.5 + Math.sin(t * 2.6 + sign) * 0.04, dt);
      J['sleeve' + s].rotation.z = sl.z.step(sign * (0.08 + swing * 0.35 + Math.min(0.6, Math.abs(yawRate) * 0.04)), dt);
    }
    // 帯の垂れ：腰から後ろへ流れる。脚の前へは出さない（貫通を避ける）
    for (const s of ['R', 'L']) {
      const v = sashes[s].step(0.05 + Math.max(0, fwd) * 0.05 + dash * 0.4 + Math.abs(yawRate) * 0.02 + Math.sin(t * 2.2 + (s === 'R' ? 0 : 1.3)) * 0.04, dt);
      J['sash' + s].rotation.x = P.dead ? 0 : clamp(v, 0, 0.9);
    }
    // 髪：走ると後ろへなびき、旋回と横移動で左右に振れる
    J.ponytail.rotation.x = tail.x.step(P.dead ? DEAD_TAIL : Math.max(0, fwd) * 0.06 + dash * 0.35 + swing * 0.15 + Math.sin(t * 1.9) * 0.03, dt);
    J.ponytail.rotation.z = tail.z.step(clamp(-yawRate * 0.04 - side * 0.04, -0.6, 0.6), dt);
  }

  // 再戦・リセット時：揺れもの・腕・脚を作った直後の姿勢へ戻す
  function reset() {
    ready = false; t = 0; px = pz = pyaw = 0; prevArm = { R: 0, L: 0 };
    inner.rotation.set(0, 0, 0); inner.position.set(0, 0, 0);
    const all = [sleeves.R.x, sleeves.R.z, sleeves.L.x, sleeves.L.z, sashes.R, sashes.L, tail.x, tail.z];
    for (const sp of all) { sp.a = 0; sp.v = 0; }
    pose.R = { x: -0.25, y: 0 }; pose.L = { x: -0.25, y: 0 };
    for (const n of ['body', 'head', 'ponytail', 'thighR', 'thighL', 'shinR', 'shinL', 'sashR', 'sashL', 'armR', 'armL', 'sleeveR', 'sleeveL']) J[n].rotation.set(0, 0, 0);
    J.swordR.rotation.set(0, 0, swordRest.R); J.swordL.rotation.set(0, 0, swordRest.L);
  }
  return { g, arm, update, reset, joints: J, ownFall: true };
}
