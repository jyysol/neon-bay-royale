// Procedural block art and soft glow: a 4x5 atlas painted pixel by pixel at load time.
// No image files, no borrowed textures — every tile is drawn from the palette in config.js.
import * as THREE from 'three';
import { makeRng } from './config.js';

export const ATLAS_COLS = 4;
export const ATLAS_ROWS = 5;
const TILE = 16;

const PALETTE = {
  asphalt: '#25262f',
  asphaltDark: '#1b1c24',
  concrete: '#5c6070',
  concreteDark: '#474b59',
  brick: '#8e4a4d',
  mortar: '#b9a79a',
  sand: '#c8ad79',
  sandDark: '#a88e60',
  wood: '#7b5638',
  woodDark: '#5b3d26',
  palm: '#8a6d4b',
  palmDark: '#614a31',
  leaf: '#2f8f74',
  leafLight: '#47b996',
  stone: '#3a2d55',
  metal: '#626a80',
  roof: '#3a3d4d',
};

function tileCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * TILE;
  canvas.height = ATLAS_ROWS * TILE;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function px(ctx, x, y, color, ox, oy) {
  ctx.fillStyle = color;
  ctx.fillRect(ox + x, oy + y, 1, 1);
}

function fill(ctx, ox, oy, color) {
  ctx.fillStyle = color;
  ctx.fillRect(ox, oy, TILE, TILE);
}

function speckle(ctx, ox, oy, rng, colors, count) {
  for (let i = 0; i < count; i++) {
    px(ctx, Math.floor(rng() * TILE), Math.floor(rng() * TILE), colors[i % colors.length], ox, oy);
  }
}

