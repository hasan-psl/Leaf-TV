/**
 * Generates high-resolution developer badge artwork (front, back, and strap)
 * as in-memory PNG data URLs for the 3D Lanyard component.
 */

function drawLeafEmblem(ctx, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const grad = ctx.createLinearGradient(-70, -90, 70, 90);
  grad.addColorStop(0, '#d5ffe8');
  grad.addColorStop(0.45, '#64d6a2');
  grad.addColorStop(1, '#228b22');

  ctx.beginPath();
  ctx.moveTo(0, -88);
  ctx.bezierCurveTo(54, -52, 82, 4, 46, 54);
  ctx.bezierCurveTo(28, 76, 8, 82, 0, 82);
  ctx.bezierCurveTo(-8, 82, -28, 76, -46, 54);
  ctx.bezierCurveTo(-82, 4, -54, -52, 0, -88);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(213, 255, 232, 0.85)';
  ctx.stroke();

  // Stem & veins
  ctx.beginPath();
  ctx.moveTo(0, 98);
  ctx.lineTo(0, -58);
  ctx.moveTo(0, 26);
  ctx.lineTo(30, -2);
  ctx.moveTo(0, 26);
  ctx.lineTo(-30, -2);
  ctx.moveTo(0, -8);
  ctx.lineTo(22, -32);
  ctx.moveTo(0, -8);
  ctx.lineTo(-22, -32);
  ctx.lineCap = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(11, 15, 24, 0.72)';
  ctx.stroke();

  ctx.restore();
}

function drawRoundedPanel(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawCardBase(ctx, w, h) {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#0c101a');
  bg.addColorStop(0.5, '#111827');
  bg.addColorStop(1, '#090d15');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Ambient botanical radial glows
  const glow1 = ctx.createRadialGradient(w * 0.25, h * 0.2, 20, w * 0.25, h * 0.2, w * 0.7);
  glow1.addColorStop(0, 'rgba(152, 255, 152, 0.22)');
  glow1.addColorStop(1, 'rgba(152, 255, 152, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, w, h);

  const glow2 = ctx.createRadialGradient(w * 0.8, h * 0.82, 20, w * 0.8, h * 0.82, w * 0.65);
  glow2.addColorStop(0, 'rgba(34, 139, 34, 0.26)');
  glow2.addColorStop(1, 'rgba(34, 139, 34, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, w, h);

  // Fine holographic grid dots
  ctx.fillStyle = 'rgba(152, 255, 152, 0.08)';
  for (let y = 72; y < h - 50; y += 44) {
    for (let x = 56; x < w - 50; x += 44) {
      ctx.fillRect(x, y, 3, 3);
    }
  }

  // Perimeter bevel frame
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(152, 255, 152, 0.35)';
  drawRoundedPanel(ctx, 36, 36, w - 72, h - 72, 48);
  ctx.stroke();
}

function makeFrontImage() {
  const w = 1024;
  const h = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;

  drawCardBase(ctx, w, h);

  // Top header below lanyard slot
  ctx.fillStyle = 'rgba(152, 255, 152, 0.85)';
  ctx.font = '700 30px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LEAF-TV  •  CREATOR PASS', w / 2, 210);

  // Emblem medallion
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.beginPath();
  ctx.arc(w / 2, 460, 178, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(152, 255, 152, 0.45)';
  ctx.stroke();

  drawLeafEmblem(ctx, w / 2, 456, 1.35);

  // Developer Name
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 84px Inter, system-ui, sans-serif';
  ctx.fillText('HASAN IMROZ', w / 2, 770);

  // Accent divider
  const lineGrad = ctx.createLinearGradient(220, 0, w - 220, 0);
  lineGrad.addColorStop(0, 'rgba(152, 255, 152, 0)');
  lineGrad.addColorStop(0.5, '#98ff98');
  lineGrad.addColorStop(1, 'rgba(152, 255, 152, 0)');
  ctx.fillStyle = lineGrad;
  ctx.fillRect(220, 810, w - 440, 4);

  // Role & tagline
  ctx.fillStyle = '#98ff98';
  ctx.font = '600 36px Inter, system-ui, sans-serif';
  ctx.fillText('Developer & Designer of Leaf-TV', w / 2, 885);

  ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.font = '500 30px Inter, system-ui, sans-serif';
  ctx.fillText('Botanical Liquid Glass • Web Streaming', w / 2, 945);

  // GitHub pill
  ctx.fillStyle = 'rgba(152, 255, 152, 0.14)';
  drawRoundedPanel(ctx, 212, 1045, w - 424, 96, 48);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(152, 255, 152, 0.55)';
  ctx.stroke();

  ctx.fillStyle = '#e2fbe8';
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.fillText('@hasan-psl', w / 2, 1105);

  // Bottom micro-strip
  ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillText('ID #LTV-001   •   CLICK CARD TO FLIP', w / 2, 1320);

  return canvas.toDataURL('image/png');
}

function makeBackImage() {
  const w = 1024;
  const h = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;

  drawCardBase(ctx, w, h);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#98ff98';
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.fillText('ABOUT THE BUILD', w / 2, 240);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 58px Inter, system-ui, sans-serif';
  ctx.fillText('LEAF-TV', w / 2, 330);

  // Tech pills
  const stack = [
    'React 19 + Vite',
    'WebGL2 Shaders & Three.js',
    'HLS.js • mpegts.js • dash.js',
    'Botanical Liquid Glass UI'
  ];

  stack.forEach((label, idx) => {
    const y = 430 + idx * 124;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    drawRoundedPanel(ctx, 130, y, w - 260, 92, 24);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(152, 255, 152, 0.35)';
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 33px Inter, system-ui, sans-serif';
    ctx.fillText(label, w / 2, y + 57);
  });

  // Decorative mini leaf + GitHub URL
  drawLeafEmblem(ctx, w / 2, 1085, 0.72);

  ctx.fillStyle = '#98ff98';
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.fillText('github.com/hasan-psl', w / 2, 1255);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillText('DRAG • STRETCH • FLIP', w / 2, 1325);

  return canvas.toDataURL('image/png');
}

function makeStrapImage() {
  const w = 1024;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;

  ctx.fillStyle = '#0d131d';
  ctx.fillRect(0, 0, w, h);

  // Edge stitching
  ctx.fillStyle = 'rgba(152, 255, 152, 0.4)';
  ctx.fillRect(0, 14, w, 4);
  ctx.fillRect(0, h - 18, w, 4);

  ctx.fillStyle = '#98ff98';
  ctx.font = '800 54px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText('LEAF-TV   •   HASAN IMROZ   •', w / 2, h / 2 + 2);

  return canvas.toDataURL('image/png');
}

let cachedArt = null;

export function getDevCardArt() {
  if (!cachedArt) {
    cachedArt = {
      frontImage: makeFrontImage(),
      backImage: makeBackImage(),
      strapImage: makeStrapImage()
    };
  }
  return cachedArt;
}
