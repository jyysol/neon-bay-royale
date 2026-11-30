// Neon Bay Royale's rules and match flow: exploration, mining and building, chest
// looting, the shrinking storm, the Wanted meter, rivals, guards, win/lose and restart.
import {
  B, BLOCK_INFO, HOTBAR, RULES, STORM, WORLD_H, blockInfo, isSolid,
} from './config.js';
import { World } from './world.js';
import { CityRenderer } from './renderer.js';
import { Player, raycastVoxel } from './player.js';
import { Hud } from './hud.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { RivalBot, GuardBot } from './bots.js';

const MINE_REACH = 5.8;
const LOOT_REACH = 3.3;

const BLOCK_PARTICLE_COLORS = {
  [B.BEDROCK]: 0x8a6bff,
  [B.ASPHALT]: 0x5b5e6d,
  [B.CONCRETE]: 0xc0c8da,
  [B.BRICK]: 0xd9797a,
  [B.SAND]: 0xffdca0,
  [B.WOOD]: 0xc08a53,
  [B.PALM]: 0xd0b080,
  [B.LEAF]: 0x69e0b0,
  [B.NEON_CYAN]: 0x4df6ff,
  [B.NEON_MAGENTA]: 0xff5ad8,
  [B.NEON_YELLOW]: 0xffe066,
  [B.GLASS]: 0x8fe8ff,
  [B.CHEST]: 0xffd24a,
  [B.LAMP]: 0xffe28a,
  [B.ROADLINE]: 0xffffff,
  [B.ROOF]: 0x9aa0b8,
  [B.METAL]: 0xc0c8da,
  [B.SIDEWALK]: 0xa8b0c0,
};

export class Game {
  constructor(canvas, seed = 7) {
    this.canvas = canvas;
    this.seed = seed;
    this.state = 'title';
    this.frozen = false;
    this.shotMode = false;
    this.time = 0;
    this.matchTime = 0;
    this.hasStarted = false;

    this.world = new World(seed);
    this.renderer = new CityRenderer(canvas, this.world);
    this.player = new Player(this.world);
    this.player.respawn(this.world.spawnPoint());
    this.hud = new Hud(this.world);
    this.audio = new SoundBank();
    this.input = new Input(canvas);

    this.stars = 0;
    this.rivalsStars = 0;
    this.score = 0;
    this.health = RULES.healthMax;
    this.wanted = 0;
    this.wantedFlash = 0;
    this.lastCrime = -99;
    this.decayTimer = 0;
    this.stormElapsed = 0;
    this.stormPhase = 0;
    this.stormRadius = STORM.radii[0];
    this.stormTimeLeft = STORM.phaseSeconds;
    this.stormPulseTimer = 0;
    this.outside = false;
    this.rivals = [];
    this.guards = [];
    this.lastGuardSpawn = -9;
    this.hotbar = HOTBAR.map((slot) => slot.start);
    this.selected = 0;
    this.targetHit = null;
    this.targetLabel = '';
    this.mining = { progress: 0, tick: 0, x: -1, y: -1, z: -1 };
    this.placeCooldown = 0;
    this.guardHitCooldown = 0;
    this.damageFlashCooldown = 0;
    this.spawnRivals();
    this.stormRadius = STORM.radii[0];
    this.renderer.setStorm(this.stormRadius, STORM.centerX, STORM.centerZ, 0);
    this.hud.showTitle(true);
    this.hud.setPlaying(false);
    this.hud.update(this.hudState());
    this.bindUI();
  }

  bindUI() {
    document.getElementById('playBtn').addEventListener('click', () => this.startMatch());
    document.getElementById('againBtn').addEventListener('click', () => this.startMatch());
    document.getElementById('resumeBtn').addEventListener('click', () => this.resume());
    this.canvas.addEventListener('click', () => {
      if (this.state === 'playing' && !this.input.locked && !this.frozen) this.input.requestLock();
    });
    this.input.onLockChange = (locked) => {
      if (!locked && this.state === 'playing' && !this.frozen && !this.shotMode) this.pause();
    };
  }

