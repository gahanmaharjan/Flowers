import * as THREE from 'three';
import type { RosePalette, TulipPalette } from './palettes';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  if (repeatX !== 1 || repeatY !== 1) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
  } else {
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
  }
  texture.needsUpdate = true;
  return texture;
}

/**
 * Deterministic pseudo-random helper so procedural textures look organic
 * and stay consistent across palette switches.
 */
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Fine radial petal veining bump map — gives rose petals and tulip tepals
 * delicate organic ribs instead of smooth plastic curvature.
 */
export function createPetalVeiningBumpMap(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = seededRandom(42);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Soft longitudinal rib glow
  const centerX = size * 0.5;
  const originY = size * 1.12;

  for (let i = 0; i < 64; i++) {
    const t = i / 63;
    const angle = -0.62 + t * 1.24 + (rand() - 0.5) * 0.015;
    const isMajor = i % 4 === 0;
    ctx.beginPath();
    ctx.moveTo(centerX + Math.sin(angle) * 20, originY);
    const cpX = centerX + Math.sin(angle * 0.92) * (size * 0.55);
    const cpY = size * 0.48;
    const endX = centerX + Math.sin(angle * 1.08) * (size * 0.96);
    const endY = -10;
    ctx.quadraticCurveTo(cpX, cpY, endX, endY);
    ctx.strokeStyle = isMajor ? 'rgba(215, 215, 215, 0.34)' : 'rgba(182, 182, 182, 0.22)';
    ctx.lineWidth = isMajor ? 2.4 : 1.15;
    ctx.stroke();

    // Subtle dark groove alongside each rib for crisp grazing relief
    ctx.beginPath();
    ctx.moveTo(centerX + Math.sin(angle) * 20 + 2, originY);
    ctx.quadraticCurveTo(cpX + 2, cpY, endX + 2, endY);
    ctx.strokeStyle = isMajor ? 'rgba(72, 72, 72, 0.24)' : 'rgba(92, 92, 92, 0.14)';
    ctx.lineWidth = isMajor ? 1.5 : 0.9;
    ctx.stroke();
  }

  // Micro cellular skin grain
  const imgData = ctx.getImageData(0, 0, size, size);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * 14;
    const v = Math.max(0, Math.min(255, d[i] + n));
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
  }
  ctx.putImageData(imgData, 0, 0);

  return configureTexture(canvas, false, maxAnisotropy);
}

/**
 * Micro-velvet roughness map: slightly shinier near the base/mid-vein,
 * soft powdery velvet toward the upper outer rim.
 */
export function createVelvetRoughnessMap(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = seededRandom(108);

  const grad = ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0, '#9a9a9a'); // slightly silkier at claw base
  grad.addColorStop(0.35, '#bababa');
  grad.addColorStop(0.75, '#d6d6d6'); // velvet matte across belly
  grad.addColorStop(1, '#e8e8e8'); // softest velvet rim
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const imgData = ctx.getImageData(0, 0, size, size);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * 20;
    const v = Math.max(90, Math.min(248, d[i] + n));
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
  }
  ctx.putImageData(imgData, 0, 0);

  return configureTexture(canvas, false, maxAnisotropy);
}

/**
 * Rose petal velvet gradient albedo map with subtle radial translucency toward margins.
 */
