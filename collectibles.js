/* ============================================================
   collectibles.js — Floating Assignment Pages & Burst Pool
   (Zero coins! Crisp folded white documents with A+/HW icon)
   ============================================================ */
(function (global) {
  'use strict';

  const RFSA = (global.RFSA = global.RFSA || {});

  class CollectibleManager {
    constructor(scene, config) {
      this.scene = scene;
      this.laneWidth = (config && config.laneWidth) || 2.6;
      this.lanes = [-this.laneWidth, 0, this.laneWidth];
      this.shadowTexture = (config && config.shadowTexture) || null;
      this.despawnZ = 14;

      this._resources = [];
      this.pool = [];
      this.active = [];
      this.particles = [];
      this.time = 0;

      this._initSharedAssets();
      this._buildPools();
    }

    _track(res) {
      this._resources.push(res);
      return res;
    }

    _createPageTexture() {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 160;
      const ctx = canvas.getContext('2d');

      // White paper base
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 128, 160);

      // Subtle paper border
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, 124, 156);

      // Top header blue banner (notebook/assignment sheet feel)
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(14, 16, 68, 14);

      // Small red margin line on left
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(22, 38);
      ctx.lineTo(22, 142);
      ctx.stroke();

      // Neat assignment text lines
      ctx.fillStyle = '#cbd5e1';
      for (let i = 0; i < 6; i++) {
        const y = 44 + i * 16;
        const w = i % 3 === 2 ? 56 : 74;
        ctx.fillRect(30, y, w, 6);
      }

      // Crisp red grade stamp / document icon circle
      ctx.fillStyle = '#ef476f';
      ctx.beginPath();
      ctx.arc(92, 124, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px "Trebuchet MS", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('A+', 92, 125);

      const tex = new THREE.CanvasTexture(canvas);
      tex.needsUpdate = true;
      return this._track(tex);
    }

    _initSharedAssets() {
      this.pageTex = this._createPageTexture();

      // Main white assignment sheet (DoubleSide so it looks crisp while gently rotating)
      this.gSheet = this._track(new THREE.BoxGeometry(0.68, 0.86, 0.035));
      this.mSheetFront = this._track(
        new THREE.MeshStandardMaterial({
          map: this.pageTex,
          roughness: 0.38,
          metalness: 0.04,
          emissive: 0x3b82f6,
          emissiveIntensity: 0.14
        })
      );
      this.mSheetBack = this._track(
        new THREE.MeshStandardMaterial({
          color: 0xf8fafc,
          roughness: 0.45,
          metalness: 0.02,
          emissive: 0xdbeafe,
          emissiveIntensity: 0.12
        })
      );
      this.mSheetEdge = this._track(
        new THREE.MeshBasicMaterial({ color: 0xcbd5e1 })
      );

      // Slightly folded dog-ear corner triangle (distinctive folded document silhouette!)
      const cornerShape = new THREE.BufferGeometry();
      const verts = new Float32Array([
        0.16, 0.43, 0.025,   // top edge before corner
        0.34, 0.25, 0.025,   // right edge below corner
        0.15, 0.24, 0.055    // folded flap tip angled outward
      ]);
      cornerShape.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      cornerShape.computeVertexNormals();
      this.gCornerFold = this._track(cornerShape);
      this.mCornerFold = this._track(
        new THREE.MeshStandardMaterial({
          color: 0xdbe4f0,
          side: THREE.DoubleSide,
          roughness: 0.5
        })
      );

      // Soft blue accent backing rim so white pages pop brightly against sky & asphalt
      this.gGlowRing = this._track(new THREE.RingGeometry(0.46, 0.54, 16));
      this.mGlowRing = this._track(
        new THREE.MeshBasicMaterial({
          color: 0x93c5fd,
          transparent: true,
          opacity: 0.38,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );

      // Ground contact shadow
      this.gShadow = this._track(new THREE.PlaneGeometry(0.85, 0.85));
      this.mShadow = this._track(
        new THREE.MeshBasicMaterial({
          map: this.shadowTexture,
          color: this.shadowTexture ? 0xffffff : 0x0f172a,
          transparent: true,
          opacity: this.shadowTexture ? 0.42 : 0.2,
          depthWrite: false
        })
      );

      // Tiny confetti/paper-sparkle burst particles (reused pool!)
      this.gParticle = this._track(new THREE.PlaneGeometry(0.18, 0.22));
      this.mParticleColors = [
        this._track(new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true })),
        this._track(new THREE.MeshBasicMaterial({ color: 0x60a5fa, side: THREE.DoubleSide, transparent: true })),
        this._track(new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide, transparent: true }))
      ];
    }

    _createPageEntity() {
      const root = new THREE.Group();
      const visual = new THREE.Group();

      const sheetMaterials = [
        this.mSheetEdge,  // right
        this.mSheetEdge,  // left
        this.mSheetEdge,  // top
        this.mSheetEdge,  // bottom
        this.mSheetFront, // front (+Z facing player!)
        this.mSheetFront  // back (-Z)
      ];
      const sheet = new THREE.Mesh(this.gSheet, sheetMaterials);
      visual.add(sheet);

      // Folded dog-ear corner flap on front & subtle mirror on back
      const foldF = new THREE.Mesh(this.gCornerFold, this.mCornerFold);
      visual.add(foldF);

      // Slight charming tilt like a fluttering document
      visual.rotation.z = -0.1;

      const glow = new THREE.Mesh(this.gGlowRing, this.mGlowRing);
      glow.position.z = -0.02;
      visual.add(glow);

      root.add(visual);

      const shadow = new THREE.Mesh(this.gShadow, this.mShadow);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.02;

      return {
        root: root,
        visual: visual,
        shadow: shadow,
        lane: 1,
        x: 0,
        baseY: 1.05,
        z: 0,
        phase: Math.random() * Math.PI * 2,
        collected: false
      };
    }

    _buildPools() {
      for (let i = 0; i < 42; i++) {
        const p = this._createPageEntity();
        p.root.visible = false;
        p.shadow.visible = false;
        this.scene.add(p.root);
        this.scene.add(p.shadow);
        this.pool.push(p);
      }

      // Pool of 36 lightweight collection burst particles
      for (let i = 0; i < 36; i++) {
        const mat = this.mParticleColors[i % this.mParticleColors.length];
        const mesh = new THREE.Mesh(this.gParticle, mat);
        mesh.visible = false;
        this.scene.add(mesh);
        this.particles.push({
          mesh: mesh,
          active: false,
          vx: 0,
          vy: 0,
          vz: 0,
          rx: 0,
          ry: 0,
          life: 0,
          maxLife: 0.45
        });
      }
    }

    _acquirePage() {
      if (this.pool.length > 0) return this.pool.pop();
      const extra = this._createPageEntity();
      this.scene.add(extra.root);
      this.scene.add(extra.shadow);
      return extra;
    }

    _releasePage(index) {
      const p = this.active[index];
      p.root.visible = false;
      p.shadow.visible = false;
      this.pool.push(p);
      this.active.splice(index, 1);
    }

    _spawnPage(lane, z, baseY, phaseOffset) {
      const p = this._acquirePage();
      p.lane = lane;
      p.x = this.lanes[lane];
      p.z = z;
      p.baseY = baseY !== undefined ? baseY : 1.02;
      p.phase = phaseOffset !== undefined ? phaseOffset : Math.random() * Math.PI * 2;
      p.collected = false;
      p.root.position.set(p.x, p.baseY, p.z);
      p.shadow.position.set(p.x, 0.02, p.z);
      p.root.visible = true;
      p.shadow.visible = true;
      this.active.push(p);
    }

    /**
     * Spawn initial opening trail of pages so the player sees collectibles immediately!
     */
    spawnOpeningTrail() {
      for (let i = 0; i < 5; i++) {
        this._spawnPage(1, -18 - i * 3.6, 1.02, i * 0.4);
      }
      for (let i = 0; i < 4; i++) {
        this._spawnPage(0, -44 - i * 3.6, 1.02, i * 0.4);
      }
    }

    /**
     * Called by ObstacleManager when a new wave spawns so pages align cleanly with gameplay!
     */
    spawnForWave(wave) {
      const baseZ = wave.spawnZ;
      const openLanes = [];
      for (let lane = 0; lane < 3; lane++) {
        if (!wave.blockedLanes[lane]) openLanes.push(lane);
      }

      // 1. Place a clean inviting line of pages in an open lane (high probability)
      if (openLanes.length > 0 && Math.random() < 0.78) {
        const chosenLane = openLanes[Math.floor(Math.random() * openLanes.length)];
        const count = 3 + Math.floor(Math.random() * 2);
        const startZ = baseZ + 3.5;
        for (let i = 0; i < count; i++) {
          this._spawnPage(chosenLane, startZ - i * 3.2, 1.02, i * 0.35);
        }
        return;
      }

      // 2. Otherwise reward bold moves over barriers or under overhead arches!
      for (let i = 0; i < wave.obstacles.length; i++) {
        const obs = wave.obstacles[i];
        if (obs.type === 'barrier' || obs.type === 'low') {
          // Crisp arc of 3 assignment pages right over the obstacle
          this._spawnPage(obs.lane, obs.z + 2.8, 1.45, 0);
          this._spawnPage(obs.lane, obs.z, 2.38, 0.35);
          this._spawnPage(obs.lane, obs.z - 2.8, 1.45, 0.7);
          break;
        } else if (obs.type === 'overhead') {
          // Low line guiding the player to slide cleanly underneath!
          this._spawnPage(obs.lane, obs.z + 2.4, 0.56, 0);
          this._spawnPage(obs.lane, obs.z, 0.56, 0.3);
          this._spawnPage(obs.lane, obs.z - 2.4, 0.56, 0.6);
          break;
        }
      }
    }

    triggerBurst(x, y, z) {
      let spawned = 0;
      for (let i = 0; i < this.particles.length && spawned < 9; i++) {
        const pt = this.particles[i];
        if (pt.active) continue;
        pt.active = true;
        pt.life = pt.maxLife;
        const angle = (spawned / 9) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 2.6 + Math.random() * 3.2;
        pt.vx = Math.cos(angle) * spd;
        pt.vy = 2.4 + Math.random() * 3.5;
        pt.vz = Math.sin(angle) * spd * 0.5;
        pt.rx = (Math.random() - 0.5) * 12;
        pt.ry = (Math.random() - 0.5) * 12;
        pt.mesh.position.set(x, y, z);
        pt.mesh.scale.set(1, 1, 1);
        pt.mesh.visible = true;
        spawned++;
      }
    }

    reset() {
      while (this.active.length > 0) {
        this._releasePage(this.active.length - 1);
      }
      for (let i = 0; i < this.particles.length; i++) {
        this.particles[i].active = false;
        this.particles[i].mesh.visible = false;
      }
    }

    update(dt, speed, playerHitbox, onCollect, magnetActive, playerX, playerY) {
      this.time += dt;
      const dz = speed * dt;

      // Update floating assignment pages
      for (let i = this.active.length - 1; i >= 0; i--) {
        const p = this.active[i];
        p.z += dz;

        // MENTOS magnet pulls nearby assignment pages smoothly toward the player
        if (magnetActive && !p.collected && playerX !== undefined && p.z > -22 && p.z < 4) {
          const pull = Math.min(1, dt * 11.5);
          p.x += (playerX - p.x) * pull;
          const targetY = (playerY || 0) + 1.1;
          p.baseY += (targetY - p.baseY) * pull;
          p.z += (0 - p.z) * Math.min(1, dt * 6.5);
          p.shadow.position.x = p.x;
        }

        const bob = Math.sin(this.time * 3.4 + p.phase) * 0.14;
        const curY = p.baseY + bob;
        p.root.position.set(p.x, curY, p.z);
        // Gentle rotation & slight sway so document sparkles in sunlight
        p.visual.rotation.y = Math.sin(this.time * 2.2 + p.phase) * 0.42;
        p.shadow.position.z = p.z;
        const shScale = Math.max(0.55, 1.0 - (curY - 0.5) * 0.22);
        p.shadow.scale.set(shScale, shScale, 1);

        // Generous forgiving pickup box against player
        if (playerHitbox && !p.collected) {
          const hitX = playerHitbox.maxX + 0.42 > p.x - 0.45 && playerHitbox.minX - 0.42 < p.x + 0.45;
          const hitZ = playerHitbox.maxZ + 0.36 > p.z - 0.48 && playerHitbox.minZ - 0.36 < p.z + 0.48;
          const hitY = playerHitbox.maxY + 0.3 > curY - 0.48 && playerHitbox.minY - 0.3 < curY + 0.48;

          if (hitX && hitZ && hitY) {
            p.collected = true;
            this.triggerBurst(p.x, curY, p.z);
            if (onCollect) onCollect(p.x, curY, p.z);
            this._releasePage(i);
            continue;
          }
        }

        if (p.z > this.despawnZ) {
          this._releasePage(i);
        }
      }

      // Update lightweight burst particles
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        if (!pt.active) continue;
        pt.life -= dt;
        if (pt.life <= 0) {
          pt.active = false;
          pt.mesh.visible = false;
          continue;
        }
        pt.vy -= 10.5 * dt;
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y += pt.vy * dt;
        pt.mesh.position.z += pt.vz * dt;
        pt.mesh.rotation.x += pt.rx * dt;
        pt.mesh.rotation.y += pt.ry * dt;
        const t = pt.life / pt.maxLife;
        pt.mesh.scale.set(t, t, t);
      }
    }

    dispose() {
      for (let i = 0; i < this._resources.length; i++) {
        if (this._resources[i] && this._resources[i].dispose) {
          this._resources[i].dispose();
        }
      }
      this._resources.length = 0;
    }
  }

  RFSA.CollectibleManager = CollectibleManager;
})(window);
