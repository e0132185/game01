// 初期化時にだけ生成する。戦闘や背景配置の乱数列は消費しない。
import { CanvasTexture, SRGBColorSpace } from 'three';

export function paintMap(size, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'), size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function petal(c) {
  c.fillStyle = '#fff';
  c.beginPath();
  c.moveTo(5, 55);
  c.bezierCurveTo(4, 27, 23, 6, 53, 9);
  c.lineTo(48, 17);
  c.lineTo(60, 14);
  c.bezierCurveTo(53, 45, 28, 57, 5, 55);
  c.fill();
}

export function courtyard(radius) {
  return paintMap(1024, (c, size) => {
    let seed = 217;
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const scale = size / (radius * 2);
    c.translate(size / 2, size / 2);
    c.scale(scale, scale);
    c.fillStyle = '#333240';
    c.fillRect(-radius, -radius, radius * 2, radius * 2);
    // 石板の間隔で足元の移動量と敵との距離を示す。
    for (let row = -radius; row < radius; row++) {
      for (let x = -radius - Math.abs(row % 2); x < radius; x += 2) {
        const tone = 69 + Math.floor(rand() * 9);
        c.fillStyle = 'rgb(' + (tone-6) + ',' + (tone-2) + ',' + (tone+11) + ')';
        c.fillRect(x, row, 1.96, .96);
        c.fillStyle = 'rgba(239,220,201,.12)';
        c.fillRect(x, row, 1.96, .035);
      }
    }
    // 中央は静かに、外周は灯籠の明かりと散った桜で縁取る。
    const fade = c.createRadialGradient(0, 0, 0, 0, 0, radius);
    fade.addColorStop(0, 'rgba(166,159,207,.13)');
    fade.addColorStop(1, 'rgba(19,19,55,.28)');
    c.fillStyle = fade;
    c.fillRect(-radius, -radius, radius * 2, radius * 2);
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      const x = (radius-.1)*Math.cos(Math.PI/12), y = (radius-.1)*Math.sin(Math.PI/12);
      const glow = c.createRadialGradient(x,y,0,x,y,4);
      glow.addColorStop(0, 'rgba(255,171,89,.47)');
      glow.addColorStop(1, 'rgba(255,153,71,0)');
      c.fillStyle = glow;
      c.fillRect(x-4,y-4,8,8);
    }
    c.fillStyle = 'rgba(255,188,205,.55)';
    for (let i = 0; i < 900; i++) {
      const a = rand()*Math.PI*2, r = radius*(1-rand()**3);
      c.beginPath();
      c.ellipse(Math.cos(a)*r, Math.sin(a)*r, .034, .085, rand()*Math.PI, 0, Math.PI*2);
      c.fill();
    }
  });
}
