/* ============================================================
   characters.js — 2.5D Character Builder Using New Assets
   Renders the exact new front & back character assets on
   double-sided aligned planes (front = +Z, back = -Z).
   ============================================================ */
(function (global) {
  'use strict';

  const RFSA = (global.RFSA = global.RFSA || {});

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
    return RFSA.CHARACTER_ROSTER[1];
  };

  const textureCache = {};

  function getCharacterTextures(characterId) {
    if (textureCache[characterId]) return textureCache[characterId];
    const source = (RFSA.CHARACTER_TEXTURES && RFSA.CHARACTER_TEXTURES[characterId]) || null;
    if (!source) {
      console.error('[Characters] Missing textures for:', characterId);
      return { front: null, back: null };
    }

    const makeTex = (dataUri) => {
      if (!dataUri) return null;
      const img = new Image();
      const tex = new THREE.Texture(img);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
      img.onload = () => { tex.needsUpdate = true; };
      img.onerror = () => { console.error('[Characters] Failed to decode texture for:', characterId); };
      img.src = dataUri;
      return tex;
    };

    const entry = {
      front: makeTex(source.fullFront),
      back: makeTex(source.fullBack)
    };
    textureCache[characterId] = entry;
    return entry;
  }

  /**
   * Builds a 2.5D character using the new turnaround front/back assets.
   * Default orientation: front faces +Z, back faces -Z.
   * Feet are anchored at y = 0.
   */
  RFSA.buildCharacterModel = function (characterId) {
    const resources = [];
    const track = (r) => { resources.push(r); return r; };

    const heights = {
      sir_ashraf: 1.88,
      areena_don: 1.74,
      urwa_bhati: 1.72,
      ammar_casper: 1.80,
      zeeshan: 1.80
    };
    const h = heights[characterId] || 1.76;
    const w = h * 0.75; // Matches 300x400 (3:4) aspect ratio

    const root = new THREE.Group();
    const texPair = getCharacterTextures(characterId);
    const geo = track(new THREE.PlaneGeometry(w, h));

    if (texPair.front) {
      const mFront = track(
        new THREE.MeshBasicMaterial({
          map: texPair.front,
          transparent: true,
          alphaTest: 0.15,
          side: THREE.FrontSide
        })
      );
      const frontMesh = new THREE.Mesh(geo, mFront);
      frontMesh.position.set(0, h * 0.5, 0.005);
      root.add(frontMesh);
    }

    if (texPair.back) {
      const mBack = track(
        new THREE.MeshBasicMaterial({
          map: texPair.back,
          transparent: true,
          alphaTest: 0.15,
          side: THREE.FrontSide
        })
      );
      const backMesh = new THREE.Mesh(geo, mBack);
      backMesh.position.set(0, h * 0.5, -0.005);
      backMesh.rotation.y = Math.PI;
      root.add(backMesh);
    }

    return {
      id: characterId,
      root: root,
      parts: {}, // 2.5D plane character; animations drive root/modelPivot cleanly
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
