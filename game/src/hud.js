// DOM HUD: hearts, stars, score, wanted heat, storm clock and compass, minimap,
// six-slot hotbar, loot feed, toasts and the title / pause / end overlays.
import { B, HOTBAR, RULES, WORLD_W, WORLD_D, formatClock } from './config.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor(world) {
    this.world = world;
    this.el = {
      hud: $('hud'), hearts: $('hearts'), starCount: $('starCount'), rivalsStars: $('rivalsStars'),
      score: $('score'), wantedStars: $('wantedStars'), stormClock: $('stormClock'),
      zoneArrow: $('zoneArrow'), zoneDistance: $('zoneDistance'), stormWarn: $('stormWarn'),
      minimap: $('minimap'), rivalsLine: $('rivalsLine'), mineFill: $('mineFill'),
      targetName: $('targetName'), hotbar: $('hotbar'), feed: $('feed'), toast: $('toast'),
      vignette: $('vignette'), hurtFlash: $('hurtFlash'), title: $('title'), pause: $('pause'),
      over: $('over'), overTitle: $('overTitle'), overCause: $('overCause'), overStars: $('overStars'),
      overScore: $('overScore'), overTime: $('overTime'), pauseStars: $('pauseStars'),
      pauseScore: $('pauseScore'),
    };
    this.slots = [];
    this.heartEls = [];
    this.wantedEls = [];
    this.toastTimer = null;
    this.lastFeed = [];
    this.buildHearts();
    this.buildWanted();
    this.buildHotbar();
    this.buildMinimapBase();
    this.minimapCtx = this.el.minimap.getContext('2d');
  }

  buildHearts() {
    for (let i = 0; i < 10; i++) {
      const heart = document.createElement('span');
      heart.className = 'heart';
      this.el.hearts.appendChild(heart);
      this.heartEls.push(heart);
    }
  }

  buildWanted() {
    for (let i = 0; i < RULES.wantedMax; i++) {
      const star = document.createElement('span');
      star.className = 'wstar';
      star.textContent = '★';
      this.el.wantedStars.appendChild(star);
      this.wantedEls.push(star);
    }
  }

  buildHotbar() {
    HOTBAR.forEach((item, index) => {
      const slot = document.createElement('div');
      slot.className = 'slot';
      slot.innerHTML = `
        <span class="key">${index + 1}</span>
        <span class="swatch" style="background:${item.color}"></span>
        <span class="nm">${item.label}</span>
        <span class="ct">0</span>`;
      this.el.hotbar.appendChild(slot);
      this.slots.push({ el: slot, count: slot.querySelector('.ct') });
    });
  }

  buildMinimapBase() {
    const c = document.createElement('canvas');
    c.width = 152;
    c.height = 152;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#060512';
    ctx.fillRect(0, 0, 152, 152);
    const scale = 148 / WORLD_W;
    const X = (x) => 2 + x * scale;
    const Z = (z) => 2 + z * scale;

    // Beach, then pavement, then roads.
    ctx.fillStyle = '#3b3524';
    ctx.fillRect(X(56), Z(0), X(64) - X(56), Z(64) - Z(0));
    ctx.fillStyle = '#1c2030';
    ctx.fillRect(X(2), Z(2), X(64) - X(2), Z(62) - Z(2));
    ctx.fillStyle = '#2a2e3c';
    const roads = [[28, 35, 0, 64], [12, 15, 0, 64], [48, 51, 0, 64]];
    for (const [x1, x2, z1, z2] of roads) ctx.fillRect(X(x1), Z(z1), X(x2 + 1) - X(x1), Z(z2 + 1) - Z(z1));
    for (const [z1, z2] of [[28, 35], [12, 15], [48, 51]]) {
      ctx.fillRect(X(0), Z(z1), X(64) - X(0), Z(z2 + 1) - Z(z1));
    }
    // Buildings with a faint neon top edge.
    for (const b of this.world.buildings) {
      ctx.fillStyle = '#353a52';
      ctx.fillRect(X(b.x1), Z(b.z1), X(b.x2 + 1) - X(b.x1), Z(b.z2 + 1) - Z(b.z1));
      ctx.fillStyle = b.trim === B.NEON_CYAN ? '#2bd9e8' : b.trim === B.NEON_YELLOW ? '#e8c94b' : '#e04bbd';
      ctx.globalAlpha = 0.55;
      ctx.fillRect(X(b.x1), Z(b.z1), X(b.x2 + 1) - X(b.x1), 1);
      ctx.globalAlpha = 1;
    }
    // Park green.
    ctx.fillStyle = '#1e3b34';
    ctx.fillRect(X(37), Z(37), X(47) - X(37), Z(47) - Z(37));
    this.minimapBase = c;
    this.scale = scale;
  }

  drawMinimap(state) {
    const ctx = this.minimapCtx;
    ctx.clearRect(0, 0, 152, 152);
    ctx.drawImage(this.minimapBase, 0, 0);
    const scale = this.scale;
    const X = (x) => 2 + x * scale;
    const Z = (z) => 2 + z * scale;
    const cx = X(state.stormCenterX);
    const cz = Z(state.stormCenterZ);
    const r = state.stormRadius * scale;

    // Shade everything outside the safe circle (even-odd path).
    ctx.beginPath();
    ctx.rect(0, 0, 152, 152);
    ctx.arc(cx, cz, Math.max(0.01, r), 0, Math.PI * 2, true);
    ctx.fillStyle = 'rgba(126, 38, 214, 0.34)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cz, Math.max(0.01, r), 0, Math.PI * 2);
    ctx.strokeStyle = '#c96bff';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Chests.
    for (const chest of this.world.chests) {
      if (chest.opened) continue;
      ctx.fillStyle = '#ffd75a';
      ctx.fillRect(X(chest.x + 0.5) - 1.6, Z(chest.z + 0.5) - 1.6, 3.2, 3.2);
    }
    // Rival bots and guards.
    for (const bot of state.botDots ?? []) {
      ctx.fillStyle = bot.guard ? '#ff5364' : '#6df7c1';
      ctx.beginPath();
      ctx.arc(X(bot.x), Z(bot.z), bot.guard ? 2.3 : 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    // Player arrow.
    ctx.save();
    ctx.translate(X(state.playerX), Z(state.playerZ));
    ctx.rotate(-state.playerYaw + Math.PI);
    ctx.fillStyle = '#5ef7ff';
    ctx.beginPath();
    ctx.moveTo(0, -5.6);
    ctx.lineTo(3.7, 4);
    ctx.lineTo(0, 2);
    ctx.lineTo(-3.7, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // North marker.
    ctx.fillStyle = 'rgba(230, 245, 255, .55)';
    ctx.font = '9px Trebuchet MS';
    ctx.textAlign = 'center';
    ctx.fillText('N', 13, 12);
  }

  update(state) {
    const hearts = Math.ceil(state.health / 10);
    for (let i = 0; i < this.heartEls.length; i++) {
      this.heartEls[i].className = `heart${i < hearts ? ' on' : ''}`;
    }
    this.el.starCount.textContent = `${state.stars} / ${RULES.starsToWin}`;
    this.el.rivalsStars.textContent = `RIVALS ${state.rivalsStars}`;
    this.el.score.textContent = String(Math.round(state.score)).padStart(6, '0');
    for (let i = 0; i < this.wantedEls.length; i++) {
      this.wantedEls[i].className = `wstar${i < state.wanted ? ' on' : ''}`;
    }
    this.el.stormClock.textContent = formatClock(state.stormTimeLeft);
    this.el.stormClock.classList.toggle('danger', state.stormTimeLeft <= 10);
    this.el.zoneArrow.style.transform = `rotate(${state.arrowAngle}rad)`;
    this.el.zoneDistance.textContent = state.outside ? 'GET INSIDE!' : `ZONE ${Math.round(state.zoneDistance)}m`;
    this.el.stormWarn.classList.toggle('hidden', !state.outside);
    this.el.rivalsLine.textContent = `RIVALS ${state.botsRemaining}  //  GUARDS ${state.guards}`;
    this.el.vignette.style.opacity = state.outside ? String(0.65 + Math.sin(state.time * 5) * 0.12) : '0';

    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].count.textContent = state.hotbar[i] ?? 0;
      this.slots[i].el.classList.toggle('sel', i === state.selected);
    }
    this.el.mineFill.style.width = `${Math.round(state.mineProgress * 100)}%`;
    this.el.targetName.textContent = state.targetName || '';
    this.drawMinimap(state);
  }

  flashHurt() {
    this.el.hurtFlash.style.transition = 'none';
    this.el.hurtFlash.style.opacity = '1';
    requestAnimationFrame(() => {
      this.el.hurtFlash.style.transition = 'opacity .45s';
      this.el.hurtFlash.style.opacity = '0';
    });
  }

  toast(text, duration = 1900) {
    this.el.toast.textContent = text;
    this.el.toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.remove('show'), duration);
  }

  feed(text) {
    const line = document.createElement('div');
    line.className = 'feedLine';
    line.textContent = text;
    this.el.feed.prepend(line);
    requestAnimationFrame(() => line.classList.add('show'));
    setTimeout(() => {
      line.classList.remove('show');
      setTimeout(() => line.remove(), 300);
    }, 4300);
    while (this.el.feed.children.length > 5) this.el.feed.lastChild.remove();
  }

  showTitle(show) {
    this.el.title.classList.toggle('hidden', !show);
    this.el.hud.classList.toggle('hidden', show);
  }

  showPause(show, state) {
    this.el.pause.classList.toggle('hidden', !show);
    if (show && state) {
      this.el.pauseStars.textContent = String(state.stars);
      this.el.pauseScore.textContent = String(Math.round(state.score));
    }
  }

  showEnd({ win, title, cause, stars, score, time }) {
    this.el.over.classList.remove('hidden');
    this.el.overTitle.textContent = title;
    this.el.overTitle.className = win ? 'win' : '';
    this.el.overCause.textContent = cause;
    this.el.overStars.textContent = String(stars);
    this.el.overScore.textContent = String(Math.round(score));
    this.el.overTime.textContent = formatClock(time);
    this.el.hud.classList.add('hidden');
  }

  hideEnd() {
    this.el.over.classList.add('hidden');
  }

  setPlaying(playing) {
    this.el.title.classList.toggle('hidden', playing);
    this.el.hud.classList.toggle('hidden', !playing);
  }
}
