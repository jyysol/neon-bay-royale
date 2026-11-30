// Voxel characters: eight rival scavengers racing the player for chests, plus the
// city guards that spawn as the Wanted meter rises. Meshes are simple boxes; AI is
// deliberately readable so the player can out-think it.
import * as THREE from 'three';
import { isSolid, B } from './config.js';

const BODY = new THREE.BoxGeometry(1, 1, 1);

function box(parent, color, w, h, d, x, y, z, emissive = false) {
  const mat = emissive
    ? new THREE.MeshBasicMaterial({ color, toneMapped: false })
    : new THREE.MeshLambertMaterial({ color });
  const mesh = new THREE.Mesh(BODY, mat);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function collides(world, x, y, z, height = 1.7, radius = 0.32) {
  const x0 = Math.floor(x - radius);
  const x1 = Math.floor(x + radius);
  const z0 = Math.floor(z - radius);
  const z1 = Math.floor(z + radius);
  const y0 = Math.floor(y + 0.05);
  const y1 = Math.floor(y + height);
  for (let by = y0; by <= y1; by++)
    for (let bz = z0; bz <= z1; bz++)
      for (let bx = x0; bx <= x1; bx++)
        if (isSolid(world.get(bx, by, bz))) return true;
  return false;
}

function findGround(world, x, z, radius = 8) {
  x = Math.max(3, Math.min(60, x));
  z = Math.max(3, Math.min(60, z));
  for (let r = 0; r < radius; r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const px = Math.round(x + dx);
        const pz = Math.round(z + dz);
        if (px < 3 || px > 60 || pz < 3 || pz > 60) continue;
        if (world.get(px, 2, pz) === B.AIR && world.get(px, 3, pz) === B.AIR && isSolid(world.get(px, 1, pz))) {
          return { x: px + 0.5, z: pz + 0.5 };
        }
      }
    }
  }
  return { x: 31.5, z: 31.5 };
}

class VoxelPerson {
  constructor(world, x, z, colors, scale = 1) {
    this.world = world;
    this.pos = { x, y: 2.0, z };
    this.vel = { x: 0, z: 0 };
    this.yaw = Math.random() * Math.PI * 2;
    this.walkPhase = 0;
    this.moveSpeed = 0;
    this.scale = scale;
    this.group = new THREE.Group();
    this.group.scale.setScalar(scale);
    this.buildBody(colors);
    this.group.position.set(this.pos.x, this.pos.y, this.pos.z);
  }

  buildBody(colors) {
    const g = this.group;
    this.legL = box(g, colors.dark, 0.19, 0.56, 0.24, -0.16, 0.3, 0);
    this.legR = box(g, colors.dark, 0.19, 0.56, 0.24, 0.16, 0.3, 0);
    box(g, colors.body, 0.6, 0.66, 0.36, 0, 1.01, 0);
    box(g, colors.trim, 0.64, 0.1, 0.4, 0, 1.26, 0, true);
    this.armL = box(g, colors.body, 0.16, 0.52, 0.22, -0.39, 1.02, 0);
    this.armR = box(g, colors.body, 0.16, 0.52, 0.22, 0.39, 1.02, 0);
    box(g, colors.skin, 0.36, 0.34, 0.34, 0, 1.55, 0);
    box(g, colors.visor, 0.3, 0.09, 0.05, 0, 1.59, 0.19, true);
    box(g, colors.trim, 0.08, 0.08, 0.08, 0, 1.79, 0, true);
  }

  tryMove(dx, dz) {
    let moved = false;
    if (dx !== 0) {
      this.pos.x += dx;
      if (collides(this.world, this.pos.x, this.pos.y, this.pos.z)) {
        this.pos.x -= dx;
      } else moved = true;
    }
    if (dz !== 0) {
      this.pos.z += dz;
      if (collides(this.world, this.pos.x, this.pos.y, this.pos.z)) {
        this.pos.z -= dz;
      } else moved = true;
    }
    return moved;
  }

  step(dt, dirX, dirZ, speed) {
    const len = Math.hypot(dirX, dirZ);
    if (len > 0.001) {
      dirX /= len;
      dirZ /= len;
      this.yaw = Math.atan2(dirX, dirZ);
      const dx = dirX * speed * dt;
      const dz = dirZ * speed * dt;
      const moved = this.tryMove(dx, dz);
      this.moveSpeed = moved ? speed : 0;
      if (!moved) {
        // Slide along a wall: try the two single axes separately.
        this.tryMove(dx, 0);
        this.tryMove(0, dz);
        this.moveSpeed = speed * 0.5;
      }
    } else {
      this.moveSpeed = 0;
    }
    this.walkPhase += dt * (4 + this.moveSpeed * 2.2);
    this.syncMesh();
  }

  syncMesh() {
    this.group.position.set(this.pos.x, this.pos.y + Math.abs(Math.sin(this.walkPhase)) * 0.025, this.pos.z);
    this.group.rotation.y = this.yaw;
    const swing = Math.sin(this.walkPhase) * Math.min(0.7, this.moveSpeed * 0.18);
    this.legL.rotation.x = swing;
    this.legR.rotation.x = -swing;
    this.armL.rotation.x = -swing * 0.7;
    this.armR.rotation.x = swing * 0.7;
  }

  distanceTo(x, z) {
    return Math.hypot(this.pos.x - x, this.pos.z - z);
  }

  dispose(scene) {
    scene.remove(this.group);
    this.group.traverse((child) => {
      if (child.isMesh) child.material.dispose();
    });
  }
}