  // ---------------------------------------------------------------- match flow

  startMatch() {
    this.audio.ensure();
    this.audio.startAmbience();
    this.audio.setTension(0);
    if (this.hasStarted) this.regenerateCity();
    this.hasStarted = true;
    this.state = 'playing';
    this.frozen = false;
    this.matchTime = 0;
    this.stars = 0;
    this.rivalsStars = 0;
    this.score = 0;
    this.health = RULES.healthMax;
    this.wanted = 0;
    this.lastCrime = -99;
    this.decayTimer = 0;
    this.stormElapsed = 0;
    this.stormPhase = 0;
    this.stormRadius = STORM.radii[0];
    this.stormTimeLeft = STORM.phaseSeconds;
    this.stormPulseTimer = 0;
    this.outside = false;
    this.hotbar = HOTBAR.map((slot) => slot.start);
    this.selected = 0;
    this.mining = { progress: 0, tick: 0, x: -1, y: -1, z: -1 };
    this.targetHit = null;
    this.targetLabel = '';
    this.placeCooldown = 0;
    this.player.respawn(this.world.spawnPoint());
    this.clearBots();
    this.spawnRivals();
    this.renderer.setStorm(this.stormRadius, STORM.centerX, STORM.centerZ, this.time);
    this.renderer.setExposure(false);
    this.hud.hideEnd();
    this.hud.showPause(false);
    this.hud.showTitle(false);
    this.hud.setPlaying(true);
    this.hud.toast('LOOT 12 NEON STARS — STAY INSIDE THE RING');
    this.hud.feed('THE STORM COLLAPSES IN 45 SECONDS');
    this.input.requestLock();
    this.audio.ui();
    this.hud.update(this.hudState());
  }

  regenerateCity() {
    this.clearBots();
    this.world = new World(this.seed);
    this.renderer.resetWorld(this.world);
    this.player.world = this.world;
    this.hud.world = this.world;
    this.hud.buildMinimapBase();
  }

  spawnRivals() {
    for (let i = 0; i < RULES.rivalCount; i++) {
      this.rivals.push(new RivalBot(this.renderer.scene, this.world, i, (bot, chest) => this.onRivalClaim(bot, chest)));
    }
  }

  clearBots() {
    for (const bot of this.rivals) bot.dispose(this.renderer.scene);
    for (const guard of this.guards) guard.dispose(this.renderer.scene);
    this.rivals = [];
    this.guards = [];
  }

  pause() {
    if (this.state !== 'playing' || this.frozen) return;
    this.state = 'paused';
    this.input.exitLock();
    this.hud.showPause(true, { stars: this.stars, score: this.score });
    this.audio.setTension(0.2);
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.hud.showPause(false);
    this.input.requestLock();
    this.audio.ui();
  }

  togglePause() {
    if (this.state === 'paused') this.resume();
    else this.pause();
  }

  win() {
    if (this.state !== 'playing') return;
    this.state = 'won';
    this.score += 250;
    this.input.exitLock();
    this.audio.win();
    this.audio.setTension(0);
    this.hud.showEnd({
      win: true,
      title: 'Bay Champion',
      cause: 'Twelve stars. One skyline. Zero rivals faster than you.',
      stars: this.stars,
      score: this.score,
      time: this.matchTime,
    });
  }

  lose(cause) {
    if (this.state !== 'playing') return;
    this.state = 'lost';
    this.input.exitLock();
    this.audio.lose();
    this.audio.setTension(0);
    this.hud.showEnd({
      win: false,
      title: 'Game Over',
      cause,
      stars: this.stars,
      score: this.score,
      time: this.matchTime,
    });
  }

  // ---------------------------------------------------------------- per frame

