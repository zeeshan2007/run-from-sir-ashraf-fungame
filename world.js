/* ============================================================
   world.js — Procedural Low-Poly 3D Campus Environment (Pooled)
   ============================================================ */
(function (global) {
  'use strict';

  const RFSA = (global.RFSA = global.RFSA || {});

  class World {
    constructor(scene, config) {
      this.scene = scene;
      this.laneWidth = (config && config.laneWidth) || 2.6;
      this.roadWidth = this.laneWidth * 3 + 1.0; // 8.8 units total road
      this.segmentLength = 24;
      this.numSegments = 9;
      this.recycleZ = 28; // Recycle once segment center passes behind camera
      this.segments = [];
      this.clouds = [];
      this._resources = [];

      // Shared soft contact shadow texture (reused by Player, Sir Ashraf, Collectibles, Obstacles)
      this.shadowTexture = this._createShadowTexture();

      this._initSharedAssets();
      this._buildSkyAndClouds();
      this._buildSegments();
    }

    _track(res) {
      this._resources.push(res);
      return res;
    }

    _createShadowTexture() {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
      grad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
      grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      const tex = new THREE.CanvasTexture(canvas);
      tex.needsUpdate = true;
      return this._track(tex);
    }

    _createWindowTexture(bgColor, windowColor, litColor) {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, 128, 128);

      const cols = 4;
      const rows = 4;
      const padX = 10;
      const padY = 10;
      const winW = (128 - padX * (cols + 1)) / cols;
      const winH = (128 - padY * (rows + 1)) / rows;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = padX + c * (winW + padX);
          const y = padY + r * (winH + padY);
          const isLit = (r * 7 + c * 3) % 5 === 0;
          ctx.fillStyle = isLit ? litColor : windowColor;
          ctx.fillRect(x, y, winW, winH);
          // subtle window sill
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(x, y, winW, 3);
        }
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.needsUpdate = true;
      return this._track(tex);
    }

    _createSkyTexture() {
      const canvas = document.createElement('canvas');
      canvas.width = 32;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0.0, '#3a9be8');
      grad.addColorStop(0.38, '#7fc8f8');
      grad.addColorStop(0.62, '#c8ecff');
      grad.addColorStop(0.75, '#fff1d6');
      grad.addColorStop(1.0, '#d8eefc');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 32, 256);
      const tex = new THREE.CanvasTexture(canvas);
      tex.needsUpdate = true;
      return this._track(tex);
    }

    _initSharedAssets() {
      // Geometries
      this.gRoad = this._track(new THREE.PlaneGeometry(this.roadWidth, this.segmentLength));
      this.gGrass = this._track(new THREE.PlaneGeometry(46, this.segmentLength));
      this.gSidewalk = this._track(new THREE.BoxGeometry(3.2, 0.24, this.segmentLength));
      this.gCurbBlock = this._track(new THREE.BoxGeometry(0.34, 0.28, 2.0));
      this.gLaneDash = this._track(new THREE.PlaneGeometry(0.16, 2.6));
      this.gEdgeLine = this._track(new THREE.PlaneGeometry(0.18, this.segmentLength));
      this.gBarrierRail = this._track(new THREE.BoxGeometry(0.12, 0.14, this.segmentLength));
      this.gBarrierPost = this._track(new THREE.BoxGeometry(0.18, 0.78, 0.18));
      this.gCrossStripe = this._track(new THREE.PlaneGeometry(0.75, 2.2));

      // Trees
      this.gTrunk = this._track(new THREE.CylinderGeometry(0.16, 0.24, 1.8, 6));
      this.gCrownRound = this._track(new THREE.IcosahedronGeometry(1.15, 0));
      this.gCrownPine = this._track(new THREE.ConeGeometry(1.15, 2.8, 6));

      // Streetlight
      this.gPole = this._track(new THREE.CylinderGeometry(0.07, 0.11, 4.9, 6));
      this.gArm = this._track(new THREE.BoxGeometry(1.3, 0.1, 0.1));
      this.gLamp = this._track(new THREE.BoxGeometry(0.42, 0.16, 0.28));

      // Decorations
      this.gBush = this._track(new THREE.DodecahedronGeometry(0.55, 0));
      this.gBenchSeat = this._track(new THREE.BoxGeometry(0.55, 0.1, 1.7));
      this.gBenchLeg = this._track(new THREE.BoxGeometry(0.48, 0.36, 0.12));
      this.gBuildingUnit = this._track(new THREE.BoxGeometry(1, 1, 1));
      this.gRoofTrim = this._track(new THREE.BoxGeometry(1.06, 0.35, 1.06));
      this.gCloudPuff = this._track(new THREE.DodecahedronGeometry(1, 0));

      // Materials
      this.mRoad = this._track(
        new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.94, metalness: 0.02 })
      );
      this.mGrass = this._track(
        new THREE.MeshStandardMaterial({ color: 0x6ec067, roughness: 0.98, metalness: 0.0 })
      );
      this.mSidewalk = this._track(
        new THREE.MeshStandardMaterial({ color: 0xded7c8, roughness: 0.9, flatShading: true })
      );
      this.mCurbYellow = this._track(
        new THREE.MeshStandardMaterial({ color: 0xf4c44e, roughness: 0.78, flatShading: true })
      );
      this.mCurbSlate = this._track(
        new THREE.MeshStandardMaterial({ color: 0x526071, roughness: 0.85, flatShading: true })
      );
      this.mLineWhite = this._track(
        new THREE.MeshBasicMaterial({ color: 0xf8fafc })
      );
      this.mRail = this._track(
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55, metalness: 0.25 })
      );
      this.mPost = this._track(
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.2 })
      );
      this.mTrunk = this._track(
        new THREE.MeshStandardMaterial({ color: 0x7a4f32, roughness: 0.95, flatShading: true })
      );
      this.mLeafColors = [
        this._track(new THREE.MeshStandardMaterial({ color: 0x2f9e44, roughness: 0.85, flatShading: true })),
        this._track(new THREE.MeshStandardMaterial({ color: 0x40c057, roughness: 0.85, flatShading: true })),
        this._track(new THREE.MeshStandardMaterial({ color: 0x37b24d, roughness: 0.85, flatShading: true }))
      ];
      this.mPole = this._track(
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.45 })
      );
      this.mLampGlow = this._track(
        new THREE.MeshBasicMaterial({ color: 0xfff5c0 })
      );
      this.mBenchWood = this._track(
        new THREE.MeshStandardMaterial({ color: 0xb07246, roughness: 0.85, flatShading: true })
      );
      this.mRoof = this._track(
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82, flatShading: true })
      );
      this.mCloud = this._track(
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 })
      );

      // Colorful campus building facade materials
      this.mBuildings = [
        this._track(new THREE.MeshStandardMaterial({
          map: this._createWindowTexture('#f4e7d3', '#6ca6cd', '#ffe8a3'),
          roughness: 0.86
        })),
        this._track(new THREE.MeshStandardMaterial({
          map: this._createWindowTexture('#d9ecfa', '#4d7ea8', '#fff0b8'),
          roughness: 0.86
        })),
        this._track(new THREE.MeshStandardMaterial({
          map: this._createWindowTexture('#f6d5cb', '#5e768f', '#ffeaa7'),
          roughness: 0.86
        })),
        this._track(new THREE.MeshStandardMaterial({
          map: this._createWindowTexture('#e2f0df', '#58859a', '#fff2c2'),
          roughness: 0.86
        })),
        this._track(new THREE.MeshStandardMaterial({
          map: this._createWindowTexture('#f3dff4', '#6d7fa3', '#fff0ba'),
          roughness: 0.86
        }))
      ];

      // Pakistani University Landmark Signboards (environmental decorations, zero collision)
      const uniSpecs = [
        { short: 'NUML', full: 'National University of Modern Languages', bg: '#0f3d2e', accent: '#ffd166' },
        { short: 'NUST', full: 'National University of Sciences & Technology', bg: '#1e3a8a', accent: '#93c5fd' },
        { short: 'COMSATS', full: 'COMSATS University Islamabad', bg: '#312e81', accent: '#c4b5fd' },
        { short: 'QAU', full: 'Quaid-i-Azam University', bg: '#7c2d12', accent: '#fed7aa' },
        { short: 'FAST', full: 'FAST National University', bg: '#1e293b', accent: '#67e8f9' }
      ];
      this.mUniSigns = uniSpecs.map((u) =>
        this._track(
          new THREE.MeshBasicMaterial({
            map: this._createUniSignTexture(u.short, u.full, u.bg, u.accent)
          })
        )
      );
      this.gUniPillar = this._track(new THREE.BoxGeometry(0.45, 5.4, 0.45));
      this.gUniBoard = this._track(new THREE.BoxGeometry(5.6, 2.2, 0.25));
      this.gUniFace = this._track(new THREE.PlaneGeometry(5.4, 2.0));
      this.mUniPillar = this._track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 }));
      this._uniCycleIdx = 0;
    }

    _createUniSignTexture(shortName, fullName, bgHex, accentHex) {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 192;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, 512, 192);
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, 496, 176);

      ctx.fillStyle = accentHex;
      ctx.font = '900 64px "Trebuchet MS", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(shortName, 256, 74);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 21px "Trebuchet MS", Arial, sans-serif';
      ctx.fillText(fullName, 256, 138);

      const tex = new THREE.CanvasTexture(canvas);
      tex.needsUpdate = true;
      return this._track(tex);
    }

    _buildSkyAndClouds() {
      // Sky dome
      const skyGeo = this._track(new THREE.SphereGeometry(240, 16, 12));
      const skyMat = this._track(
        new THREE.MeshBasicMaterial({
          map: this._createSkyTexture(),
          side: THREE.BackSide,
          fog: false
        })
      );
      this.skyDome = new THREE.Mesh(skyGeo, skyMat);
      this.scene.add(this.skyDome);

      // Sun disc
      const sunGeo = this._track(new THREE.SphereGeometry(11, 12, 10));
      const sunMat = this._track(new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false }));
      this.sun = new THREE.Mesh(sunGeo, sunMat);
      this.sun.position.set(55, 72, -165);
      this.scene.add(this.sun);

      // Drifting low-poly clouds
      for (let i = 0; i < 10; i++) {
        const cloud = new THREE.Group();
        const puffs = 2 + (i % 2);
        for (let p = 0; p < puffs; p++) {
          const mesh = new THREE.Mesh(this.gCloudPuff, this.mCloud);
          const s = p === 0 ? 4.2 : 2.9;
          mesh.scale.set(s * 1.45, s * 0.65, s * 0.9);
          mesh.position.set((p - 0.5) * 4.2, p === 0 ? 0.5 : -0.2, (p % 2) * 1.2);
          cloud.add(mesh);
        }
        cloud.position.set(
          (i % 2 === 0 ? -1 : 1) * (20 + Math.random() * 55),
          28 + Math.random() * 22,
          -35 - Math.random() * 145
        );
        cloud.userData.driftSpeed = 0.6 + Math.random() * 0.8;
        this.clouds.push(cloud);
        this.scene.add(cloud);
      }
    }

    _buildSegments() {
      for (let i = 0; i < this.numSegments; i++) {
        const seg = this._createSegment(i);
        seg.position.z = this.recycleZ - this.segmentLength * 0.5 - i * this.segmentLength;
        this.segments.push(seg);
        this.scene.add(seg);
      }
    }

    _createSegment(index) {
      const group = new THREE.Group();
      const halfRoad = this.roadWidth * 0.5;
      const halfLen = this.segmentLength * 0.5;

      // 1. Road plane
      const road = new THREE.Mesh(this.gRoad, this.mRoad);
      road.rotation.x = -Math.PI / 2;
      group.add(road);

      // 2. Shoulder white lines
      const leftEdge = new THREE.Mesh(this.gEdgeLine, this.mLineWhite);
      leftEdge.rotation.x = -Math.PI / 2;
      leftEdge.position.set(-halfRoad + 0.25, 0.012, 0);
      const rightEdge = new THREE.Mesh(this.gEdgeLine, this.mLineWhite);
      rightEdge.rotation.x = -Math.PI / 2;
      rightEdge.position.set(halfRoad - 0.25, 0.012, 0);
      group.add(leftEdge, rightEdge);

      // 3. Dashed lane dividers between the 3 lanes
      const divOffset = this.laneWidth * 0.5;
      for (let z = -halfLen + 3; z < halfLen; z += 6) {
        const dL = new THREE.Mesh(this.gLaneDash, this.mLineWhite);
        dL.rotation.x = -Math.PI / 2;
        dL.position.set(-divOffset, 0.012, z);
        const dR = new THREE.Mesh(this.gLaneDash, this.mLineWhite);
        dR.rotation.x = -Math.PI / 2;
        dR.position.set(divOffset, 0.012, z);
        group.add(dL, dR);
      }

      // Occasional crosswalk stripes for authentic campus street flavor
      if (index % 3 === 1) {
        for (let x = -3.0; x <= 3.0; x += 1.5) {
          const stripe = new THREE.Mesh(this.gCrossStripe, this.mLineWhite);
          stripe.rotation.x = -Math.PI / 2;
          stripe.position.set(x, 0.013, -halfLen + 2.2);
          group.add(stripe);
        }
      }

      // 4. Side grass lawns & sidewalks
      const grassL = new THREE.Mesh(this.gGrass, this.mGrass);
      grassL.rotation.x = -Math.PI / 2;
      grassL.position.set(-(halfRoad + 23), -0.02, 0);
      const grassR = new THREE.Mesh(this.gGrass, this.mGrass);
      grassR.rotation.x = -Math.PI / 2;
      grassR.position.set(halfRoad + 23, -0.02, 0);
      group.add(grassL, grassR);

      const walkL = new THREE.Mesh(this.gSidewalk, this.mSidewalk);
      walkL.position.set(-(halfRoad + 1.6), 0.12, 0);
      const walkR = new THREE.Mesh(this.gSidewalk, this.mSidewalk);
      walkR.position.set(halfRoad + 1.6, 0.12, 0);
      group.add(walkL, walkR);

      // 5. Alternating curbs along both road edges (strong speed sense!)
      const numCurbs = Math.floor(this.segmentLength / 2);
      for (let c = 0; c < numCurbs; c++) {
        const mat = c % 2 === 0 ? this.mCurbYellow : this.mCurbSlate;
        const cz = -halfLen + 1 + c * 2;
        const curbL = new THREE.Mesh(this.gCurbBlock, mat);
        curbL.position.set(-halfRoad - 0.14, 0.14, cz);
        const curbR = new THREE.Mesh(this.gCurbBlock, mat);
        curbR.position.set(halfRoad + 0.14, 0.14, cz);
        group.add(curbL, curbR);
      }

      // 6. Side safety barriers / campus guardrails
      for (let side = -1; side <= 1; side += 2) {
        const rx = side * (halfRoad + 0.55);
        const rail = new THREE.Mesh(this.gBarrierRail, this.mRail);
        rail.position.set(rx, 0.68, 0);
        group.add(rail);
        for (let z = -halfLen + 3; z < halfLen; z += 6) {
          const post = new THREE.Mesh(this.gBarrierPost, this.mPost);
          post.position.set(rx, 0.45, z);
          group.add(post);
        }
      }

      // 7. Streetlights (2 per segment, alternating feel)
      for (let side = -1; side <= 1; side += 2) {
        const lampGroup = new THREE.Group();
        const lx = side * (halfRoad + 1.15);
        lampGroup.position.set(lx, 0.24, side === -1 ? -4 : 6);
        const pole = new THREE.Mesh(this.gPole, this.mPole);
        pole.position.y = 2.45;
        const arm = new THREE.Mesh(this.gArm, this.mPole);
        arm.position.set(-side * 0.6, 4.85, 0);
        const lamp = new THREE.Mesh(this.gLamp, this.mLampGlow);
        lamp.position.set(-side * 1.1, 4.74, 0);
        lampGroup.add(pole, arm, lamp);
        group.add(lampGroup);
      }

      // 8. Props container (buildings, trees, benches, bushes) — lightly varied on recycle
      const propsGroup = new THREE.Group();
      group.add(propsGroup);
      group.userData.propsGroup = propsGroup;

      this._populateProps(propsGroup, halfRoad, index);
      return group;
    }

    _populateProps(propsGroup, halfRoad, seedIndex) {
      // Clear any old references if repopulating (we actually just mutate transforms!)
      // Build fixed reusable slot children on first run for ZERO GC allocation.
      if (propsGroup.children.length === 0) {
        const slots = {
          buildings: [],
          trees: [],
          bushes: [],
          bench: null
        };

        for (let side = -1; side <= 1; side += 2) {
          // 1 large colorful building per side
          const bGroup = new THREE.Group();
          const mat = this.mBuildings[(seedIndex + (side === 1 ? 2 : 0)) % this.mBuildings.length];
          const body = new THREE.Mesh(this.gBuildingUnit, mat);
          const roof = new THREE.Mesh(this.gRoofTrim, this.mRoof);
          bGroup.add(body, roof);
          bGroup.userData = { side: side, body: body, roof: roof };
          propsGroup.add(bGroup);
          slots.buildings.push(bGroup);

          // 2 trees per side along sidewalk/lawn edge
          for (let t = 0; t < 2; t++) {
            const treeGroup = new THREE.Group();
            const trunk = new THREE.Mesh(this.gTrunk, this.mTrunk);
            trunk.position.y = 0.9;
            const isPine = (seedIndex + t + (side > 0 ? 1 : 0)) % 3 === 0;
            const leafMat = this.mLeafColors[(seedIndex + t) % this.mLeafColors.length];
            const crown = new THREE.Mesh(isPine ? this.gCrownPine : this.gCrownRound, leafMat);
            crown.position.y = isPine ? 2.65 : 2.35;
            treeGroup.add(trunk, crown);
            treeGroup.userData = { side: side, idx: t };
            propsGroup.add(treeGroup);
            slots.trees.push(treeGroup);
          }

          // 2 low hedges/bushes
          for (let b = 0; b < 2; b++) {
            const bush = new THREE.Mesh(this.gBush, this.mLeafColors[(b + 1) % this.mLeafColors.length]);
            bush.userData = { side: side, idx: b };
            propsGroup.add(bush);
            slots.bushes.push(bush);
          }
        }

        // 1 campus bench per segment
        const bench = new THREE.Group();
        const seat = new THREE.Mesh(this.gBenchSeat, this.mBenchWood);
        seat.position.y = 0.42;
        const back = new THREE.Mesh(this.gBenchSeat, this.mBenchWood);
        back.position.set(0.24, 0.72, 0);
        back.rotation.z = Math.PI * 0.42;
        const legA = new THREE.Mesh(this.gBenchLeg, this.mPost);
        legA.position.set(0, 0.2, -0.62);
        const legB = new THREE.Mesh(this.gBenchLeg, this.mPost);
        legB.position.set(0, 0.2, 0.62);
        bench.add(seat, back, legA, legB);
        propsGroup.add(bench);
        slots.bench = bench;

        // 1 reusable Pakistani University Landmark Gate/Signboard per segment
        const uniGroup = new THREE.Group();
        const pilL = new THREE.Mesh(this.gUniPillar, this.mUniPillar);
        pilL.position.set(-2.5, 2.7, 0);
        const pilR = new THREE.Mesh(this.gUniPillar, this.mUniPillar);
        pilR.position.set(2.5, 2.7, 0);
        const board = new THREE.Mesh(this.gUniBoard, this.mPost);
        board.position.set(0, 4.9, 0);
        const faceFront = new THREE.Mesh(this.gUniFace, this.mUniSigns[0]);
        faceFront.position.set(0, 4.9, 0.14);
        uniGroup.add(pilL, pilR, board, faceFront);
        uniGroup.userData = { faceFront: faceFront };
        propsGroup.add(uniGroup);
        slots.uniLandmark = uniGroup;

        propsGroup.userData.slots = slots;
      }

      const slots = propsGroup.userData.slots;

      // Randomize transforms (no geometry/material creation!)
      for (let i = 0; i < slots.buildings.length; i++) {
        const bg = slots.buildings[i];
        const side = bg.userData.side;
        const w = 6.5 + Math.random() * 4.5;
        const h = 8.5 + Math.random() * 14.5;
        const d = 10.0 + Math.random() * 8.0;
        bg.userData.body.scale.set(w, h, d);
        bg.userData.body.position.y = h * 0.5;
        bg.userData.roof.scale.set(w + 0.4, 0.5, d + 0.4);
        bg.userData.roof.position.y = h + 0.25;
        bg.userData.body.material = this.mBuildings[Math.floor(Math.random() * this.mBuildings.length)];
        bg.position.set(side * (halfRoad + 8.5 + w * 0.5), 0, (Math.random() - 0.5) * 4);
      }

      for (let i = 0; i < slots.trees.length; i++) {
        const tg = slots.trees[i];
        const side = tg.userData.side;
        const idx = tg.userData.idx;
        const s = 0.85 + Math.random() * 0.45;
        tg.scale.set(s, s, s);
        tg.position.set(
          side * (halfRoad + 3.6 + Math.random() * 2.2),
          0.0,
          idx === 0 ? -6.5 + (Math.random() - 0.5) * 3 : 6.5 + (Math.random() - 0.5) * 3
        );
      }

      for (let i = 0; i < slots.bushes.length; i++) {
        const bush = slots.bushes[i];
        const side = bush.userData.side;
        const idx = bush.userData.idx;
        const bs = 0.75 + Math.random() * 0.45;
        bush.scale.set(bs * 1.15, bs * 0.78, bs * 1.15);
        bush.position.set(
          side * (halfRoad + 2.6 + Math.random() * 0.8),
          0.36,
          idx === 0 ? -1.5 + (Math.random() - 0.5) * 2.5 : 10 + (Math.random() - 0.5) * 1.5
        );
      }

      const benchSide = Math.random() > 0.5 ? 1 : -1;
      slots.bench.position.set(benchSide * (halfRoad + 2.3), 0.24, (Math.random() - 0.5) * 8);
      slots.bench.rotation.y = benchSide === 1 ? Math.PI : 0;

      if (slots.uniLandmark) {
        // Show university signboards naturally every 4-6 segments (~96-144m apart)
        if (this._uniCooldown === undefined) this._uniCooldown = 1;
        this._uniCooldown--;
        const showUni = this._uniCooldown <= 0;
        slots.uniLandmark.visible = showUni;
        if (showUni) {
          this._uniCooldown = 4 + Math.floor(Math.random() * 3);
          // Weighted distribution: NUML 60%, NUST 15%, COMSATS 10%, FAST 10%, QAU 5%
          let uniIdx = 0;
          for (let tries = 0; tries < 4; tries++) {
            const r = Math.random();
            if (r < 0.60) uniIdx = 0;       // NUML
            else if (r < 0.75) uniIdx = 1;  // NUST
            else if (r < 0.85) uniIdx = 2;  // COMSATS
            else if (r < 0.95) uniIdx = 4;  // FAST
            else uniIdx = 3;                // QAU
            if (uniIdx !== this._lastUniIdx) break;
          }
          this._lastUniIdx = uniIdx;
          slots.uniLandmark.userData.faceFront.material = this.mUniSigns[uniIdx];
          const uniSide = (this._uniCycleIdx % 2 === 0) ? -1 : 1;
          slots.uniLandmark.position.set(uniSide * (halfRoad + 4.8), 0.24, 0);
          slots.uniLandmark.rotation.y = uniSide === -1 ? 0.28 : -0.28;
          this._uniCycleIdx++;
        }
      }
    }

    reset() {
      for (let i = 0; i < this.segments.length; i++) {
        this.segments[i].position.z =
          this.recycleZ - this.segmentLength * 0.5 - i * this.segmentLength;
      }
    }

    update(dt, speed) {
      const dz = speed * dt;
      const halfRoad = this.roadWidth * 0.5;
      const totalSpan = this.numSegments * this.segmentLength;

      for (let i = 0; i < this.segments.length; i++) {
        const seg = this.segments[i];
        seg.position.z += dz;
        if (seg.position.z - this.segmentLength * 0.5 > this.recycleZ) {
          seg.position.z -= totalSpan;
          this._populateProps(seg.userData.propsGroup, halfRoad, i);
        }
      }

      // Gently drift clouds sideways
      for (let i = 0; i < this.clouds.length; i++) {
        const cloud = this.clouds[i];
        cloud.position.x += cloud.userData.driftSpeed * dt;
        if (cloud.position.x > 85) cloud.position.x = -85;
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

  RFSA.World = World;
})(window);