const RIVAL_COLORS = [
  { body: '#2b3350', dark: '#181c2e', trim: '#57ffd0', skin: '#c69a7c', visor: '#8bfff0' },
  { body: '#3a2340', dark: '#221428', trim: '#ff6ad5', skin: '#a97b62', visor: '#ffb5ee' },
  { body: '#263b3a', dark: '#152323', trim: '#ffd94a', skin: '#d3a681', visor: '#ffe985' },
  { body: '#3a2b22', dark: '#211812', trim: '#62c6ff', skin: '#b98a68', visor: '#b8e9ff' },
  { body: '#2c2c44', dark: '#191929', trim: '#ff8c5a', skin: '#c39a7a', visor: '#ffc0a4' },
  { body: '#34243c', dark: '#1d1422', trim: '#9e7bff', skin: '#a97d60', visor: '#d7c5ff' },
  { body: '#233238', dark: '#142023', trim: '#7dff7a', skin: '#cfa27f', visor: '#c7ffc4' },
  { body: '#3b2f2a', dark: '#221b18', trim: '#ff5a7a', skin: '#bf9173', visor: '#ffb3c1' },
];

export class RivalBot extends VoxelPerson {
  constructor(scene, world, spawnIndex, onClaim) {
    const spawn = world.rivalSpawns[spawnIndex % world.rivalSpawns.length] ?? { x: 31.5, z: 31.5 };
    const start = findGround(world, spawn.x, spawn.z, 5);
    super(world, start.x, start.z, RIVAL_COLORS[spawnIndex % RIVAL_COLORS.length], 1);
    this.scene = scene;
    this.onClaim = onClaim;
    this.target = null;
    this.lootTimer = 0;
    this.retargetTimer = 0;
    this.wander = null;
    this.name = `SCAVENGER ${spawnIndex + 1}`;
    this.stuck = 0;
    scene.add(this.group);
  }

  chooseTarget() {
    const chests = this.world.unopenedGroundChests();
    if (chests.length === 0) {
      this.target = null;
      return;
    }
    let best = null;
    let bestScore = Infinity;
    for (const chest of chests) {
      const d = this.distanceTo(chest.x + 0.5, chest.z + 0.5);
      const score = d - Math.random() * 6;
      if (score < bestScore) {
        bestScore = score;
        best = chest;
      }
    }
    this.target = best;
    this.lootTimer = 0;
  }

  update(dt, player, time) {
    this.retargetTimer -= dt;
    if (!this.target || this.target.opened || this.retargetTimer <= 0) {
      this.chooseTarget();
      this.retargetTimer = 2.5 + Math.random() * 2;
    }

    // The player physically shoves rivals out of the way.
    const pd = this.distanceTo(player.pos.x, player.pos.z);
    if (pd < 0.8) {
      const awayX = (this.pos.x - player.pos.x) / (pd || 1);
      const awayZ = (this.pos.z - player.pos.z) / (pd || 1);
      this.tryMove(awayX * 1.8 * dt, awayZ * 1.8 * dt);
    }

    if (!this.target) {
      if (!this.wander || this.distanceTo(this.wander.x, this.wander.z) < 1.5) {
        const spot = findGround(this.world, 8 + Math.random() * 48, 8 + Math.random() * 48, 7);
        this.wander = spot;
      }
      this.step(dt, this.wander.x - this.pos.x, this.wander.z - this.pos.z, 1.25);
      return;
    }

    const tx = this.target.x + 0.5;
    const tz = this.target.z + 0.5;
    const dist = this.distanceTo(tx, tz);
    if (dist < 1.65) {
      this.lootTimer += dt;
      this.step(dt, 0, 0, 0);
      if (Math.random() < dt * 3) {
        this.group.rotation.y = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
      }
      if (this.lootTimer > 3.4) {
        const chest = this.world.chestAt(this.target.x, this.target.y, this.target.z);
        this.lootTimer = 0;
        if (chest) {
          this.world.openChest(chest.x, chest.y, chest.z);
          if (this.onClaim) this.onClaim(this, chest);
        }
        this.target = null;
        this.retargetTimer = 0;
      }
      return;
    }
    this.step(dt, tx - this.pos.x, tz - this.pos.z, 1.65);
  }
}

export class GuardBot extends VoxelPerson {
  constructor(scene, world, x, z, tier) {
    const start = findGround(world, x, z, 10);
    super(world, start.x, start.z, {
      body: '#1d1f2e', dark: '#10111c', trim: '#ff384f', skin: '#8e7880', visor: '#ff2233',
    }, 1.08 + tier * 0.03);
    this.scene = scene;
    this.tier = tier;
    this.attackCooldown = 0.6;
    this.speed = 3.25 + tier * 0.34;
    this.group.position.y = 2;
    scene.add(this.group);
  }

  update(dt, player, time, onHit) {
    if (!player.alive) return;
    const dx = player.pos.x - this.pos.x;
    const dz = player.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    this.attackCooldown -= dt;
    if (dist > 50) {
      this.step(dt, 0, 0, 0);
      return;
    }
    if (dist > 1.75) {
      // A little strafing so they do not stack into one conga line.
      const wobble = Math.sin(time * 1.7 + this.pos.x) * 0.35;
      this.step(dt, dx + wobble * Math.abs(dz), dz - wobble * Math.abs(dx), this.speed);
    } else {
      this.step(dt, 0, 0, 0);
      this.group.rotation.y = Math.atan2(dx, dz);
      if (this.attackCooldown <= 0) {
        this.attackCooldown = 1.15;
        this.armR.rotation.x = -1.4;
        if (onHit) onHit(this, 9 + this.tier);
      }
    }
  }
}