  frame(dt, time) {
    this.time = time;

    if (this.input.wasPressed('KeyP')) this.togglePause();
    if (this.input.wasPressed('Escape') && this.state === 'playing') this.pause();
    else if (this.input.wasPressed('Escape') && this.state === 'paused') this.resume();
    if ((this.state === 'won' || this.state === 'lost') && this.input.wasPressed('KeyR')) {
      this.startMatch();
      return;
    }

    if (this.state === 'title') {
      this.updateOrbitCamera(time, 40, 19);
      this.renderer.setStorm(this.stormRadius, STORM.centerX, STORM.centerZ, time);
      this.renderer.render(dt, time);
      return;
    }

    if (this.state === 'paused') {
      this.renderer.render(dt, time);
      return;
    }

    if (this.state === 'won' || this.state === 'lost') {
      this.updateOrbitCamera(time, 46, 24);
      this.renderer.setStorm(this.stormRadius, STORM.centerX, STORM.centerZ, time);
      this.renderer.render(dt, time);
      return;
    }

    if (!this.frozen) this.updatePlaying(dt);
    this.updateCamera(dt);
    this.updateHud();
    this.updateStormVisual();
    this.renderer.render(dt, time);
  }

  updateOrbitCamera(time, radius, height) {
    const angle = time * 0.055;
    this.renderer.camera.position.set(
      32 + Math.cos(angle) * radius,
      height + Math.sin(time * 0.16) * 1.4,
      32 + Math.sin(angle) * radius,
    );
    this.renderer.camera.lookAt(31.5, 10.5, 31.5);
  }

  updatePlaying(dt) {
    this.matchTime += dt;

    // Mouse look.
    if (this.input.locked) {
      const mouse = this.input.consumeMouse();
      this.player.yaw -= mouse.dx * 0.00235;
      this.player.pitch = Math.max(-1.44, Math.min(1.44, this.player.pitch - mouse.dy * 0.00215));
    }

    // Hotbar selection.
    for (let i = 0; i < 6; i++) {
      if (this.input.wasPressed(`Digit${i + 1}`)) {
        this.selected = i;
        this.audio.ui();
      }
    }
    if (this.input.wheel !== 0) {
      this.selected = (this.selected + this.input.wheel + 6) % 6;
    }

    // Storm clock.
    this.stormElapsed += dt;
    const phase = Math.min(Math.floor(this.stormElapsed / STORM.phaseSeconds), STORM.radii.length - 1);
    if (phase !== this.stormPhase) {
      this.stormPhase = phase;
      this.audio.stormClose();
      this.hud.toast('THE STORM IS CLOSING');
      this.hud.feed(`STORM PHASE ${phase + 1} — THE SAFE ZONE IS SHRINKING`);
    }
    const targetRadius = STORM.radii[phase];
    this.stormRadius += (targetRadius - this.stormRadius) * Math.min(1, dt * 0.9);
    if (Math.abs(targetRadius - this.stormRadius) < 0.03) this.stormRadius = targetRadius;
    this.stormTimeLeft = STORM.phaseSeconds - (this.stormElapsed % STORM.phaseSeconds);
    const finalPhaseTime = STORM.phaseSeconds * (STORM.radii.length - 1);
    if (this.stormElapsed >= finalPhaseTime + 4) {
      this.stormRadius = 0;
      this.lose('THE STORM SWALLOWED THE BAY');
      return;
    }

    // Player movement and jump.
    const wasGrounded = this.player.grounded;
    const jump = this.input.wasPressed('Space');
    if (jump && wasGrounded) this.audio.jump();
    this.player.update(dt, {
      forward: this.input.forward,
      back: this.input.back,
      left: this.input.left,
      right: this.input.right,
      sprint: this.input.sprint,
      jump,
    });
    this.health = this.player.health;

    if (this.player.pos.y < -7) {
      this.lose('YOU FELL INTO THE NEON BAY');
      return;
    }

    this.updateTarget();
    this.updateMining(dt);
    this.updatePlacement(dt);
    if (this.input.wasPressed('KeyE')) this.tryLoot();
    this.updateWanted(dt);
    this.updateGuards(dt);
    this.updateRivals(dt);
    this.updateStormDamage(dt);

    if (this.state !== 'playing') return;
    if (this.health <= 0) {
      this.lose('CITY GUARDS TOOK YOU DOWN');
      return;
    }
    if (this.stars >= RULES.starsToWin) {
      this.win();
      return;
    }
    this.audio.setTension(this.outside ? 1 : Math.max(0, (this.stormElapsed % STORM.phaseSeconds) / STORM.phaseSeconds) * 0.35);
  }

