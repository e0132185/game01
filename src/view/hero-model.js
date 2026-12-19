// 主人公 A：Codex 制作の関節つき 3D モデル（assets/hero/model/hero.js、#40/#41）をゲームにつなぐ。
// 造形には手を入れない。ここでは姿勢（斬撃・走り）と揺れもの（袖・帯の垂れ・髪）の動きだけを付ける。
// view.js との約束は hero.js と同じ { g, arm, update(dt, P), reset() }。
// view.js は arm.rotation を斬撃で回すが、このモデルは刀身が局所 −Y で向きが違うため、
// arm は姿勢の受け口（シーンに置かない空のグループ）にして、実際の腕は P から直接動かす。
import { legPose } from './hero-legs.js';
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
export const FALL_LIFT = 0.25; // 仰向けのとき、背中・髪の厚み分だけ持ち上げる
export const HERO_MODEL_SCALE = 0.9; // 髪込み約 2 → 既存の主人公と同じ約 1.8 に合わせる

export function makeHeroModel() {
  const g = new THREE.Group(), model = createHeroModel(), inner = new THREE.Group();
  inner.scale.setScalar(HERO_MODEL_SCALE); inner.add(model.root); g.add(inner);
  g.add(shadow(0.55));
  const J = model.joints;
  for (const s of ['R', 'L']) J['arm' + s].rotation.order = 'YXZ'; // 先に前へ上げ（X）、そのあと体の周りで振る（Y）
  const swordRest = { R: J.swordR.rotation.z, L: J.swordL.rotation.z };
  const arm = new THREE.Group(); // view.js の受け口（見た目には使わない）

  // 腕の姿勢（x：負で前へ上がる、y：振りの向き、z：体へ寄せる、sx：刀の前への傾き）
  // 構え：腕は脇へ自然に下ろし、二刀の切っ先は後ろ下へ流す。腕に肘がないため、前へ伸ばす構えは不自然になる（#46・#56）
  const STANCE = { x: -0.15, z: 0.22, sx: -0.35, twist: 0 }; // 走り・斬撃中の反対の手：順手で切っ先をやや前下へ（逆手に見えないように）
  const rest = () => ({ x: STANCE.x, y: 0, z: STANCE.z, sx: STANCE.sx });
  // 右で上段を守り、左は外へ流す。顔と胴の正面に刀を重ねない。
  const READY = {
    R: { x: -.27, y: -.42, z: -.12, e: -1.10, sx: -1.19 },
    L: { x: .34, y: .13, z: -.06, e: -.48, sx: -.56 },
    twist: .32,
    footR: 0.14, footL: -0.20,
  };
  let stride = 0;
  for (const side of ['R', 'L']) J['thigh' + side].rotation.order = 'ZXY';
  const ELBOW = -0.35; // 目標に肘の指定がないとき、軽く曲げておく（伸びきった腕は硬く見える）
  const pose = { R: rest(), L: rest() };
  let twist = 0;
  // キャラを見せる動き（#54）：必殺技・決めポーズ・勝利・被弾ののけぞり・待機中のしぐさ
  const ACTS = { special: 0.85, pose: 1.7, win: Infinity, hurt: 0.35, flourish: 1.3 };
  let act = null, actT = 0, still = 0, lean = 0;
  function playAct(kind) {
    if (!(kind in ACTS)) return;
    if (act === 'win' && kind !== 'win') return;
    if (kind === 'hurt' && (act === 'special' || act === 'pose')) return;
    act = kind; actT = 0;
  }
  const sm = x => x * x * (3 - 2 * x);
  // 演出中の腕の目標。斬撃中は使わない（斬撃が優先）
  function actTargets(k) {
    const up = -PI + 0.25;
    switch (act) {
      case 'special': // 二刀を頭上で交差 → 左右へ大きく払う
        return k < 0.45
          ? { R: { x: up, y: 0.35, z: 0, sx: 0 }, L: { x: up, y: -0.35, z: 0, sx: 0 }, twist: 0, snap: true }
          : { R: { x: -PI / 2 + 0.1, y: -1.35, z: 0, sx: 0 }, L: { x: -PI / 2 + 0.1, y: 1.35, z: 0, sx: 0 }, twist: 0, snap: true };
      case 'pose': case 'win': // 右の刀を天へ掲げ、左の刀は後ろ下へ流す
        return { R: { x: -2.75, y: -0.25, z: 0.1, sx: 0 }, L: { x: -0.35, y: 0.95, z: -0.05, sx: -0.25 }, twist: 0.18 };
      case 'hurt':
        return { R: { x: -0.2, y: 0, z: -0.25, sx: STANCE.sx }, L: { x: -0.2, y: 0, z: -0.25, sx: STANCE.sx }, twist: 0 };
      case 'flourish': { // 右の刀をくるりと回して構え直す
        const spin = sm(Math.min(1, k * 1.4)) * PI * 2;
        return { R: { x: -1.15, y: -0.2, z: 0.15, sx: STANCE.sx - spin }, L: { x: STANCE.x, y: 0, z: STANCE.z, sx: STANCE.sx }, twist: -0.1 * Math.sin(k * PI) };
      }
    }
    return null;
  }
  const sleeves = { R: { x: spring(38, 6), z: spring(38, 6) }, L: { x: spring(38, 6), z: spring(38, 6) } };
  const sashes = { R: spring(30, 5), L: spring(30, 5) };
  const tail = { x: spring(45, 6), z: spring(45, 6) };
  let px = 0, pz = 0, pyaw = 0, t = 0, ready = false, prevArm = { R: 0, L: 0 };

  function armTargets(P) {
    if (P.swing > 0) {
      const k = clamp(1 - P.swing / P.swingDur, 0, 1), ez = 1 - (1 - k) ** 3, up = -PI / 2 + 0.15;
      if (P.combo === 2) return { R: { x: up, y: -1.3, z: 0, sx: 0 }, L: { x: up, y: 1.3, z: 0, sx: 0 }, twist: 0, snap: true }; // 三段目：両手を広げて回転
      // 一段目は右手で左→右、二段目は左手で右→左。もう片方は脇に構えたまま。胴も振りに合わせてひねる
      const a = 1.5, y = a - 2 * a * ez, guard = { x: STANCE.x, y: 0, z: STANCE.z, sx: STANCE.sx };
      return P.combo === 0
        ? { R: { x: up, y, z: 0, sx: 0 }, L: guard, twist: y * 0.35, snap: true }
        : { L: { x: up, y: -y, z: 0, sx: 0 }, R: guard, twist: -y * 0.35, snap: true };
    }
    // 歩き・走り：腕は脚と逆に小さく振り、刀は構えたまま
    if (!P.moving) return { R: { ...READY.R }, L: { ...READY.L }, twist: READY.twist };
    const run = P.moving ? 1 : 0, sw = run * Math.sin(P.walk) * 0.25;
    const st = { x: STANCE.x + 0.1 * run, z: STANCE.z, sx: STANCE.sx + 0.15 * run };
    return { R: { ...st, x: st.x + sw, y: 0 }, L: { ...st, x: st.x - sw, y: 0 }, twist: run * Math.sin(P.walk) * 0.12 };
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
    model.express?.(t, P); // 表情・瞬き・待機の呼吸（Codex の #53/#57、接続は #56）。胴の上下と頭の向きを書き込む
    const vx = ready ? (P.x - px) / dt : 0, vz = ready ? (P.z - pz) / dt : 0;
    let dyaw = g.rotation.y - pyaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    const yawRate = ready ? dyaw / dt : 0; px = P.x; pz = P.z; pyaw = g.rotation.y; ready = true;
    const fy = g.rotation.y, fwd = vx * Math.sin(fy) + vz * Math.cos(fy), side = vx * Math.cos(fy) - vz * Math.sin(fy);
    const run = Math.min(1, Math.hypot(vx, vz) / 6.4), dash = P.dash > 0 ? 1 : 0, swing = P.swing > 0 ? 1 : 0;

    // 腕：斬撃中はその場で目標へ（遅れると判定とずれる）、それ以外はなめらかに戻す
    // 演出の時間を進める。待機が続いたら、ときどき刀を回すしぐさ
    if (act) { actT += dt; if (actT > ACTS[act]) act = null; }
    if (P.moving || P.swing > 0 || P.dash > 0 || P.dead) still = 0; else still += dt;
    if (!act && still > 4.5) { playAct('flourish'); still = -2.5; }
    if (act && act !== 'hurt' && act !== 'win' && (P.swing > 0 || P.dash > 0 || (P.moving && (act === 'flourish' || act === 'pose')))) act = null;
    const tg = !P.dead && act && P.swing <= 0 ? actTargets(Math.min(1, actT / ACTS[act])) || armTargets(P) : armTargets(P);
    for (const s of ['R', 'L']) {
      const p = pose[s], rate = tg.snap ? 40 : 10;
      for (const k of ['x', 'y', 'z', 'sx', 'e']) p[k] = ease(p[k] ?? 0, tg[s][k] ?? ELBOW, rate, dt); // e：肘（#70、負で前腕が前へ）
      const side = s === 'R' ? 1 : -1, A = J['arm' + s];
      A.rotation.set(P.dead ? 0 : p.x, P.dead ? 0 : p.y, P.dead ? 0 : side * p.z);
      if (J['foreArm' + s]) J['foreArm' + s].rotation.x = P.dead ? 0 : p.e;
      // 刀：振るときは刀身を腕の延長にそろえ、構えでは切っ先を前下へ
      J['sword' + s].rotation.set(P.dead ? 0 : p.sx, 0, swordRest[s] * (swing ? 0.3 : 0.6));
    }
    twist = ease(twist, P.dead ? 0 : tg.twist, tg.snap ? 30 : 8, dt);

    // 胴：走ると少し前傾。脚：歩きの周期で振る
    // 胴：走ると前傾、振りに合わせてひねる。ダッシュは低く
    lean = ease(lean, act === 'hurt' ? -0.38 * (1 - actT / ACTS.hurt) : act === 'win' || act === 'pose' ? -0.06 : 0, 25, dt);
    J.body.rotation.x = P.dead ? 0 : run * 0.18 * (1 - swing) + dash * 0.25 + lean;
    J.body.rotation.y = twist;
    // Keep the gaze on the target as the upper body winds into the slash.
    if (!P.dead) {
      J.head.rotation.y -= twist * .88;
      J.head.rotation.x -= run * .12 + dash * .14;
      J.head.rotation.z = clamp(-yawRate * .014, -.11, .11);
    } else {
      J.head.rotation.z = 0;
    }
    // 斬撃・回避中は歩行位相が止まるため、脚を構えに戻す。
    stride = ease(stride, P.moving && !P.dead && !dash && !swing ? 1 : 0, 16, dt);
    const restWeight = (1 - stride) * (P.dead ? 0 : 1);
    const breath = Math.sin(t * 2.1) * .012;
    J.body.rotation.z = restWeight * (.066 + breath);
    J.head.rotation.z -= restWeight * (.105 + breath);
    for (const side of ['R', 'L']) {
      const thigh = J['thigh' + side], shin = J['shin' + side], ankle = J['ankle' + side];
      const roll = .164 * restWeight;
      thigh.rotation.z = side === 'R' ? -roll : roll;
      ankle.rotation.z = -thigh.rotation.z;
      if (P.dead) {
        thigh.rotation.x = shin.rotation.x = ankle.rotation.x = 0;
        continue;
      }
      const phase = P.walk + (side === 'R' ? 0 : PI);
      const guard = READY['foot' + side] * (1 - stride);
      const pose = legPose(phase, stride, guard, model.root.scale.y * HERO_MODEL_SCALE,
        -shin.position.y, -ankle.position.y, ankle.position.z, roll, Math.abs(shin.position.x + ankle.position.x));
      thigh.rotation.x = pose.thigh;
      shin.rotation.x = pose.shin;
      ankle.rotation.x = pose.ankle;
      inner.position.y = 0.01 - model.root.scale.y * HERO_MODEL_SCALE - pose.drop; // 石畳の高さと靴底の原点差（1単位）
    }
    model.followLegs();
    // 袖：腕を上げても下へ垂れるよう打ち消し、腕の速さ・走り・旋回で遅れて翻る
    for (const s of ['R', 'L']) {
      const ax = J['arm' + s].rotation.x + (J['foreArm' + s]?.rotation.x || 0), av = (ax - prevArm[s]) / dt; prevArm[s] = ax; // 袖は前腕の子：上腕＋肘の角度を打ち消す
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
    ready = false; t = 0; px = pz = pyaw = 0; prevArm = { R: 0, L: 0 }; stride = 0;
    inner.rotation.set(0, 0, 0); inner.position.set(0, 0, 0);
    model.express?.(0);
    const all = [sleeves.R.x, sleeves.R.z, sleeves.L.x, sleeves.L.z, sashes.R, sashes.L, tail.x, tail.z];
    for (const sp of all) { sp.a = 0; sp.v = 0; }
    pose.R = rest(); pose.L = rest(); twist = 0; act = null; actT = 0; still = 0; lean = 0;
    for (const n of ['body', 'head', 'ponytail', 'thighR', 'thighL', 'shinR', 'shinL', 'sashR', 'sashL', 'armR', 'armL', 'sleeveR', 'sleeveL', 'foreArmR', 'foreArmL', 'ankleR', 'ankleL']) J[n]?.rotation.set(0, 0, 0);
    model.followLegs();
    J.swordR.rotation.set(0, 0, swordRest.R); J.swordL.rotation.set(0, 0, swordRest.L);
  }
  return { g, arm, update, reset, ownStride: true, act: playAct, joints: J, ownFall: true };
}