/** Paint one 16x16 tile. `kind` matches the tile index in config.js. */
function paintTile(ctx, ox, oy, kind, rng) {
  switch (kind) {
    case 0: { // asphalt
      fill(ctx, ox, oy, PALETTE.asphalt);
      speckle(ctx, ox, oy, rng, ['#30313d', '#1c1d25', '#353748'], 74);
      for (let i = 0; i < 3; i++) {
        const y = 3 + Math.floor(rng() * 10);
        px(ctx, Math.floor(rng() * 12), y, PALETTE.asphaltDark, ox, oy);
        px(ctx, Math.floor(rng() * 12), y + 1, PALETTE.asphaltDark, ox, oy);
      }
      break;
    }
    case 1: { // concrete
      fill(ctx, ox, oy, PALETTE.concrete);
      speckle(ctx, ox, oy, rng, ['#6a6f80', '#525665', '#777c8d'], 80);
      ctx.fillStyle = PALETTE.concreteDark;
      ctx.fillRect(ox, oy + 7, TILE, 1);
      ctx.fillRect(ox + 7, oy, 1, TILE);
      break;
    }
    case 2: { // brick
      fill(ctx, ox, oy, PALETTE.mortar);
      for (let row = 0; row < 8; row++) {
        const y = row * 2;
        for (let col = 0; col < 4; col++) {
          const x = col * 4 + (row % 2 === 0 ? 0 : 2) - 2;
          ctx.fillStyle = rng() < 0.25 ? '#9c5658' : PALETTE.brick;
          ctx.fillRect(ox + ((x + 16) % 16), oy + y, 3, 2);
        }
      }
      break;
    }
    case 3: { // sand
      fill(ctx, ox, oy, PALETTE.sand);
      speckle(ctx, ox, oy, rng, [PALETTE.sandDark, '#e0ca98', '#b79b6c'], 90);
      break;
    }
    case 4: { // wood
      fill(ctx, ox, oy, PALETTE.wood);
      for (let y = 0; y < TILE; y += 4) {
        ctx.fillStyle = PALETTE.woodDark;
        ctx.fillRect(ox, oy + y, TILE, 1);
        ctx.fillStyle = '#8d6542';
        ctx.fillRect(ox, oy + y + 1, TILE, 1);
      }
      for (let i = 0; i < 20; i++) px(ctx, Math.floor(rng() * TILE), Math.floor(rng() * TILE), '#6a4a2e', ox, oy);
      break;
    }
    case 5: { // palm wood
      fill(ctx, ox, oy, PALETTE.palm);
      for (let y = 0; y < TILE; y += 3) {
        ctx.fillStyle = PALETTE.palmDark;
        ctx.fillRect(ox, oy + y, TILE, 1);
        ctx.fillStyle = '#a0825c';
        ctx.fillRect(ox, oy + y + 1, TILE, 1);
      }
      break;
    }
    case 6: { // leaf
      fill(ctx, ox, oy, '#1e5e50');
      for (let i = 0; i < 46; i++) {
        const x = Math.floor(rng() * TILE);
        const y = Math.floor(rng() * TILE);
        ctx.fillStyle = rng() < 0.5 ? PALETTE.leaf : PALETTE.leafLight;
        ctx.fillRect(ox + x, oy + y, 2, 2);
      }
      break;
    }
    case 7: { // neon cyan
      fill(ctx, ox, oy, '#18c9e6');
      for (let i = 0; i < TILE; i += 4) {
        px(ctx, i, i, '#b8fdff', ox, oy);
        px(ctx, i + 1, i + 1, '#e6ffff', ox, oy);
      }
      for (let i = 0; i < 22; i++) px(ctx, Math.floor(rng() * TILE), Math.floor(rng() * TILE), '#7df8ff', ox, oy);
      break;
    }
    case 8: { // neon magenta
      fill(ctx, ox, oy, '#dd2fae');
      for (let i = 0; i < TILE; i += 4) {
        px(ctx, i, TILE - 1 - i, '#ffd3f4', ox, oy);
        px(ctx, i + 1, TILE - 2 - i, '#ff9fe6', ox, oy);
      }
      for (let i = 0; i < 22; i++) px(ctx, Math.floor(rng() * TILE), Math.floor(rng() * TILE), '#ff7ad8', ox, oy);
      break;
    }
    case 9: { // neon gold
      fill(ctx, ox, oy, '#e2b52f');
      for (let i = 0; i < TILE; i += 3) {
        px(ctx, i, (i * 5) % TILE, '#fff4bb', ox, oy);
      }
      for (let i = 0; i < 20; i++) px(ctx, Math.floor(rng() * TILE), Math.floor(rng() * TILE), '#ffe168', ox, oy);
      break;
    }
    case 10: { // night glass
      fill(ctx, ox, oy, '#101c33');
      ctx.fillStyle = '#1d3355';
      ctx.fillRect(ox + 1, oy + 1, 6, 14);
      ctx.fillStyle = '#89f4ff';
      ctx.fillRect(ox + 2, oy + 3, 1, 9);
      ctx.fillStyle = '#29527b';
      ctx.fillRect(ox + 9, oy + 1, 5, 5);
      speckle(ctx, ox, oy, rng, ['#2b4a72', '#16253f'], 18);
      break;
    }
    case 11: { // bedrock
      fill(ctx, ox, oy, '#171226');
      speckle(ctx, ox, oy, rng, ['#2a2044', '#0d0a17', '#3a2d55', '#4a3470'], 110);
      break;
    }
    case 12: { // loot chest face
      fill(ctx, ox, oy, '#221a2d');
      ctx.fillStyle = '#3b2b47';
      ctx.fillRect(ox + 1, oy + 1, 14, 14);
      ctx.fillStyle = '#f2c14e';
      ctx.fillRect(ox + 1, oy + 6, 14, 2);
      ctx.fillRect(ox + 7, oy + 2, 2, 12);
      ctx.fillStyle = '#fff0a8';
      ctx.fillRect(ox + 7, oy + 7, 2, 3);
      ctx.fillStyle = '#7a5a1c';
      ctx.fillRect(ox + 7, oy + 10, 2, 2);
      break;
    }
    case 13: { // road mark
      fill(ctx, ox, oy, PALETTE.asphalt);
      ctx.fillStyle = '#e8f7ff';
      ctx.fillRect(ox + 3, oy, 3, 16);
      speckle(ctx, ox, oy, rng, ['#30313d', '#1c1d25'], 30);
      break;
    }
    case 14: { // roof
      fill(ctx, ox, oy, PALETTE.roof);
      speckle(ctx, ox, oy, rng, ['#454858', '#2e303e', '#505467'], 60);
      break;
    }
    case 15: { // street lamp
      fill(ctx, ox, oy, '#ffe9a8');
      ctx.fillStyle = '#fff9d8';
      ctx.fillRect(ox + 3, oy + 3, 10, 10);
      ctx.fillStyle = '#ffcf4a';
      ctx.fillRect(ox + 5, oy + 5, 6, 6);
      break;
    }
    case 16: { // steel
      fill(ctx, ox, oy, PALETTE.metal);
      speckle(ctx, ox, oy, rng, ['#747d95', '#4c5367', '#8b94aa'], 50);
      ctx.fillStyle = '#43495b';
      ctx.fillRect(ox, oy + 5, 16, 1);
      ctx.fillRect(ox, oy + 11, 16, 1);
      ctx.fillStyle = '#c9d4e8';
      ctx.fillRect(ox + 2, oy + 2, 1, 1);
      ctx.fillRect(ox + 12, oy + 13, 1, 1);
      break;
    }
    case 17: { // sidewalk
      fill(ctx, ox, oy, '#7c8090');
      speckle(ctx, ox, oy, rng, ['#898e9e', '#6b6f7f', '#979cab'], 70);
      ctx.fillStyle = '#5d6170';
      ctx.fillRect(ox, oy, 16, 1);
      ctx.fillRect(ox, oy, 1, 16);
      ctx.fillRect(ox + 8, oy, 1, 16);
      break;
    }
    default:
      fill(ctx, ox, oy, '#ff00ff');
  }
}

export function createAtlasTexture() {
  const { canvas, ctx } = tileCanvas();
  const rng = makeRng(0x9e0b4a);
  for (let tile = 0; tile < ATLAS_COLS * ATLAS_ROWS; tile++) {
    const col = tile % ATLAS_COLS;
    const row = Math.floor(tile / ATLAS_COLS);
    paintTile(ctx, col * TILE, row * TILE, tile, rng);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Soft round haze used for neon bloom, street lamps and chest halos. */
export function createGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.45)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.10)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