  updateTarget() {
    const eye = this.player.eyePos();
    const dir = this.player.lookDir();
    const hit = raycastVoxel(this.world, eye, dir, MINE_REACH);
    this.targetHit = hit;
    this.renderer.setHighlight(hit);
    if (!hit) {
      this.targetLabel = '';
      const near = this.nearestChest(LOOT_REACH);
      if (near) this.targetLabel = 'PRESS E TO LOOT';
      return;
    }
    const id = this.world.get(hit.x, hit.y, hit.z);
    const info = blockInfo(id);
    if (id === B.CHEST) {
      this.targetLabel = 'LOOT CHEST — PRESS E';
    } else if (!info || info.hardness === Infinity) {
      this.targetLabel = info ? `${info.name.toUpperCase()} — UNBREAKABLE` : '';
    } else {
      this.targetLabel = `${info.name.toUpperCase()} — HOLD LMB`;
    }
  }

  updateMining(dt) {
    const hit = this.targetHit;
    if (!hit || !this.input.mouse.left) {
      this.mining.progress = 0;
      return;
    }
    const id = this.world.get(hit.x, hit.y, hit.z);
    const info = blockInfo(id);
    if (!info || id === B.CHEST || info.hardness === Infinity) {
      this.mining.progress = 0;
      if (id === B.CHEST && this.input.mouse.leftPressed) {
        this.hud.toast('PRESS E TO OPEN THE CHEST');
      }
      return;
    }
    if (this.mining.x !== hit.x || this.mining.y !== hit.y || this.mining.z !== hit.z) {
      this.mining = { progress: 0, tick: 0, x: hit.x, y: hit.y, z: hit.z };
    }
    this.mining.progress += dt / info.hardness;
    this.mining.tick -= dt;
    if (this.mining.tick <= 0) {
      this.mining.tick = 0.22;
      this.audio.mineTick();
      this.renderer.burst(hit.x, hit.y, hit.z, BLOCK_PARTICLE_COLORS[id] ?? 0xaabbcc, 2, 1.4);
    }
    if (this.mining.progress >= 1) {
      this.breakBlock(hit.x, hit.y, hit.z, id, info);
      this.mining.progress = 0;
      this.mining.x = -1;
      this.updateTarget();
    }
  }

  breakBlock(x, y, z, id, info) {
    this.world.set(x, y, z, B.AIR);
    this.renderer.blockChanged(x, z);
    this.renderer.burst(x, y, z, BLOCK_PARTICLE_COLORS[id] ?? 0xffffff, 12, 2.6);
    this.audio.breakBlock();
    this.addDrop(info.drop);
    this.score += 5;
    if (info.cityCrime > 0) this.commitCrime(1);
    this.hud.feed(`MINED ${info.name.toUpperCase()}`);
  }

  addDrop(block) {
    if (!block) return;
    let slot = this.hotbar.findIndex((_, i) => HOTBAR[i].block === block);
    if (slot === -1) {
      if (block === B.GLASS || block === B.ROOF || block === B.METAL) slot = 0;
      else if (block === B.LAMP) slot = 2;
      else if (block === B.ROADLINE) slot = 5;
      else return;
    }
    this.hotbar[slot] = Math.min(999, this.hotbar[slot] + 1);
  }

  updatePlacement(dt) {
    this.placeCooldown = Math.max(0, this.placeCooldown - dt);
    const wantsPlace = this.input.mouse.rightPressed || this.input.mouse.right;
    if (!wantsPlace || this.placeCooldown > 0) return;
    const hit = this.targetHit;
    if (!hit) return;
    const nx = hit.x + hit.nx;
    const ny = hit.y + hit.ny;
    const nz = hit.z + hit.nz;
    if (nx < 0 || nz < 0 || nx >= 64 || nz >= 64 || ny < 1 || ny >= WORLD_H) return;
    if (this.world.get(nx, ny, nz) !== B.AIR) return;
    if (this.overlapsPlayer(nx, ny, nz)) return;
    const slot = this.selected;
    if (this.hotbar[slot] <= 0) {
      this.hud.toast('OUT OF THAT BLOCK');
      return;
    }
    this.hotbar[slot] -= 1;
    this.world.set(nx, ny, nz, HOTBAR[slot].block);
    this.renderer.blockChanged(nx, nz);
    this.renderer.burst(nx, ny, nz, 0x9fffee, 5, 1.6);
    this.audio.place();
    this.placeCooldown = 0.16;
  }