export function createRosePetalColorMap(
  palette: RosePalette,
  stage: 'inner' | 'mid' | 'outer',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = seededRandom(stage === 'inner' ? 11 : stage === 'mid' ? 23 : 37);

  const baseGrad = ctx.createLinearGradient(0, size, 0, 0);
  if (stage === 'inner') {
    baseGrad.addColorStop(0, palette.inner);
    baseGrad.addColorStop(0.42, palette.inner);
    baseGrad.addColorStop(0.82, palette.mid);
    baseGrad.addColorStop(1, palette.outer);
  } else if (stage === 'mid') {
    baseGrad.addColorStop(0, palette.inner);
    baseGrad.addColorStop(0.28, palette.mid);
    baseGrad.addColorStop(0.76, palette.outer);
    baseGrad.addColorStop(1, palette.edge);
  } else {
    baseGrad.addColorStop(0, palette.mid);
    baseGrad.addColorStop(0.22, palette.outer);
    baseGrad.addColorStop(0.82, palette.outer);
    baseGrad.addColorStop(1, palette.edge);
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle luminous edge blush
  const rimGrad = ctx.createRadialGradient(size * 0.5, size * 0.62, size * 0.14, size * 0.5, size * 0.5, size * 0.62);
  rimGrad.addColorStop(0, 'rgba(0,0,0,0)');
  rimGrad.addColorStop(0.78, 'rgba(255,255,255,0.03)');
  rimGrad.addColorStop(1, 'rgba(255,236,240,0.22)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, size, size);

  // Faint radial vein streaks
  for (let i = 0; i < 42; i++) {
    const t = i / 41;
    const angle = -0.58 + t * 1.16;
    ctx.beginPath();
    ctx.moveTo(size * 0.5 + Math.sin(angle) * 14, size * 1.05);
    ctx.quadraticCurveTo(
      size * 0.5 + Math.sin(angle * 0.9) * size * 0.34,
      size * 0.5,
      size * 0.5 + Math.sin(angle * 1.08) * size * 0.52,
      -4
    );
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,255,255,0.065)' : 'rgba(28,0,10,0.06)';
    ctx.lineWidth = 1 + rand() * 1.2;
    ctx.stroke();
  }

  return configureTexture(canvas, true, maxAnisotropy);
}

/**
 * Flame-gradient tulip tepal map: pale golden-green throat flaring upward
 * into brushed feathered flame strokes and soft luminous tip.
 */
export function createTulipTepalColorMap(
  palette: TulipPalette,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = seededRandom(77);

  const grad = ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0, palette.base);
  grad.addColorStop(0.18, palette.mid);
  grad.addColorStop(0.68, palette.mid);
  grad.addColorStop(1, palette.tip);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Center feathered botanical flame
  ctx.save();
  for (let i = 0; i < 38; i++) {
    const xSpread = (i / 37 - 0.5) * 2;
    const centerBias = 1 - Math.abs(xSpread);
    const height = (0.35 + centerBias * 0.52 + rand() * 0.14) * size;
    const startX = size * 0.5 + xSpread * size * 0.24;
    const endX = size * 0.5 + xSpread * size * 0.42;

    const strokeGrad = ctx.createLinearGradient(startX, size, endX, size - height);
    strokeGrad.addColorStop(0, 'rgba(255,248,210,0.16)');
    strokeGrad.addColorStop(0.28, palette.flame);
    strokeGrad.addColorStop(0.85, palette.flame);
    strokeGrad.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.beginPath();
    ctx.moveTo(startX, size * 0.96);
    ctx.quadraticCurveTo(
      (startX + endX) * 0.5 + (rand() - 0.5) * 14,
      size - height * 0.55,
      endX,
      size - height
    );
    ctx.strokeStyle = strokeGrad;
    ctx.globalAlpha = 0.22 + centerBias * 0.34;
    ctx.lineWidth = 4 + rand() * 6;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();

  // Delicate cream/gold throat glow at base
  const throat = ctx.createRadialGradient(size * 0.5, size * 1.0, 4, size * 0.5, size * 0.98, size * 0.38);
  throat.addColorStop(0, palette.innerGlow);
  throat.addColorStop(0.45, 'rgba(255, 240, 175, 0.28)');
  throat.addColorStop(1, 'rgba(255, 240, 175, 0)');
  ctx.fillStyle = throat;
  ctx.fillRect(0, 0, size, size);

  return configureTexture(canvas, true, maxAnisotropy);
}

/**
 * Glossy botanical leaf texture with central midrib and herringbone veins.
 */
export function createLeafTexture(
  baseHex: string,
  highlightHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);

  const grad = ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(0.55, highlightHex);
  grad.addColorStop(1, baseHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle side shading for cupped depth
  const sideGrad = ctx.createLinearGradient(0, 0, size, 0);
  sideGrad.addColorStop(0, 'rgba(10, 22, 12, 0.22)');
  sideGrad.addColorStop(0.48, 'rgba(255,255,255,0.06)');
  sideGrad.addColorStop(0.52, 'rgba(255,255,255,0.06)');
  sideGrad.addColorStop(1, 'rgba(10, 22, 12, 0.22)');
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, size, size);

  // Central midrib
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size);
  ctx.lineTo(size * 0.5, 6);
  ctx.strokeStyle = 'rgba(205, 228, 172, 0.42)';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Diagonal lateral veins
  for (let i = 1; i <= 9; i++) {
    const y = size - i * (size * 0.095);
    const len = size * (0.42 - Math.abs(i - 4.5) * 0.045);
    ctx.strokeStyle = 'rgba(200, 224, 168, 0.22)';
    ctx.lineWidth = 1.4;

    ctx.beginPath();
    ctx.moveTo(size * 0.5, y);
    ctx.quadraticCurveTo(size * 0.5 - len * 0.45, y - 14, size * 0.5 - len, y - 34);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(size * 0.5, y);
    ctx.quadraticCurveTo(size * 0.5 + len * 0.45, y - 14, size * 0.5 + len, y - 34);
    ctx.stroke();
  }

  return configureTexture(canvas, true, maxAnisotropy);
}

