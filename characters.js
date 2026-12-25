/* ============================================================
   characters.js — Polished Procedural Cartoon Human Characters
   NO external GLB/GLTF/FBX models required!
   Sculpted rounded LatheGeometry bodies, shaped clothing,
   curved head surface with integrated original face textures,
   jointed elbows & knees, hands with thumbs, and natural animations.
   All 5 characters face +Z by default (rotation.y = 0 faces camera).
   ============================================================ */
(function (global) {
  'use strict';

  const RFSA = (global.RFSA = global.RFSA || {});

  /* Exact roster order preserved */
  RFSA.CHARACTER_ROSTER = [
    {
      id: 'sir_ashraf',
      name: 'Sir Ashraf',
      role: 'Teacher • Permanent Chaser',
      playable: false,
      accent: '#f25f4c',
      tagline: 'Always watching. Always chasing!',
      portrait: 'assets/characters/sir_ashraf_face.png'
    },
    {
      id: 'areena_don',
      name: 'Areena Don',
      role: 'Student',
      playable: true,
      accent: '#3b82f6',
      tagline: 'Quick reflexes & fearless runner',
      portrait: 'assets/characters/areena_don_face.png'
    },
    {
      id: 'urwa_bhati',
      name: 'Urwa',
      role: 'Student',
      playable: true,
      accent: '#a855f7',
      tagline: 'Steady pace & sharp focus',
      portrait: 'assets/characters/urwa_bhati_face.png'
    },
    {
      id: 'ammar_casper',
      name: 'Ammar Casper',
      role: 'Student',
      playable: true,
      accent: '#10b981',
      tagline: 'Smooth dodges in crisp style',
      portrait: 'assets/characters/ammar_casper_face.png'
    },
    {
      id: 'zeeshan',
      name: 'Zeeshan',
      role: 'Student',
      playable: true,
      accent: '#f59e0b',
      tagline: 'High energy & unstoppable sprint',
      portrait: 'assets/characters/zeeshan_face.png'
    }
  ];

  RFSA.getCharacterMeta = function (id) {
    for (let i = 0; i < RFSA.CHARACTER_ROSTER.length; i++) {
      if (RFSA.CHARACTER_ROSTER[i].id === id) return RFSA.CHARACTER_ROSTER[i];
    }
    return RFSA.CHARACTER_ROSTER[1]; // default: Areena Don
  };

  /* Cached Three.js textures from zero-CORS base64 data URIs in characterTextures.js */
  const textureCache = {};

  function getFaceTextures(characterId) {
    if (textureCache[characterId]) return textureCache[characterId];
    const source = (RFSA.CHARACTER_TEXTURES && RFSA.CHARACTER_TEXTURES[characterId]) || null;
    if (!source) return { face: null, back: null };

    const makeTex = (dataUri) => {
      if (!dataUri) return null;
      const img = new Image();
      const tex = new THREE.Texture(img);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
      img.onload = () => {
        tex.needsUpdate = true;
      };
      img.src = dataUri;
      return tex;
    };

    const entry = {
      face: makeTex(source.face),
      back: makeTex(source.back)
    };
    textureCache[characterId] = entry;
    return entry;
  }

  /**
   * Builds a smooth rounded LatheGeometry from [radius, y] control points.
   */
  function makeLathe(points, segments) {
    const vecs = points.map((pt) => new THREE.Vector2(Math.max(0.002, pt[0]), pt[1]));
    return new THREE.LatheGeometry(vecs, segments || 18);
  }

  /**
   * Builds a rounded cartoon sneaker / Peshawari sandal oriented toward +Z.
   */
  function buildShoe(track, mat, mShoe, mSole, mSkin, mAccent, isSandal) {
    const shoeGroup = new THREE.Group();

    // Rounded sole
    const soleGeo = track(new THREE.CylinderGeometry(0.105, 0.11, 0.048, 14));
    const sole = new THREE.Mesh(soleGeo, mSole);
    sole.scale.set(0.95, 1, 1.55);
    sole.position.set(0, -0.024, 0.055);
    shoeGroup.add(sole);

    if (isSandal) {
      // Foot bed + warm skin instep + curved leather Peshawari strap
      const footGeo = track(new THREE.SphereGeometry(0.098, 12, 10));
      const foot = new THREE.Mesh(footGeo, mSkin);
      foot.scale.set(0.9, 0.5, 1.48);
      foot.position.set(0, 0.025, 0.052);
      shoeGroup.add(foot);

      const strapGeo = track(new THREE.TorusGeometry(0.092, 0.024, 8, 16, Math.PI));
      const strapFront = new THREE.Mesh(strapGeo, mShoe);
      strapFront.position.set(0, 0.025, 0.10);
      strapFront.rotation.z = 0;
      const strapBack = new THREE.Mesh(strapGeo, mShoe);
      strapBack.position.set(0, 0.045, -0.02);
      shoeGroup.add(strapFront, strapBack);
    } else {
      // Sculpted rounded shoe upper
      const upperGeo = track(new THREE.SphereGeometry(0.104, 14, 10));
      const upper = new THREE.Mesh(upperGeo, mShoe);
      upper.scale.set(0.92, 0.66, 1.52);
      upper.position.set(0, 0.045, 0.05);
      shoeGroup.add(upper);

      // Ankle collar cuff
      const cuffGeo = track(new THREE.CylinderGeometry(0.075, 0.088, 0.065, 12));
      const cuff = new THREE.Mesh(cuffGeo, mShoe);
      cuff.position.set(0, 0.09, -0.01);
      shoeGroup.add(cuff);

      if (mAccent) {
        const toeGeo = track(new THREE.SphereGeometry(0.092, 12, 8));
        const toe = new THREE.Mesh(toeGeo, mAccent);
        toe.scale.set(0.88, 0.44, 0.72);
        toe.position.set(0, 0.036, 0.14);
        shoeGroup.add(toe);
      }
    }
    return shoeGroup;
  }

  /**
   * Builds a sculpted stylized cartoon hand with palm and thumb.
   */
  function buildHand(track, mSkin, side) {
    const handGroup = new THREE.Group();
    const palm = new THREE.Mesh(track(new THREE.SphereGeometry(0.058, 12, 10)), mSkin);
    palm.scale.set(0.82, 1.15, 0.64);
    handGroup.add(palm);

    // Rounded curled fingers block
    const fingers = new THREE.Mesh(track(new THREE.SphereGeometry(0.046, 10, 8)), mSkin);
    fingers.scale.set(0.84, 0.92, 0.56);
    fingers.position.set(0, -0.048, 0.01);
    handGroup.add(fingers);

    // Subtle thumb angled inward
    const thumb = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.022, 0.062, 8)), mSkin);
    thumb.position.set(-side * 0.042, -0.01, 0.022);
    thumb.rotation.z = side * 0.55;
    handGroup.add(thumb);
    return handGroup;
  }

  /**
   * Builds a complete sculpted cartoon-style human character matching each
   * original reference sheet with natural proportions, curved head face wrap,
   * shaped LatheGeometry clothing, and jointed elbows & knees.
   * Returned object: { root, parts, resources, dispose }
   */
  RFSA.buildCharacterModel = function (characterId, options) {
    const opts = options || {};
    const resources = [];
    const track = (r) => {
      resources.push(r);
      return r;
    };
    const mat = (color, roughness, metalness) =>
      track(
        new THREE.MeshStandardMaterial({
          color: color,
          roughness: roughness !== undefined ? roughness : 0.72,
          metalness: metalness !== undefined ? metalness : 0.04
        })
      );

    const root = new THREE.Group();
    const hips = new THREE.Group();
    hips.position.y = 0.88;
    root.add(hips);

    const parts = {
      hips: hips,
      torso: null,
      head: null,
      leftArm: null,
      rightArm: null,
      leftElbow: null,
      rightElbow: null,
      leftLeg: null,
      rightLeg: null,
      leftKnee: null,
      rightKnee: null,
      skirt: null,
      hairBack: null
    };

    const texPair = getFaceTextures(characterId);

    const specs = {
      sir_ashraf: {
        skin: 0xd9a07d,
        hair: 0x4b4744,
        top: 0xeaeae6,       // crisp off-white shalwar kameez
        topDark: 0xd2d2cc,
        bottom: 0xe2e2dc,
        shoe: 0x7a4a2b,      // brown Peshawari sandals
        sole: 0x3b2416,
        style: 'kameez',
        scale: 1.06,
        headScale: 1.06,
        rolledSleeves: true,
        shoulderW: 0.27,
        waistW: 0.22,
        torsoH: 0.64,
        tunicLen: 0.44
      },
      areena_don: {
        skin: 0xe2a885,
        hair: 0x2f2926,
        vest: 0x243458,      // navy sweater vest
        vestTrim: 0x1b2742,
        shirt: 0xf4f6f9,     // white collared shirt
        bottom: 0x202328,    // charcoal wide trousers
        shoe: 0x1c1f24,      // black & white sneakers
        shoeAccent: 0xf8fafc,
        sole: 0xe2e8f0,
        bracelet: 0x9f6b5a,
        style: 'vest',
        scale: 0.97,
        headScale: 1.02,
        rolledSleeves: true,
        shoulderW: 0.23,
        waistW: 0.175,
        torsoH: 0.58
      },
      urwa_bhati: {
        skin: 0xe2ac8a,
        hair: 0x191a1c,
        top: 0x1f2024,       // black modest sweatshirt
        goldTrim: 0xd0a96a,  // subtle gold chest trim
        hijab: 0x191a1e,     // black hijab & niqab drape
        skirt: 0xeae5db,     // cream textured A-line maxi skirt
        skirtStripe: 0xd9d2c4,
        shoe: 0x25282e,      // dark sneakers
        sole: 0xb0a189,      // tan sole
        style: 'hijab_skirt',
        scale: 0.96,
        headScale: 1.03,
        rolledSleeves: false,
        shoulderW: 0.225,
        waistW: 0.18,
        torsoH: 0.55
      },
      ammar_casper: {
        skin: 0xd8a07d,
        hair: 0x1b1714,
        top: 0x1e2023,       // black shalwar kameez
        topDark: 0x141618,
        waistcoat: 0x676c72, // tailored grey waistcoat
        waistcoatDark: 0x43484d,
        bottom: 0x1b1d20,
        shoe: 0x15171a,      // black leather shoes
        sole: 0x090a0c,
        watch: 0xd4d8de,     // silver wristwatch
        style: 'waistcoat_kameez',
        scale: 1.02,
        headScale: 1.0,
        rolledSleeves: false,
        shoulderW: 0.255,
        waistW: 0.205,
        torsoH: 0.62,
        tunicLen: 0.42
      },
      zeeshan: {
        skin: 0xd69a75,
        hair: 0x1e1915,
        top: 0x273759,       // deep navy shalwar kameez
        topDark: 0x1c2842,
        bottom: 0x243352,
        shoe: 0x363b42,      // dark slate sneakers
        sole: 0xb0a189,      // tan sole
        style: 'kameez',
        scale: 1.02,
        headScale: 1.01,
        rolledSleeves: true,
        shoulderW: 0.255,
        waistW: 0.205,
        torsoH: 0.62,
        tunicLen: 0.42
      }
    };

    const s = specs[characterId] || specs.areena_don;
    root.scale.set(s.scale, s.scale, s.scale);

    const mSkin = mat(s.skin, 0.62);
    const mHair = mat(s.hair, 0.84);
    const mSole = mat(s.sole, 0.88);
    const mShoe = mat(s.shoe, 0.5);
    const mShoeAccent = s.shoeAccent ? mat(s.shoeAccent, 0.48) : null;

    /* ==================== SCULPTED TORSO & CLOTHING ==================== */
    const torsoGroup = new THREE.Group();
    torsoGroup.position.y = 0.02;
    hips.add(torsoGroup);
    parts.torso = torsoGroup;

    // Smooth tapered neck connecting shoulders naturally into head
    const neckGeo = track(makeLathe([
      [0.105, 0.0],
      [0.092, 0.08],
      [0.096, 0.16]
    ], 14));
    const neck = new THREE.Mesh(neckGeo, mSkin);
    neck.position.y = s.torsoH - 0.02;
    torsoGroup.add(neck);

    if (s.style === 'kameez') {
      const mTop = mat(s.top, 0.78);
      const mTopDark = mat(s.topDark, 0.82);

      // Single flowing sculpted kurta torso + flared tunic skirt via LatheGeometry
      const kurtaGeo = track(makeLathe([
        [s.shoulderW + 0.02, -s.tunicLen],
        [s.shoulderW + 0.015, -s.tunicLen * 0.45],
        [s.waistW + 0.015, 0.04],
        [s.waistW + 0.03, s.torsoH * 0.36],
        [s.shoulderW + 0.025, s.torsoH * 0.74],
        [s.shoulderW * 0.82, s.torsoH * 0.96],
        [0.125, s.torsoH + 0.02]
      ], 20));
      const kurta = new THREE.Mesh(kurtaGeo, mTop);
      kurta.scale.set(1.06, 1.0, 0.62);
      torsoGroup.add(kurta);
      parts.skirt = kurta;

      // Soft rounded band collar
      const collar = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.118, 0.026, 10, 18)),
        mTopDark
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.y = s.torsoH + 0.025;
      collar.scale.set(1.0, 0.86, 1.35);
      torsoGroup.add(collar);

      // Curved front placket + tiny buttons following chest contour
      const placket = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.038, 0.038, 0.28, 8)),
        mTopDark
      );
      placket.scale.set(1.05, 1, 0.22);
      placket.position.set(0, s.torsoH * 0.72, 0.168);
      torsoGroup.add(placket);
      const btnGeo = track(new THREE.SphereGeometry(0.012, 8, 6));
      for (let i = 0; i < 3; i++) {
        const b = new THREE.Mesh(btnGeo, mTop);
        b.position.set(0, s.torsoH * 0.82 - i * 0.085, 0.178);
        torsoGroup.add(b);
      }
    } else if (s.style === 'waistcoat_kameez') {
      const mKameez = mat(s.top, 0.8);
      const mVest = mat(s.waistcoat, 0.74);
      const mVestDark = mat(s.waistcoatDark, 0.8);

      // Inner sculpted black kurta tunic
      const kurtaGeo = track(makeLathe([
        [s.shoulderW + 0.015, -s.tunicLen],
        [s.waistW + 0.015, 0.04],
        [s.shoulderW + 0.02, s.torsoH * 0.76],
        [0.12, s.torsoH + 0.02]
      ], 20));
      const kurta = new THREE.Mesh(kurtaGeo, mKameez);
      kurta.scale.set(1.05, 1, 0.62);
      torsoGroup.add(kurta);
      parts.skirt = kurta;

      // Tailored grey waistcoat shell hugging upper torso
      const vestGeo = track(makeLathe([
        [s.waistW + 0.028, 0.03],
        [s.waistW + 0.042, s.torsoH * 0.36],
        [s.shoulderW + 0.032, s.torsoH * 0.75],
        [s.shoulderW * 0.84, s.torsoH * 0.96],
        [0.135, s.torsoH + 0.005]
      ], 20));
      const vest = new THREE.Mesh(vestGeo, mVest);
      vest.scale.set(1.06, 1, 0.65);
      torsoGroup.add(vest);

      // Subtle center opening seam & 4 sculpted waistcoat buttons
      const seam = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.014, 0.014, s.torsoH * 0.74, 8)),
        mVestDark
      );
      seam.scale.set(1, 1, 0.45);
      seam.position.set(0, s.torsoH * 0.42, 0.176);
      torsoGroup.add(seam);

      const btnGeo = track(new THREE.SphereGeometry(0.016, 8, 6));
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(btnGeo, mVestDark);
        b.position.set(0.052, 0.12 + i * 0.105, 0.184);
        torsoGroup.add(b);
      }

      // Rounded collar
      const collar = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.116, 0.024, 10, 18)),
        mKameez
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.y = s.torsoH + 0.025;
      collar.scale.set(1, 0.85, 1.3);
      torsoGroup.add(collar);
    } else if (s.style === 'vest') {
      const mVest = mat(s.vest, 0.82);
      const mTrim = mat(s.vestTrim, 0.86);
      const mShirt = mat(s.shirt, 0.68);

      // Sculpted navy sweater vest following natural female silhouette
      const vestGeo = track(makeLathe([
        [s.waistW + 0.032, 0.0],
        [s.waistW + 0.018, 0.12],
        [s.waistW + 0.05, s.torsoH * 0.48],
        [s.shoulderW + 0.025, s.torsoH * 0.78],
        [s.shoulderW * 0.82, s.torsoH * 0.96],
        [0.125, s.torsoH + 0.02]
      ], 20));
      const vest = new THREE.Mesh(vestGeo, mVest);
      vest.scale.set(1.06, 1, 0.64);
      torsoGroup.add(vest);

      // Ribbed bottom hem ring
      const hem = new THREE.Mesh(
        track(new THREE.TorusGeometry(s.waistW + 0.022, 0.032, 10, 20)),
        mTrim
      );
      hem.rotation.x = Math.PI / 2;
      hem.scale.set(1.06, 0.66, 1.25);
      hem.position.y = 0.03;
      torsoGroup.add(hem);

      // Layered white shirt V-neck & rounded collar
      const vNeck = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.115, 0.22, 12)),
        mShirt
      );
      vNeck.rotation.z = Math.PI;
      vNeck.scale.set(0.95, 1, 0.34);
      vNeck.position.set(0, s.torsoH - 0.10, 0.145);
      const collar = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.112, 0.026, 10, 18)),
        mShirt
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.y = s.torsoH + 0.022;
      collar.scale.set(1, 0.86, 1.2);
      torsoGroup.add(vNeck, collar);

      // Sculpted flowing dark hair draping cleanly behind shoulders (-Z)
      const hairSweep = new THREE.Mesh(
        track(makeLathe([
          [0.15, -0.34],
          [0.21, -0.18],
          [0.22, 0.05],
          [0.16, 0.18]
        ], 16)),
        mHair
      );
      hairSweep.scale.set(1.02, 1, 0.42);
      hairSweep.position.set(0, s.torsoH - 0.06, -0.14);
      torsoGroup.add(hairSweep);
      parts.hairBack = hairSweep;
    } else if (s.style === 'hijab_skirt') {
      const mTop = mat(s.top, 0.82);
      const mHijab = mat(s.hijab, 0.86);
      const mSkirt = mat(s.skirt, 0.84);
      const mStripe = mat(s.skirtStripe, 0.88);

      // Modest sculpted black sweatshirt
      const topGeo = track(makeLathe([
        [s.waistW + 0.035, 0.0],
        [s.waistW + 0.022, 0.14],
        [s.waistW + 0.052, s.torsoH * 0.48],
        [s.shoulderW + 0.028, s.torsoH * 0.78],
        [0.128, s.torsoH + 0.02]
      ], 20));
      const top = new THREE.Mesh(topGeo, mTop);
      top.scale.set(1.06, 1, 0.65);
      torsoGroup.add(top);

      // Subtle gold badge accent on chest
      const badge = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.06, 0.06, 0.018, 12)),
        mat(s.goldTrim, 0.4, 0.35)
      );
      badge.rotation.x = Math.PI / 2;
      badge.scale.set(1.5, 1, 0.45);
      badge.position.set(0.08, s.torsoH * 0.56, 0.155);
      torsoGroup.add(badge);

      // Rounded draped hijab/niqab shawl wrapping shoulders smoothly
      const shawl = new THREE.Mesh(
        track(makeLathe([
          [0.24, -0.16],
          [0.22, -0.02],
          [0.17, 0.10],
          [0.13, 0.18]
        ], 18)),
        mHijab
      );
      shawl.scale.set(1.02, 1, 0.86);
      shawl.position.set(0, s.torsoH - 0.03, 0.01);
      torsoGroup.add(shawl);

      // Flowing cream textured A-line maxi skirt (LatheGeometry!)
      const skirtGeo = track(makeLathe([
        [0.37, -0.78],
        [0.34, -0.58],
        [0.30, -0.36],
        [0.255, -0.14],
        [0.225, 0.03]
      ], 22));
      const skirt = new THREE.Mesh(skirtGeo, mSkirt);
      skirt.scale.set(1.06, 1, 0.78);
      torsoGroup.add(skirt);
      parts.skirt = skirt;

      // Subtle woven horizontal skirt bands hugging the curve
      const ringYs = [-0.18, -0.38, -0.58];
      const ringRs = [0.265, 0.305, 0.344];
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(
          track(new THREE.TorusGeometry(ringRs[i], 0.014, 8, 22)),
          mStripe
        );
        ring.rotation.x = Math.PI / 2;
        ring.scale.set(1.06, 0.78, 1);
        ring.position.y = ringYs[i];
        torsoGroup.add(ring);
      }
    }

    /* ==================== CURVED HEAD & INTEGRATED FACE ==================== */
    const headGroup = new THREE.Group();
    headGroup.position.set(0, s.torsoH + 0.09, 0);
    headGroup.scale.set(s.headScale, s.headScale, s.headScale);
    torsoGroup.add(headGroup);
    parts.head = headGroup;

    const headBaseColor = characterId === 'urwa_bhati' ? s.hijab : s.skin;
    const hairColor = characterId === 'urwa_bhati' ? s.hijab : s.hair;

    // Sculpted rounded human skull/jaw profile (LatheGeometry)
    const headGeo = track(makeLathe([
      [0.08, 0.0],
      [0.145, 0.06],
      [0.195, 0.16],
      [0.205, 0.28],
      [0.185, 0.39],
      [0.12, 0.45],
      [0.005, 0.475]
    ], 22));
    const headCore = new THREE.Mesh(headGeo, mat(headBaseColor, 0.62));
    headCore.scale.set(0.95, 1.0, 0.92);
    headGroup.add(headCore);

    // Sculpted hair / hijab crown volume wrapping top & back seamlessly
    const crownGeo = track(new THREE.SphereGeometry(0.214, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56));
    const crown = new THREE.Mesh(crownGeo, mat(hairColor, 0.85));
    crown.position.set(0, 0.265, -0.012);
    crown.scale.set(0.96, 1.02, 0.96);
    headGroup.add(crown);

    const backHairGeo = track(new THREE.SphereGeometry(0.216, 18, 14, Math.PI * 0.5, Math.PI, 0, Math.PI));
    const backHair = new THREE.Mesh(backHairGeo, mat(hairColor, 0.85));
    backHair.position.set(0, 0.24, -0.015);
    backHair.scale.set(0.96, 1.05, 0.98);
    backHair.rotation.y = Math.PI * 0.5;
    headGroup.add(backHair);

    // Sculpted 3D cartoon facial features (100% 3D geometry & lighting, zero pasted photos)
    const mEyeWhite = mat(0xfafafa, 0.25);
    const mIris = mat(0x2b1b12, 0.2);
    const mPupil = mat(0x0b0c0e, 0.15);
    const mBrow = mat(characterId === 'sir_ashraf' ? 0x1f1d1c : hairColor, 0.85);
    const mLip = mat(characterId === 'areena_don' ? 0xc06b63 : 0xb87568, 0.55);

    // Eyes (both sides)
    const eyeWhiteGeo = track(new THREE.SphereGeometry(0.032, 12, 10));
    const irisGeo = track(new THREE.SphereGeometry(0.02, 10, 8));
    const pupilGeo = track(new THREE.SphereGeometry(0.011, 8, 8));
    const browGeo = track(new THREE.BoxGeometry(0.068, 0.018, 0.022));

    for (let side = -1; side <= 1; side += 2) {
      const ex = side * 0.068;
      const ey = 0.255;
      const ez = 0.172;

      const ew = new THREE.Mesh(eyeWhiteGeo, mEyeWhite);
      ew.position.set(ex, ey, ez);
      ew.scale.set(1.05, 0.88, 0.55);
      headGroup.add(ew);

      const ir = new THREE.Mesh(irisGeo, mIris);
      ir.position.set(ex, ey, ez + 0.012);
      ir.scale.set(1, 1, 0.5);
      headGroup.add(ir);

      const pu = new THREE.Mesh(pupilGeo, mPupil);
      pu.position.set(ex, ey, ez + 0.018);
      pu.scale.set(1, 1, 0.5);
      headGroup.add(pu);

      // Eyebrow
      const brow = new THREE.Mesh(browGeo, mBrow);
      brow.position.set(ex, ey + 0.046, ez + 0.008);
      if (characterId === 'sir_ashraf' || characterId === 'zeeshan') {
        brow.rotation.z = side * -0.14; // Stern / sharp brow
        brow.scale.set(1.12, 1.25, 1.0);
      } else {
        brow.rotation.z = side * 0.06;
      }
      headGroup.add(brow);
    }

    if (characterId === 'urwa_bhati') {
      // Upper face skin band visible above niqab
      const faceBand = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.194, 16, 12, -Math.PI * 0.35, Math.PI * 0.7, Math.PI * 0.28, Math.PI * 0.26)),
        mat(s.skin, 0.62)
      );
      faceBand.position.set(0, 0.23, 0.015);
      headGroup.add(faceBand);

      // 3D Black Niqab covering nose/mouth cleanly
      const niqab = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.192, 0.165, 0.22, 18, 1, false, -Math.PI * 0.48, Math.PI * 0.96)),
        mat(s.hijab, 0.88)
      );
      niqab.position.set(0, 0.125, 0.024);
      niqab.rotation.y = Math.PI * 0.5;
      headGroup.add(niqab);
    } else {
      // 3D Ears
      const earGeo = track(new THREE.SphereGeometry(0.036, 10, 8));
      for (let side = -1; side <= 1; side += 2) {
        const ear = new THREE.Mesh(earGeo, mSkin);
        ear.position.set(side * 0.192, 0.235, -0.005);
        ear.scale.set(0.45, 0.95, 0.65);
        headGroup.add(ear);
      }

      // 3D Nose
      const nose = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.022, 0.055, 8)),
        mSkin
      );
      nose.position.set(0, 0.215, 0.198);
      nose.rotation.x = Math.PI * 0.42;
      headGroup.add(nose);

      // 3D Mouth / Smile
      const mouth = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.032, 0.008, 6, 12, Math.PI)),
        mLip
      );
      mouth.position.set(0, 0.155, 0.178);
      mouth.rotation.z = Math.PI;
      if (characterId === 'sir_ashraf') {
        mouth.rotation.z = 0; // Stern frown
        mouth.position.y = 0.142;
      }
      headGroup.add(mouth);
    }

    // Character-specific 3D hair & facial details
    if (characterId === 'sir_ashraf') {
      // 3D Cream Pakol Cap (from sir-ashraf_new.jpeg)
      const mPakol = mat(0xe6decb, 0.85);
      const mPakolRim = mat(0xd5ccb6, 0.88);
      const pakolTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.225, 0.21, 0.095, 18)), mPakol);
      pakolTop.position.set(0, 0.44, -0.01);
      const pakolRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.205, 0.036, 10, 20)), mPakolRim);
      pakolRim.rotation.x = Math.PI / 2;
      pakolRim.position.set(0, 0.395, -0.008);
      headGroup.add(pakolTop, pakolRim);

      // 3D Wire-rimmed glasses
      const mFrame = mat(0x27272a, 0.3, 0.7);
      const lensGeo = track(new THREE.TorusGeometry(0.044, 0.006, 8, 16));
      for (let side = -1; side <= 1; side += 2) {
        const frame = new THREE.Mesh(lensGeo, mFrame);
        frame.position.set(side * 0.068, 0.255, 0.194);
        headGroup.add(frame);
      }
      const bridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.046, 0.007, 0.008)), mFrame);
      bridge.position.set(0, 0.26, 0.196);
      headGroup.add(bridge);

      // 3D Moustache & salt-and-pepper goatee
      const mMustache = mat(0x2a2624, 0.88);
      const mustache = new THREE.Mesh(track(new THREE.BoxGeometry(0.095, 0.022, 0.025)), mMustache);
      mustache.position.set(0, 0.175, 0.188);
      const goatee = new THREE.Mesh(track(new THREE.SphereGeometry(0.034, 10, 8)), mat(0x52525b, 0.9));
      goatee.position.set(0, 0.108, 0.162);
      goatee.scale.set(1.1, 0.85, 0.55);
      headGroup.add(mustache, goatee);
    } else if (characterId === 'ammar_casper' || characterId === 'zeeshan') {
      // Styled swept top hair volume
      const quiff = new THREE.Mesh(track(new THREE.SphereGeometry(0.145, 14, 10)), mHair);
      quiff.position.set(0, 0.425, 0.035);
      quiff.scale.set(1.15, 0.58, 1.08);
      quiff.rotation.x = -0.18;
      headGroup.add(quiff);

      // Light neat moustache
      const stache = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.072, 0.012, 0.016)),
        mat(0x261f1b, 0.88)
      );
      stache.position.set(0, 0.174, 0.186);
      headGroup.add(stache);
    } else if (characterId === 'areena_don') {
      // Soft side-swept hair framing cheeks
      const sideHairGeo = track(new THREE.CylinderGeometry(0.042, 0.032, 0.34, 10));
      for (let side = -1; side <= 1; side += 2) {
        const strand = new THREE.Mesh(sideHairGeo, mHair);
        strand.position.set(side * 0.178, 0.19, 0.055);
        strand.rotation.z = side * -0.12;
        headGroup.add(strand);
      }
    }

    /* ==================== JOINTED ARMS (SHOULDER -> ELBOW -> HAND) ==================== */
    const sleeveColor =
      s.style === 'vest' ? s.shirt :
      s.style === 'hijab_skirt' ? s.top :
      s.top;
    const mSleeve = mat(sleeveColor, 0.78);

    const buildArm = (side) => {
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * (s.shoulderW + 0.06), s.torsoH - 0.08, 0);

      // Rounded shoulder cap
      const shoulderBall = new THREE.Mesh(track(new THREE.SphereGeometry(0.082, 12, 10)), mSleeve);
      shoulderPivot.add(shoulderBall);

      // Tapered upper arm sleeve
      const upperArm = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.076, 0.068, 0.25, 12)),
        mSleeve
      );
      upperArm.position.y = -0.125;
      shoulderPivot.add(upperArm);

      // Elbow joint pivot for natural bend!
      const elbowPivot = new THREE.Group();
      elbowPivot.position.y = -0.25;
      shoulderPivot.add(elbowPivot);

      const elbowJoint = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.064, 10, 8)),
        s.rolledSleeves ? mSkin : mSleeve
      );
      elbowPivot.add(elbowJoint);

      if (s.rolledSleeves) {
        // Rolled sleeve cuff ring
        const cuff = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.068, 0.02, 8, 14)),
          mSleeve
        );
        cuff.rotation.x = Math.PI / 2;
        cuff.position.y = 0.02;
        elbowPivot.add(cuff);

        // Tapered forearm skin
        const forearm = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.06, 0.048, 0.24, 12)),
          mSkin
        );
        forearm.position.y = -0.12;
        elbowPivot.add(forearm);
      } else {
        const lowerSleeve = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.066, 0.052, 0.23, 12)),
          mSleeve
        );
        lowerSleeve.position.y = -0.115;
        elbowPivot.add(lowerSleeve);
      }

      // Wrist accessories
      if (s.watch && side === -1) {
        const watch = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.056, 0.012, 8, 14)),
          mat(s.watch, 0.22, 0.8)
        );
        watch.rotation.x = Math.PI / 2;
        watch.position.y = -0.215;
        elbowPivot.add(watch);
      }
      if (s.bracelet && side === 1) {
        const brace = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.054, 0.012, 8, 14)),
          mat(s.bracelet, 0.5)
        );
        brace.rotation.x = Math.PI / 2;
        brace.position.y = -0.215;
        elbowPivot.add(brace);
      }

      const hand = buildHand(track, mSkin, side);
      hand.position.y = -0.26;
      elbowPivot.add(hand);

      shoulderPivot.rotation.z = side * 0.14;
      torsoGroup.add(shoulderPivot);
      return { shoulder: shoulderPivot, elbow: elbowPivot, hand: hand };
    };

    const rightArmRig = buildArm(-1);
    const leftArmRig = buildArm(1);
    parts.rightArm = rightArmRig.shoulder;
    parts.rightElbow = rightArmRig.elbow;
    parts.leftArm = leftArmRig.shoulder;
    parts.leftElbow = leftArmRig.elbow;

    // Teacher Props for Sir Ashraf (wooden ruler & attendance clipboard)
    if (characterId === 'sir_ashraf' && opts.showProps) {
      const mRuler = mat(0xf59e0b, 0.42);
      const mBoard = mat(0x7c4a26, 0.72);
      const mPaper = mat(0xffffff, 0.5);

      const ruler = new THREE.Mesh(track(new THREE.BoxGeometry(0.058, 0.68, 0.028)), mRuler);
      ruler.position.set(0, -0.32, 0.24);
      ruler.rotation.x = 1.15;
      rightArmRig.elbow.add(ruler);

      const board = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.36, 0.032)), mBoard);
      board.position.set(0.05, -0.22, 0.16);
      board.rotation.x = -0.3;
      const paper = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.29, 0.038)), mPaper);
      paper.position.set(0.05, -0.22, 0.165);
      paper.rotation.x = -0.3;
      leftArmRig.elbow.add(board, paper);
    }

    /* ==================== JOINTED LEGS (HIP -> KNEE -> SHOE) ==================== */
    const mBottom = mat(s.bottom || s.skirt, 0.82);
    const buildLeg = (offsetX) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(offsetX, 0.02, 0);

      const hipBall = new THREE.Mesh(track(new THREE.SphereGeometry(0.102, 10, 8)), mBottom);
      hipPivot.add(hipBall);

      const thighR = s.style === 'kameez' || s.style === 'waistcoat_kameez' ? 0.106 : 0.095;
      const thigh = new THREE.Mesh(
        track(new THREE.CylinderGeometry(thighR, thighR * 0.86, 0.38, 12)),
        mBottom
      );
      thigh.position.y = -0.19;
      hipPivot.add(thigh);

      const kneePivot = new THREE.Group();
      kneePivot.position.y = -0.38;
      hipPivot.add(kneePivot);

      const kneeBall = new THREE.Mesh(track(new THREE.SphereGeometry(thighR * 0.84, 10, 8)), mBottom);
      kneePivot.add(kneeBall);

      const calf = new THREE.Mesh(
        track(new THREE.CylinderGeometry(thighR * 0.84, thighR * 0.68, 0.36, 12)),
        mBottom
      );
      calf.position.y = -0.18;
      kneePivot.add(calf);

      const shoe = buildShoe(
        track,
        mat,
        mShoe,
        mSole,
        mSkin,
        mShoeAccent,
        characterId === 'sir_ashraf'
      );
      shoe.position.y = -0.40;
      kneePivot.add(shoe);

      hips.add(hipPivot);
      return { hip: hipPivot, knee: kneePivot };
    };

    const legSpread = s.style === 'hijab_skirt' ? 0.13 : 0.142;
    const rightLegRig = buildLeg(-legSpread);
    const leftLegRig = buildLeg(legSpread);
    parts.rightLeg = rightLegRig.hip;
    parts.rightKnee = rightLegRig.knee;
    parts.leftLeg = leftLegRig.hip;
    parts.leftKnee = leftLegRig.knee;

    return {
      id: characterId,
      root: root,
      parts: parts,
      resources: resources,
      dispose: function () {
        for (let i = 0; i < resources.length; i++) {
          if (resources[i] && resources[i].dispose) resources[i].dispose();
        }
        resources.length = 0;
      }
    };
  };
})(window);