  overlapsPlayer(x, y, z) {
    const p = this.player.pos;
    return x + 1 > p.x - 0.31 && x < p.x + 0.31
      && z + 1 > p.z - 0.31 && z < p.z + 0.31
      && y + 1 > p.y + 0.05 && y < p.y + 1.79;
  }

  nearestChest(reach) {
    let best = null;
    let bestDist = reach;
    for (const chest of this.world.chests) {
      if (chest.opened) continue;
      const d = Math.hypot(chest.x + 0.5 - this.player.pos.x, chest.z + 0.5 - this.player.pos.z);
      const dy = Math.abs(chest.y + 0.5 - (this.player.pos.y + 0.9));
      if (dy < 2.4 && d < bestDist) {
        bestDist = d;
        best = chest;
      }
    }
    return best;
  }

  tryLoot() {
    let chest = null;
    if (this.targetHit && this.world.get(this.targetHit.x, this.targetHit.y, this.targetHit.z) === B.CHEST) {
      chest = this.world.chestAt(this.targetHit.x, this.targetHit.y, this.targetHit.z);
    }
    if (!chest) chest = this.nearestChest(LOOT_REACH);
    if (!chest) {
      this.hud.toast('NO CHEST IN REACH');
      return;
    }
    const record = this.world.openChest(chest.x, chest.y, chest.z);
    if (!record) return;
    this.renderer.removeChestHalo(chest.x, chest.y, chest.z);
    this.renderer.burst(chest.x, chest.y, chest.z, 0xffd24a, 22, 4);
    this.stars += 1;
    this.score += RULES.stormStarScore;
    this.health = Math.min(RULES.healthMax, this.health + 18);
    this.player.health = this.health;
    this.commitCrime(1);
    // Loot also tops up two random building blocks.
    for (let i = 0; i < 2; i++) {
      const slot = Math.floor(Math.random() * this.hotbar.length);
      this.hotbar[slot] = Math.min(999, this.hotbar[slot] + 5 + Math.floor(Math.random() * 7));
    }
    this.audio.chest();
    setTimeout(() => this.audio.star(), 180);
    this.hud.feed('CHEST LOOTED — +1 NEON STAR, +18 HEALTH');
    this.hud.toast('+100 NEON STAR');
    this.score += RULES.lootScore;
    if (this.stars >= RULES.starsToWin) {
      this.win();
      return;
    }
    this.checkStarsLeft();
    this.updateTarget();
  }

  checkStarsLeft() {
    const remaining = this.world.remainingChests().length;
    if (this.stars + remaining < RULES.starsToWin) {
      this.lose('THE SCAVENGERS TOOK TOO MANY STARS');
    }
  }

  onRivalClaim(bot, chest) {
    this.renderer.removeChestHalo(chest.x, chest.y, chest.z);
    this.renderer.burst(chest.x, chest.y, chest.z, 0x8dffcf, 12, 2.8);
    this.rivalsStars += 1;
    this.hud.feed(`${bot.name} STOLE A NEON STAR`);
    this.checkStarsLeft();
  }

  commitCrime(amount) {
    const before = this.wanted;
    this.wanted = Math.min(RULES.wantedMax, this.wanted + amount);
    this.lastCrime = this.matchTime;
    this.decayTimer = 0;
    if (this.wanted > before) {
      this.audio.wanted();
      this.wantedFlash = 1;
      this.hud.toast(`WANTED ${this.wanted} — GUARDS ARE COMING`);
      this.hud.feed(`WANTED LEVEL ${this.wanted}`);
    }
  }

