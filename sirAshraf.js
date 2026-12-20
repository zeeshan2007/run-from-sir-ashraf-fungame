/* ============================================================
   sirAshraf.js — Permanent Chasing Teacher Character
   Uses upgraded procedural Sir Ashraf cartoon model with natural
   elbow/knee bending animations, ruler, and attendance clipboard.
   ============================================================ */
(function (global) {
  'use strict';

  const RFSA = (global.RFSA = global.RFSA || {});

  class SirAshraf {
    constructor(config) {
      this.root = new THREE.Group();
      this.modelPivot = new THREE.Group();
      this.root.add(this.modelPivot);

      this.x = 0;
      this.y = 0;
      this.z = 3.4;
      this.targetZ = 3.4;
      this.runCycle = 0;
      this.caughtPose = false;
      this.lungeTimer = 0;

      this.minZ = 1.05;
      this.maxZ = 4.05;

      this._resources = [];
      this._charModel = null;
      this.bodyParts = {};

      this._buildModel();
      this._buildShadow(config && config.shadowTexture);
    }

    _track(res) {
      this._resources.push(res);
      return res;
    }

    _buildModel() {
      if (RFSA.buildCharacterModel) {
        const built = RFSA.buildCharacterModel('sir_ashraf', { showProps: true });
        built.root.rotation.y = Math.PI;
        this.modelPivot.add(built.root);
        this._charModel = built;
        this.bodyParts = built.parts;
      }
    }

    _buildShadow(shadowTexture) {
      const geo = this._track(new THREE.PlaneGeometry(1.32, 1.32));
      const mat = this._track(
        new THREE.MeshBasicMaterial({
          map: shadowTexture || null,
          color: shadowTexture ? 0xffffff : 0x0f172a,
          transparent: true,
          opacity: shadowTexture ? 0.56 : 0.3,
          depthWrite: false
        })
      );
      this.shadow = new THREE.Mesh(geo, mat);
      this.shadow.rotation.x = -Math.PI / 2;
      this.shadow.position.y = 0.02;
    }

    attachTo(scene) {
      scene.add(this.root);
      scene.add(this.shadow);
    }

    reset() {
      this.x = 0;
      this.y = 0;
      this.z = 3.2;
      this.targetZ = 3.2;
      this.runCycle = 1.4;
      this.caughtPose = false;
      this.lungeTimer = 0;
      this.root.position.set(this.x, 0, this.z);
      this.modelPivot.rotation.set(0, 0, 0);
      this.modelPivot.position.set(0, 0, 0);
      if (this._charModel && this._charModel.setView) {
        this._charModel.setView('back');
      }
      this.shadow.position.set(this.x, 0.02, this.z);
    }

    triggerLunge() {
      this.lungeTimer = 0.65;
    }

    triggerCatch() {
      this.caughtPose = true;
      this.targetZ = 0.92;
      if (this._charModel && this._charModel.setView) {
        this._charModel.setView('front');
      }
    }

    update(dt, playerX, chaseNormalized, worldSpeed, isDemoMode) {
      if (!this.caughtPose) {
        if (isDemoMode) {
          this.targetZ = 2.75 + Math.sin(performance.now() * 0.0014) * 0.35;
        } else {
          this.targetZ = this.minZ + chaseNormalized * (this.maxZ - this.minZ);
          if (this.lungeTimer > 0) {
            this.lungeTimer = Math.max(0, this.lungeTimer - dt);
            this.targetZ -= 0.25;
          }
        }
      }

      const zLerp = 1 - Math.exp(-5.5 * dt);
      this.z += (this.targetZ - this.z) * zLerp;

      const xLerp = 1 - Math.exp(-(this.caughtPose ? 12 : 6.5) * dt);
      this.x += (playerX - this.x) * xLerp;

      this.root.position.set(this.x, 0, this.z);
      this.shadow.position.set(this.x, 0.02, this.z);

      this._animate(dt, playerX - this.x, worldSpeed, isDemoMode);
    }

    _animate(dt, dx, worldSpeed, isDemoMode) {
      const p = this.bodyParts;
      if (!p || !p.hips) return;

      if (this.caughtPose) {
        this.modelPivot.rotation.x = 0.08;
        this.modelPivot.rotation.y += (Math.PI * 0.88 - this.modelPivot.rotation.y) * Math.min(1, dt * 6);
        this.modelPivot.rotation.z = 0;
        p.hips.position.y = 0.88;
        p.leftArm.rotation.x = -1.1;
        if (p.leftElbow) p.leftElbow.rotation.x = -0.5;
        p.rightArm.rotation.x = -2.1 + Math.sin(performance.now() * 0.018) * 0.35;
        if (p.rightElbow) p.rightElbow.rotation.x = -0.45;
        p.leftLeg.rotation.x = 0.16;
        p.rightLeg.rotation.x = -0.16;
        if (p.leftKnee) p.leftKnee.rotation.x = 0.15;
        if (p.rightKnee) p.rightKnee.rotation.x = 0.15;
        p.head.rotation.x = 0.04;
        return;
      }

      const speedFactor = isDemoMode ? 9.8 : Math.max(10.0, worldSpeed * 0.78);
      this.runCycle += dt * speedFactor;

      const s = Math.sin(this.runCycle);
      const c = Math.cos(this.runCycle);

      this.modelPivot.rotation.x = 0.2;
      this.modelPivot.rotation.y = Math.max(-0.28, Math.min(0.28, -dx * 0.14));
      this.modelPivot.rotation.z = Math.max(-0.2, Math.min(0.2, -dx * 0.08)) + c * 0.04;

      p.hips.position.y = 0.88 + Math.abs(c) * 0.095;
      p.head.rotation.x = -0.12 + Math.abs(c) * 0.04;
      p.leftLeg.rotation.x = -s * 0.82;
      p.rightLeg.rotation.x = s * 0.82;
      if (p.leftKnee) p.leftKnee.rotation.x = Math.max(0.1, s * 0.86);
      if (p.rightKnee) p.rightKnee.rotation.x = Math.max(0.1, -s * 0.86);

      // Left arm clutches attendance clipboard; right arm waves wooden ruler!
      p.leftArm.rotation.x = -0.58 + s * 0.22;
      if (p.leftElbow) p.leftElbow.rotation.x = -0.7;
      p.leftArm.rotation.z = 0.14;
      p.rightArm.rotation.x = -1.25 + Math.sin(this.runCycle * 1.4) * 0.46;
      if (p.rightElbow) p.rightElbow.rotation.x = -0.4;
      p.rightArm.rotation.z = -0.14;
    }

    dispose() {
      if (this._charModel && this._charModel.dispose) {
        this._charModel.dispose();
        this._charModel = null;
      }
      for (let i = 0; i < this._resources.length; i++) {
        if (this._resources[i] && this._resources[i].dispose) {
          this._resources[i].dispose();
        }
      }
      this._resources.length = 0;
    }
  }

  RFSA.SirAshraf = SirAshraf;
})(window);
