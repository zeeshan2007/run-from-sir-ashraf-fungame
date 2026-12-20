/* ============================================================
   player.js — Procedural Cartoon 3D Player Controller
   Includes natural elbow/knee animations, POP COP immunity shield,
   and MENTOS magnetic ring aura!
   ============================================================ */
(function (global) {
  'use strict';

  const RFSA = (global.RFSA = global.RFSA || {});

  class Player {
    constructor(config) {
      this.laneWidth = (config && config.laneWidth) || 2.6;
      this.lanes = [-this.laneWidth, 0, this.laneWidth];
      this.characterId = (config && config.characterId) || 'areena_don';

      this.root = new THREE.Group();
      this.modelPivot = new THREE.Group();
      this.root.add(this.modelPivot);

      // Physics / state
      this.currentLane = 1;
      this.previousLane = 1;
      this.targetX = 0;
      this.x = 0;
      this.y = 0;
      this.vy = 0;
      this.gravity = 38.0;
      this.jumpVelocity = 13.8;
      this.fastFallVelocity = -24.0;

      this.isJumping = false;
      this.isSliding = false;
      this.slideTimer = 0;
      this.slideDuration = 0.68;

      this.runCycle = 0;
      this.bankAngle = 0;
      this.stumbleTimer = 0;
      this.invulnTimer = 0;
      this.caughtPose = false;
      this.immunityVisualActive = false;
      this.magnetVisualActive = false;

      // Input buffering
      this.queuedJump = false;
      this.queuedSlide = false;
      this.jumpBufferTimer = 0;
      this.slideBufferTimer = 0;

      // Reusable hitbox bounds
      this.hitbox = {
        minX: -0.35,
        maxX: 0.35,
        minY: 0,
        maxY: 1.85,
        minZ: -0.32,
        maxZ: 0.32
      };

      this._resources = [];
      this._charModel = null;
      this.bodyParts = {};

      this.setCharacter(this.characterId);
      this._buildPowerUpAuras();
      this._buildShadow(config && config.shadowTexture);
    }

    _track(resource) {
      this._resources.push(resource);
      return resource;
    }

    _buildPowerUpAuras() {
      // POP COP protective immunity bubble
      const shieldGeo = this._track(new THREE.SphereGeometry(1.18, 18, 14));
      const shieldMat = this._track(
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      this.immunityShield = new THREE.Mesh(shieldGeo, shieldMat);
      this.immunityShield.position.y = 1.05;
      this.immunityShield.visible = false;
      this.root.add(this.immunityShield);

      // MENTOS magnetic attraction ring
      const magGeo = this._track(new THREE.RingGeometry(1.25, 1.48, 28));
      const magMat = this._track(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.58,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      this.magnetRing = new THREE.Mesh(magGeo, magMat);
      this.magnetRing.rotation.x = -Math.PI / 2;
      this.magnetRing.position.y = 0.22;
      this.magnetRing.visible = false;
      this.root.add(this.magnetRing);
    }

    setImmunityVisual(active) {
      this.immunityVisualActive = Boolean(active);
      if (this.immunityShield) this.immunityShield.visible = this.immunityVisualActive;
    }

    setMagnetVisual(active) {
      this.magnetVisualActive = Boolean(active);
      if (this.magnetRing) this.magnetRing.visible = this.magnetVisualActive;
    }

    setCharacter(characterId) {
      const meta = RFSA.getCharacterMeta ? RFSA.getCharacterMeta(characterId) : null;
      const safeId = meta && meta.playable ? meta.id : 'areena_don';
      this.characterId = safeId;

      if (this._charModel) {
        this.modelPivot.remove(this._charModel.root);
        if (this._charModel.dispose) this._charModel.dispose();
        this._charModel = null;
      }

      if (RFSA.buildCharacterModel) {
        const built = RFSA.buildCharacterModel(safeId, { showProps: false });
        built.root.rotation.y = Math.PI;
        this.modelPivot.add(built.root);
        this._charModel = built;
        this.bodyParts = built.parts;
      }
    }

    _buildShadow(shadowTexture) {
      const geo = this._track(new THREE.PlaneGeometry(1.18, 1.18));
      const mat = this._track(
        new THREE.MeshBasicMaterial({
          map: shadowTexture || null,
          color: shadowTexture ? 0xffffff : 0x0f172a,
          transparent: true,
          opacity: shadowTexture ? 0.55 : 0.28,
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
      this.currentLane = 1;
      this.previousLane = 1;
      this.targetX = this.lanes[1];
      this.x = this.lanes[1];
      this.y = 0;
      this.vy = 0;
      this.isJumping = false;
      this.isSliding = false;
      this.slideTimer = 0;
      this.bankAngle = 0;
      this.stumbleTimer = 0;
      this.invulnTimer = 0;
      this.caughtPose = false;
      this.queuedJump = false;
      this.queuedSlide = false;
      this.jumpBufferTimer = 0;
      this.slideBufferTimer = 0;
      this.runCycle = 0;
      this.setImmunityVisual(false);
      this.setMagnetVisual(false);

      this.root.position.set(0, 0, 0);
      this.root.visible = true;
      this.modelPivot.visible = true;
      this.modelPivot.rotation.set(0, 0, 0);
      this.modelPivot.position.set(0, 0, 0);
      if (this._charModel && this._charModel.setView) {
        this._charModel.setView('back');
      }
      this.shadow.position.set(0, 0.02, 0);
      this.shadow.scale.set(1, 1, 1);
      this.updateHitbox();
    }

    moveLeft() {
      if (this.caughtPose) return false;
      if (this.currentLane > 0) {
        this.previousLane = this.currentLane;
        this.currentLane -= 1;
        this.targetX = this.lanes[this.currentLane];
        return true;
      }
      return false;
    }

    moveRight() {
      if (this.caughtPose) return false;
      if (this.currentLane < 2) {
        this.previousLane = this.currentLane;
        this.currentLane += 1;
        this.targetX = this.lanes[this.currentLane];
        return true;
      }
      return false;
    }

    pushBackToPreviousLane() {
      this.currentLane = this.previousLane;
      this.targetX = this.lanes[this.currentLane];
    }

    jump() {
      if (this.caughtPose) return false;
      if (!this.isJumping) {
        this.isSliding = false;
        this.slideTimer = 0;
        this.isJumping = true;
        this.vy = this.jumpVelocity;
        this.queuedJump = false;
        return true;
      }
      this.queuedJump = true;
      this.jumpBufferTimer = 0.16;
      return false;
    }

    slide() {
      if (this.caughtPose) return false;
      if (this.isJumping) {
        this.vy = Math.min(this.vy, this.fastFallVelocity);
        this.queuedSlide = true;
        this.slideBufferTimer = 0.35;
        return true;
      }
      this.isSliding = true;
      this.slideTimer = this.slideDuration;
      this.queuedSlide = false;
      return true;
    }

    triggerStumble() {
      this.stumbleTimer = 0.55;
      this.invulnTimer = Math.max(this.invulnTimer, 1.1);
    }

    triggerHitRecover() {
      this.stumbleTimer = 0.72;
      this.invulnTimer = 1.45;
      if (this.isSliding) {
        this.isSliding = false;
        this.slideTimer = 0;
      }
    }

    triggerCaught() {
      this.caughtPose = true;
      this.isSliding = false;
      this.invulnTimer = 0;
      this.stumbleTimer = 0;
      this.setImmunityVisual(false);
      this.setMagnetVisual(false);
      this.root.visible = true;
      this.modelPivot.visible = true;
    }

    isInvulnerable() {
      return this.invulnTimer > 0;
    }

    update(dt, worldSpeed, isDemoMode) {
      if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
      if (this.invulnTimer > 0) {
        this.invulnTimer = Math.max(0, this.invulnTimer - dt);
        this.modelPivot.visible = Math.floor(this.invulnTimer * 18) % 2 === 0;
      } else {
        this.modelPivot.visible = true;
      }

      if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer -= dt;
        if (this.jumpBufferTimer <= 0) this.queuedJump = false;
      }
      if (this.slideBufferTimer > 0) {
        this.slideBufferTimer -= dt;
        if (this.slideBufferTimer <= 0) this.queuedSlide = false;
      }

      const prevX = this.x;
      const laneLerp = 1 - Math.exp(-16 * dt);
      this.x += (this.targetX - this.x) * laneLerp;
      const vx = dt > 0.0001 ? (this.x - prevX) / dt : 0;

      const targetBank = Math.max(-0.28, Math.min(0.28, -vx * 0.025));
      this.bankAngle += (targetBank - this.bankAngle) * (1 - Math.exp(-14 * dt));

      if (this.isJumping) {
        this.vy -= this.gravity * dt;
        this.y += this.vy * dt;
        if (this.y <= 0) {
          this.y = 0;
          this.vy = 0;
          this.isJumping = false;
          if (this.queuedSlide) {
            this.isSliding = true;
            this.slideTimer = this.slideDuration;
            this.queuedSlide = false;
          } else if (this.queuedJump) {
            this.jump();
          }
        }
      } else if (this.isSliding) {
        this.slideTimer -= dt;
        if (this.slideTimer <= 0) {
          this.isSliding = false;
          this.slideTimer = 0;
          if (this.queuedJump) {
            this.jump();
          }
        }
      }

      this.root.position.set(this.x, this.y, 0);

      const heightRatio = Math.max(0.35, 1 - this.y * 0.2);
      this.shadow.position.set(this.x, 0.02, 0);
      this.shadow.scale.set(
        this.isSliding ? 1.15 : heightRatio,
        this.isSliding ? 1.45 : heightRatio,
        1
      );
      this.shadow.material.opacity = 0.52 * heightRatio;

      // Animate lightweight power-up auras
      const now = performance.now() * 0.001;
      if (this.immunityVisualActive && this.immunityShield) {
        const pulse = 1.0 + Math.sin(now * 9.0) * 0.06;
        this.immunityShield.scale.set(pulse, pulse, pulse);
        this.immunityShield.rotation.y += dt * 1.4;
      }
      if (this.magnetVisualActive && this.magnetRing) {
        const mPulse = 0.92 + Math.sin(now * 10.0) * 0.14;
        this.magnetRing.scale.set(mPulse, mPulse, 1);
      }

      this._animate(dt, worldSpeed, isDemoMode);
      this.updateHitbox();
    }

    _animate(dt, worldSpeed, isDemoMode) {
      const p = this.bodyParts;
      if (!p || !p.hips) return;

      if (this.caughtPose) {
        this.modelPivot.rotation.y += (Math.PI * 0.92 - this.modelPivot.rotation.y) * Math.min(1, dt * 8);
        this.modelPivot.rotation.z = Math.sin(performance.now() * 0.015) * 0.05;
        this.modelPivot.rotation.x = 0.06;
        p.hips.position.y = 0.86;
        p.leftArm.rotation.x = -2.2;
        p.rightArm.rotation.x = -2.0;
        p.leftArm.rotation.z = 0.3;
        p.rightArm.rotation.z = -0.3;
        if (p.leftElbow) p.leftElbow.rotation.x = -0.55;
        if (p.rightElbow) p.rightElbow.rotation.x = -0.55;
        p.leftLeg.rotation.x = 0.12;
        p.rightLeg.rotation.x = -0.18;
        if (p.leftKnee) p.leftKnee.rotation.x = 0.25;
        if (p.rightKnee) p.rightKnee.rotation.x = 0.25;
        p.head.rotation.x = -0.08;
        return;
      }

      const speedFactor = isDemoMode ? 9.5 : Math.max(9.5, worldSpeed * 0.72);
      this.runCycle += dt * speedFactor;

      const s = Math.sin(this.runCycle);
      const c = Math.cos(this.runCycle);

      if (this.isSliding) {
        this.modelPivot.position.y = -0.34;
        this.modelPivot.rotation.x = -1.05;
        this.modelPivot.rotation.z = this.bankAngle * 0.6;
        this.modelPivot.rotation.y = this.bankAngle * 0.4;
        p.hips.position.y = 0.62;
        p.head.rotation.x = 0.85;
        p.leftLeg.rotation.x = 1.1;
        p.rightLeg.rotation.x = 0.52;
        if (p.leftKnee) p.leftKnee.rotation.x = -0.15;
        if (p.rightKnee) p.rightKnee.rotation.x = -0.85;
        p.leftArm.rotation.x = -0.4;
        p.rightArm.rotation.x = 0.35;
        if (p.leftElbow) p.leftElbow.rotation.x = -0.6;
        if (p.rightElbow) p.rightElbow.rotation.x = -0.6;
        p.leftArm.rotation.z = 0.25;
        p.rightArm.rotation.z = -0.25;
      } else if (this.isJumping) {
        this.modelPivot.position.y = 0;
        const airTilt = Math.max(-0.25, Math.min(0.28, this.vy * 0.02));
        this.modelPivot.rotation.x = -0.18 - airTilt;
        this.modelPivot.rotation.z = this.bankAngle;
        this.modelPivot.rotation.y = this.bankAngle * 0.5;
        p.hips.position.y = 0.9;
        p.head.rotation.x = -0.06;
        p.leftLeg.rotation.x = -0.62;
        p.rightLeg.rotation.x = 0.46;
        if (p.leftKnee) p.leftKnee.rotation.x = 0.85;
        if (p.rightKnee) p.rightKnee.rotation.x = 0.55;
        p.leftArm.rotation.x = -1.25;
        p.rightArm.rotation.x = 0.65;
        if (p.leftElbow) p.leftElbow.rotation.x = -0.7;
        if (p.rightElbow) p.rightElbow.rotation.x = -0.7;
        p.leftArm.rotation.z = 0.26;
        p.rightArm.rotation.z = -0.26;
      } else {
        this.modelPivot.position.y = 0;
        const stumbleWobble = this.stumbleTimer > 0 ? Math.sin(this.stumbleTimer * 36) * 0.22 : 0;
        this.modelPivot.rotation.x = 0.16;
        this.modelPivot.rotation.z = this.bankAngle + stumbleWobble;
        this.modelPivot.rotation.y = this.bankAngle * 0.6 + c * 0.07;
        p.hips.position.y = 0.88 + Math.abs(c) * 0.075;
        p.head.rotation.x = -0.1 + Math.abs(c) * 0.03;

        // Natural running stride with knee & elbow bend!
        p.leftLeg.rotation.x = -s * 0.82;
        p.rightLeg.rotation.x = s * 0.82;
        if (p.leftKnee) p.leftKnee.rotation.x = Math.max(0.08, s * 0.88);
        if (p.rightKnee) p.rightKnee.rotation.x = Math.max(0.08, -s * 0.88);

        p.leftArm.rotation.x = s * 0.78;
        p.rightArm.rotation.x = -s * 0.78;
        if (p.leftElbow) p.leftElbow.rotation.x = -0.45 - Math.max(0, -s * 0.48);
        if (p.rightElbow) p.rightElbow.rotation.x = -0.45 - Math.max(0, s * 0.48);
        p.leftArm.rotation.z = 0.12;
        p.rightArm.rotation.z = -0.12;
        if (p.skirt) {
          p.skirt.rotation.x = Math.abs(s) * 0.06;
        }
      }
    }

    updateHitbox() {
      const halfW = 0.34;
      const height = this.isSliding ? 0.78 : 1.78;
      this.hitbox.minX = this.x - halfW;
      this.hitbox.maxX = this.x + halfW;
      this.hitbox.minY = this.y + 0.04;
      this.hitbox.maxY = this.y + height;
      this.hitbox.minZ = -0.28;
      this.hitbox.maxZ = 0.28;
    }

    getWorldHeadPosition(target) {
      target.set(this.x, this.y + (this.isSliding ? 1.1 : 2.1), 0);
      return target;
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

  RFSA.Player = Player;
})(window);
