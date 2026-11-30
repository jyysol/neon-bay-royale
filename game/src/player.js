// First-person player: momentum movement, AABB-vs-voxel collision, sprint, jump,
// head bob and a DDA voxel ray for mining, placing and looting.
import { isSolid } from './config.js';

const HALF = 0.3;
const HEIGHT = 1.78;
const EYE = 1.63;

export class Player {
  constructor(world) {
    this.world = world;
    this.pos = { x: 31.5, y: 2.02, z: 34.6 };
    this.vel = { x: 0, y: 0, z: 0 };
    this.yaw = Math.PI;
    this.pitch = -0.04;
    this.grounded = false;
    this.bob = 0;
    this.landKick = 0;
    this.sprinting = false;
    this.walkDistance = 0;
    this.health = 100;
    this.alive = true;
  }

  respawn(spawn) {
    this.pos.x = spawn.x;
    this.pos.y = spawn.y;
    this.pos.z = spawn.z;
    this.yaw = spawn.yaw;
    this.pitch = -0.04;
    this.vel.x = 0;
    this.vel.y = 0;
    this.vel.z = 0;
    this.health = 100;
    this.alive = true;
    this.grounded = false;
  }

  eyePos() {
    return {
      x: this.pos.x,
      y: this.pos.y + EYE + Math.sin(this.bob) * 0.045 - this.landKick * 0.16,
      z: this.pos.z,
    };
  }

  lookDir() {
    const cp = Math.cos(this.pitch);
    return {
      x: -Math.sin(this.yaw) * cp,
      y: Math.sin(this.pitch),
      z: -Math.cos(this.yaw) * cp,
    };
  }

  collidesAt(x, y, z) {
    const x0 = Math.floor(x - HALF);
    const x1 = Math.floor(x + HALF);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + HEIGHT - 0.02);
    const z0 = Math.floor(z - HALF);
    const z1 = Math.floor(z + HALF);
    for (let by = y0; by <= y1; by++) {
      for (let bz = z0; bz <= z1; bz++) {
        for (let bx = x0; bx <= x1; bx++) {
          if (isSolid(this.world.get(bx, by, bz))) return true;
        }
      }
    }
    return false;
  }

  moveAxis(axis, amount) {
    if (amount === 0) return false;
    const before = this.pos[axis];
    this.pos[axis] += amount;
    if (this.collidesAt(this.pos.x, this.pos.y, this.pos.z)) {
      this.pos[axis] = before;
      this.vel[axis] = 0;
      return true;
    }
    return false;
  }

  update(dt, input, allowMove = true) {
    const forward = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
    const strafe = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    this.sprinting = !!input.sprint && forward > 0;
    const speed = this.sprinting ? 7.6 : 4.65;

    let wishX = 0;
    let wishZ = 0;
    if (allowMove && (forward !== 0 || strafe !== 0)) {
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      wishX = (-sin * forward + cos * strafe);
      wishZ = (-cos * forward - sin * strafe);
      const len = Math.hypot(wishX, wishZ) || 1;
      wishX = (wishX / len) * speed;
      wishZ = (wishZ / len) * speed;
    }

    const accel = this.grounded ? 16 : 5.5;
    const blend = 1 - Math.exp(-accel * dt);
    this.vel.x += (wishX - this.vel.x) * blend;
    this.vel.z += (wishZ - this.vel.z) * blend;
    if (wishX === 0 && wishZ === 0 && this.grounded) {
      const drag = Math.exp(-9 * dt);
      this.vel.x *= drag;
      this.vel.z *= drag;
    }

    if (allowMove && input.jump && this.grounded) {
      this.vel.y = 8.1;
      this.grounded = false;
    }
    this.vel.y -= 22 * dt;
    if (this.vel.y < -34) this.vel.y = -34;

    const steps = Math.max(1, Math.ceil((Math.abs(this.vel.y) + Math.hypot(this.vel.x, this.vel.z) * 4) * dt / 0.22));
    const sdt = dt / steps;
    this.grounded = false;
    let landSpeed = 0;
    for (let i = 0; i < steps; i++) {
      const hitY = this.moveAxis('y', this.vel.y * sdt);
      if (hitY && this.vel.y < 0) {
        this.grounded = true;
        landSpeed = Math.max(landSpeed, -this.vel.y);
      }
      this.moveAxis('x', this.vel.x * sdt);
      this.moveAxis('z', this.vel.z * sdt);
    }

    if (this.grounded) {
      const horizontal = Math.hypot(this.vel.x, this.vel.z);
      this.walkDistance += horizontal * dt;
      this.bob += dt * (6 + horizontal * 1.25);
      if (landSpeed > 5) this.landKick = Math.min(1, (landSpeed - 5) / 14);
    }
    this.landKick = Math.max(0, this.landKick - dt * 3.2);
    this.bob *= this.grounded ? 1 : 0.92;
  }
}

/** Amanatides & Woo voxel traversal. Returns the hit block and the empty cell before it. */
export function raycastVoxel(world, origin, dir, maxDistance = 6) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);
  const stepX = dir.x >= 0 ? 1 : -1;
  const stepY = dir.y >= 0 ? 1 : -1;
  const stepZ = dir.z >= 0 ? 1 : -1;
  const invX = dir.x !== 0 ? 1 / Math.abs(dir.x) : Infinity;
  const invY = dir.y !== 0 ? 1 / Math.abs(dir.y) : Infinity;
  const invZ = dir.z !== 0 ? 1 / Math.abs(dir.z) : Infinity;
  let tMaxX = dir.x !== 0 ? ((stepX > 0 ? x + 1 - origin.x : origin.x - x) * invX) : Infinity;
  let tMaxY = dir.y !== 0 ? ((stepY > 0 ? y + 1 - origin.y : origin.y - y) * invY) : Infinity;
  let tMaxZ = dir.z !== 0 ? ((stepZ > 0 ? z + 1 - origin.z : origin.z - z) * invZ) : Infinity;
  let faceX = 0;
  let faceY = 0;
  let faceZ = 0;
  let t = 0;
  for (let i = 0; i < 512; i++) {
    if (t > maxDistance) break;
    if (isSolid(world.get(x, y, z))) {
      return { x, y, z, nx: faceX, ny: faceY, nz: faceZ, dist: t };
    }
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX;
      t = tMaxX;
      tMaxX += invX;
      faceX = -stepX;
      faceY = 0;
      faceZ = 0;
    } else if (tMaxY < tMaxZ) {
      y += stepY;
      t = tMaxY;
      tMaxY += invY;
      faceX = 0;
      faceY = -stepY;
      faceZ = 0;
    } else {
      z += stepZ;
      t = tMaxZ;
      tMaxZ += invZ;
      faceX = 0;
      faceY = 0;
      faceZ = -stepZ;
    }
  }
  return null;
}