  updateWanted(dt) {
    this.wantedFlash = Math.max(0, this.wantedFlash - dt * 1.5);
    if (this.wanted <= 0) return;
    if (this.matchTime - this.lastCrime <= RULES.wantedDecayDelay) {
      this.decayTimer = 0;
      return;
    }
    this.decayTimer += dt;
    if (this.decayTimer >= RULES.wantedDecayStep) {
      this.decayTimer = 0;
      this.wanted -= 1;
      this.hud.feed('HEAT COOLING — THE GUARDS LOSE YOUR TRAIL');
      if (this.wanted === 0) this.hud.toast('WANTED CLEARED');
    }
  }

  updateGuards(dt) {
    const desired = this.wanted === 0 ? 0 : Math.min(this.wanted, RULES.wantedMax);
    if (this.guards.length < desired && this.matchTime - this.lastGuardSpawn > 1.4) {
      this.lastGuardSpawn = this.matchTime;
      const angle = Math.random() * Math.PI * 2;
      const dist = 14 + Math.random() * 8;
      const gx = this.player.pos.x + Math.cos(angle) * dist;
      const gz = this.player.pos.z + Math.sin(angle) * dist;
      this.guards.push(new GuardBot(this.renderer.scene, this.world, gx, gz, this.wanted));
      this.audio.guardAlert();
    }
    while (this.guards.length > desired) {
      const guard = this.guards.pop();
      guard.dispose(this.renderer.scene);
    }
    this.guardHitCooldown = Math.max(0, this.guardHitCooldown - dt);
    for (const guard of this.guards) {
      guard.update(dt, this.player, this.time, (attacker, damage) => {
        if (this.guardHitCooldown > 0) return;
        this.guardHitCooldown = 0.55;
        this.damagePlayer(damage, 'CITY GUARDS TOOK YOU DOWN');
      });
    }
  }

  updateRivals(dt) {
    for (const bot of this.rivals) {
      bot.update(dt, this.player, this.time);
    }
  }

  updateStormDamage(dt) {
    const dx = this.player.pos.x - STORM.centerX;
    const dz = this.player.pos.z - STORM.centerZ;
    this.outside = Math.hypot(dx, dz) > this.stormRadius && this.stormRadius > 0.4;
    this.renderer.setExposure(this.outside);
    if (!this.outside) {
      this.stormPulseTimer = 0;
      return;
    }
    this.health -= STORM.damagePerSecond * dt;
    this.player.health = this.health;
    this.stormPulseTimer -= dt;
    if (this.stormPulseTimer <= 0) {
      this.stormPulseTimer = 1.6;
      this.audio.stormPulse();
      this.hud.flashHurt();
    }
    if (this.health <= 0) {
      this.lose('THE STORM TOOK YOU');
    }
  }

  damagePlayer(amount, cause) {
    if (this.state !== 'playing') return;
    this.health -= amount;
    this.player.health = this.health;
    this.hud.flashHurt();
    this.audio.hurt();
    if (this.health <= 0) this.lose(cause);
  }

  // ---------------------------------------------------------------- presentation

