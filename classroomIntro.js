/* ============================================================
   classroomIntro.js — 3D Classroom Introduction Animation
   Uses upgraded procedural cartoon Sir Ashraf & selected student
   with natural elbow/knee bending during confront & dash!
   ============================================================ */
(function (global) {
  'use strict';

  const RFSA = (global.RFSA = global.RFSA || {});

  const INTRO_SCENARIOS = [
    {
      id: 'assignment',
      sirLine: 'Assignment kaha hai tumhari?',
      studentLine: 'UH OH... RUN!!'
    },
    {
      id: 'presentation',
      sirLine: 'Idhar aao, is topic par presentation do!',
      studentLine: 'PRESENTATION?! NOPE!!'
    },
    {
      id: 'attendance',
      sirLine: 'Ap last class mein kyun nahi thay?',
      studentLine: 'CAUGHT! GOTTA RUN!!'
    },
    {
      id: 'question',
      sirLine: 'Zara idhar aao, mujhe tumse kuch poochna hai!',
      studentLine: 'NOT TODAY! BYE!!'
    },
    {
      id: 'surprise_test',
      sirLine: 'Aaj surprise test hai, sab apni seats par baith jao!',
      studentLine: 'SURPRISE TEST?! ESCAPE!!'
    }
  ];

  class ClassroomIntro {
    constructor(options) {
      this.overlayEl = document.getElementById('classroom-intro-overlay');
      this.subtitleEl = document.getElementById('intro-subtitle');
      this.speakerEl = document.getElementById('intro-speaker');
      this.skipBtn = document.getElementById('intro-skip-btn');

      this.active = false;
      this.elapsed = 0;
      this.duration = 3.4;
      this.onComplete = options && options.onComplete;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xf6ead6);
      this.scene.fog = new THREE.Fog(0xf6ead6, 12, 26);

      this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.2, 60);

      this._resources = [];
      this._studentModel = null;
      this._teacherModel = null;
      this._studentName = 'Student';
      this._floatingPages = [];

      this._buildClassroom();
      this._buildTeacher();

      if (this.skipBtn) {
        this.skipBtn.addEventListener('click', () => this.finish());
      }
    }

    _track(r) {
      this._resources.push(r);
      return r;
    }

    _mat(color, roughness) {
      return this._track(
        new THREE.MeshStandardMaterial({
          color: color,
          roughness: roughness !== undefined ? roughness : 0.85,
          metalness: 0.02
        })
      );
    }

    _createChalkboardTexture() {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#1f4d3b';
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(28, 30, 456, 196);

      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 42px "Trebuchet MS", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ASSIGNMENT DUE', 256, 86);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 54px "Trebuchet MS", Arial, sans-serif';
      ctx.fillText('TODAY!', 256, 148);

      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 26px "Trebuchet MS", Arial, sans-serif';
      ctx.fillText('NO EXCUSES — SIR ASHRAF', 256, 204);

      const tex = new THREE.CanvasTexture(canvas);
      tex.needsUpdate = true;
      return this._track(tex);
    }

    _buildClassroom() {
      const hemi = new THREE.HemisphereLight(0xfffaf0, 0xb89f82, 1.05);
      this.scene.add(hemi);
      const sun = new THREE.DirectionalLight(0xfff5dc, 0.95);
      sun.position.set(6, 7, 5);
      this.scene.add(sun);

      const floor = new THREE.Mesh(this._track(new THREE.PlaneGeometry(16, 16)), this._mat(0xc8a47a, 0.88));
      floor.rotation.x = -Math.PI / 2;
      this.scene.add(floor);

      const mWall = this._mat(0xf5ead5, 0.95);
      const backWall = new THREE.Mesh(this._track(new THREE.BoxGeometry(16, 6.2, 0.3)), mWall);
      backWall.position.set(0, 3.1, -5.2);
      this.scene.add(backWall);

      const boardFrame = new THREE.Mesh(this._track(new THREE.BoxGeometry(5.6, 2.75, 0.16)), this._mat(0x7c4a26, 0.78));
      boardFrame.position.set(-0.2, 2.85, -5.0);
      this.scene.add(boardFrame);

      const boardFace = new THREE.Mesh(
        this._track(new THREE.PlaneGeometry(5.2, 2.4)),
        this._track(new THREE.MeshBasicMaterial({ map: this._createChalkboardTexture() }))
      );
      boardFace.position.set(-0.2, 2.85, -4.9);
      this.scene.add(boardFace);

      const leftWall = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.3, 6.2, 16)), mWall);
      leftWall.position.set(-6.4, 3.1, 0);
      this.scene.add(leftWall);

      const mWindow = this._track(new THREE.MeshBasicMaterial({ color: 0xbde4ff }));
      for (let i = 0; i < 2; i++) {
        const win = new THREE.Mesh(this._track(new THREE.PlaneGeometry(2.6, 2.2)), mWindow);
        win.position.set(-6.22, 3.0, -2.0 + i * 4.2);
        win.rotation.y = Math.PI / 2;
        this.scene.add(win);
      }

      const rightWallBack = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.3, 6.2, 6.2)), mWall);
      rightWallBack.position.set(5.4, 3.1, -2.2);
      this.scene.add(rightWallBack);

      const doorGlow = new THREE.Mesh(
        this._track(new THREE.PlaneGeometry(2.4, 3.6)),
        this._track(new THREE.MeshBasicMaterial({ color: 0x9bd7fb, side: THREE.DoubleSide }))
      );
      doorGlow.position.set(5.28, 1.8, 2.1);
      doorGlow.rotation.y = -Math.PI / 2;
      this.scene.add(doorGlow);

      const doorFrame = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.24, 3.7, 0.16)), this._mat(0x7c4a26, 0.8));
      doorFrame.position.set(5.25, 1.85, 0.9);
      this.scene.add(doorFrame);

      const desk = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.4, 0.95, 1.0)), this._mat(0x8d5a34, 0.8));
      desk.position.set(-2.6, 0.475, -3.2);
      this.scene.add(desk);

      const mDeskTop = this._mat(0xd7b287, 0.82);
      const mDeskLeg = this._mat(0x334155, 0.6);
      const deskCoords = [[-3.4, 0.8], [-3.4, 2.9], [3.1, -1.6]];
      for (let i = 0; i < deskCoords.length; i++) {
        const dx = deskCoords[i][0];
        const dz = deskCoords[i][1];
        const top = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.3, 0.1, 0.8)), mDeskTop);
        top.position.set(dx, 0.86, dz);
        const leg = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.1, 0.82, 0.6)), mDeskLeg);
        leg.position.set(dx, 0.41, dz);
        this.scene.add(top, leg);
      }

      const gPage = this._track(new THREE.PlaneGeometry(0.42, 0.54));
      const mPage = this._track(new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.45 }));
      for (let i = 0; i < 6; i++) {
        const pg = new THREE.Mesh(gPage, mPage);
        pg.position.set(-1.5 + i * 0.7, 1.5 + (i % 3) * 0.55, -2.5 + (i % 2) * 1.4);
        pg.userData.phase = i * 1.1;
        pg.userData.baseY = pg.position.y;
        this._floatingPages.push(pg);
        this.scene.add(pg);
      }
    }

    _buildTeacher() {
      this._teacherModel = RFSA.buildCharacterModel('sir_ashraf', { showProps: true });
      this.scene.add(this._teacherModel.root);
    }

    setStudent(characterId) {
      if (this._studentModel) {
        this.scene.remove(this._studentModel.root);
        if (this._studentModel.dispose) this._studentModel.dispose();
        this._studentModel = null;
      }

      const meta = RFSA.getCharacterMeta(characterId);
      const safeId = meta.playable ? meta.id : 'areena_don';
      this._studentName = meta.name;
      this._studentModel = RFSA.buildCharacterModel(safeId, { showProps: false });
      this.scene.add(this._studentModel.root);
    }

    _pickScenario() {
      let idx = Math.floor(Math.random() * INTRO_SCENARIOS.length);
      if (INTRO_SCENARIOS.length > 1 && idx === this._lastScenarioIdx) {
        idx = (idx + 1 + Math.floor(Math.random() * (INTRO_SCENARIOS.length - 1))) % INTRO_SCENARIOS.length;
      }
      this._lastScenarioIdx = idx;
      return INTRO_SCENARIOS[idx];
    }

    start(characterId) {
      this.setStudent(characterId);
      this.active = true;
      this.elapsed = 0;
      this._currentScenario = this._pickScenario();

      if (this._teacherModel) {
        this._teacherModel.root.position.set(-0.9, 0, -2.4);
        this._teacherModel.root.rotation.set(0, 0.28, 0);
      }

      if (this._studentModel) {
        this._studentModel.root.position.set(0.8, 0, -0.35);
        this._studentModel.root.rotation.set(0, -0.45, 0);
      }

      if (this.overlayEl) this.overlayEl.classList.remove('hidden');
      this._setSubtitle('SIR ASHRAF', this._currentScenario.sirLine);
    }

    _setSubtitle(speaker, line) {
      if (this.speakerEl) this.speakerEl.textContent = speaker;
      if (this.subtitleEl) this.subtitleEl.textContent = line;
    }

    finish() {
      if (!this.active) return;
      this.active = false;
      if (this.overlayEl) this.overlayEl.classList.add('hidden');
      if (this.onComplete) this.onComplete();
    }

    update(dt, renderer, width, height) {
      if (!this.active) return;
      this.elapsed += dt;
      const t = this.elapsed;

      this.camera.aspect = width / Math.max(1, height);
      this.camera.updateProjectionMatrix();

      const sp = this._studentModel && this._studentModel.parts;
      const tp = this._teacherModel && this._teacherModel.parts;

      for (let i = 0; i < this._floatingPages.length; i++) {
        const pg = this._floatingPages[i];
        pg.position.y = pg.userData.baseY + Math.sin(t * 2.8 + pg.userData.phase) * 0.22;
        pg.rotation.x = Math.sin(t * 2.2 + pg.userData.phase) * 0.5;
        pg.rotation.y = t * 1.4 + pg.userData.phase;
      }

      if (!this._studentModel || !this._teacherModel) {
        renderer.render(this.scene, this.camera);
        if (t >= this.duration) this.finish();
        return;
      }

      if (!sp || !tp || !sp.hips || !tp.hips) {
        // GLB-safe classroom animation (no skeleton/parts required)
        if (t < 1.25) {
          this.camera.position.set(0.15 + t * 0.2, 1.95, 3.85 - t * 0.3);
          this.camera.lookAt(0.0, 1.25, -1.5);
          this._teacherModel.root.position.y = Math.abs(Math.sin(t * 8)) * 0.04;
          this._studentModel.root.position.y = Math.sin(t * 5) * 0.02;
        } else if (t < 2.05) {
          const line = (this._currentScenario && this._currentScenario.studentLine) || 'UH OH... RUN!!';
          this._setSubtitle(this._studentName.toUpperCase(), line);
          const k = (t - 1.25) / 0.8;
          this.camera.position.set(0.4 + k * 0.8, 2.05, 3.45 + k * 0.4);
          this.camera.lookAt(0.9 + k * 0.8, 1.3, -1.0);
          this._studentModel.root.rotation.y = -0.45 + k * 2.0;
          this._studentModel.root.position.y = Math.abs(Math.sin(k * Math.PI * 2)) * 0.12;
          this._teacherModel.root.rotation.y = 0.28 + k * 1.1;
          this._teacherModel.root.position.y = Math.abs(Math.sin(t * 10)) * 0.05;
        } else {
          const r = t - 2.05;
          const runCycle = r * 14.5;
          const s = Math.sin(runCycle);
          const c = Math.cos(runCycle);
          this._studentModel.root.position.x = 0.8 + r * 4.2;
          this._studentModel.root.position.z = -0.35 + r * 1.65;
          this._studentModel.root.position.y = Math.abs(c) * 0.09;
          this._studentModel.root.rotation.y = Math.PI * 0.42;
          this._studentModel.root.rotation.z = s * 0.04;
          this._teacherModel.root.position.x = -0.9 + r * 3.8;
          this._teacherModel.root.position.z = -2.4 + r * 2.55;
          this._teacherModel.root.position.y = Math.abs(c) * 0.09;
          this._teacherModel.root.rotation.y = Math.PI * 0.36;
          this._teacherModel.root.rotation.z = -s * 0.04;
          this.camera.position.set(1.2 + r * 1.1, 2.0, 3.85 + r * 0.3);
          this.camera.lookAt(1.7 + r * 2.1, 1.25, -0.4 + r * 1.2);
        }
        renderer.render(this.scene, this.camera);
        if (t >= this.duration) this.finish();
        return;
      }

      if (t < 1.25) {
        this.camera.position.set(0.15 + t * 0.2, 2.05, 3.85 - t * 0.3);
        this.camera.lookAt(0.0, 1.45, -1.6);

        tp.hips.position.y = 0.88;
        tp.rightArm.rotation.x = -1.9 + Math.sin(t * 14) * 0.28;
        if (tp.rightElbow) tp.rightElbow.rotation.x = -0.35;
        tp.leftArm.rotation.x = -0.45;
        if (tp.leftElbow) tp.leftElbow.rotation.x = -0.65;
        tp.leftLeg.rotation.x = 0.08;
        tp.rightLeg.rotation.x = -0.08;

        sp.hips.position.y = 0.88 + Math.sin(t * 6) * 0.03;
        sp.head.rotation.y = 0.2;
        sp.leftArm.rotation.x = -0.6 + Math.sin(t * 12) * 0.1;
        sp.rightArm.rotation.x = -0.5;
        if (sp.leftElbow) sp.leftElbow.rotation.x = -0.45;
        if (sp.rightElbow) sp.rightElbow.rotation.x = -0.45;
        sp.leftLeg.rotation.x = 0;
        sp.rightLeg.rotation.x = 0;
      } else if (t < 2.05) {
        this._setSubtitle(this._studentName.toUpperCase(), 'UH OH... RUN!!');
        const k = (t - 1.25) / 0.8;

        this.camera.position.set(0.4 + k * 0.8, 2.15, 3.45 + k * 0.4);
        this.camera.lookAt(0.9 + k * 0.8, 1.45, -1.0);

        this._studentModel.root.rotation.y = -0.45 + k * 2.0;
        sp.hips.position.y = 0.88 + Math.abs(Math.sin(k * Math.PI * 2)) * 0.12;
        sp.leftArm.rotation.x = -2.0;
        sp.rightArm.rotation.x = -1.85;

        tp.rightArm.rotation.x = -2.25 + Math.sin(t * 22) * 0.35;
        this._teacherModel.root.rotation.y = 0.28 + k * 1.1;
      } else {
        const r = t - 2.05;
        const runCycle = r * 14.5;
        const s = Math.sin(runCycle);
        const c = Math.cos(runCycle);

        this._studentModel.root.position.x = 0.8 + r * 4.2;
        this._studentModel.root.position.z = -0.35 + r * 1.65;
        this._studentModel.root.rotation.y = Math.PI * 0.42;

        sp.hips.position.y = 0.88 + Math.abs(c) * 0.09;
        sp.leftLeg.rotation.x = -s * 0.85;
        sp.rightLeg.rotation.x = s * 0.85;
        if (sp.leftKnee) sp.leftKnee.rotation.x = Math.max(0.08, s * 0.85);
        if (sp.rightKnee) sp.rightKnee.rotation.x = Math.max(0.08, -s * 0.85);
        sp.leftArm.rotation.x = s * 0.82;
        sp.rightArm.rotation.x = -s * 0.82;
        if (sp.leftElbow) sp.leftElbow.rotation.x = -0.45;
        if (sp.rightElbow) sp.rightElbow.rotation.x = -0.45;

        this._teacherModel.root.position.x = -0.9 + r * 3.8;
        this._teacherModel.root.position.z = -2.4 + r * 2.55;
        this._teacherModel.root.rotation.y = Math.PI * 0.36;

        tp.hips.position.y = 0.88 + Math.abs(c) * 0.1;
        tp.leftLeg.rotation.x = -s * 0.85;
        tp.rightLeg.rotation.x = s * 0.85;
        if (tp.leftKnee) tp.leftKnee.rotation.x = Math.max(0.1, s * 0.82);
        if (tp.rightKnee) tp.rightKnee.rotation.x = Math.max(0.1, -s * 0.82);
        tp.rightArm.rotation.x = -1.6 + Math.sin(runCycle * 1.3) * 0.45;
        tp.leftArm.rotation.x = -0.5 + s * 0.25;

        this.camera.position.set(1.2 + r * 1.1, 2.1, 3.85 + r * 0.3);
        this.camera.lookAt(1.7 + r * 2.1, 1.4, -0.4 + r * 1.2);
      }

      renderer.render(this.scene, this.camera);

      if (t >= this.duration) {
        this.finish();
      }
    }

    dispose() {
      if (this._studentModel && this._studentModel.dispose) this._studentModel.dispose();
      if (this._teacherModel && this._teacherModel.dispose) this._teacherModel.dispose();
      for (let i = 0; i < this._resources.length; i++) {
        if (this._resources[i] && this._resources[i].dispose) this._resources[i].dispose();
      }
      this._resources.length = 0;
    }
  }

  RFSA.ClassroomIntro = ClassroomIntro;
})(window);
