/* ============================================================
   powerups.js — Object-Pooled Collectible Power-Ups
   1. POP COP: 7-second immunity packet
   2. MENTOS: 8-second assignment page magnet candy roll
   3. FRIES: 1 extra life carton (MAX ONCE per game run!)
   ============================================================ */
(function (global) {
  'use strict';

  const RFSA = (global.RFSA = global.RFSA || {});

  class PowerUpManager {
    constructor(scene, config) {
      this.scene = scene;
      this.laneWidth = (config && config.laneWidth) || 2.6;
      this.lanes = [-this.laneWidth, 0, this.laneWidth];
      this.shadowTexture = (config && config.shadowTexture) || null;
      this.despawnZ = 14;

      this._resources = [];
      this.pools = { popcop: [], mentos: [], fries: [] };
      this.active = [];
      this.time = 0;

      // Strict one-time Fries rule per complete run
      this.friesSpawnedThisRun = false;
      this.spawnCooldown = 10; // seconds/distance paced cleanly

      this._initSharedAssets();
      this._buildPools();
    }

    _track(r) {
      this._resources.push(r);
      return r;
    }

    _createPopCopTexture() {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');

      const grad = ctx.createLinearGradient(0, 0, 256, 256);
      grad.addColorStop(0, '#ff6b00');
      grad.addColorStop(0.5, '#facc15');
      grad.addColorStop(1, '#ef4444');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);

      // Fun diagonal comic stripes
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      for (let x = -256; x < 512; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 22, 0);
        ctx.lineTo(x - 60, 256);
        ctx.lineTo(x - 82, 256);
        ctx.closePath();
        ctx.fill();
      }

      // Badge oval
      ctx.fillStyle = '#4c1d95';
      ctx.beginPath();
      ctx.ellipse(128, 128, 108, 66, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 54px "Trebuchet MS", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('POP', 128, 106);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 50px "Trebuchet MS", Arial, sans-serif';
      ctx.fillText('COP', 128, 152);

      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return this._track(tex);
    }

    _createMentosTexture() {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const ctx = c.getContext('2d');

      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 256, 128);

      // Classic crisp blue top/bottom stripes
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(0, 0, 256, 26);
      ctx.fillRect(0, 102, 256, 26);

      ctx.fillStyle = '#0369a1';
      ctx.font = 'italic bold 44px "Trebuchet MS", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MENTOS', 128, 66);

      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return this._track(tex);
    }

    _createFriesBoxTexture() {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d');

      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 0, 128, 128);

      // Crisp yellow stripe & smile arc
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 88, 128, 16);
      ctx.font = 'bold 30px "Trebuchet MS", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('FRIES', 64, 54);

      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return this._track(tex);
    }

    _initSharedAssets() {
      this.mPopCop = this._track(
        new THREE.MeshStandardMaterial({
          map: this._createPopCopTexture(),
          roughness: 0.35,
          metalness: 0.15,
          emissive: 0xf97316,
          emissiveIntensity: 0.18
        })
      );
      this.mPopCopCrimped = this._track(
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4, metalness: 0.25 })
      );

      this.mMentos = this._track(
        new THREE.MeshStandardMaterial({
          map: this._createMentosTexture(),
          roughness: 0.32,
          metalness: 0.12,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.2
        })
      );
      this.mMentosCap = this._track(
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4, metalness: 0.15 })
      );

      this.mFriesBox = this._track(
        new THREE.MeshStandardMaterial({
          map: this._createFriesBoxTexture(),
          roughness: 0.42,
          emissive: 0xef4444,
          emissiveIntensity: 0.15
        })
      );
      this.mFry = this._track(
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          roughness: 0.52,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.14
        })
      );

      this.mRingPopCop = this._track(new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.65, depthWrite: false }));
      this.mRingMentos = this._track(new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.65, depthWrite: false }));
      this.mRingFries = this._track(new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.72, depthWrite: false }));
      this.gRing = this._track(new THREE.RingGeometry(0.58, 0.72, 22));

      this.gShadow = this._track(new THREE.PlaneGeometry(1.0, 1.0));
      this.mShadow = this._track(
        new THREE.MeshBasicMaterial({
          map: this.shadowTexture,
          color: this.shadowTexture ? 0xffffff : 0x0f172a,
          transparent: true,
          opacity: this.shadowTexture ? 0.45 : 0.24,
          depthWrite: false
        })
      );

      // Shared geometries
      this.gPacketBody = this._track(new THREE.BoxGeometry(0.76, 0.96, 0.26));
      this.gPacketEdge = this._track(new THREE.BoxGeometry(0.80, 0.1, 0.08));
      this.gMentosRoll = this._track(new THREE.CylinderGeometry(0.24, 0.24, 1.12, 18));
      this.gMentosCap = this._track(new THREE.CylinderGeometry(0.245, 0.245, 0.09, 18));
      this.gFriesCarton = this._track(new THREE.CylinderGeometry(0.36, 0.26, 0.66, 4));
      this.gFryStick = this._track(new THREE.BoxGeometry(0.085, 0.56, 0.085));
    }

    _createItem(type) {
      const root = new THREE.Group();
      const visual = new THREE.Group();
      root.add(visual);

      let ringMat = this.mRingPopCop;
      if (type === 'popcop') {
        const body = new THREE.Mesh(this.gPacketBody, this.mPopCop);
        const topEdge = new THREE.Mesh(this.gPacketEdge, this.mPopCopCrimped);
        topEdge.position.y = 0.51;
        const botEdge = new THREE.Mesh(this.gPacketEdge, this.mPopCopCrimped);
        botEdge.position.y = -0.51;
        visual.add(body, topEdge, botEdge);
        ringMat = this.mRingPopCop;
      } else if (type === 'mentos') {
        const roll = new THREE.Mesh(this.gMentosRoll, this.mMentos);
        roll.rotation.z = Math.PI / 3;
        const capL = new THREE.Mesh(this.gMentosCap, this.mMentosCap);
        capL.position.y = 0.56;
        const capR = new THREE.Mesh(this.gMentosCap, this.mMentosCap);
        capR.position.y = -0.56;
        roll.add(capL, capR);
        visual.add(roll);
        ringMat = this.mRingMentos;
      } else {
        // Golden fries carton!
        const carton = new THREE.Mesh(this.gFriesCarton, this.mFriesBox);
        carton.rotation.y = Math.PI / 4;
        carton.scale.set(1.15, 1.0, 0.72);
        carton.position.y = -0.14;
        visual.add(carton);

        const fryCoords = [
          [-0.22, 0.24, 0.0, 0.14],
          [-0.11, 0.30, 0.06, 0.06],
          [0.0, 0.34, -0.04, 0.0],
          [0.11, 0.29, 0.05, -0.07],
          [0.21, 0.23, -0.03, -0.15],
          [-0.06, 0.26, -0.08, 0.08],
          [0.07, 0.28, -0.07, -0.09]
        ];
        for (let i = 0; i < fryCoords.length; i++) {
          const fc = fryCoords[i];
          const fry = new THREE.Mesh(this.gFryStick, this.mFry);
          fry.position.set(fc[0], fc[1], fc[2]);
          fry.rotation.z = fc[3];
          visual.add(fry);
        }
        ringMat = this.mRingFries;
      }

      const ring = new THREE.Mesh(this.gRing, ringMat);
      ring.position.z = -0.05;
      visual.add(ring);

      const shadow = new THREE.Mesh(this.gShadow, this.mShadow);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.02;

      return {
        type: type,
        root: root,
        visual: visual,
        shadow: shadow,
        x: 0,
        baseY: 1.24,
        z: 0,
        phase: Math.random() * Math.PI * 2,
        collected: false
      };
    }

    _buildPools() {
      ['popcop', 'mentos', 'fries'].forEach((type) => {
        const count = type === 'fries' ? 1 : 2;
        for (let i = 0; i < count; i++) {
          const item = this._createItem(type);
          item.root.visible = false;
          item.shadow.visible = false;
          this.scene.add(item.root);
          this.scene.add(item.shadow);
          this.pools[type].push(item);
        }
      });
    }

    _acquire(type) {
      const pool = this.pools[type];
      if (pool && pool.length > 0) return pool.pop();
      const extra = this._createItem(type);
      this.scene.add(extra.root);
      this.scene.add(extra.shadow);
      return extra;
    }

    _release(index) {
      const item = this.active[index];
      item.root.visible = false;
      item.shadow.visible = false;
      this.pools[item.type].push(item);
      this.active.splice(index, 1);
    }

    /**
     * Called by ObstacleManager when a wave spawns.
     * Places power-ups fairly in open lanes (NEVER inside obstacles).
     * Fries can spawn AT MOST ONCE per complete game run!
     */
    spawnForWave(wave, distanceMeters) {
      if (this.spawnCooldown > 0) {
        this.spawnCooldown -= 1;
        return;
      }
      if (this.active.length >= 2) return;

      const openLanes = [];
      for (let lane = 0; lane < 3; lane++) {
        if (!wave.blockedLanes[lane]) openLanes.push(lane);
      }
      if (openLanes.length === 0) return;

      // Decide whether to spawn a power-up on this wave
      if (Math.random() > 0.34) return;

      let type = null;
      // Strict one-time Fries opportunity after player gets going (> 60m)
      if (!this.friesSpawnedThisRun && distanceMeters >= 60 && Math.random() < 0.28) {
        type = 'fries';
        this.friesSpawnedThisRun = true;
      } else {
        type = Math.random() < 0.5 ? 'popcop' : 'mentos';
      }

      const lane = openLanes[Math.floor(Math.random() * openLanes.length)];
      const item = this._acquire(type);
      item.x = this.lanes[lane];
      item.z = wave.spawnZ - 4.5;
      item.baseY = 1.24;
      item.collected = false;
      item.root.position.set(item.x, item.baseY, item.z);
      item.shadow.position.set(item.x, 0.02, item.z);
      item.root.visible = true;
      item.shadow.visible = true;
      this.active.push(item);

      this.spawnCooldown = 3; // space out power-ups cleanly
    }

    reset() {
      while (this.active.length > 0) {
        this._release(this.active.length - 1);
      }
      // Reset one-time Fries restriction ONLY on a brand-new game!
      this.friesSpawnedThisRun = false;
      this.spawnCooldown = 2;
    }

    update(dt, speed, playerHitbox, onCollect) {
      this.time += dt;
      const dz = speed * dt;

      for (let i = this.active.length - 1; i >= 0; i--) {
        const item = this.active[i];
        item.z += dz;
        const bob = Math.sin(this.time * 3.8 + item.phase) * 0.16;
        const curY = item.baseY + bob;

        item.root.position.set(item.x, curY, item.z);
        item.visual.rotation.y += dt * 2.2;
        item.shadow.position.z = item.z;

        if (playerHitbox && !item.collected) {
          const hitX = playerHitbox.maxX + 0.5 > item.x - 0.55 && playerHitbox.minX - 0.5 < item.x + 0.55;
          const hitZ = playerHitbox.maxZ + 0.45 > item.z - 0.55 && playerHitbox.minZ - 0.45 < item.z + 0.55;
          const hitY = playerHitbox.maxY + 0.35 > curY - 0.55 && playerHitbox.minY - 0.35 < curY + 0.55;

          if (hitX && hitZ && hitY) {
            item.collected = true;
            if (onCollect) onCollect(item.type, item.x, curY, item.z);
            this._release(i);
            continue;
          }
        }

        if (item.z > this.despawnZ) {
          this._release(i);
        }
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

  RFSA.PowerUpManager = PowerUpManager;
})(window);
