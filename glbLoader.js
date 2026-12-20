/* ============================================================
   glbLoader.js — Centralized GLB Asset Manager & Front/Back Splitter
   Loads real GLB models via THREE.GLTFLoader, caches them,
   splits 2-primitive turnaround GLBs into Front & Back versions,
   and normalizes scale & ground alignment (min.y = 0).
   ============================================================ */
(function (global) {
  'use strict';

  const RFSA = (global.RFSA = global.RFSA || {});

  RFSA.MODEL_CONFIG = {
    sir_ashraf:   { file: 'assets/models/ashraf.glb',  targetHeight: 1.86 },
    areena_don:   { file: 'assets/models/areena.glb',  targetHeight: 1.72 },
    urwa_bhati:   { file: 'assets/models/urwa.glb',    targetHeight: 1.70 },
    ammar_casper: { file: 'assets/models/ammar.glb',   targetHeight: 1.78 },
    zeeshan:      { file: 'assets/models/zeeshan.glb', targetHeight: 1.78 }
  };

  class ModelManager {
    constructor() {
      this.loader = typeof THREE !== 'undefined' && THREE.GLTFLoader ? new THREE.GLTFLoader() : null;
      this.cache = {};     // id -> { frontTemplate, backTemplate, animations, hasSkeleton, info }
      this.loading = {};   // id -> Promise
      this.errors = {};    // id -> Error
      this.onProgress = null;
    }

    _splitTurnaroundGLTF(gltf, targetHeight) {
      const scene = gltf.scene;
      const animations = gltf.animations || [];
      let hasSkeleton = false;

      // Collect all mesh primitives
      const meshes = [];
      scene.traverse((obj) => {
        if (obj.isSkinnedMesh) hasSkeleton = true;
        if (obj.isMesh && obj.geometry) {
          meshes.push(obj);
        }
      });

      // Compute bounding box of each mesh to separate left (front, x < 0) and right (back, x > 0)
      const frontMeshes = [];
      const backMeshes = [];

      for (let i = 0; i < meshes.length; i++) {
        const m = meshes[i];
        m.geometry.computeBoundingBox();
        const bb = m.geometry.boundingBox;
        const centerX = (bb.min.x + bb.max.x) * 0.5;
        if (centerX < 0) {
          frontMeshes.push(m);
        } else {
          backMeshes.push(m);
        }
      }

      // If a GLB only has 1 mesh (not split into left/right), use it for both
      if (frontMeshes.length === 0 && backMeshes.length > 0) {
        frontMeshes.push(...backMeshes);
      } else if (backMeshes.length === 0 && frontMeshes.length > 0) {
        backMeshes.push(...frontMeshes);
      }

      const buildNormalizedGroup = (meshList) => {
        const group = new THREE.Group();
        const inner = new THREE.Group();
        for (let i = 0; i < meshList.length; i++) {
          const cloned = meshList[i].clone(false);
          cloned.position.set(0, 0, 0);
          cloned.rotation.set(0, 0, 0);
          cloned.scale.set(1, 1, 1);
          inner.add(cloned);
        }

        // Measure combined bounding box
        const box = new THREE.Box3().setFromObject(inner);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const h = Math.max(0.001, size.y);
        const scale = targetHeight / h;

        inner.scale.setScalar(scale);
        inner.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        group.add(inner);
        return group;
      };

      const frontTemplate = buildNormalizedGroup(frontMeshes);
      const backTemplate = buildNormalizedGroup(backMeshes);

      return {
        frontTemplate,
        backTemplate,
        animations,
        hasSkeleton
      };
    }

    loadCharacter(characterId) {
      if (this.cache[characterId]) {
        return Promise.resolve(this.cache[characterId]);
      }
      if (this.loading[characterId]) {
        return this.loading[characterId];
      }

      const cfg = RFSA.MODEL_CONFIG[characterId];
      if (!cfg) {
        return Promise.reject(new Error('Unknown character ID: ' + characterId));
      }
      if (!this.loader) {
        return Promise.reject(new Error('THREE.GLTFLoader is not loaded'));
      }

      const promise = new Promise((resolve, reject) => {
        this.loader.load(
          cfg.file,
          (gltf) => {
            try {
              const parsed = this._splitTurnaroundGLTF(gltf, cfg.targetHeight);
              this.cache[characterId] = parsed;
              delete this.loading[characterId];
              if (this.onProgress) this.onProgress(characterId, 'loaded');
              resolve(parsed);
            } catch (err) {
              this.errors[characterId] = err;
              delete this.loading[characterId];
              reject(err);
            }
          },
          undefined,
          (err) => {
            console.error('[ModelManager] Failed to load GLB:', cfg.file, err);
            this.errors[characterId] = err;
            delete this.loading[characterId];
            if (this.onProgress) this.onProgress(characterId, 'error', err);
            reject(err);
          }
        );
      });

      this.loading[characterId] = promise;
      return promise;
    }

    /**
     * Loads selected student + Sir Ashraf first, then preloads others in background.
     */
    preloadPriority(selectedId) {
      const p1 = this.loadCharacter(selectedId || 'areena_don').catch(() => {});
      const p2 = this.loadCharacter('sir_ashraf').catch(() => {});
      return Promise.all([p1, p2]).then(() => {
        const allIds = Object.keys(RFSA.MODEL_CONFIG);
        for (let i = 0; i < allIds.length; i++) {
          const id = allIds[i];
          if (id !== selectedId && id !== 'sir_ashraf') {
            this.loadCharacter(id).catch(() => {});
          }
        }
      });
    }

    /**
     * Creates a lightweight instance sharing cached geometries/materials.
     * Returns { root, frontGroup, backGroup, setView(mode), animations, hasSkeleton, dispose }
     */
    createInstance(characterId, initialView) {
      const cached = this.cache[characterId];
      if (!cached) return null;

      const root = new THREE.Group();
      const frontGroup = cached.frontTemplate.clone(true);
      const backGroup = cached.backTemplate.clone(true);

      root.add(frontGroup);
      root.add(backGroup);

      const setView = (mode) => {
        if (mode === 'front') {
          frontGroup.visible = true;
          backGroup.visible = false;
        } else {
          frontGroup.visible = false;
          backGroup.visible = true;
        }
      };

      setView(initialView || 'front');

      return {
        id: characterId,
        root,
        frontGroup,
        backGroup,
        setView,
        animations: cached.animations,
        hasSkeleton: cached.hasSkeleton,
        dispose: function () {
          // Geometries & materials are shared in cache, so only detach from parent
          if (root.parent) root.parent.remove(root);
        }
      };
    }
  }

  RFSA.modelManager = new ModelManager();
})(window);
