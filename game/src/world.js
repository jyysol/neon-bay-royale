// Neon Bay's procedural city. One seeded generation gives a walkable voxel district:
// a cross of avenues, neon-trimmed towers with hollow stairwells, rooftops, a park,
// a sand beach, wooden docks and 22 loot chests. Buildings are ordinary blocks that
// can be mined and rebuilt during a match.
import {
  B, WORLD_W, WORLD_H, WORLD_D, SURFACE_Y,
  makeRng, pick, blockInfo, isSolid,
} from './config.js';

const BASE_Y = SURFACE_Y; // first building layer above the sidewalk

export class World {
  constructor(seed = 7) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.data = new Uint8Array(WORLD_W * WORLD_H * WORLD_D);
    this.buildings = [];
    this.chests = [];
    this.lamps = [];
    this.rivalSpawns = [];
    this.generate();
  }

  idx(x, y, z) {
    return x + z * WORLD_W + y * WORLD_W * WORLD_D;
  }

  inside(x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 && x < WORLD_W && y < WORLD_H && z < WORLD_D;
  }

  get(x, y, z) {
    if (!this.inside(x, y, z)) return B.AIR;
    return this.data[this.idx(x, y, z)];
  }

  solid(x, y, z) {
    return isSolid(this.get(x, y, z));
  }

  set(x, y, z, id) {
    if (!this.inside(x, y, z)) return;
    this.data[this.idx(x, y, z)] = id;
  }

  fill(x1, y1, z1, x2, y2, z2, id) {
    for (let y = y1; y <= y2; y++)
      for (let z = z1; z <= z2; z++)
        for (let x = x1; x <= x2; x++) this.set(x, y, z, id);
  }

  isRoad(x, z) {
    const xMain = x >= 28 && x <= 35;
    const zMain = z >= 28 && z <= 35;
    const xSide = (x >= 12 && x <= 15) || (x >= 48 && x <= 51);
    const zSide = (z >= 12 && z <= 15) || (z >= 48 && z <= 51);
    return xMain || zMain || xSide || zSide;
  }

  isBeach(x) {
    return x >= 56;
  }

  generate() {
    this.buildGround();
    this.buildBuildings();
    this.buildPark();
    this.buildBeach();
    this.buildDocks();
    this.buildStreetLights();
    this.placeChests();
    this.pickRivalSpawns();
  }

  buildGround() {
    // Bedrock plinth under the whole district, then the pavement layer.
    for (let z = 0; z < WORLD_D; z++) {
      for (let x = 0; x < WORLD_W; x++) {
        this.set(x, 0, z, B.BEDROCK);
        let surface = B.SIDEWALK;
        if (this.isBeach(x)) surface = B.SAND;
        else if (this.isRoad(x, z)) surface = B.ASPHALT;
        this.set(x, 1, z, surface);
      }
    }

    // A bedrock seawall on the three inland borders; the east beach is open to the bay.
    for (let y = 1; y <= 3; y++) {
      for (let z = 0; z < WORLD_D; z++) {
        this.set(0, y, z, B.BEDROCK);
        this.set(1, y, z, B.BEDROCK);
      }
      for (let x = 0; x < WORLD_W; x++) {
        this.set(x, y, 0, B.BEDROCK);
        this.set(x, y, 1, B.BEDROCK);
        this.set(x, y, WORLD_D - 1, B.BEDROCK);
        this.set(x, y, WORLD_D - 2, B.BEDROCK);
      }
    }

    // Lane paint on the avenue centre-lines (emissive, so the streets read at night).
    for (let z = 2; z < WORLD_D - 2; z++) {
      if ((z >= 26 && z <= 37) || (z >= 10 && z <= 17) || (z >= 46 && z <= 53)) continue;
      if (z % 5 < 3) {
        this.set(31, 1, z, B.ROADLINE);
        this.set(32, 1, z, B.ROADLINE);
      }
    }
    for (let x = 2; x < WORLD_W - 2; x++) {
      if ((x >= 26 && x <= 37) || (x >= 10 && x <= 17) || (x >= 46 && x <= 53)) continue;
      if (x % 5 < 3) {
        this.set(x, 1, 31, B.ROADLINE);
        this.set(x, 1, 32, B.ROADLINE);
      }
    }
    // Side streets get a thin cyan centre line.
    for (let z = 2; z < WORLD_D - 2; z++) {
      if ((z >= 10 && z <= 17) || (z >= 26 && z <= 37) || (z >= 46 && z <= 53)) continue;
      this.set(13, 1, z, B.ROADLINE);
      this.set(14, 1, z, B.ROADLINE);
      this.set(49, 1, z, B.ROADLINE);
      this.set(50, 1, z, B.ROADLINE);
    }
    for (let x = 2; x < WORLD_W - 2; x++) {
      if ((x >= 10 && x <= 17) || (x >= 26 && x <= 37) || (x >= 46 && x <= 53)) continue;
      this.set(x, 1, 13, B.ROADLINE);
      this.set(x, 1, 14, B.ROADLINE);
      this.set(x, 1, 49, B.ROADLINE);
      this.set(x, 1, 50, B.ROADLINE);
    }

    // Crosswalks: cyan bars across the avenues at the edges of the main crossing.
    for (let z of [25, 38]) {
      for (let x = 28; x <= 35; x++) this.set(x, 1, z, B.NEON_CYAN);
    }
    for (let x of [26, 37]) {
      for (let z = 28; z <= 35; z++) this.set(x, 1, z, B.NEON_CYAN);
    }

    // A few sidewalk tiles get warm gold inlays for that boardwalk feel.
    for (let i = 0; i < 26; i++) {
      const x = 2 + Math.floor(this.rng() * 52);
      const z = 2 + Math.floor(this.rng() * 52);
      if (!this.isRoad(x, z) && !this.isBeach(x) && this.get(x, 1, z) === B.SIDEWALK) {
        this.set(x, 1, z, B.NEON_YELLOW);
      }
    }
  }

  buildBuildings() {
    const lots = [
      [3, 10, 3, 10], [17, 26, 3, 10], [37, 46, 3, 10],
      [3, 10, 17, 26], [37, 46, 17, 26],
      [3, 10, 37, 46], [17, 26, 37, 46],
      [37, 46, 37, 46], // park lot, skipped below
    ];
    // The park takes the south-east lot.
    const park = [37, 46, 37, 46];
    for (const lot of lots) {
      if (lot === park) continue;
      this.populateLot(lot);
    }
  }

  populateLot([x1, x2, z1, z2]) {
    let bx = x1;
    while (bx <= x2 - 4) {
      const w = 4 + Math.floor(this.rng() * 3);
      if (bx + w - 1 > x2) break;
      let bz = z1;
      while (bz <= z2 - 4) {
        const d = 4 + Math.floor(this.rng() * 3);
        if (bz + d - 1 > z2) break;
        if (this.rng() > 0.16) {
          const cx = bx + w / 2;
          const cz = bz + d / 2;
          const dist = Math.hypot(cx - 32, cz - 32);
          const h = Math.max(5, Math.min(22, Math.round(15 - dist * 0.24 + this.rng() * 5)));
          this.makeBuilding(bx, bz, w, d, h);
        }
        bz += d + 1 + Math.floor(this.rng() * 2);
      }
      bx += w + 1 + Math.floor(this.rng() * 2);
    }
  }

  makeBuilding(x1, z1, w, d, h) {
    const x2 = x1 + w - 1;
    const z2 = z1 + d - 1;
    const topRoof = BASE_Y + h - 1;      // the roof panel layer
    const walkY = BASE_Y + h;            // the roof walking level
    const wall = this.rng() < 0.5 ? B.BRICK : B.CONCRETE;
    const trim = pick(this.rng, [B.NEON_CYAN, B.NEON_MAGENTA, B.NEON_YELLOW]);

    // Base floor and four walls.
    this.fill(x1, BASE_Y, z1, x2, BASE_Y, z2, B.CONCRETE);
    for (let y = BASE_Y + 1; y <= topRoof; y++) {
      for (let x = x1; x <= x2; x++) {
        this.set(x, y, z1, wall);
        this.set(x, y, z2, wall);
      }
      for (let z = z1; z <= z2; z++) {
        this.set(x1, y, z, wall);
        this.set(x2, y, z, wall);
      }
    }
    // Hollow interior with a spiral of concrete steps up to a roof hatch.
    this.fill(x1 + 1, BASE_Y + 1, z1 + 1, x2 - 1, topRoof - 1, z2 - 1, B.AIR);
    this.carveInteriorStairs(x1, z1, x2, z2, topRoof, trim);
    // Roof deck and a glowing rim.
    this.fill(x1, topRoof, z1, x2, topRoof, z2, B.ROOF);
    for (let x = x1; x <= x2; x++) {
      this.set(x, topRoof, z1, trim);
      this.set(x, topRoof, z2, trim);
    }
    for (let z = z1; z <= z2; z++) {
      this.set(x1, topRoof, z, trim);
      this.set(x2, topRoof, z, trim);
    }

    // Neon corner pilasters and floor bands.
    for (let y = BASE_Y + 1; y <= topRoof; y++) {
      this.set(x1, y, z1, trim);
      this.set(x2, y, z1, trim);
      this.set(x1, y, z2, trim);
      this.set(x2, y, z2, trim);
      if ((y - BASE_Y) % 4 === 0) {
        const band = (y / 4) % 2 === 0 ? B.NEON_CYAN : B.NEON_MAGENTA;
        for (let x = x1; x <= x2; x++) {
          this.set(x, y, z1, band);
          this.set(x, y, z2, band);
        }
        for (let z = z1; z <= z2; z++) {
          this.set(x1, y, z, band);
          this.set(x2, y, z, band);
        }
      }
    }

    // Lit windows: glass panes set into the facade every other floor.
    for (let y = BASE_Y + 2; y < topRoof; y += 2) {
      for (let x = x1 + 1; x < x2; x++) {
        if ((x - x1) % 3 === 0) {
          this.set(x, y, z1, B.GLASS);
          this.set(x, y, z2, B.GLASS);
        }
      }
      for (let z = z1 + 1; z < z2; z++) {
        if ((z - z1) % 3 === 0) {
          this.set(x1, y, z, B.GLASS);
          this.set(x2, y, z, B.GLASS);
        }
      }
    }

    // Doorway facing the nearest avenue, with a neon frame.
    const doorOnX = Math.abs(x1 - 28) < Math.abs(z1 - 28);
    if (doorOnX) {
      const dz = Math.floor((z1 + z2) / 2);
      this.set(x1, BASE_Y + 1, dz, B.AIR);
      this.set(x1, BASE_Y + 1, dz + 1, B.AIR);
      this.set(x1, BASE_Y + 2, dz, B.AIR);
      this.set(x1, BASE_Y + 2, dz + 1, B.AIR);
      this.set(x1, BASE_Y + 3, dz - 1, trim);
    } else {
      const dx = Math.floor((x1 + x2) / 2);
      this.set(dx, BASE_Y + 1, z1, B.AIR);
      this.set(dx + 1, BASE_Y + 1, z1, B.AIR);
      this.set(dx, BASE_Y + 2, z1, B.AIR);
      this.set(dx + 1, BASE_Y + 2, z1, B.AIR);
      this.set(dx - 1, BASE_Y + 3, z1, trim);
    }

    // Interior ceiling lamps every third floor.
    for (let y = BASE_Y + 3; y < topRoof; y += 3) {
      this.set(Math.floor((x1 + x2) / 2), y, Math.floor((z1 + z2) / 2), B.LAMP);
    }

    // External fire-escape: a diagonal run of wood ledges that can be jumped.
    if (h >= 7 && d >= 5 && x1 >= 3) {
      for (let step = 1; step <= h; step++) {
        this.set(x1 - 1, BASE_Y + step, z1 + (step % d), B.WOOD);
      }
    }

    // Rooftop clutter: a metal unit and a rooftop lamp on some towers.
    if (this.rng() < 0.7) {
      this.set(x1 + 1, walkY, z2 - 1, B.METAL);
      this.set(x1 + 2, walkY, z2 - 1, B.CONCRETE);
    }
    if (this.rng() < 0.6) this.set(x2 - 1, walkY, z1 + 1, B.LAMP);

    this.buildings.push({ x1, x2, z1, z2, wall, trim, topRoof, walkY, h });
  }

  carveInteriorStairs(x1, z1, x2, z2, topRoof, trim) {
    const cells = [];
    for (let x = x1 + 1; x <= x2 - 1; x++) cells.push([x, z1 + 1]);
    for (let z = z1 + 2; z <= z2 - 1; z++) cells.push([x2 - 1, z]);
    for (let x = x2 - 2; x >= x1 + 1; x--) cells.push([x, z2 - 1]);
    for (let z = z2 - 2; z >= z1 + 2; z--) cells.push([x1 + 1, z]);
    if (cells.length < 6) return;
    let ring = 0;
    for (let y = BASE_Y + 1; y <= topRoof - 1; y += 1) {
      const [sx, sz] = cells[ring % cells.length];
      this.set(sx, y, sz, B.CONCRETE);
      if (this.rng() < 0.22) this.set(sx, y + 1, sz, trim);
      ring = (ring + 2) % cells.length;
    }
    // Open a hatch in the roof above the last landing.
    const [hx, hz] = cells[(ring + cells.length - 2) % cells.length];
    this.set(hx, topRoof, hz, B.AIR);
  }

  buildPark() {
    const x1 = 37, x2 = 46, z1 = 37, z2 = 46;
    // Pale paving with darker planting beds.
    this.fill(x1, 1, z1, x2, 1, z2, B.SIDEWALK);
    for (let x = 39; x <= 44; x++) this.set(x, 1, 41, B.SAND);
    for (let z = 39; z <= 44; z++) this.set(41, 1, z, B.SAND);
    // Hedge ring and benches (steel).
    for (let x = x1 + 1; x <= x2 - 1; x++) {
      if ((x - x1) % 3 === 0) continue;
      this.set(x, 2, z1 + 1, B.LEAF);
      this.set(x, 2, z2 - 1, B.LEAF);
    }
    for (let z = z1 + 2; z <= z2 - 2; z++) {
      if ((z - z1) % 3 === 0) continue;
      this.set(x1 + 1, 2, z, B.LEAF);
      this.set(x2 - 1, 2, z, B.LEAF);
    }
    this.set(39, 2, 43, B.METAL);
    this.set(40, 2, 43, B.METAL);
    this.set(43, 2, 40, B.METAL);
    this.set(44, 2, 40, B.METAL);
    // Trees: wood trunk, three-wide leaf crown.
    const trees = [[39, 39], [44, 39], [39, 45], [44, 45], [42, 42]];
    for (const [tx, tz] of trees) {
      const th = 4 + Math.floor(this.rng() * 3);
      for (let y = 0; y < th; y++) this.set(tx, 2 + y, tz, B.WOOD);
      const ty = 2 + th;
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++)
          for (let dy = 0; dy <= 1; dy++) {
            if (Math.abs(dx) + Math.abs(dz) + dy > 2) continue;
            this.set(tx + dx, ty + dy, tz + dz, B.LEAF);
          }
      this.set(tx, ty + 2, tz, B.LEAF);
    }
    // Park lamps.
    for (const [lx, lz] of [[38, 38], [45, 45], [38, 45], [45, 38]]) {
      this.set(lx, 2, lz, B.METAL);
      this.set(lx, 3, lz, B.METAL);
      this.set(lx, 4, lz, B.LAMP);
      this.lamps.push({ x: lx + 0.5, y: 4.6, z: lz + 0.5, color: 0xffd479 });
    }
  }

  buildBeach() {
    // Palm palms down the sand strip, plus a lifeguard post and scattered rocks.
    const palms = [[58, 8], [61, 16], [57, 27], [62, 34], [58, 44], [61, 52], [57, 58]];
    for (const [px, pz] of palms) {
      if (this.get(px, 2, pz) !== B.AIR) continue;
      const th = 4 + Math.floor(this.rng() * 3);
      for (let y = 0; y < th; y++) {
        this.set(px, 2 + y, pz, B.PALM);
        if (y === 1) this.set(px, 2 + y, pz + 1, B.PALM);
      }
      const ty = 2 + th;
      const fronds = [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, 1], [-1, 1], [1, -1]];
      for (const [dx, dz] of fronds) {
        this.set(px + dx, ty, pz + dz, B.LEAF);
        this.set(px + dx, ty + 1, pz + dz, B.LEAF);
        this.set(px + Math.sign(dx), ty + 2, pz + Math.sign(dz), B.LEAF);
      }
      this.set(px, ty + 1, pz, B.LEAF);
    }
    this.set(59, 2, 20, B.WOOD);
    this.set(59, 3, 20, B.WOOD);
    this.set(59, 4, 20, B.WOOD);
    this.set(59, 4, 21, B.LEAF);
  }

  buildDocks() {
    // Two wooden piers reaching toward the bay from the east beach.
    for (const zc of [21, 41]) {
      for (let x = 55; x <= 63; x++) {
        for (let z = zc - 2; z <= zc + 2; z++) {
          const edge = z === zc - 2 || z === zc + 2 || x === 63;
          this.set(x, 1, z, edge ? B.PALM : B.WOOD);
        }
      }
      for (const z of [zc - 2, zc + 2]) {
        for (const x of [56, 60, 63]) {
          this.set(x, 0, z, B.METAL);
        }
      }
      // A lamp at the end of each pier.
      this.set(63, 2, zc - 2, B.METAL);
      this.set(63, 3, zc - 2, B.METAL);
      this.set(63, 4, zc - 2, B.LAMP);
      this.lamps.push({ x: 63.5, y: 4.6, z: zc - 1.5, color: 0x66f0ff });
    }
  }

  buildStreetLights() {
    const spots = [];
    for (let z = 6; z < 60; z += 8) {
      spots.push([26, z], [37, z]);
    }
    for (let x = 6; x < 60; x += 8) {
      spots.push([x, 26], [x, 37]);
    }
    for (const [lx, lz] of spots) {
      if (this.isRoad(lx, lz) || this.get(lx, 2, lz) !== B.AIR) continue;
      if (this.get(lx, 1, lz) === B.AIR) continue;
      this.set(lx, 2, lz, B.METAL);
      this.set(lx, 3, lz, B.METAL);
      this.set(lx, 4, lz, B.LAMP);
      this.lamps.push({ x: lx + 0.5, y: 4.65, z: lz + 0.5, color: (lx + lz) % 16 === 0 ? 0xff5ad9 : 0x7fe9ff });
    }
  }

  placeChests() {
    const ground = [];
    // Sidewalk corners along the main avenue.
    for (const z of [18, 23, 40, 45]) {
      ground.push([26, z], [37, z]);
    }
    // Park and beach.
    ground.push([38, 42], [45, 42], [42, 38], [58, 12], [61, 30], [60, 56]);
    // Dock ends.
    ground.push([62, 21], [62, 41]);

    const spots = [];
    for (const [x, z] of ground) {
      if (this.get(x, 2, z) === B.AIR && isSolid(this.get(x, 1, z))) spots.push([x, 2, z]);
    }
    // Rooftops: the tallest buildings first, so chests are visible from the street.
    const roofs = this.buildings
      .filter((b) => b.walkY < WORLD_H - 2)
      .sort((a, b) => b.h - a.h)
      .map((b) => [Math.floor((b.x1 + b.x2) / 2), b.walkY, Math.floor((b.z1 + b.z2) / 2)]);
    for (const [x, y, z] of roofs) {
      if (this.get(x, y, z) === B.AIR) spots.push([x, y, z]);
      if (spots.length >= 22) break;
    }
    // Fill any shortfall with more street corners.
    for (let z = 6; z < 60 && spots.length < 22; z += 6) {
      for (const x of [26, 37, 5, 56]) {
        if (spots.length >= 22) break;
        if (this.get(x, 2, z) === B.AIR && isSolid(this.get(x, 1, z))) spots.push([x, 2, z]);
      }
    }

    const chosen = spots.slice(0, 22);
    for (const [x, y, z] of chosen) {
      this.set(x, y, z, B.CHEST);
      this.chests.push({ x, y, z, opened: false, claimedBy: null });
    }
  }

  pickRivalSpawns() {
    const candidates = [
      [31, 20], [31, 44], [20, 31], [44, 31],
      [31, 6], [31, 58], [6, 31], [58, 31],
      [23, 23], [41, 41], [23, 41], [41, 23],
    ];
    for (const [x, z] of candidates) {
      if (this.get(x, 2, z) === B.AIR && this.get(x, 1, z) !== B.AIR) {
        this.rivalSpawns.push({ x: x + 0.5, z: z + 0.5 });
      }
      if (this.rivalSpawns.length >= 8) break;
    }
  }

  spawnPoint() {
    return { x: 31.5, y: 2.02, z: 34.6, yaw: Math.PI };
  }

  /** Remove a chest block and mark its data record. Returns the chest record. */
  openChest(x, y, z) {
    const chest = this.chests.find((c) => c.x === x && c.y === y && c.z === z && !c.opened);
    if (!chest) return null;
    chest.opened = true;
    this.set(x, y, z, B.AIR);
    return chest;
  }

  chestAt(x, y, z) {
    return this.chests.find((c) => c.x === x && c.y === y && c.z === z && !c.opened) ?? null;
  }

  remainingChests() {
    return this.chests.filter((c) => !c.opened);
  }

  unopenedGroundChests() {
    return this.chests.filter((c) => !c.opened && c.y <= 4);
  }

  /** A block's display name, for the crosshair label. */
  nameAt(x, y, z) {
    const info = blockInfo(this.get(x, y, z));
    return info ? info.name : '';
  }
}
