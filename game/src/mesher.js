// Turns the voxel grid into two BufferGeometries per 16x16 column: one lamplit city
// mesh and one unlit neon mesh. Only faces with air on the other side are emitted,
// and each corner is darkened by its neighbours (cheap ambient occlusion).
import * as THREE from 'three';
import { B, WORLD_W, WORLD_D, WORLD_H, CHUNK, blockInfo, isSolid } from './config.js';
import { ATLAS_COLS, ATLAS_ROWS } from './textures.js';

const UV_PAD_U = 0.03 / (ATLAS_COLS * 16);
const UV_PAD_V = 0.03 / (ATLAS_ROWS * 16);

// Face table: direction of the outward neighbour, four cube corners in CCW winding,
// plus the two tangent axes used for ambient occlusion.
const FACES = [
  { d: [1, 0, 0],  u: [0, 1, 0], v: [0, 0, 1], light: 0.80, verts: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { d: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], light: 0.74, verts: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { d: [0, 1, 0],  u: [0, 0, 1], v: [1, 0, 0], light: 1.00, verts: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { d: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], light: 0.46, verts: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { d: [0, 0, 1],  u: [1, 0, 0], v: [0, 1, 0], light: 0.70, verts: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { d: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0], light: 0.66, verts: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];

const AO_SHADE = [0.56, 0.70, 0.86, 1.0];

function tileUv(tile) {
  const col = tile % ATLAS_COLS;
  const row = Math.floor(tile / ATLAS_COLS);
  const u0 = col / ATLAS_COLS + UV_PAD_U;
  const u1 = (col + 1) / ATLAS_COLS - UV_PAD_U;
  // Canvas rows run top-down; Three.js UVs run bottom-up.
  const v0 = 1 - (row + 1) / ATLAS_ROWS + UV_PAD_V;
  const v1 = 1 - row / ATLAS_ROWS - UV_PAD_V;
  return { u0, u1, v0, v1 };
}

function cornerAo(world, x, y, z, face, vert) {
  const ox = x + face.d[0];
  const oy = y + face.d[1];
  const oz = z + face.d[2];
  let su = 0;
  let sv = 0;
  for (let i = 0; i < 3; i++) {
    su += vert[i] * face.u[i];
    sv += vert[i] * face.v[i];
  }
  su = su * 2 - 1;
  sv = sv * 2 - 1;
  const s1 = isSolid(world.get(ox + face.u[0] * su, oy + face.u[1] * su, oz + face.u[2] * su)) ? 1 : 0;
  const s2 = isSolid(world.get(ox + face.v[0] * sv, oy + face.v[1] * sv, oz + face.v[2] * sv)) ? 1 : 0;
  const sc = isSolid(world.get(
    ox + face.u[0] * su + face.v[0] * sv,
    oy + face.u[1] * su + face.v[1] * sv,
    oz + face.u[2] * su + face.v[2] * sv,
  )) ? 1 : 0;
  const ao = 3 - (s1 + s2 + (s1 && s2 ? 1 : 0));
  return AO_SHADE[ao];
}

class MeshBuilder {
  constructor(emissive) {
    this.emissive = emissive;
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.uv = [];
    this.index = [];
    this.count = 0;
  }

  quad(world, x, y, z, face, tile) {
    const { u0, u1, v0, v1 } = tileUv(tile);
    const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const base = this.count;
    for (let i = 0; i < 4; i++) {
      const v = face.verts[i];
      this.pos.push(x + v[0], y + v[1], z + v[2]);
      this.nor.push(face.d[0], face.d[1], face.d[2]);
      let shade = face.light * cornerAo(world, x, y, z, face, v);
      if (this.emissive) shade = 0.72 + shade * 0.28;
      this.col.push(shade, shade, shade);
      this.uv.push(uvs[i][0], uvs[i][1]);
    }
    this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    this.count += 4;
  }

  geometry() {
    if (this.count === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.index);
    geo.computeBoundingSphere();
    return geo;
  }
}

/** Build both meshes for one chunk column. Returns { solid, neon } or nulls. */
export function buildChunk(world, chunkX, chunkZ) {
  const solid = new MeshBuilder(false);
  const neon = new MeshBuilder(true);
  const x0 = chunkX * CHUNK;
  const z0 = chunkZ * CHUNK;
  for (let y = 0; y < WORLD_H; y++) {
    for (let z = z0; z < z0 + CHUNK; z++) {
      for (let x = x0; x < x0 + CHUNK; x++) {
        const id = world.get(x, y, z);
        if (id === B.AIR) continue;
        const info = blockInfo(id);
        if (!info) continue;
        const builder = info.emissive ? neon : solid;
        for (const face of FACES) {
          const nx = x + face.d[0];
          const ny = y + face.d[1];
          const nz = z + face.d[2];
          if (isSolid(world.get(nx, ny, nz))) continue;
          builder.quad(world, x, y, z, face, info.tile);
        }
      }
    }
  }
  return { solid: solid.geometry(), neon: neon.geometry() };
}

/** A chunk group's key in the renderer's map. */
export function chunkKey(cx, cz) {
  return `${cx},${cz}`;
}

export function chunkCountX() { return WORLD_W / CHUNK; }
export function chunkCountZ() { return WORLD_D / CHUNK; }
