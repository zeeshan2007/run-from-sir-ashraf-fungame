/* ============================================================
   game.js — Core 3D Engine, Loop, Controls & Chase Mechanics
   ============================================================ */
(function (global) {
  'use strict';

  const RFSA = (global.RFSA = global.RFSA || {});

  class Game {
    constructor(options) {
      this.container = options.container;
      this.ui = options.ui;
      this.audio = options.audio;
      this.storage = options.storage;
      this.selectedCharacter = options.selectedCharacter || 'areena_don';
      this.onOpenCharSelect = options.onOpenCharSelect || null;

      this.laneWidth = 2.6;
      this.state = 'menu'; // 'menu' | 'select' | 'intro' | 'playing' | 'paused' | 'caught' | 'gameover'

      // Progression & scoring
      this.baseSpeed = 16.5;
      this.maxSpeed = 33.5;
      this.speed = this.baseSpeed;
      this.distance = 0;
      this.score = 0;
      this.pages = 0;
      this.difficulty = 0; // 0.0 -> 1.0

      // Strict two-hit chase system (1.0 safe, 0.0 caught)
      this.hitCount = 0;
      this.maxHits = 2;
      this.chaseDistance = 0.85;
      this.caughtTimer = 0;
      this.dialogueShown = false;

      // Power-up state
      this.popCopTimer = 0;   // 7 seconds immunity
      this.mentosTimer = 0;   // 8 seconds page magnet
      this.extraLives = 0;    // 0 or 1 from Fries (once per run)

      // Camera juice
      this.shakeTime = 0;
      this.shakeIntensity = 0;
      this.baseCamY = 5.05;
      this.baseCamZ = 10.6;
      this.baseFov = 58;
      this.currentCamX = 0;

      // Timing
      this.rafId = null;
      this.lastFrameTime = 0;
      this.menuTime = 0;
      this.disposed = false;

      // Reusable temp vectors (ZERO per-frame allocations)
      this._projVec = new THREE.Vector3();

      // Gesture tracking (mouse drag & mobile swipe)
      this._gestureActive = false;
      this._gestureFired = false;
      this._gestureStartX = 0;
      this._gestureStartY = 0;
      this._gestureThreshold = 26;

      this._boundResize = () => this._handleResize();
      this._boundVisibility = () => this._handleVisibilityChange();
      this._boundKeyDown = (e) => this._handleKeyDown(e);
      this._boundPointerDown = (e) => this._handlePointerDown(e);
      this._boundPointerMove = (e) => this._handlePointerMove(e);
      this._boundPointerUp = () => this._handlePointerUp();
      this._boundTouchStart = (e) => this._handleTouchStart(e);
      this._boundTouchMove = (e) => this._handleTouchMove(e);
      this._boundTouchEnd = () => this._handleTouchEnd();

      this._initThree();
      this._initEntities();
      this._bindEvents();
      this._handleResize();

      // Show main menu with live animated 3D chase behind it!
      const saved = this.storage.load();
      this.ui.showMainMenu(saved.bestScore, saved.totalPages);
      this.ui.setSoundMuted(saved.muted);

      this.lastFrameTime = performance.now();
      this._loop(this.lastFrameTime);
    }

    _initThree() {
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x9bd7fb);
      // Balanced atmospheric fog hiding recycled track edge seamlessly
      this.scene.fog = new THREE.Fog(0xcceaff, 52, 168);

      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;
      this.camera = new THREE.PerspectiveCamera(this.baseFov, width / height, 0.25, 320);
      this.camera.position.set(0, this.baseCamY, this.baseCamZ);
      this.camera.lookAt(0, 1.8, -12);

      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false
      });
      // Responsive resolution capped for rock-solid integrated graphics FPS
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(width, height);
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.container.appendChild(this.renderer.domElement);

      // Lightweight crisp lighting (no expensive shadow map pass!)
      this.hemiLight = new THREE.HemisphereLight(0xeef8ff, 0xa89984, 0.96);
      this.scene.add(this.hemiLight);

      this.dirLight = new THREE.DirectionalLight(0xfff5dc, 1.02);
      this.dirLight.position.set(16, 28, 18);
      this.scene.add(this.dirLight);
    }

    _initEntities() {
      this.world = new RFSA.World(this.scene, {
        laneWidth: this.laneWidth
      });

      this.player = new RFSA.Player({
        laneWidth: this.laneWidth,
        characterId: this.selectedCharacter,
        shadowTexture: this.world.shadowTexture
      });
      this.player.attachTo(this.scene);

      this.sirAshraf = new RFSA.SirAshraf({
        shadowTexture: this.world.shadowTexture
      });
      this.sirAshraf.attachTo(this.scene);

      this.collectibles = new RFSA.CollectibleManager(this.scene, {
        laneWidth: this.laneWidth,
        shadowTexture: this.world.shadowTexture
      });

      this.powerUps = RFSA.PowerUpManager ? new RFSA.PowerUpManager(this.scene, {
        laneWidth: this.laneWidth,
        shadowTexture: this.world.shadowTexture
      }) : null;

      this.obstacles = new RFSA.ObstacleManager(this.scene, {
        laneWidth: this.laneWidth,
        shadowTexture: this.world.shadowTexture,
        onWaveSpawned: (wave) => {
          this.collectibles.spawnForWave(wave);
          if (this.powerUps) this.powerUps.spawnForWave(wave, this.distance);
        }
      });

      if (RFSA.ClassroomIntro) {
        this.classroomIntro = new RFSA.ClassroomIntro({
          onComplete: () => {
            if (this.state === 'intro') {
              this.startGame();
            }
          }
        });
      }

      // Spawn inviting pages during live menu showcase
      this.collectibles.spawnOpeningTrail();
    }

    _bindEvents() {
      window.addEventListener('resize', this._boundResize);
      document.addEventListener('visibilitychange', this._boundVisibility);
      window.addEventListener('keydown', this._boundKeyDown, { passive: false });

      // Mouse / touchpad drag on game container
      this.container.addEventListener('pointerdown', this._boundPointerDown);
      window.addEventListener('pointermove', this._boundPointerMove);
      window.addEventListener('pointerup', this._boundPointerUp);
      window.addEventListener('pointercancel', this._boundPointerUp);

      // Mobile touch swipe (passive: false prevents pull-to-refresh & scrolling)
      this.container.addEventListener('touchstart', this._boundTouchStart, { passive: false });
      this.container.addEventListener('touchmove', this._boundTouchMove, { passive: false });
      this.container.addEventListener('touchend', this._boundTouchEnd);
      this.container.addEventListener('touchcancel', this._boundTouchEnd);
    }

    _handleResize() {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      const aspect = w / Math.max(1, h);

      this.camera.aspect = aspect;
      // Bring mobile camera slightly closer so player is larger while keeping all 3 lanes clear
      if (aspect < 0.75) {
        this.baseFov = 64;
        this.baseCamZ = 10.8;
        this.baseCamY = 5.15;
      } else if (aspect < 1.1) {
        this.baseFov = 60;
        this.baseCamZ = 10.3;
        this.baseCamY = 5.0;
      } else {
        this.baseFov = 58;
        this.baseCamZ = 10.6;
        this.baseCamY = 5.05;
      }
      this.camera.fov = this.baseFov;
      this.camera.updateProjectionMatrix();

      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h);
    }

    _handleVisibilityChange() {
      if (document.hidden) {
        if (this.state === 'playing') {
          this.pause();
        }
        this.audio.suspendForBackground();
      } else {
        this.lastFrameTime = performance.now();
        if (this.state === 'playing') {
          this.audio.resumeFromBackground();
        }
      }
    }

    /* ==================== GAME STATE TRANSITIONS ==================== */
    enterSelectMode() {
      this.audio.unlock();
      this.state = 'select';
      this.audio.stopMusic();
      this.ui.mainMenu.classList.add('hidden');
      this.ui.hud.classList.add('hidden');
      this.ui.pauseMenu.classList.add('hidden');
      this.ui.gameOverScreen.classList.add('hidden');
      this.ui.setDangerLevel(0);
    }

    startWithIntro(characterId) {
      this.audio.unlock();
      this.selectedCharacter = characterId || this.selectedCharacter || 'areena_don';
      this.player.setCharacter(this.selectedCharacter);
      if (this.storage && this.storage.saveSelectedCharacter) {
        this.storage.saveSelectedCharacter(this.selectedCharacter);
      }

      if (!this.classroomIntro) {
        this.startGame();
        return;
      }

      this.state = 'intro';
      this.ui.mainMenu.classList.add('hidden');
      this.ui.hud.classList.add('hidden');
      this.ui.pauseMenu.classList.add('hidden');
      this.ui.gameOverScreen.classList.add('hidden');
      this.ui.setDangerLevel(0);

      this.classroomIntro.start(this.selectedCharacter);
      this.lastFrameTime = performance.now();
    }

    startGame() {
      this.audio.unlock();
      this.player.setCharacter(this.selectedCharacter);
      this.state = 'playing';

      this.distance = 0;
      this.score = 0;
      this.pages = 0;
      this.difficulty = 0;
      this.speed = this.baseSpeed;
      this.hitCount = 0;
      this.chaseDistance = 0.85;
      this.caughtTimer = 0;
      this.dialogueShown = false;
      this.popCopTimer = 0;
      this.mentosTimer = 0;
      this.extraLives = 0;
      if (this.powerUps) this.powerUps.reset();
      this.shakeTime = 0;
      this.shakeIntensity = 0;

      this.player.reset();
      this.sirAshraf.reset();
      this.world.reset();
      this.obstacles.reset();
      this.collectibles.reset();
      if (this.powerUps) this.powerUps.reset();
      this.popCopTimer = 0; this.mentosTimer = 0; this.extraLives = 0;
      this.collectibles.spawnOpeningTrail();

      this.ui.showGameplay();
      this.ui.updateHUD(0, 0, 0, this.chaseDistance);
      if (this.ui.updatePowerUps) this.ui.updatePowerUps(0, 0, 0);
      this.ui.showToast('RUN!', 900);

      this.audio.startMusic();
      this.lastFrameTime = performance.now();
    }

    pause() {
      if (this.state !== 'playing') return;
      this.state = 'paused';
      this.ui.showPauseMenu();
      this.audio.pauseMusic();
    }

    resume() {
      if (this.state !== 'paused') return;
      this.state = 'playing';
      this.ui.hidePauseMenu();
      this.lastFrameTime = performance.now();
      this.audio.startMusic();
    }

    togglePause() {
      if (this.state === 'playing') this.pause();
      else if (this.state === 'paused') this.resume();
    }

    returnToMainMenu() {
      this.state = 'menu';
      this.speed = this.baseSpeed;
      this.player.reset();
      this.sirAshraf.reset();
      this.obstacles.reset();
      this.collectibles.reset();
      this.collectibles.spawnOpeningTrail();
      this.audio.stopMusic();

      const saved = this.storage.load();
      this.ui.showMainMenu(saved.bestScore, saved.totalPages);
    }

    toggleSound() {
      this.audio.unlock();
      const muted = this.audio.toggleMute();
      this.ui.setSoundMuted(muted);
      this.storage.saveMuted(muted);
      if (!muted && this.state === 'playing') {
        this.audio.startMusic();
      }
    }

    /* ==================== PLAYER ACTIONS & CONTROLS ==================== */
    _actionMoveLeft() {
      if (this.state !== 'playing') return;
      this.audio.unlock();
      if (this.player.moveLeft()) {
        this.audio.playSwoosh(1.08);
      }
    }

    _actionMoveRight() {
      if (this.state !== 'playing') return;
      this.audio.unlock();
      if (this.player.moveRight()) {
        this.audio.playSwoosh(0.95);
      }
    }

    _actionJump() {
      if (this.state !== 'playing') return;
      this.audio.unlock();
      if (this.player.jump()) {
        this.audio.playJump();
      }
    }

    _actionSlide() {
      if (this.state !== 'playing') return;
      this.audio.unlock();
      if (this.player.slide()) {
        this.audio.playSlide();
      }
    }

    _handleKeyDown(e) {
      const code = e.code || e.key;

      // Prevent browser scrolling on navigation keys during gameplay/menus
      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space' ||
        code === ' '
      ) {
        e.preventDefault();
      }

      if (code === 'Escape' || code === 'KeyP') {
        if (this.ui.isHowToPlayOpen()) {
          this.ui.closeHowToPlay();
          return;
        }
        if (this.state === 'playing' || this.state === 'paused') {
          this.togglePause();
        }
        return;
      }

      if (this.state === 'intro' && (code === 'Enter' || code === 'Space' || code === 'Escape')) {
        if (this.classroomIntro) this.classroomIntro.finish();
        return;
      }

      if (this.state === 'select') {
        if (code === 'Escape' && this.onBackFromSelect) {
          this.onBackFromSelect();
        }
        return;
      }

      if (this.state === 'menu' && (code === 'Enter' || code === 'Space')) {
        if (!this.ui.isHowToPlayOpen()) {
          if (this.onOpenCharSelect) this.onOpenCharSelect();
          else this.startGame();
        }
        return;
      }

      if (this.state === 'caught' && this.ui.isCatchingDialogueOpen && this.ui.isCatchingDialogueOpen() && (code === 'Enter' || code === 'Space')) {
        this.ui.confirmCatchingDialogue();
        return;
      }

      if (this.state === 'gameover' && (code === 'Enter' || code === 'Space')) {
        this.startGame();
        return;
      }

      if (this.state !== 'playing' || e.repeat) return;

      switch (code) {
        case 'ArrowLeft':
        case 'KeyA':
          this._actionMoveLeft();
          break;
        case 'ArrowRight':
        case 'KeyD':
          this._actionMoveRight();
          break;
        case 'ArrowUp':
        case 'KeyW':
        case 'Space':
          this._actionJump();
          break;
        case 'ArrowDown':
        case 'KeyS':
          this._actionSlide();
          break;
        default:
          break;
      }
    }

    _startGesture(x, y) {
      if (this.state !== 'playing') return;
      this._gestureActive = true;
      this._gestureFired = false;
      this._gestureStartX = x;
      this._gestureStartY = y;
    }

    _moveGesture(x, y) {
      if (!this._gestureActive || this._gestureFired || this.state !== 'playing') return;
      const dx = x - this._gestureStartX;
      const dy = y - this._gestureStartY;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      if (Math.max(absX, absY) < this._gestureThreshold) return;

      this._gestureFired = true;
      if (absX > absY) {
        if (dx < 0) this._actionMoveLeft();
        else this._actionMoveRight();
      } else {
        if (dy < 0) this._actionJump();
        else this._actionSlide();
      }
    }

    _endGesture() {
      this._gestureActive = false;
      this._gestureFired = false;
    }

    _handlePointerDown(e) {
      // Ignore touch here (handled by dedicated touch handlers) and right-click
      if (e.pointerType === 'touch' || e.button !== 0) return;
      this.audio.unlock();
      this._startGesture(e.clientX, e.clientY);
    }

    _handlePointerMove(e) {
      if (e.pointerType === 'touch') return;
      this._moveGesture(e.clientX, e.clientY);
    }

    _handlePointerUp() {
      this._endGesture();
    }

    _handleTouchStart(e) {
      if (this.state !== 'playing') return;
      e.preventDefault();
      this.audio.unlock();
      const t = e.touches[0];
      if (t) this._startGesture(t.clientX, t.clientY);
    }

    _handleTouchMove(e) {
      if (this.state !== 'playing') return;
      e.preventDefault();
      const t = e.touches[0];
      if (t) this._moveGesture(t.clientX, t.clientY);
    }

    _handleTouchEnd() {
      this._endGesture();
    }

    /* ==================== GAMEPLAY EVENTS ==================== */
    _triggerShake(intensity, duration) {
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
      this.shakeTime = Math.max(this.shakeTime, duration);
    }

    _projectToScreen(x, y, z) {
      this._projVec.set(x, y, z);
      this._projVec.project(this.camera);
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      return {
        x: (this._projVec.x * 0.5 + 0.5) * w,
        y: (-this._projVec.y * 0.5 + 0.5) * h
      };
    }

    _onCollectPage(x, y, z) {
      this.pages += 1;
      this.score += 15;
      // Collecting pages gives a rewarding slight escape boost!
      const maxChaseAllowed = 1.0 - this.difficulty * 0.22;
      this.chaseDistance = Math.min(maxChaseAllowed, this.chaseDistance + 0.018);

      this.audio.playCollectPage();
      const pt = this._projectToScreen(x, y + 0.45, z);
      this.ui.spawnFloatingText('+1', pt.x, pt.y, false);
    }

    _onCollectPowerUp(type, x, y, z) {
      const pt = this._projectToScreen(x, y + 0.55, z);
      if (type === 'popcop') {
        this.popCopTimer = 7.0;
        this.player.setImmunityVisual(true);
        this.audio.playPowerUp && this.audio.playPowerUp('popcop');
        this.ui.spawnFloatingText('IMMUNITY 7s!', pt.x, pt.y, false);
        this.ui.showToast('POP COP ACTIVATED – 7 SECONDS IMMUNITY!', 2200);
      } else if (type === 'mentos') {
        this.mentosTimer = 8.0;
        this.player.setMagnetVisual(true);
        this.audio.playPowerUp && this.audio.playPowerUp('mentos');
        this.ui.spawnFloatingText('MAGNET 8s!', pt.x, pt.y, false);
        this.ui.showToast('MENTOS ACTIVATED – PAGE MAGNET!', 2200);
      } else if (type === 'fries') {
        this.extraLives = 1;
        this.audio.playPowerUp && this.audio.playPowerUp('fries');
        this.ui.spawnFloatingText('+1 LIFE!', pt.x, pt.y, false);
        this.ui.showToast('EXTRA LIFE ACQUIRED!', 2200);
      }
      if (this.ui.updatePowerUps) {
        this.ui.updatePowerUps(this.popCopTimer, this.mentosTimer, this.extraLives);
      }
    }

    _onObstacleCollision(hit) {
      // POP COP 7-second immunity blocks all obstacle collisions!
      if (this.popCopTimer > 0) {
        return;
      }

      // Strict two-hit system: each collision registers ONLY ONCE
      const isSide = hit && hit.severity === 'side';
      this.hitCount += 1;

      if (isSide) {
        this.player.pushBackToPreviousLane();
      }

      if (this.hitCount < this.maxHits) {
        // ===== FIRST COLLISION: warning, Sir Ashraf closes in, gameplay continues =====
        this.player.triggerHitRecover();
        this.sirAshraf.triggerLunge();
        this.chaseDistance = 0.28;
        this.speed = Math.max(this.baseSpeed, this.speed - 2.2);
        this._triggerShake(0.42, 0.35);
        this.ui.flashScreen('red');
        this.ui.setDangerLevel(0.68);
        this.audio.playHit(false);

        const pt = this._projectToScreen(this.player.x, this.player.y + 2.25, 0);
        this.ui.spawnFloatingText('1ST HIT!', pt.x, pt.y, true);
        this.ui.showToast('WARNING! One more hit and Sir Ashraf catches you!', 2100);
      } else if (this.extraLives > 0) {
        // ===== EXTRA LIFE (FRIES) SAVES PLAYER FROM 2ND HIT! =====
        this.extraLives = 0;
        this.hitCount = 0; // Reset hits & push Sir Ashraf back so player keeps running!
        this.chaseDistance = 0.78;
        this.player.triggerHitRecover();
        this.ui.flashScreen('white');
        this.ui.setDangerLevel(0);
        this._triggerShake(0.32, 0.25);
        this.audio.playExtraLifeUsed && this.audio.playExtraLifeUsed();
        const pt = this._projectToScreen(this.player.x, this.player.y + 2.25, 0);
        this.ui.spawnFloatingText('SAVED!', pt.x, pt.y, false);
        this.ui.showToast('EXTRA LIFE USED! KEEP RUNNING!', 2000);
        if (this.ui.updatePowerUps) {
          this.ui.updatePowerUps(this.popCopTimer, this.mentosTimer, this.extraLives);
        }
      } else {
        // ===== SECOND COLLISION: Sir Ashraf catches player & triggers exact dialogue =====
        this.chaseDistance = 0;
        this._triggerShake(0.55, 0.45);
        this.ui.flashScreen('red');
        this.audio.playHit(true);

        const pt = this._projectToScreen(this.player.x, this.player.y + 2.25, 0);
        this.ui.spawnFloatingText('CAUGHT!', pt.x, pt.y, true);
        this._triggerCaughtSequence();
      }
    }

    _triggerCaughtSequence() {
      this.state = 'caught';
      this.caughtTimer = 0.95; // Brief zoom-in & catching pose before popping speech bubble
      this.dialogueShown = false;
      this.player.triggerCaught();
      this.sirAshraf.triggerCatch();
      this.audio.stopMusic();
      this.audio.playCaught();
      this._triggerShake(0.55, 0.45);
      this.ui.setDangerLevel(0.92);
      this.ui.flashScreen('red');
    }

    _showCatchingDialogue() {
      if (this.dialogueShown) return;
      this.dialogueShown = true;
      const entry = RFSA.getDialogueForCharacter
        ? RFSA.getDialogueForCharacter(this.selectedCharacter)
        : null;

      if (entry && this.ui.showCatchingDialogue) {
        this.ui.showCatchingDialogue(entry, Boolean(this.audio && this.audio.muted), () => {
          if (this.state === 'caught') {
            this._finishGameOver();
          }
        });
      } else {
        this._finishGameOver();
      }
    }

    _finishGameOver() {
      this.state = 'gameover';
      const finalScore = Math.floor(this.score);
      const finalDist = Math.floor(this.distance);
      const result = this.storage.recordRun(finalScore, this.pages);

      this.ui.showGameOver({
        score: finalScore,
        distance: finalDist,
        pages: this.pages,
        bestScore: result.bestScore,
        isNewBest: result.isNewBest
      });
    }

    /* ==================== MAIN LOOP ==================== */
    _loop(now) {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame((t) => this._loop(t));

      // Clamp delta time so frame hitches or tab restores never break physics
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const dt = Math.min(0.05, Math.max(0.0001, rawDt));

      // Skip rendering background track while the 5-character 3D select screen is open
      if (this.state === 'select') {
        return;
      }

      if (this.state === 'intro' && this.classroomIntro) {
        const w = this.container.clientWidth || window.innerWidth;
        const h = this.container.clientHeight || window.innerHeight;
        this.classroomIntro.update(dt, this.renderer, w, h);
        return;
      }

      if (this.state === 'menu') {
        this._updateMenuDemo(dt);
      } else if (this.state === 'playing') {
        this._updatePlaying(dt);
      } else if (this.state === 'caught') {
        this._updateCaught(dt);
      }
      // On 'paused' or 'gameover', keep rendering crisp static scene (minimal GPU/CPU)

      this.renderer.render(this.scene, this.camera);
    }

    _updateMenuDemo(dt) {
      this.menuTime += dt;
      const demoSpeed = 12.5;
      this.world.update(dt, demoSpeed);
      this.player.update(dt, demoSpeed, true);
      this.sirAshraf.update(dt, this.player.x, 0.65, demoSpeed, true);
      this.collectibles.update(dt, demoSpeed, null, null);
      if (this.collectibles.active.length < 4) {
        this.collectibles.spawnOpeningTrail();
      }

      // Gentle cinematic swaying camera over the runner & Sir Ashraf
      const swayX = Math.sin(this.menuTime * 0.42) * 1.4;
      const swayY = this.baseCamY + Math.sin(this.menuTime * 0.7) * 0.18;
      this.camera.position.set(swayX, swayY, this.baseCamZ + 0.6);
      this.camera.lookAt(swayX * 0.2, 1.9, -12);
    }

    _updatePlaying(dt) {
      // Smooth difficulty ramp based on distance
      this.difficulty = Math.min(1.0, this.distance / 1150);

      // Speed increases gradually over time toward maxSpeed
      const targetSpeed = this.baseSpeed + this.difficulty * (this.maxSpeed - this.baseSpeed);
      this.speed += (targetSpeed - this.speed) * (1 - Math.exp(-0.9 * dt));

      // Advance distance & score
      const dz = this.speed * dt;
      this.distance += dz * 0.55; // clean readable meters
      this.score += dz * (0.55 + this.difficulty * 0.45);

      // Keep Sir Ashraf visibly close after 1st collision (strict two-hit tension)
      if (this.hitCount === 0) {
        const maxChaseAllowed = 1.0 - this.difficulty * 0.24;
        if (this.chaseDistance < maxChaseAllowed) {
          this.chaseDistance = Math.min(maxChaseAllowed, this.chaseDistance + 0.03 * dt);
        } else {
          this.chaseDistance = Math.max(maxChaseAllowed, this.chaseDistance - 0.02 * dt);
        }
      } else {
        this.chaseDistance = Math.min(0.32, Math.max(0.22, this.chaseDistance));
      }

      // Update world, characters, obstacles, collectibles
      this.world.update(dt, this.speed);
      this.player.update(dt, this.speed, false);
      this.sirAshraf.update(dt, this.player.x, this.chaseDistance, this.speed, false);
      this.obstacles.update(dt, this.speed, this.difficulty, true);

      // Power-up countdown timers
      if (this.popCopTimer > 0) {
        this.popCopTimer = Math.max(0, this.popCopTimer - dt);
        if (this.popCopTimer === 0) {
          this.player.setImmunityVisual(false);
        }
      }
      if (this.mentosTimer > 0) {
        this.mentosTimer = Math.max(0, this.mentosTimer - dt);
        if (this.mentosTimer === 0) {
          this.player.setMagnetVisual(false);
        }
      }

      // Collectible check (with MENTOS page magnet pulling pages only!)
      this.collectibles.update(
        dt,
        this.speed,
        this.player.hitbox,
        (x, y, z) => this._onCollectPage(x, y, z),
        this.mentosTimer > 0,
        this.player.x,
        this.player.y
      );

      // Power-up pickup check
      if (this.powerUps) {
        this.powerUps.update(dt, this.speed, this.player.hitbox, (type, x, y, z) => {
          this._onCollectPowerUp(type, x, y, z);
        });
      }

      // Collision check (skipped during brief hit recovery OR POP COP immunity!)
      if (!this.player.isInvulnerable() && this.popCopTimer <= 0) {
        const prevLaneX = this.player.lanes[this.player.previousLane];
        const isSwitchingLane = Math.abs(this.player.x - this.player.targetX) > 0.28;
        const hit = this.obstacles.checkCollision(
          this.player.hitbox,
          this.player.x,
          prevLaneX,
          isSwitchingLane
        );
        if (hit) {
          this._onObstacleCollision(hit);
        }
      }

      // Subtle music tempo ramp
      this.audio.setIntensity(this.difficulty);

      // Camera smoothly tracks player lane + slight FOV rush + shake juice
      const camLerp = 1 - Math.exp(-7.5 * dt);
      this.currentCamX += (this.player.x * 0.58 - this.currentCamX) * camLerp;

      let sx = 0;
      let sy = 0;
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        const mag = this.shakeIntensity * (this.shakeTime / 0.35);
        sx = (Math.random() - 0.5) * mag * 1.6;
        sy = (Math.random() - 0.5) * mag * 1.2;
      } else {
        this.shakeIntensity = 0;
      }

      this.camera.position.set(
        this.currentCamX + sx,
        this.baseCamY + Math.min(0.85, this.player.y * 0.32) + sy,
        this.baseCamZ
      );
      this.camera.lookAt(this.currentCamX * 0.45, 1.75 + this.player.y * 0.14, -12.5);

      const desiredFov = this.baseFov + ((this.speed - this.baseSpeed) / (this.maxSpeed - this.baseSpeed)) * 6.5;
      if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
        this.camera.fov += (desiredFov - this.camera.fov) * (1 - Math.exp(-3 * dt));
        this.camera.updateProjectionMatrix();
      }

      // Proximity danger vignette when Sir Ashraf is very close
      const dangerLevel = this.chaseDistance < 0.42 ? (0.42 - this.chaseDistance) / 0.42 : 0;
      this.ui.setDangerLevel(dangerLevel);

      // Update minimal HUD
      this.ui.updateHUD(this.score, this.distance, this.pages, this.chaseDistance);
      if (this.ui.updatePowerUps) {
        this.ui.updatePowerUps(this.popCopTimer, this.mentosTimer, this.extraLives);
      }
    }

    _updateCaught(dt) {
      this.caughtTimer -= dt;
      this.player.update(dt, 0, false);
      this.sirAshraf.update(dt, this.player.x, 0, 0, false);

      // Dramatic slight zoom-in toward Sir Ashraf catching the student
      this.camera.position.x += (this.player.x * 0.65 - this.camera.position.x) * Math.min(1, dt * 4);
      this.camera.position.z += (this.baseCamZ - 2.4 - this.camera.position.z) * Math.min(1, dt * 3.5);
      this.camera.position.y += (3.85 - this.camera.position.y) * Math.min(1, dt * 3.5);
      this.camera.lookAt(this.player.x, 1.4, 0.3);

      if (this.caughtTimer <= 0 && !this.dialogueShown) {
        this._showCatchingDialogue();
      }
    }

    dispose() {
      this.disposed = true;
      if (this.rafId !== null) cancelAnimationFrame(this.rafId);

      window.removeEventListener('resize', this._boundResize);
      document.removeEventListener('visibilitychange', this._boundVisibility);
      window.removeEventListener('keydown', this._boundKeyDown);
      this.container.removeEventListener('pointerdown', this._boundPointerDown);
      window.removeEventListener('pointermove', this._boundPointerMove);
      window.removeEventListener('pointerup', this._boundPointerUp);
      window.removeEventListener('pointercancel', this._boundPointerUp);
      this.container.removeEventListener('touchstart', this._boundTouchStart);
      this.container.removeEventListener('touchmove', this._boundTouchMove);
      this.container.removeEventListener('touchend', this._boundTouchEnd);
      this.container.removeEventListener('touchcancel', this._boundTouchEnd);

      this.audio.stopMusic();
      this.world.dispose();
      this.player.dispose();
      this.sirAshraf.dispose();
      this.obstacles.dispose();
      this.collectibles.dispose();
      if (this.powerUps && this.powerUps.dispose) this.powerUps.dispose();
      if (this.classroomIntro && this.classroomIntro.dispose) {
        this.classroomIntro.dispose();
      }

      if (this.renderer) {
        this.renderer.dispose();
        if (this.renderer.domElement && this.renderer.domElement.parentNode) {
          this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
        }
      }
    }
  }

  RFSA.Game = Game;
})(window);