/**
 * Artisanal fibrous kraft paper wrapping texture.
 */
export function createKraftPaperTexture(baseHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = seededRandom(501);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Warm mottling
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 40 + rand() * 110;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rand() > 0.5;
    g.addColorStop(0, dark ? 'rgba(65, 38, 18, 0.065)' : 'rgba(255, 240, 218, 0.075)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine organic paper pulp fibers
  for (let i = 0; i < 1400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 3 + rand() * 12;
    const ang = rand() * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.strokeStyle = rand() > 0.45 ? 'rgba(78, 48, 25, 0.14)' : 'rgba(255, 244, 224, 0.16)';
    ctx.lineWidth = 0.6 + rand() * 0.9;
    ctx.stroke();
  }

  // Subtle vertical crease folds
  for (let i = 0; i < 10; i++) {
    const x = rand() * size;
    const w = 14 + rand() * 28;
    const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, rand() > 0.5 ? 'rgba(68, 42, 22, 0.07)' : 'rgba(255, 244, 230, 0.07)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - w, 0, w * 2, size);
  }

  return configureTexture(canvas, true, maxAnisotropy, 1, 1);
}

/**
 * Delicate translucent blush tissue paper crinkle texture.
 */
export function createTissuePaperTexture(baseHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = seededRandom(811);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 32; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const ang = -0.35 + rand() * 0.7;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    const g = ctx.createLinearGradient(-16, 0, 16, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.22)');
    g.addColorStop(0.55, 'rgba(130, 82, 92, 0.09)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-16, -size, 32, size * 2);
    ctx.restore();
  }

  return configureTexture(canvas, true, maxAnisotropy);
}

/**
 * Subtle satin ribbon weave texture for crisp anisotropic-like highlights.
 */
export function createSatinRibbonTexture(
  baseHex: string,
  sheenHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle stitched golden-blush border selvedge
  ctx.fillStyle = 'rgba(255, 224, 212, 0.28)';
  ctx.fillRect(0, 6, size, 3);
  ctx.fillRect(0, size - 9, size, 3);

  // Crosswise silky luster stripe
  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, 'rgba(0,0,0,0.16)');
  g.addColorStop(0.28, sheenHex);
  g.addColorStop(0.5, 'rgba(255,255,255,0.12)');
  g.addColorStop(0.75, 'rgba(0,0,0,0.08)');
  g.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  ctx.globalAlpha = 1;

  // Fine satin warp lines
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < size; y += 3) {
    ctx.fillRect(0, y, size, 1);
  }

  return configureTexture(canvas, true, maxAnisotropy, 2, 1);
}

/**
 * Soft glowing golden sparkle sprite texture for ambient drifting motes.
 */
export function createSparkleSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const [canvas, ctx] = createCanvas(size, size);
  const c = size / 2;

  const g = ctx.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, 'rgba(255, 248, 225, 1)');
  g.addColorStop(0.25, 'rgba(255, 212, 158, 0.85)');
  g.addColorStop(0.55, 'rgba(235, 138, 165, 0.25)');
  g.addColorStop(1, 'rgba(235, 138, 165, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Soft radial contact shadow plane beneath the bouquet base.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const c = size / 2;

  const g = ctx.createRadialGradient(c, c, 8, c, c, c);
  g.addColorStop(0, 'rgba(8, 2, 5, 0.68)');
  g.addColorStop(0.42, 'rgba(12, 3, 7, 0.34)');
  g.addColorStop(0.75, 'rgba(12, 3, 7, 0.08)');
  g.addColorStop(1, 'rgba(12, 3, 7, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