  updateCamera(dt) {
    const eye = this.player.eyePos();
    const camera = this.renderer.camera;
    camera.position.set(eye.x, eye.y, eye.z);
    camera.rotation.set(this.player.pitch, this.player.yaw, 0, 'YXZ');
    const targetFov = this.player.sprinting ? 78 : 72;
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 8);
    camera.updateProjectionMatrix();
  }

  updateStormVisual() {
    this.renderer.setStorm(
      this.stormRadius,
      STORM.centerX,
      STORM.centerZ,
      this.time,
    );
  }

  hudState() {
    const dx = STORM.centerX - this.player.pos.x;
    const dz = STORM.centerZ - this.player.pos.z;
    const distance = Math.hypot(dx, dz);
    const forward = this.player.lookDir();
    const targetAngle = Math.atan2(dx, -dz);
    const facingAngle = Math.atan2(forward.x, -forward.z);
    let arrowAngle = targetAngle - facingAngle;
    if (arrowAngle > Math.PI) arrowAngle -= Math.PI * 2;
    if (arrowAngle < -Math.PI) arrowAngle += Math.PI * 2;
    return {
      health: this.health,
      stars: this.stars,
      rivalsStars: this.rivalsStars,
      score: this.score,
      wanted: this.wanted,
      stormTimeLeft: this.stormTimeLeft,
      arrowAngle,
      zoneDistance: Math.max(0, distance - this.stormRadius),
      outside: this.outside,
      time: this.time,
      hotbar: this.hotbar,
      selected: this.selected,
      mineProgress: this.mining.progress,
      targetName: this.targetLabel,
      botsRemaining: this.rivals.length,
      guards: this.guards.length,
      botDots: [
        ...this.rivals.map((bot) => ({ x: bot.pos.x, z: bot.pos.z, guard: false })),
        ...this.guards.map((guard) => ({ x: guard.pos.x, z: guard.pos.z, guard: true })),
      ],
      stormCenterX: STORM.centerX,
      stormCenterZ: STORM.centerZ,
      stormRadius: this.stormRadius,
      playerX: this.player.pos.x,
      playerZ: this.player.pos.z,
      playerYaw: this.player.yaw,
    };
  }

  updateHud() {
    this.hud.update(this.hudState());
  }

  // ---------------------------------------------------------------- test / shot hooks

  snapshot() {
    const state = this.hudState();
    return {
      state: this.state,
      health: Math.round(this.health * 10) / 10,
      stars: this.stars,
      rivalsStars: this.rivalsStars,
      score: Math.round(this.score),
      wanted: this.wanted,
      stormPhase: this.stormPhase,
      stormRadius: Math.round(this.stormRadius * 10) / 10,
      stormTimeLeft: Math.round(this.stormTimeLeft * 10) / 10,
      outside: this.outside,
      selected: this.selected,
      hotbar: [...this.hotbar],
      target: this.targetLabel,
      position: { x: this.player.pos.x, y: this.player.pos.y, z: this.player.pos.z },
      grounded: this.player.grounded,
      chestsLeft: this.world.remainingChests().length,
      rivals: this.rivals.length,
      guards: this.guards.length,
      hint: state.playerYaw,
    };
  }

  teleport(x, y, z, yaw = this.player.yaw, pitch = this.player.pitch) {
    this.player.pos.x = x;
    this.player.pos.y = y;
    this.player.pos.z = z;
    this.player.vel.x = 0;
    this.player.vel.y = 0;
    this.player.vel.z = 0;
    this.player.yaw = yaw;
    this.player.pitch = pitch;
    this.updateCamera(0.016);
  }

  freezeAt(x, y, z, yaw, pitch) {
    this.teleport(x, y, z, yaw, pitch);
    this.frozen = true;
  }

  setShotStats({ stars, score, wanted, health, stormElapsed }) {
    if (stars !== undefined) this.stars = stars;
    if (score !== undefined) this.score = score;
    if (wanted !== undefined) {
      this.wanted = wanted;
      const desired = wanted;
      while (this.guards.length < desired) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 7 + Math.random() * 6;
        this.guards.push(new GuardBot(
          this.renderer.scene, this.world,
          this.player.pos.x + Math.cos(angle) * dist,
          this.player.pos.z + Math.sin(angle) * dist,
          wanted,
        ));
      }
    }
    if (health !== undefined) {
      this.health = health;
      this.player.health = health;
    }
    if (stormElapsed !== undefined) {
      this.stormElapsed = stormElapsed;
      const phase = Math.min(Math.floor(stormElapsed / STORM.phaseSeconds), STORM.radii.length - 1);
      this.stormPhase = phase;
      this.stormRadius = STORM.radii[phase];
      this.stormTimeLeft = STORM.phaseSeconds - (stormElapsed % STORM.phaseSeconds);
    }
    this.hud.update(this.hudState());
  }

  updateOnlyVisuals(dt) {
    this.updateCamera(dt);
    this.updateHud();
    this.updateStormVisual();
  }
}
