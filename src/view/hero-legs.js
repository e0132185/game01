// 主人公Aの足首の目標を腰からの距離で指定。+Zが前、角度はX軸回り。
export function legPose(phase, stride, guard, scale, upper, lower, offset, roll = 0, lateral = 0) {
  const s = Math.sin(phase), c = Math.cos(phase);
  // 接地中は地面に残し、後ろから前へ戻すときに膝を上げる。
  const lift = stride * (0.10 * s ** 4 + 0.22 * Math.max(0, c) ** 2);
  const z = offset + (guard + 0.38 * stride * s) / scale;
  const drop = 0.05 + stride * (0.035 - 0.025 * s * s);
  // 股関節を外に開いても足首の目標高を保つ。roll は外転角の絶対値。
  const vertical = upper + lower - (drop + lift) / scale;
  const down = (vertical + lateral * Math.sin(roll)) / Math.cos(roll);
  // 足首の軸はすねの中心から少し前。軸のずれも含めて二関節を解く。
  const b = Math.hypot(lower, offset);
  const cos = (down * down + z * z - upper * upper - b * b) / (2 * upper * b);
  const bend = Math.acos(Math.max(-1, Math.min(1, cos)));
  const thigh = -Math.atan2(z, down) - Math.atan2(b * Math.sin(bend), upper + b * Math.cos(bend));
  const shin = bend + Math.atan2(offset, lower);
  return { thigh, shin, ankle: -thigh - shin, drop };
}
