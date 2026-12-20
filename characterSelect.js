/* ============================================================
   characterSelect.js — Interactive 3D Character Selection Screen
   Single shared WebGL context (scissor/viewport) rendering ALL 5
   upgraded procedural cartoon human characters simultaneously!
   ============================================================ */
(function (global) {
  'use strict';

  const RFSA = (global.RFSA = global.RFSA || {});

  class CharacterSelectScreen {
    constructor(options) {
      this.screenEl = document.getElementById('character-select-screen');
      this.canvasWrap = document.getElementById('char-select-canvas-wrap');
      this.gridEl = document.getElementById('char-select-grid');
      this.selectedNameEl = document.getElementById('selected-char-name');
      this.selectedRoleEl = document.getElementById('selected-char-role');
      this.continueBtn = document.getElementById('char-continue-btn');
      this.backBtn = document.getElementById('char-back-btn');
      this.hintToastEl = document.getElementById('char-select-toast');

      this.onContinue = options.onContinue;
      this.onBack = options.onBack;
      this.onSelectSound = options.onSelectSound;
      this.selectedId = options.initialSelectedId || 'areena_don';

      this.isOpen = false;
      this.rafId = null;
      this.lastTime = 0;
      this.elapsed = 0;
      this.entries = [];
      this._toastTimer = null;

      this._boundResize = () => this._resize();
      this._buildCards();
      this._initRenderer();
      this._bindUI();
      this.selectStudent(this.selectedId, true);
    }

    _buildCards() {
      this.gridEl.innerHTML = '';
      const roster = RFSA.CHARACTER_ROSTER || [];

      for (let i = 0; i < roster.length; i++) {
        const meta = roster[i];
        const card = document.createElement('div');
        card.className = 'char-card' + (meta.playable ? ' is-student' : ' is-teacher');
        card.dataset.charId = meta.id;
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.setAttribute(
          'aria-label',
          meta.playable ? `Select ${meta.name}` : `${meta.name} — Teacher and permanent chaser`
        );
        card.style.setProperty('--char-accent', meta.accent);

        const badge = document.createElement('div');
        badge.className = meta.playable ? 'char-badge badge-selected' : 'char-badge badge-teacher';
        badge.textContent = meta.playable ? 'SELECTED ✓' : 'TEACHER • CHASER';
        card.appendChild(badge);

        const viewport = document.createElement('div');
        viewport.className = 'char-viewport';
        card.appendChild(viewport);

        const rotateHint = document.createElement('div');
        rotateHint.className = 'char-rotate-hint';
        rotateHint.textContent = '↔ Drag to rotate';
        viewport.appendChild(rotateHint);

        const info = document.createElement('div');
        info.className = 'char-info';

        const nameEl = document.createElement('div');
        nameEl.className = 'char-name';
        nameEl.textContent = meta.name;

        const roleEl = document.createElement('div');
        roleEl.className = 'char-role';
        roleEl.textContent = meta.playable ? 'Available • Student' : 'Permanent Chaser';

        info.appendChild(nameEl);
        info.appendChild(roleEl);
        card.appendChild(info);

        this.gridEl.appendChild(card);

        this.entries.push({
          meta: meta,
          cardEl: card,
          viewportEl: viewport,
          scene: null,
          camera: null,
          model: null,
          turntable: null,
          ringMat: null,
          yaw: 0,
          targetYaw: 0,
          dragging: false,
          dragMoved: false,
          dragStartX: 0,
          dragStartYaw: 0,
          bounceTimer: 0,
          waveTimer: 0,
          idlePhase: i * 1.15
        });
      }
    }

    _initRenderer() {
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      if (THREE.sRGBEncoding) this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.setScissorTest(true);
      this.renderer.setClearColor(0x000000, 0);
      this.canvasWrap.appendChild(this.renderer.domElement);

      for (let i = 0; i < this.entries.length; i++) {
        const entry = this.entries[i];
        const scene = new THREE.Scene();

        const camera = new THREE.PerspectiveCamera(34, 0.72, 0.1, 25);
        camera.position.set(0, 1.05, 4.15);
        camera.lookAt(0, 0.94, 0);

        const hemi = new THREE.HemisphereLight(0xffffff, 0x8ea4be, 1.18);
        scene.add(hemi);
        const keyLight = new THREE.DirectionalLight(0xfff9ee, 0.95);
        keyLight.position.set(2.5, 4.0, 4.5);
        scene.add(keyLight);
        const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
        rimLight.position.set(-2.5, 2.8, -3.2);
        scene.add(rimLight);

        const turntable = new THREE.Group();
        scene.add(turntable);

        const pedGeo = new THREE.CylinderGeometry(0.68, 0.76, 0.11, 24);
        const pedMat = new THREE.MeshStandardMaterial({
          color: entry.meta.playable ? 0x1e293b : 0x3b1f24,
          roughness: 0.45,
          metalness: 0.35
        });
        const pedestal = new THREE.Mesh(pedGeo, pedMat);
        pedestal.position.y = -0.055;
        turntable.add(pedestal);

        const ringGeo = new THREE.RingGeometry(0.6, 0.71, 32);
        const ringMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(entry.meta.accent),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: entry.meta.playable ? 0.35 : 0.85
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.008;
        turntable.add(ring);

        const built = RFSA.buildCharacterModel(entry.meta.id, {
          showProps: entry.meta.id === 'sir_ashraf'
        });
        built.root.position.y = 0.0;
        turntable.add(built.root);

        entry.scene = scene;
        entry.camera = camera;
        entry.turntable = turntable;
        entry.model = built;
        entry.ringMat = ringMat;
      }
    }

    _bindUI() {
      for (let i = 0; i < this.entries.length; i++) {
        const entry = this.entries[i];
        const card = entry.cardEl;

        card.addEventListener('pointerdown', (e) => {
          entry.dragging = true;
          entry.dragMoved = false;
          entry.dragStartX = e.clientX;
          entry.dragStartYaw = entry.targetYaw;
          try {
            card.setPointerCapture(e.pointerId);
          } catch (_err) {}
        });

        card.addEventListener('pointermove', (e) => {
          if (!entry.dragging) return;
          const dx = e.clientX - entry.dragStartX;
          if (Math.abs(dx) > 6) entry.dragMoved = true;
          entry.targetYaw = entry.dragStartYaw + dx * 0.015;
        });

        const endDrag = () => {
          if (!entry.dragging) return;
          entry.dragging = false;
          if (!entry.dragMoved) {
            this._handleCardTap(entry);
          }
        };

        card.addEventListener('pointerup', endDrag);
        card.addEventListener('pointercancel', endDrag);

        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this._handleCardTap(entry);
          }
        });
      }

      this.continueBtn.addEventListener('click', () => {
        if (this.onContinue) this.onContinue(this.selectedId);
      });

      this.backBtn.addEventListener('click', () => {
        if (this.onBack) this.onBack();
      });

      window.addEventListener('resize', this._boundResize);
    }

    _handleCardTap(entry) {
      if (entry.meta.playable) {
        this.selectStudent(entry.meta.id, false);
        if (this.onSelectSound) this.onSelectSound();
      } else {
        entry.waveTimer = 1.1;
        entry.bounceTimer = 0.45;
        this._showToast('Sir Ashraf is the permanent chasing teacher! Select a student to run.');
        if (this.onSelectSound) this.onSelectSound();
      }
    }

    _showToast(msg) {
      if (!this.hintToastEl) return;
      this.hintToastEl.textContent = msg;
      this.hintToastEl.classList.remove('hidden');
      if (this._toastTimer) clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        this.hintToastEl.classList.add('hidden');
      }, 2400);
    }

    selectStudent(id, silent) {
      const meta = RFSA.getCharacterMeta(id);
      const validId = meta && meta.playable ? meta.id : 'areena_don';
      this.selectedId = validId;

      for (let i = 0; i < this.entries.length; i++) {
        const e = this.entries[i];
        const isSelected = e.meta.id === validId;
        e.cardEl.classList.toggle('selected', isSelected);
        if (e.ringMat) {
          e.ringMat.opacity = isSelected ? 0.98 : e.meta.playable ? 0.28 : 0.72;
        }
        if (isSelected && !silent) {
          e.bounceTimer = 0.55;
          e.waveTimer = 0.95;
          e.targetYaw = Math.round(e.targetYaw / (Math.PI * 2)) * (Math.PI * 2);
        }
      }

      const activeMeta = RFSA.getCharacterMeta(validId);
      if (this.selectedNameEl) this.selectedNameEl.textContent = activeMeta.name;
      if (this.selectedRoleEl) this.selectedRoleEl.textContent = activeMeta.tagline;
    }

    show() {
      this.isOpen = true;
      this.screenEl.classList.remove('hidden');
      this._resize();
      for (let i = 0; i < this.entries.length; i++) {
        this.entries[i].yaw = 0;
        this.entries[i].targetYaw = 0;
      }
      this.lastTime = performance.now();
      if (this.rafId === null) {
        this._loop(this.lastTime);
      }
    }

    hide() {
      this.isOpen = false;
      this.screenEl.classList.add('hidden');
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    _resize() {
      if (!this.isOpen) return;
      const w = this.canvasWrap.clientWidth || window.innerWidth;
      const h = this.canvasWrap.clientHeight || window.innerHeight;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h, false);
      this.renderer.domElement.style.width = w + 'px';
      this.renderer.domElement.style.height = h + 'px';
    }

    _animateEntry(entry, dt) {
      const p = entry.model && entry.model.parts;
      if (!p || !p.hips) return;

      const t = this.elapsed + entry.idlePhase;
      const isSelected = entry.meta.id === this.selectedId;

      entry.yaw += (entry.targetYaw - entry.yaw) * Math.min(1, dt * 10);
      entry.turntable.rotation.y = entry.yaw;

      let hopY = 0;
      if (entry.bounceTimer > 0) {
        entry.bounceTimer = Math.max(0, entry.bounceTimer - dt);
        hopY = Math.sin((entry.bounceTimer / 0.55) * Math.PI) * 0.24;
      }
      entry.model.root.position.y = hopY;

      p.hips.position.y = 0.88 + Math.sin(t * 2.2) * 0.018;
      p.head.rotation.y = Math.sin(t * 1.1) * 0.1;
      p.head.rotation.x = Math.sin(t * 1.8) * 0.035;
      p.leftLeg.rotation.x = 0.02 * Math.sin(t * 1.5);
      p.rightLeg.rotation.x = -0.02 * Math.sin(t * 1.5);
      if (p.leftKnee) p.leftKnee.rotation.x = 0.04;
      if (p.rightKnee) p.rightKnee.rotation.x = 0.04;

      if (entry.meta.id === 'sir_ashraf') {
        p.leftArm.rotation.x = -0.38 + Math.sin(t * 1.8) * 0.05;
        if (p.leftElbow) p.leftElbow.rotation.x = -0.62;
        p.leftArm.rotation.z = 0.14;
        if (entry.waveTimer > 0) {
          entry.waveTimer = Math.max(0, entry.waveTimer - dt);
          p.rightArm.rotation.x = -1.75 + Math.sin(this.elapsed * 20) * 0.35;
        } else {
          p.rightArm.rotation.x = -0.52 + Math.sin(t * 2.4) * 0.12;
        }
        if (p.rightElbow) p.rightElbow.rotation.x = -0.36;
        p.rightArm.rotation.z = -0.14;
      } else if (entry.waveTimer > 0) {
        entry.waveTimer = Math.max(0, entry.waveTimer - dt);
        p.rightArm.rotation.x = -2.15;
        p.rightArm.rotation.z = -0.35 + Math.sin(this.elapsed * 16) * 0.22;
        if (p.rightElbow) p.rightElbow.rotation.x = -0.45;
        p.leftArm.rotation.x = -0.15;
        p.leftArm.rotation.z = 0.16;
        if (p.leftElbow) p.leftElbow.rotation.x = -0.18;
      } else {
        const amp = isSelected ? 0.08 : 0.04;
        p.rightArm.rotation.x = Math.sin(t * 1.9) * amp;
        p.leftArm.rotation.x = -Math.sin(t * 1.9) * amp;
        if (p.rightElbow) p.rightElbow.rotation.x = -0.18;
        if (p.leftElbow) p.leftElbow.rotation.x = -0.18;
        p.rightArm.rotation.z = -0.14;
        p.leftArm.rotation.z = 0.14;
      }
    }

    _loop(now) {
      if (!this.isOpen) return;
      this.rafId = requestAnimationFrame((t) => this._loop(t));

      const dt = Math.min(0.05, Math.max(0.0001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.elapsed += dt;

      const wrapRect = this.canvasWrap.getBoundingClientRect();
      const canvasH = wrapRect.height;

      this.renderer.setScissorTest(false);
      this.renderer.clear(true, true, true);
      this.renderer.setScissorTest(true);

      for (let i = 0; i < this.entries.length; i++) {
        const entry = this.entries[i];
        this._animateEntry(entry, dt);

        const rect = entry.viewportEl.getBoundingClientRect();
        if (rect.width < 10 || rect.height < 10) continue;
        if (rect.bottom < wrapRect.top || rect.top > wrapRect.bottom) continue;

        const left = Math.round(rect.left - wrapRect.left);
        const bottom = Math.round(canvasH - (rect.bottom - wrapRect.top));
        const width = Math.round(rect.width);
        const height = Math.round(rect.height);

        const aspect = width / Math.max(1, height);
        entry.camera.aspect = aspect;
        entry.camera.position.z = aspect < 0.65 ? 4.9 : aspect > 1.1 ? 3.55 : 4.05;
        entry.camera.position.y = aspect > 1.1 ? 1.02 : 1.05;
        entry.camera.lookAt(0, 0.94, 0);
        entry.camera.updateProjectionMatrix();

        this.renderer.setViewport(left, bottom, width, height);
        this.renderer.setScissor(left, bottom, width, height);
        this.renderer.render(entry.scene, entry.camera);
      }
    }

    dispose() {
      this.hide();
      window.removeEventListener('resize', this._boundResize);
      for (let i = 0; i < this.entries.length; i++) {
        if (this.entries[i].model && this.entries[i].model.dispose) {
          this.entries[i].model.dispose();
        }
      }
      if (this.renderer) {
        this.renderer.dispose();
        if (this.renderer.domElement && this.renderer.domElement.parentNode) {
          this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
        }
      }
    }
  }

  RFSA.CharacterSelectScreen = CharacterSelectScreen;
})(window);
