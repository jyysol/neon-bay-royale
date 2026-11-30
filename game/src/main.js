// Boots Neon Bay Royale: owns the frame loop, keeps input edges per frame and stages
// the four screenshot scenes used by the hand-in (?shot=start|play|build|end&seed=N).
import { Game } from './game.js';
import { B, STORM } from './config.js';

const canvas = document.getElementById('scene');
const params = new URLSearchParams(window.location.search);
const parsedSeed = Number.parseInt(params.get('seed') ?? '7', 10);
const seed = Number.isFinite(parsedSeed) ? parsedSeed : 7;
const shot = params.get('shot');

const game = new Game(canvas, seed);
window.__game = game;
window.__snapshot = () => game.snapshot();
window.__shotReady = false;

/** Place a batch of blocks and rebuild each touched chunk once. */
function placeBlocks(cells) {
  const chunks = new Set();
  for (const [x, y, z, id] of cells) {
    game.world.set(x, y, z, id);
    chunks.add(`${Math.floor(x / 16)},${Math.floor(z / 16)}`);
  }
  for (const key of chunks) {
    const [cx, cz] = key.split(',').map(Number);
    game.renderer.rebuildChunk(cx, cz);
    game.renderer.rebuildChunk(cx - 1, cz);
    game.renderer.rebuildChunk(cx + 1, cz);
    game.renderer.rebuildChunk(cx, cz - 1);
    game.renderer.rebuildChunk(cx, cz + 1);
  }
}

/** A player-built neon arch over the avenue, for the build screenshot. */
function buildShowcaseArch() {
  const cells = [];
  for (const x of [29, 30, 33, 34]) {
    for (let y = 2; y <= 6; y++) cells.push([x, y, 37, B.NEON_CYAN]);
  }
  for (let x = 29; x <= 34; x++) {
    cells.push([x, 7, 37, B.NEON_MAGENTA]);
    if (x % 2 === 1) cells.push([x, 8, 37, B.NEON_YELLOW]);
  }
  for (const x of [31, 32]) cells.push([x, 2, 37, B.GLASS], [x, 3, 37, B.GLASS]);
  for (const x of [28, 35]) {
    for (let y = 2; y <= 4; y++) cells.push([x, y, 37, B.WOOD]);
  }
  placeBlocks(cells);
  game.hotbar = [17, 9, 3, 7, 11, 13];
  game.selected = 2;
}

function stagePlay() {
  game.startMatch();
  game.frozen = true;
  game.teleport(58.5, 2.02, 31.2, Math.PI / 2, -0.035);
  game.setShotStats({ stars: 5, score: 1480, wanted: 2, health: 58, stormElapsed: 183 });
  game.outside = true;
  game.renderer.setExposure(true);
  game.rivalsStars = 3;
  game.hud.el.toast.classList.remove('show');
  game.hud.el.toast.textContent = '';
  game.hud.feed('YOU ARE OUTSIDE THE SAFE ZONE');
  game.hud.feed('SCAVENGER 4 STOLE A NEON STAR');
  game.hud.feed('STORM PHASE 5 — THE SAFE ZONE IS SHRINKING');
  game.hud.update(game.hudState());
}

function stageBuild() {
  game.startMatch();
  game.frozen = true;
  buildShowcaseArch();
  game.teleport(31.5, 2.02, 51.5, 0, -0.015);
  game.setShotStats({ stars: 7, score: 2645, wanted: 0, health: 92, stormElapsed: 68 });
  game.rivalsStars = 2;
  // Clear the camera line so the build, not a scavenger's back, fills the frame.
  for (const bot of game.rivals) {
    if (bot.pos.z > 40 && bot.pos.z < 49 && Math.abs(bot.pos.x - 31.5) < 7) bot.group.visible = false;
  }
  game.hud.el.toast.classList.remove('show');
  game.hud.el.toast.textContent = '';
  game.hud.feed('BUILT NEON ARCH — 42 BLOCKS PLACED');
  game.hud.feed('LOOT CHEST — +1 NEON STAR, +18 HEALTH');
  game.hud.feed('HEAT COOLING — THE GUARDS LOSE YOUR TRAIL');
  game.hud.update(game.hudState());
}

function stageEnd() {
  game.startMatch();
  game.setShotStats({ stars: 12, score: 4780, wanted: 0, health: 74, stormElapsed: 212 });
  game.matchTime = 236.4;
  game.state = 'playing';
  game.win();
  // Hold a readable skyline behind the end card instead of the wide orbit.
  game.updateOrbitCamera = () => {
    game.renderer.camera.position.set(47, 12, 49);
    game.renderer.camera.lookAt(31.5, 11, 31.5);
  };
}

if (shot === 'play') stagePlay();
else if (shot === 'build') stageBuild();
else if (shot === 'end') stageEnd();
else if (shot === 'start' || shot === 'title') {
  game.updateOrbitCamera = () => {
    game.renderer.camera.position.set(18, 17, 56);
    game.renderer.camera.lookAt(32, 10.5, 31);
  };
}

if (shot) {
  let frames = 0;
  const markReady = () => {
    frames += 1;
    if (frames === 4) {
      window.__shotReady = true;
      document.body.dataset.shotReady = 'true';
    }
    requestAnimationFrame(markReady);
  };
  requestAnimationFrame(markReady);
}

let last = performance.now();
function animate(now) {
  const dt = Math.min(0.05, Math.max(0.0001, (now - last) / 1000));
  last = now;
  game.frame(dt, now / 1000);
  game.input.endFrame();
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

// Keep the storm centre honest if the camera is staged outside it (the HUD reads
// these constants directly), and expose the bounds for the debug snapshot.
window.__storm = { centerX: STORM.centerX, centerZ: STORM.centerZ };
