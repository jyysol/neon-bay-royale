// Three.js presentation for Neon Bay: night sky, luminous bay, chunk geometry,
// neon halos, the storm wall and small particles. Game rules live in game.js.
import * as THREE from 'three';
import { STORM } from './config.js';
import { createAtlasTexture, createGlowTexture } from './textures.js';
import { buildChunk, chunkKey, chunkCountX, chunkCountZ } from './mesher.js';

export class CityRenderer {
  constructor(canvas, world) {
    this.world = world;
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x120a26, 0.012);
    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.06, 320);
    this.camera.position.set(31.5, 8, 52);

    this.time = 0;
    this.atlas = createAtlasTexture();
    this.glowTexture = createGlowTexture();
    this.solidMaterial = new THREE.MeshLambertMaterial({
      map: this.atlas, vertexColors: true, side: THREE.FrontSide,
    });
    this.neonMaterial = new THREE.MeshBasicMaterial({
      map: this.atlas, vertexColors: true, side: THREE.FrontSide,
      toneMapped: false,
    });

    this.chunks = new Map();
    this.cityGroup = new THREE.Group();
    this.scene.add(this.cityGroup);
    this.buildCity();
    this.buildLights();
    this.buildSky();
    this.buildBay();
    this.buildStorm();
    this.buildChestHalos();
    this.buildParticles();
    this.buildHighlight();
    this.resize = this.resize.bind(this);
    window.addEventListener('resize', this.resize);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  buildCity() {
    for (let cz = 0; cz < chunkCountZ(); cz++) {
      for (let cx = 0; cx < chunkCountX(); cx++) {
        this.addChunk(cx, cz);
      }
    }
  }

  addChunk(cx, cz) {
    const { solid, neon } = buildChunk(this.world, cx, cz);
    const group = new THREE.Group();
    if (solid) {
      const mesh = new THREE.Mesh(solid, this.solidMaterial);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      group.add(mesh);
    }
    if (neon) {
      const mesh = new THREE.Mesh(neon, this.neonMaterial);
      group.add(mesh);
    }
    this.cityGroup.add(group);
    this.chunks.set(chunkKey(cx, cz), { group, cx, cz });
  }

  rebuildChunk(cx, cz) {
    if (cx < 0 || cz < 0 || cx >= chunkCountX() || cz >= chunkCountZ()) return;
    const key = chunkKey(cx, cz);
    const old = this.chunks.get(key);
    if (old) {
      for (const child of old.group.children) child.geometry.dispose();
      this.cityGroup.remove(old.group);
      this.chunks.delete(key);
    }
    this.addChunk(cx, cz);
  }

  /** Swap in a freshly generated city (restart), disposing the old chunk meshes and halos. */
  resetWorld(world) {
    for (const [, entry] of this.chunks) {
      for (const child of entry.group.children) child.geometry.dispose();
      this.cityGroup.remove(entry.group);
    }
    this.chunks.clear();
    for (const [, sprite] of this.chestHalos) {
      this.scene.remove(sprite);
      sprite.material.dispose();
    }
    this.chestHalos.clear();
    for (const sprite of this.lampHalos) {
      this.scene.remove(sprite);
      sprite.material.dispose();
    }
    this.lampHalos.length = 0;
    for (const p of this.particles) {
      this.particleGroup.remove(p.mesh);
      p.mesh.material.dispose();
    }
    this.particles.length = 0;
    this.world = world;
    this.buildCity();
    this.buildChestHalos();
    this.highlight.visible = false;
  }

  /** Rebuild only the chunk(s) touched by editing (x, y, z). */
  blockChanged(x, z) {
    const cx = Math.floor(x / 16);
    const cz = Math.floor(z / 16);
    this.rebuildChunk(cx, cz);
    if (x % 16 === 0) this.rebuildChunk(cx - 1, cz);
    if (x % 16 === 15) this.rebuildChunk(cx + 1, cz);
    if (z % 16 === 0) this.rebuildChunk(cx, cz - 1);
    if (z % 16 === 15) this.rebuildChunk(cx, cz + 1);
  }

  buildLights() {
    this.scene.add(new THREE.AmbientLight(0x8f9cff, 0.72));
    const hemi = new THREE.HemisphereLight(0x7f5cff, 0x0a0718, 0.85);
    this.scene.add(hemi);
    const moon = new THREE.DirectionalLight(0xaebcff, 0.95);
    moon.position.set(-24, 50, 18);
    this.scene.add(moon);
    // Magenta city bounce from the neon below, so facades are not flat black.
    const bounce = new THREE.DirectionalLight(0xff4ecb, 0.38);
    bounce.position.set(18, -14, -22);
    this.scene.add(bounce);
    const cyanFill = new THREE.PointLight(0x3ff4ff, 40, 30, 2);
    cyanFill.position.set(31.5, 7, 29);
    this.scene.add(cyanFill);
  }

  buildSky() {
    const geo = new THREE.SphereGeometry(190, 32, 20);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */`
        varying vec3 vDir;
        uniform float uTime;
        float hash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.219));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        void main() {
          float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 top = vec3(0.015, 0.010, 0.070);
          vec3 mid = vec3(0.085, 0.020, 0.190);
          vec3 horizon = vec3(0.420, 0.055, 0.360);
          vec3 col = mix(horizon, mid, smoothstep(0.02, 0.34, h));
          col = mix(col, top, smoothstep(0.34, 1.0, h));
          float glow = pow(max(0.0, 1.0 - abs(vDir.y) * 4.0), 3.0);
          col += vec3(0.42, 0.06, 0.40) * glow * 0.55;
          vec3 cell = floor(vDir * 220.0);
          float star = step(0.9972, hash(cell));
          float twinkle = 0.65 + 0.35 * sin(uTime * 2.0 + hash(cell + 9.0) * 40.0);
          col += vec3(0.75, 0.85, 1.0) * star * smoothstep(0.02, 0.35, vDir.y) * 1.35 * twinkle;
          vec3 moonDir = normalize(vec3(0.34, 0.52, 0.78));
          float moon = smoothstep(0.9986, 0.9993, dot(vDir, moonDir));
          float halo = pow(max(0.0, dot(vDir, moonDir)), 90.0) * 0.22;
          col += vec3(1.0, 0.94, 0.80) * moon * 1.8;
          col += vec3(0.45, 0.55, 0.95) * halo;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.sky = new THREE.Mesh(geo, mat);
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
  }

  buildBay() {
    const geo = new THREE.PlaneGeometry(500, 500, 1, 1);
    const mat = new THREE.ShaderMaterial({
      transparent: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */`
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */`
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          vec2 p = vUv * vec2(210.0, 210.0);
          float wave = sin(p.x * 0.55 + uTime * 0.7) + sin(p.y * 0.42 - uTime * 0.5);
          wave += 0.6 * sin((p.x + p.y) * 0.9 + uTime * 1.2);
          float band = smoothstep(1.55, 2.0, wave);
          vec3 deep = vec3(0.020, 0.012, 0.075);
          vec3 glow = mix(vec3(0.10, 0.02, 0.28), vec3(0.02, 0.22, 0.36), 0.5 + 0.5 * sin(uTime * 0.2 + p.y * 0.02));
          vec3 col = mix(deep, glow, band * 0.75);
          col += vec3(0.30, 0.05, 0.42) * pow(band, 4.0) * 0.5;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.bay = new THREE.Mesh(geo, mat);
    this.bay.rotation.x = -Math.PI / 2;
    this.bay.position.set(32, -3.4, 32);
    this.scene.add(this.bay);
  }

  buildStorm() {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 80, 1, true);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0.7 } },
      vertexShader: /* glsl */`
        varying vec2 vUv;
        varying vec3 vWorld;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        varying vec2 vUv;
        varying vec3 vWorld;
        uniform float uTime;
        uniform float uOpacity;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          float stripe = sin(vWorld.x * 1.7 + vWorld.z * 1.3 + uTime * 3.0) * 0.5 + 0.5;
          float stripe2 = sin(vUv.x * 220.0 - uTime * 6.0) * 0.5 + 0.5;
          float noise = hash(floor(vec2(vUv.x * 260.0, vUv.y * 90.0 + uTime * 2.0)));
          vec3 col = mix(vec3(0.32, 0.05, 0.78), vec3(0.90, 0.30, 1.0), stripe);
          col = mix(col, vec3(0.10, 0.02, 0.35), stripe2 * 0.4);
          float alpha = (0.20 + 0.28 * stripe + 0.16 * noise) * uOpacity;
          alpha *= 0.35 + 0.65 * (1.0 - vUv.y);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.stormWall = new THREE.Mesh(geo, mat);
    this.stormWall.position.y = 34;
    this.stormWall.frustumCulled = false;
    this.scene.add(this.stormWall);

    const ringGeo = new THREE.RingGeometry(0.965, 1.0, 128);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd06bff, transparent: true, opacity: 0.9,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    this.stormRing = new THREE.Mesh(ringGeo, ringMat);
    this.stormRing.rotation.x = -Math.PI / 2;
    this.stormRing.position.y = 2.06;
    this.scene.add(this.stormRing);
    this.stormRadius = STORM.radii[0];
  }

  buildChestHalos() {
    this.chestHalos = new Map();
    this.lampHalos = [];
    for (const chest of this.world.chests) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTexture, color: 0xffc94d, transparent: true, opacity: 0.85,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      }));
      sprite.position.set(chest.x + 0.5, chest.y + 0.9, chest.z + 0.5);
      sprite.scale.set(2.5, 2.5, 1);
      this.scene.add(sprite);
      this.chestHalos.set(`${chest.x},${chest.y},${chest.z}`, sprite);
    }
    // Street lamps get a softer halo, pre-placed from the generator's list.
    for (const lamp of this.world.lamps) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTexture, color: lamp.color, transparent: true, opacity: 0.42,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      }));
      sprite.position.set(lamp.x, lamp.y, lamp.z);
      sprite.scale.set(5.2, 5.2, 1);
      this.scene.add(sprite);
      this.lampHalos.push(sprite);
    }
  }

  removeChestHalo(x, y, z) {
    const key = `${x},${y},${z}`;
    const sprite = this.chestHalos.get(key);
    if (sprite) {
      this.scene.remove(sprite);
      sprite.material.dispose();
      this.chestHalos.delete(key);
    }
  }

  buildParticles() {
    this.particles = [];
    this.particleGeometry = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    this.particleMaterials = new Map();
    this.particleGroup = new THREE.Group();
    this.scene.add(this.particleGroup);
  }

  particleMaterial(color) {
    if (!this.particleMaterials.has(color)) {
      this.particleMaterials.set(color, new THREE.MeshBasicMaterial({
        color, toneMapped: false, transparent: true,
      }));
    }
    return this.particleMaterials.get(color);
  }

  burst(x, y, z, color, count = 10, speed = 2.4) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 170) break;
      const mesh = new THREE.Mesh(this.particleGeometry, this.particleMaterial(color).clone());
      mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
      mesh.scale.setScalar(0.6 + Math.random() * 0.9);
      this.particleGroup.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * speed,
        vy: Math.random() * speed * 0.9 + 0.7,
        vz: (Math.random() - 0.5) * speed,
        life: 0.55 + Math.random() * 0.55,
        maxLife: 1.1,
      });
    }
  }

  buildHighlight() {
    const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.012, 1.012, 1.012));
    const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: true });
    this.highlight = new THREE.LineSegments(geo, mat);
    this.highlight.visible = false;
    this.scene.add(this.highlight);
  }

  setHighlight(target) {
    if (!target) {
      this.highlight.visible = false;
      return;
    }
    this.highlight.visible = true;
    this.highlight.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5);
  }

  setStorm(radius, centerX, centerZ, time) {
    this.stormRadius = radius;
    this.stormWall.visible = radius > 0.5;
    this.stormRing.visible = radius > 0.5;
    this.stormWall.position.set(centerX, 34, centerZ);
    this.stormWall.scale.set(Math.max(radius, 0.5), 68, Math.max(radius, 0.5));
    this.stormRing.position.set(centerX, 2.08, centerZ);
    this.stormRing.scale.set(radius, radius, 1);
    this.stormWall.material.uniforms.uTime.value = time;
  }

  /** Purple fog creeps in when the player is outside the safe circle. */
  setExposure(danger) {
    this.scene.fog.color.setHex(danger ? 0x2a0a44 : 0x120a26);
    this.scene.fog.density = danger ? 0.018 : 0.012;
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particleGroup.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 8.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const fade = Math.max(0, p.life / p.maxLife);
      p.mesh.scale.setScalar(0.25 + fade * 0.85);
      p.mesh.material.opacity = fade;
    }
  }

  render(dt, time) {
    this.time = time;
    this.sky.material.uniforms.uTime.value = time;
    this.bay.material.uniforms.uTime.value = time;
    if (this.stormWall.visible) this.stormWall.material.uniforms.uTime.value = time;
    for (const [, halo] of this.chestHalos) {
      const s = 2.3 + Math.sin(time * 2.6 + halo.position.x) * 0.28;
      halo.scale.set(s, s, 1);
    }
    this.updateParticles(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
