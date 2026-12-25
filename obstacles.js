/* ============================================================
   obstacles.js — Object-Pooled Obstacles & Fair Wave Spawner
   ============================================================ */
(function (global) {
  'use strict';

  const RFSA = (global.RFSA = global.RFSA || {});

  class ObstacleManager {
    constructor(scene, config) {
      this.scene = scene;
      this.laneWidth = (config && config.laneWidth) || 2.6;
      this.lanes = [-this.laneWidth, 0, this.laneWidth];
      this.shadowTexture = (config && config.shadowTexture) || null;
      this.spawnZ = -135;
      this.despawnZ = 16;

      this._resources = [];
      this.pools = {
        barrier: [],
        low: [],
        overhead: [],
        stationary: [],
        bus: []
      };
      this.active = [];
      this.spawnDistanceAcc = 0;
      this.nextSpawnGap = 24;
      this.onWaveSpawned = (config && config.onWaveSpawned) || null;

      this._initSharedAssets();
      this._buildPools();
    }

    _track(res) {
      this._resources.push(res);
      return res;
    }

    _createQuizTexture() {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 192;
      const ctx = c.getContext('2d');

      // Oversized crisp white quiz sheet
      ctx.fillStyle = '#fffef9';
      ctx.fillRect(0, 0, 256, 192);
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, 248, 184);

      // Bold red QUIZ header banner
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(14, 14, 228, 52);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 42px "Trebuchet MS", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('QUIZ !', 128, 41);

      // Big question marks & multiple-choice A/B/C/D bubbles
      ctx.fillStyle = '#b91c1c';
      ctx.font = 'bold 46px "Trebuchet MS", Arial, sans-serif';
      ctx.fillText('?', 46, 114);
      ctx.fillText('?', 210, 114);

      const opts = ['A', 'B', 'C', 'D'];
      ctx.font = 'bold 20px "Trebuchet MS", Arial, sans-serif';
      for (let i = 0; i < 4; i++) {
        const bx = 94 + (i % 2) * 68;
        const by = 98 + Math.floor(i / 2) * 44;
        ctx.fillStyle = i === 1 ? '#fee2e2' : '#f1f5f9';
        ctx.strokeStyle = i === 1 ? '#dc2626' : '#334155';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(bx, by, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.fillText(opts[i], bx, by + 1);
      }

      // Red "NO CHEATING" bottom strip
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(36, 164, 184, 18);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 12px "Trebuchet MS", Arial, sans-serif';
      ctx.fillText('SURPRISE TEST', 128, 173);

      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return this._track(tex);
    }

    _createPresentationTexture() {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 384;
      const ctx = c.getContext('2d');

      // Clean professional-cartoon slide canvas
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 512, 384);

      // Bold purple/indigo header
      ctx.fillStyle = '#4f46e5';
      ctx.fillRect(0, 0, 512, 84);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 46px "Trebuchet MS", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PRESENTATION', 256, 44);

      // Colorful bar chart graphic (left)
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(34, 118, 224, 210);
      const bars = [
        [62, 130, '#3b82f6'],
        [108, 185, '#10b981'],
        [154, 95, '#f59e0b'],
        [200, 160, '#ef4444']
      ];
      bars.forEach((b) => {
        ctx.fillStyle = b[2];
        ctx.fillRect(b[0], 308 - b[1], 32, b[1]);
      });

      // Colorful pie chart graphic (right)
      ctx.beginPath();
      ctx.moveTo(382, 206);
      ctx.arc(382, 206, 74, 0, Math.PI * 1.15);
      ctx.closePath();
      ctx.fillStyle = '#3b82f6';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(382, 206);
      ctx.arc(382, 206, 74, Math.PI * 1.15, Math.PI * 1.7);
      ctx.closePath();
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(382, 206);
      ctx.arc(382, 206, 74, Math.PI * 1.7, Math.PI * 2);
      ctx.closePath();
      ctx.fillStyle = '#ef4444';
      ctx.fill();

      // Slide caption & projector stand icon
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 26px "Trebuchet MS", Arial, sans-serif';
      ctx.fillText('NEXT SLIDE →', 382, 314);

      // Thick dark border frame
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 502, 374);

      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return this._track(tex);
    }

    _createStripeTexture(colorA, colorB, labelText) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 96;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = colorA;
      ctx.fillRect(0, 0, 256, 96);

      ctx.fillStyle = colorB;
      for (let x = -96; x < 320; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 24, 0);
        ctx.lineTo(x - 16, 96);
        ctx.lineTo(x - 40, 96);
        ctx.closePath();
        ctx.fill();
      }

      if (labelText) {
        ctx.fillStyle = 'rgba(20, 30, 48, 0.92)';
        ctx.fillRect(48, 22, 160, 52);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 4;
        ctx.strokeRect(48, 22, 160, 52);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 30px "Trebuchet MS", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelText, 128, 49);
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.needsUpdate = true;
      return this._track(tex);
    }

    _initSharedAssets() {
      // Materials (university-themed QUIZ / PRESENTATION / ASSIGNMENT obstacles!)
      this.mQuizFace = this._track(
        new THREE.MeshStandardMaterial({
          map: this._createQuizTexture(),
          roughness: 0.42
        })
      );
      this.mPresentationFace = this._track(
        new THREE.MeshStandardMaterial({
          map: this._createPresentationTexture(),
          roughness: 0.36
        })
      );
      this.mBarrierStripe = this.mQuizFace;
      this.mBoardFrame = this._track(
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.35 })
      );
      this.mBookRed = this._track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 }));
      this.mBookBlue = this._track(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.6 }));
      this.mBookGreen = this._track(new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.6 }));
      this.mOverheadBanner = this._track(
        new THREE.MeshStandardMaterial({
          map: this._createStripeTexture('#facc15', '#1e293b', 'SLIDE ▼'),
          roughness: 0.55
        })
      );
      this.mAssignmentSign = this._track(
        new THREE.MeshStandardMaterial({
          map: this._createStripeTexture('#3b82f6', '#eff6ff', 'ASSIGNMENT'),
          roughness: 0.55
        })
      );
      this.mPresentationSign = this._track(
        new THREE.MeshStandardMaterial({
          map: this._createStripeTexture('#8b5cf6', '#f5f3ff', 'PRESENT'),
          roughness: 0.55
        })
      );
      this.mMetal = this._track(
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.4, flatShading: true })
      );
      this.mBeacon = this._track(
        new THREE.MeshBasicMaterial({ color: 0xffc300 })
      );
      this.mCrate = this._track(
        new THREE.MeshStandardMaterial({ color: 0xb07246, roughness: 0.85, flatShading: true })
      );
      this.mCrateDark = this._track(
        new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.88, flatShading: true })
      );
      this.mCone = this._track(
        new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.6, flatShading: true })
      );
      this.mWhite = this._track(
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55, flatShading: true })
      );
      this.mVanBodies = [
        this._track(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.52, metalness: 0.15, flatShading: true })),
        this._track(new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.52, metalness: 0.15, flatShading: true })),
        this._track(new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.52, metalness: 0.15, flatShading: true }))
      ];
      this.mGlass = this._track(
        new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.2, metalness: 0.45 })
      );
      this.mTire = this._track(
        new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9, flatShading: true })
      );
      this.mHeadlight = this._track(
        new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
      );
      this.mShadow = this._track(
        new THREE.MeshBasicMaterial({
          map: this.shadowTexture,
          color: this.shadowTexture ? 0xffffff : 0x0f172a,
          transparent: true,
          opacity: this.shadowTexture ? 0.5 : 0.22,
          depthWrite: false
        })
      );

      // Shared geometries
      this.gShadowSmall = this._track(new THREE.PlaneGeometry(2.2, 1.1));
      this.gShadowVan = this._track(new THREE.PlaneGeometry(2.5, 4.9));
      this.gBarrierBoard = this._track(new THREE.BoxGeometry(2.15, 0.54, 0.22));
      this.gBarrierLeg = this._track(new THREE.BoxGeometry(0.14, 1.05, 0.14));
      this.gBarrierFoot = this._track(new THREE.BoxGeometry(0.18, 0.1, 0.72));
      this.gBeacon = this._track(new THREE.BoxGeometry(0.24, 0.18, 0.18));

      this.gCrate = this._track(new THREE.BoxGeometry(1.75, 0.74, 0.92));
      this.gCrateBand = this._track(new THREE.BoxGeometry(1.78, 0.12, 0.95));
      this.gCone = this._track(new THREE.ConeGeometry(0.24, 0.62, 6));
      this.gConeBase = this._track(new THREE.BoxGeometry(0.52, 0.08, 0.52));

      this.gArchPost = this._track(new THREE.BoxGeometry(0.24, 3.0, 0.24));
      this.gArchFoot = this._track(new THREE.BoxGeometry(0.46, 0.14, 0.6));
      this.gArchBanner = this._track(new THREE.BoxGeometry(2.38, 1.08, 0.34));

      this.gVanLower = this._track(new THREE.BoxGeometry(1.96, 1.15, 4.15));
      this.gVanCabin = this._track(new THREE.BoxGeometry(1.88, 1.12, 3.25));
      this.gVanWindshield = this._track(new THREE.BoxGeometry(1.72, 0.68, 0.08));
      this.gVanWheel = this._track(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 8));
      this.gVanLight = this._track(new THREE.BoxGeometry(0.36, 0.22, 0.08));
      this.gVanRoofLight = this._track(new THREE.BoxGeometry(0.68, 0.18, 0.28));
    }

    _createBarrierMesh() {
      const group = new THREE.Group();
      const shadow = new THREE.Mesh(this.gShadowSmall, this.mShadow);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.015;
      group.add(shadow);

      // Oversized giant white 3D QUIZ paper sheet blocking the lane (jumpable!)
      const sheetGeo = this._track(new THREE.BoxGeometry(2.08, 1.06, 0.14));
      const sheet = new THREE.Mesh(sheetGeo, [
        this.mWhite, this.mWhite, this.mWhite, this.mWhite,
        this.mQuizFace, this.mQuizFace
      ]);
      sheet.position.y = 0.56;
      group.add(sheet);

      // Slight charming stand feet at bottom so sheet stands firmly on ground
      const footL = new THREE.Mesh(this.gBarrierFoot, this.mMetal);
      footL.position.set(-0.78, 0.05, 0);
      const footR = new THREE.Mesh(this.gBarrierFoot, this.mMetal);
      footR.position.set(0.78, 0.05, 0);
      group.add(footL, footR);

      return {
        type: 'barrier',
        eduKind: 'QUIZ',
        mesh: group,
        visual: sheet,
        phase: Math.random() * Math.PI * 2,
        halfW: 0.98,
        halfD: 0.34,
        minY: 0,
        maxY: 1.04, // Jumpable!
        lane: 1,
        z: 0,
        hit: false,
        cleared: false
      };
    }

    _createLowMesh() {
      const group = new THREE.Group();
      const shadow = new THREE.Mesh(this.gShadowSmall, this.mShadow);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.015;
      group.add(shadow);

      // Giant stacked school textbooks (jumpable!)
      const b1 = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.78, 0.25, 1.02)), this.mBookBlue);
      b1.position.set(0, 0.125, 0);
      const b2 = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.66, 0.24, 0.94)), this.mBookRed);
      b2.position.set(0.04, 0.37, 0);
      b2.rotation.y = 0.05;
      const b3 = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.54, 0.23, 0.88)), this.mBookGreen);
      b3.position.set(-0.04, 0.60, 0);
      b3.rotation.y = -0.04;
      group.add(b1, b2, b3);

      // Crisp white page edges visible on front face
      const pEdge = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.62, 0.17, 0.05)), this.mWhite);
      pEdge.position.set(0, 0.125, 0.51);
      const pEdge2 = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.50, 0.16, 0.05)), this.mWhite);
      pEdge2.position.set(0.04, 0.37, 0.47);
      pEdge2.rotation.y = 0.05;
      group.add(pEdge, pEdge2);

      return {
        type: 'low',
        eduKind: 'TEXTBOOKS',
        mesh: group,
        halfW: 0.9,
        halfD: 0.52,
        minY: 0,
        maxY: 0.78,
        lane: 1,
        z: 0,
        hit: false,
        cleared: false
      };
    }

    _createOverheadMesh() {
      const group = new THREE.Group();
      const postL = new THREE.Mesh(this.gArchPost, this.mMetal);
      postL.position.set(-1.14, 1.5, 0);
      const postR = new THREE.Mesh(this.gArchPost, this.mMetal);
      postR.position.set(1.14, 1.5, 0);
      const footL = new THREE.Mesh(this.gArchFoot, this.mMetal);
      footL.position.set(-1.14, 0.07, 0);
      const footR = new THREE.Mesh(this.gArchFoot, this.mMetal);
      footR.position.set(1.14, 0.07, 0);

      // Banner hangs from y = 1.24 up to y = 2.32 (player sliding maxY = 0.78 glides right under!)
      const banner = new THREE.Mesh(this.gArchBanner, this.mOverheadBanner);
      banner.position.set(0, 1.78, 0);

      const topTrim = new THREE.Mesh(this.gBeacon, this.mBeacon);
      topTrim.scale.set(9.5, 0.65, 1.0);
      topTrim.position.set(0, 2.38, 0);

      group.add(postL, postR, footL, footR, banner, topTrim);

      return {
        type: 'overhead',
        mesh: group,
        halfW: 1.05,
        halfD: 0.34,
        minY: 1.22, // Clear underneath when sliding!
        maxY: 2.5,
        lane: 1,
        z: 0,
        hit: false,
        cleared: false
      };
    }

    _createStationaryMesh(_variantIdx) {
      const group = new THREE.Group();
      const shadow = new THREE.Mesh(this.gShadowSmall, this.mShadow);
      shadow.scale.set(1.15, 1.35, 1);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.015;
      group.add(shadow);

      // Large standing 3D PRESENTATION board/easel blocking the lane (must change lanes!)
      const frame = new THREE.Mesh(
        this._track(new THREE.BoxGeometry(2.26, 1.88, 0.18)),
        this.mBoardFrame
      );
      frame.position.set(0, 1.66, 0);
      group.add(frame);

      const screen = new THREE.Mesh(
        this._track(new THREE.PlaneGeometry(2.08, 1.66)),
        this.mPresentationFace
      );
      screen.position.set(0, 1.66, 0.098);
      group.add(screen);

      const screenBack = new THREE.Mesh(
        this._track(new THREE.PlaneGeometry(2.08, 1.66)),
        this.mPresentationFace
      );
      screenBack.rotation.y = Math.PI;
      screenBack.position.set(0, 1.66, -0.098);
      group.add(screenBack);

      // Sturdy easel stand legs & bottom crossbar
      const legGeo = this._track(new THREE.CylinderGeometry(0.065, 0.08, 1.55, 8));
      const legL = new THREE.Mesh(legGeo, this.mMetal);
      legL.position.set(-0.92, 0.72, 0);
      const legR = new THREE.Mesh(legGeo, this.mMetal);
      legR.position.set(0.92, 0.72, 0);
      const baseFoot = this._track(new THREE.BoxGeometry(0.18, 0.1, 0.92));
      const footL = new THREE.Mesh(baseFoot, this.mMetal);
      footL.position.set(-0.92, 0.05, 0);
      const footR = new THREE.Mesh(baseFoot, this.mMetal);
      footR.position.set(0.92, 0.05, 0);
      const tray = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.24, 0.12, 0.3)), this.mMetal);
      tray.position.set(0, 0.72, 0.14);
      group.add(legL, legR, footL, footR, tray);

      return {
        type: 'stationary',
        eduKind: 'PRESENTATION',
        mesh: group,
        halfW: 0.98,
        halfD: 0.62,
        minY: 0,
        maxY: 2.75, // Must change lanes!
        lane: 1,
        z: 0,
        hit: false,
        cleared: false
      };
    }

    _createBusMesh() {
      const group = new THREE.Group();
      const shadow = new THREE.Mesh(this.gShadowVan, this.mShadow);
      shadow.rotation.x = -Math.PI / 2;
      shadow.scale.set(1.05, 1.15, 1);
      shadow.position.y = 0.015;
      group.add(shadow);

      // Sky-blue NUML University Bus body (matching assets/bus.jpeg)
      const mBusBlue = this._track(new THREE.MeshStandardMaterial({ color: 0x5caee0, roughness: 0.5, metalness: 0.12 }));
      const mBusStripe = this._track(new THREE.MeshStandardMaterial({ color: 0x1e4c7a, roughness: 0.55 }));
      const mBusSign = this._track(
        new THREE.MeshBasicMaterial({ map: this._createStripeTexture('#0f172a', '#0f172a', 'NUML') })
      );

      const body = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.12, 2.15, 4.7)), mBusBlue);
      body.position.set(0, 1.45, 0);
      group.add(body);

      // Dark blue side stripes
      const stripe = new THREE.Mesh(this._track(new THREE.BoxGeometry(2.15, 0.24, 4.72)), mBusStripe);
      stripe.position.set(0, 1.15, 0);
      group.add(stripe);

      // Front windshield (+Z facing approaching player) & NUML destination sign
      const ws = new THREE.Mesh(this._track(new THREE.BoxGeometry(1.88, 0.85, 0.08)), this.mGlass);
      ws.position.set(0, 1.82, 2.36);
      const signF = new THREE.Mesh(this._track(new THREE.PlaneGeometry(1.35, 0.34)), mBusSign);
      signF.position.set(0, 2.36, 2.37);
      const signB = new THREE.Mesh(this._track(new THREE.PlaneGeometry(1.35, 0.34)), mBusSign);
      signB.position.set(0, 2.36, -2.37);
      signB.rotation.y = Math.PI;
      group.add(ws, signF, signB);

      // Headlights
      const lightL = new THREE.Mesh(this.gVanLight, this.mHeadlight);
      lightL.position.set(-0.72, 0.78, 2.36);
      const lightR = new THREE.Mesh(this.gVanLight, this.mHeadlight);
      lightR.position.set(0.72, 0.78, 2.36);
      group.add(lightL, lightR);

      // 4 Wheels
      const wheelCoords = [
        [-1.02, 0.38, 1.45],
        [1.02, 0.38, 1.45],
        [-1.02, 0.38, -1.45],
        [1.02, 0.38, -1.45]
      ];
      for (let i = 0; i < wheelCoords.length; i++) {
        const w = new THREE.Mesh(this.gVanWheel, this.mTire);
        w.rotation.z = Math.PI / 2;
        w.position.set(wheelCoords[i][0], wheelCoords[i][1], wheelCoords[i][2]);
        group.add(w);
      }

      return {
        type: 'bus',
        mesh: group,
        halfW: 1.02,
        halfD: 2.35,
        minY: 0,
        maxY: 2.85,
        lane: 1,
        z: 0,
        hit: false,
        cleared: false
      };
    }

    _buildPools() {
      for (let i = 0; i < 4; i++) {
        const bus = this._createBusMesh();
        bus.mesh.visible = false;
        this.scene.add(bus.mesh);
        this.pools.bus.push(bus);
      }
      for (let i = 0; i < 6; i++) {
        const b = this._createBarrierMesh();
        b.mesh.visible = false;
        this.scene.add(b.mesh);
        this.pools.barrier.push(b);

        const l = this._createLowMesh();
        l.mesh.visible = false;
        this.scene.add(l.mesh);
        this.pools.low.push(l);

        const o = this._createOverheadMesh();
        o.mesh.visible = false;
        this.scene.add(o.mesh);
        this.pools.overhead.push(o);

        const s = this._createStationaryMesh(i);
        s.mesh.visible = false;
        this.scene.add(s.mesh);
        this.pools.stationary.push(s);
      }
    }

    _acquire(type) {
      const pool = this.pools[type];
      if (pool && pool.length > 0) {
        return pool.pop();
      }
      // Fallback expand pool gracefully if ever needed
      let item;
      if (type === 'barrier') item = this._createBarrierMesh();
      else if (type === 'low') item = this._createLowMesh();
      else if (type === 'overhead') item = this._createOverheadMesh();
      else if (type === 'bus') item = this._createBusMesh();
      else item = this._createStationaryMesh(Math.floor(Math.random() * 3));
      this.scene.add(item.mesh);
      return item;
    }

    _release(index) {
      const item = this.active[index];
      item.mesh.visible = false;
      this.pools[item.type].push(item);
      this.active.splice(index, 1);
    }

    _placeObstacle(type, lane, zOffset) {
      const obs = this._acquire(type);
      obs.lane = lane;
      obs.z = this.spawnZ + (zOffset || 0);
      obs.hit = false;
      obs.cleared = false;
      obs.mesh.position.set(this.lanes[lane], 0, obs.z);
      obs.mesh.visible = true;
      this.active.push(obs);
      return obs;
    }

    reset() {
      while (this.active.length > 0) {
        this._release(this.active.length - 1);
      }
      this.spawnDistanceAcc = 0;
      this.nextSpawnGap = 18;
    }

    /**
     * Spawns a playable obstacle wave and notifies CollectibleManager
     * Guaranteed invariant: at least ONE lane is always passable!
     */
    _spawnWave(difficulty) {
      const spawned = [];
      const blockedLanes = [false, false, false];
      const roll = Math.random();

      if (difficulty < 0.18) {
        // Gentle opening: single jump/slide/dodge obstacle
        const lane = Math.floor(Math.random() * 3);
        const type = roll < 0.35 ? 'low' : roll < 0.68 ? 'barrier' : roll < 0.88 ? 'overhead' : 'stationary';
        spawned.push(this._placeObstacle(type, lane, 0));
        blockedLanes[lane] = true;
      } else if (roll < 0.28) {
        // Double stationary vans blocking 2 lanes -> 1 crystal-clear escape lane
        const freeLane = Math.floor(Math.random() * 3);
        for (let lane = 0; lane < 3; lane++) {
          if (lane !== freeLane) {
            const stType = Math.random() < 0.35 ? 'bus' : 'stationary';
            spawned.push(this._placeObstacle(stType, lane, 0));
            blockedLanes[lane] = true;
          }
        }
      } else if (roll < 0.50) {
        // Mixed pair: 1 stationary van + 1 jumpable barrier/low in another lane
        const lanesShuffled = [0, 1, 2];
        for (let i = lanesShuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = lanesShuffled[i];
          lanesShuffled[i] = lanesShuffled[j];
          lanesShuffled[j] = tmp;
        }
        spawned.push(this._placeObstacle('stationary', lanesShuffled[0], 0));
        blockedLanes[lanesShuffled[0]] = true;
        spawned.push(this._placeObstacle(Math.random() < 0.55 ? 'barrier' : 'low', lanesShuffled[1], 0));
        blockedLanes[lanesShuffled[1]] = true;
      } else if (roll < 0.68) {
        // Triple jump-row OR double overhead + clear lane
        if (Math.random() < 0.5) {
          // Classic Subway-Surfers triple barrier wave (all 3 jumpable, totally fair!)
          const type = Math.random() < 0.6 ? 'barrier' : 'low';
          for (let lane = 0; lane < 3; lane++) {
            spawned.push(this._placeObstacle(type, lane, 0));
            blockedLanes[lane] = true;
          }
        } else {
          // Overhead arch in 2 lanes + 1 clear lane
          const freeLane = Math.floor(Math.random() * 3);
          for (let lane = 0; lane < 3; lane++) {
            if (lane !== freeLane) {
              spawned.push(this._placeObstacle('overhead', lane, 0));
              blockedLanes[lane] = true;
            }
          }
        }
      } else if (roll < 0.85) {
        // Single overhead arch + 1 barrier on another lane
        const l1 = Math.floor(Math.random() * 3);
        const l2 = (l1 + 1 + Math.floor(Math.random() * 2)) % 3;
        spawned.push(this._placeObstacle('overhead', l1, 0));
        spawned.push(this._placeObstacle('barrier', l2, 0));
        blockedLanes[l1] = true;
        blockedLanes[l2] = true;
      } else {
        // Staggered weave (two obstacles slightly offset in Z, plenty of time to dodge)
        const l1 = Math.floor(Math.random() * 3);
        const l2 = (l1 + 1) % 3;
        const t1 = Math.random() < 0.5 ? 'stationary' : 'barrier';
        const t2 = Math.random() < 0.5 ? 'overhead' : 'low';
        spawned.push(this._placeObstacle(t1, l1, 0));
        spawned.push(this._placeObstacle(t2, l2, -8.5));
        blockedLanes[l1] = true;
      }

      if (this.onWaveSpawned) {
        this.onWaveSpawned({
          spawnZ: this.spawnZ,
          obstacles: spawned,
          blockedLanes: blockedLanes,
          difficulty: difficulty
        });
      }
    }

    update(dt, speed, difficulty, isPlaying) {
      const dz = speed * dt;

      // Move active obstacles toward player (+Z) and recycle off-screen ones
      for (let i = this.active.length - 1; i >= 0; i--) {
        const obs = this.active[i];
        obs.z += dz;
        obs.mesh.position.z = obs.z;
        if (obs.eduKind === 'QUIZ' && obs.visual) {
          obs.visual.rotation.z = Math.sin(performance.now() * 0.004 + (obs.phase || 0)) * 0.045;
        }
        if (obs.z > this.despawnZ) {
          this._release(i);
        }
      }

      if (!isPlaying) return;

      // Spawn new waves based on distance traveled so speed scaling stays crisp
      this.spawnDistanceAcc += dz;
      if (this.spawnDistanceAcc >= this.nextSpawnGap) {
        this.spawnDistanceAcc = 0;
        this._spawnWave(difficulty);
        // Tighter spacing as difficulty ramps, with a fair minimum floor scaled by speed
        const minGap = Math.max(16.5, 25.0 - difficulty * 7.8) + speed * 0.16;
        const variance = Math.random() * (6.5 - difficulty * 2.5);
        this.nextSpawnGap = minGap + variance;
      }
    }

    /**
     * Checks player's AABB against active obstacles.
     * Returns { severity: 'direct'|'side', obstacle } or null
     */
    checkCollision(playerHitbox, playerX, prevLaneX, isSwitchingLane) {
      for (let i = 0; i < this.active.length; i++) {
        const obs = this.active[i];
        if (obs.hit) continue;

        const ox = this.lanes[obs.lane];
        const minX = ox - obs.halfW;
        const maxX = ox + obs.halfW;
        const minZ = obs.z - obs.halfD;
        const maxZ = obs.z + obs.halfD;

        const overlapZ = playerHitbox.maxZ > minZ && playerHitbox.minZ < maxZ;
        if (!overlapZ) {
          // Track clean obstacle clears for minor reward momentum
          if (!obs.cleared && obs.z > playerHitbox.maxZ + 0.6) {
            obs.cleared = true;
          }
          continue;
        }

        const overlapX = playerHitbox.maxX > minX && playerHitbox.minX < maxX;
        if (!overlapX) continue;

        const overlapY = playerHitbox.maxY > obs.minY && playerHitbox.minY < obs.maxY;
        if (!overlapY) continue;

        obs.hit = true;

        // Determine if player brushed the side of a stationary obstacle while actively switching lanes
        const cameFromSide =
          Boolean(isSwitchingLane) &&
          obs.type === 'stationary' &&
          Math.abs(prevLaneX - ox) > this.laneWidth * 0.5 &&
          Math.abs(playerX - ox) > obs.halfW * 0.45 &&
          playerHitbox.minZ > obs.z - obs.halfD + 0.35;

        return {
          severity: cameFromSide ? 'side' : 'direct',
          obstacle: obs
        };
      }
      return null;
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

  RFSA.ObstacleManager = ObstacleManager;
})(window);
