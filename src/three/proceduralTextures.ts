import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function makeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createGrassTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#3f6b34';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const tone = Math.random();
    if (tone < 0.35) ctx.fillStyle = '#355c2b';
    else if (tone < 0.7) ctx.fillStyle = '#4b7a3d';
    else ctx.fillStyle = '#5c8c48';
    ctx.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 4);
  }
  return makeTexture(canvas, anisotropy, 42, 42, true);
}

export function createAsphaltTexture(anisotropy: number, withCenterLine = true): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#2a2d34';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 5000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 34 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Edge white lines
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(14, 0, 8, 512);
  ctx.fillRect(490, 0, 8, 512);

  if (withCenterLine) {
    ctx.fillStyle = '#f59e0b';
    for (let y = 16; y < 512; y += 64) {
      ctx.fillRect(252, y, 8, 34);
    }
  }

  return makeTexture(canvas, anisotropy, 1, 16, true);
}

export function createShowroomTileTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#dbe2ea';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle marble/porcelain speckles
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.28)' : 'rgba(148,163,184,0.18)';
    ctx.fillRect(x, y, 3, 3);
  }

  ctx.strokeStyle = 'rgba(100,116,139,0.28)';
  ctx.lineWidth = 3;
  const step = 128;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  return makeTexture(canvas, anisotropy, 6, 6, true);
}

export function createCobbleTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#6f6558';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 12;
  const cols = 10;
  const w = 512 / cols;
  const h = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (w * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 110 + Math.floor(Math.random() * 35);
      ctx.fillStyle = `rgb(${shade + 12}, ${shade + 4}, ${shade - 8})`;
      ctx.beginPath();
      ctx.roundRect(c * w + offset + 3, r * h + 3, w - 6, h - 6, 7);
      ctx.fill();
    }
  }
  return makeTexture(canvas, anisotropy, 6, 6, true);
}

export function createWorkshopFloorTexture(anisotropy: number, stripeColor = '#f59e0b'): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.12)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Safety border stripes
  ctx.fillStyle = stripeColor;
  ctx.fillRect(0, 0, 512, 24);
  ctx.fillRect(0, 488, 512, 24);
  ctx.fillStyle = '#0f172a';
  for (let x = -32; x < 544; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 22, 0);
    ctx.lineTo(x + 6, 24);
    ctx.lineTo(x - 16, 24);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x, 488);
    ctx.lineTo(x + 22, 488);
    ctx.lineTo(x + 6, 512);
    ctx.lineTo(x - 16, 512);
    ctx.closePath();
    ctx.fill();
  }

  return makeTexture(canvas, anisotropy, 1, 1, true);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0,0,0,0.65)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSignTexture(title: string, subtitle: string, bg: string, accent: string): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 160);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 512, 12);
  ctx.fillRect(0, 148, 512, 12);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 78);

  ctx.fillStyle = accent;
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 256, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a realistic automotive paint texture blended with procedural dust, mud splatter,
 * and scratch/dent marks based on dirtLevel (0-100) and damageLevel (0-100).
 */
export function createCarFinishTexture(
  baseHex: string,
  dirtLevel: number,
  damageLevel: number,
  seed: number
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle metallic paint flake sheen
  let s = Math.abs(seed) + 13;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }

  // Dust & mud layer
  if (dirtLevel > 3) {
    const alpha = Math.min(0.86, (dirtLevel / 100) * 0.86);
    // Overall dusty haze
    ctx.fillStyle = `rgba(128, 108, 82, ${alpha * 0.48})`;
    ctx.fillRect(0, 0, 256, 256);

    // Mud splatters & streaks
    const count = Math.floor((dirtLevel / 100) * 140);
    for (let i = 0; i < count; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 4 + rand() * 18;
      ctx.fillStyle =
        rand() > 0.35
          ? `rgba(104, 82, 56, ${0.22 + rand() * 0.35})`
          : `rgba(166, 146, 114, ${0.18 + rand() * 0.25})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Damage scratches, scuffs, and rust patches
  if (damageLevel > 5) {
    const scratchCount = Math.floor((damageLevel / 100) * 36);
    for (let i = 0; i < scratchCount; i++) {
      const x1 = rand() * 256;
      const y1 = rand() * 256;
      const len = 14 + rand() * 48;
      const ang = rand() * Math.PI * 2;
      ctx.strokeStyle = rand() > 0.4 ? 'rgba(20, 20, 24, 0.72)' : 'rgba(180, 188, 198, 0.65)';
      ctx.lineWidth = 1.5 + rand() * 2.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
      ctx.stroke();
    }

    if (damageLevel > 35) {
      const rustCount = Math.floor(((damageLevel - 30) / 70) * 18);
      for (let i = 0; i < rustCount; i++) {
        ctx.fillStyle = 'rgba(115, 58, 28, 0.55)';
        ctx.beginPath();
        ctx.ellipse(
          rand() * 256,
          rand() * 256,
          6 + rand() * 14,
          4 + rand() * 10,
          rand() * Math.PI,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}
