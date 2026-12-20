/* ============================================================
   ui.js — Minimal-reflow UI Manager for Run from Sir Ashraf
   Includes Catching Dialogue Speech Bubble & Dev Asset Warnings
   ============================================================ */
(function (global) {
  'use strict';

  const RFSA = (global.RFSA = global.RFSA || {});

  class UIManager {
    constructor() {
      // Screens & modals
      this.mainMenu = document.getElementById('main-menu');
      this.hud = document.getElementById('hud');
      this.pauseMenu = document.getElementById('pause-menu');
      this.gameOverScreen = document.getElementById('game-over-screen');
      this.howToPlayModal = document.getElementById('how-to-play-modal');

      // Catching Dialogue Overlay
      this.dialogueOverlay = document.getElementById('catching-dialogue-overlay');
      this.dialogueBubble = document.getElementById('dialogue-bubble');
      this.dialogueToneBadge = document.getElementById('dialogue-tone-badge');
      this.dialogueEmblem = document.getElementById('dialogue-emblem');
      this.dialogueSpeaker = document.getElementById('dialogue-speaker');
      this.dialogueText = document.getElementById('dialogue-text');
      this.dialogueSirPortrait = document.getElementById('dialogue-sir-portrait');
      this.dialogueSirWrap = document.getElementById('dialogue-sir-wrap');
      this.dialogueStudentPortrait = document.getElementById('dialogue-student-portrait');
      this.dialogueStudentName = document.getElementById('dialogue-student-name');
      this.dialogueVoiceBadge = document.getElementById('dialogue-voice-badge');
      this.dialogueContinueBtn = document.getElementById('dialogue-continue-btn');

      // Dev Asset Warning Banner
      this.devAssetBanner = document.getElementById('dev-asset-warning');

      // Feedback layers
      this.dangerVignette = document.getElementById('danger-vignette');
      this.hitFlash = document.getElementById('hit-flash');
      this.floatingLayer = document.getElementById('floating-layer');
      this.statusToast = document.getElementById('status-toast');

      // Main menu values
      this.menuBestScore = document.getElementById('menu-best-score');
      this.menuTotalPages = document.getElementById('menu-total-pages');

      // HUD values
      this.hudScore = document.getElementById('hud-score');
      this.hudDistance = document.getElementById('hud-distance');
      this.hudPages = document.getElementById('hud-pages');
      this.chaseMeter = document.getElementById('chase-meter');
      this.chaseTag = document.getElementById('chase-tag');
      this.chaseFill = document.getElementById('chase-fill');

      // Game over values
      this.goScore = document.getElementById('go-score');
      this.goDistance = document.getElementById('go-distance');
      this.goPages = document.getElementById('go-pages');
      this.goBest = document.getElementById('go-best');
      this.newBestBanner = document.getElementById('new-best-banner');

      // Buttons
      this.playBtn = document.getElementById('play-btn');
      this.charSelectOpenBtn = document.getElementById('char-select-open-btn');
      this.puPopCop = document.getElementById('pu-popcop');
      this.puPopCopTimer = document.getElementById('pu-popcop-timer');
      this.puMentos = document.getElementById('pu-mentos');
      this.puMentosTimer = document.getElementById('pu-mentos-timer');
      this.puFries = document.getElementById('pu-fries');
      this._lastPopCopSec = -1;
      this._lastMentosSec = -1;
      this._lastFriesState = null;
      this.howToPlayBtn = document.getElementById('how-to-play-btn');
      this.htpCloseBtn = document.getElementById('htp-close-btn');
      this.htpGotItBtn = document.getElementById('htp-got-it-btn');
      this.pauseBtn = document.getElementById('pause-btn');
      this.resumeBtn = document.getElementById('resume-btn');
      this.pauseRestartBtn = document.getElementById('pause-restart-btn');
      this.pauseMenuBtn = document.getElementById('pause-menu-btn');
      this.playAgainBtn = document.getElementById('play-again-btn');
      this.goMenuBtn = document.getElementById('go-menu-btn');
      this.soundButtons = Array.from(document.querySelectorAll('.sound-toggle'));

      // Cached displayed numbers to skip redundant DOM writes
      this._lastScore = -1;
      this._lastDistance = -1;
      this._lastPages = -1;
      this._lastChasePct = -1;
      this._lastChaseState = '';
      this._toastTimer = null;
      this._flashTimer = null;
      this._onDialogueContinue = null;
      this._activeVoiceAudio = null;

      if (this.dialogueContinueBtn) {
        this.dialogueContinueBtn.addEventListener('click', () => this.confirmCatchingDialogue());
      }
    }

    bindCallbacks(callbacks) {
      this.playBtn.addEventListener('click', () => callbacks.onPlay && callbacks.onPlay());
      if (this.charSelectOpenBtn) {
        this.charSelectOpenBtn.addEventListener('click', () => callbacks.onOpenCharacters && callbacks.onOpenCharacters());
      }
      this.howToPlayBtn.addEventListener('click', () => this.openHowToPlay());
      this.htpCloseBtn.addEventListener('click', () => this.closeHowToPlay());
      this.htpGotItBtn.addEventListener('click', () => this.closeHowToPlay());
      this.howToPlayModal.addEventListener('click', (e) => {
        if (e.target === this.howToPlayModal) this.closeHowToPlay();
      });

      this.pauseBtn.addEventListener('click', () => callbacks.onPauseToggle && callbacks.onPauseToggle());
      this.resumeBtn.addEventListener('click', () => callbacks.onResume && callbacks.onResume());
      this.pauseRestartBtn.addEventListener('click', () => callbacks.onRestart && callbacks.onRestart());
      this.pauseMenuBtn.addEventListener('click', () => callbacks.onMainMenu && callbacks.onMainMenu());

      this.playAgainBtn.addEventListener('click', () => callbacks.onRestart && callbacks.onRestart());
      this.goMenuBtn.addEventListener('click', () => callbacks.onMainMenu && callbacks.onMainMenu());

      for (let i = 0; i < this.soundButtons.length; i++) {
        this.soundButtons[i].addEventListener('click', (e) => {
          e.stopPropagation();
          if (callbacks.onToggleSound) callbacks.onToggleSound();
        });
      }
    }

    setSoundMuted(muted) {
      for (let i = 0; i < this.soundButtons.length; i++) {
        this.soundButtons[i].classList.toggle('muted', Boolean(muted));
        this.soundButtons[i].setAttribute('aria-pressed', muted ? 'true' : 'false');
      }
    }

    updateMenuStats(bestScore, totalPages) {
      this.menuBestScore.textContent = Math.floor(bestScore).toLocaleString();
      this.menuTotalPages.textContent = Math.floor(totalPages).toLocaleString();
    }

    showMainMenu(bestScore, totalPages) {
      this.updateMenuStats(bestScore, totalPages);
      this.mainMenu.classList.remove('hidden');
      this.hud.classList.add('hidden');
      this.pauseMenu.classList.add('hidden');
      this.gameOverScreen.classList.add('hidden');
      this.howToPlayModal.classList.add('hidden');
      this.hideCatchingDialogue();
      this.setDangerLevel(0);
      this.clearFloatingPopups();
    }

    showGameplay() {
      this.mainMenu.classList.add('hidden');
      this.hud.classList.remove('hidden');
      this.pauseMenu.classList.add('hidden');
      this.gameOverScreen.classList.add('hidden');
      this.howToPlayModal.classList.add('hidden');
      this.hideCatchingDialogue();
      this._lastScore = -1;
      this._lastDistance = -1;
      this._lastPages = -1;
      this._lastChasePct = -1;
      this._lastChaseState = '';
      this.clearFloatingPopups();
      this.setDangerLevel(0);
    }

    showPauseMenu() {
      this.pauseMenu.classList.remove('hidden');
    }

    hidePauseMenu() {
      this.pauseMenu.classList.add('hidden');
    }

    openHowToPlay() {
      this.howToPlayModal.classList.remove('hidden');
    }

    closeHowToPlay() {
      this.howToPlayModal.classList.add('hidden');
    }

    isHowToPlayOpen() {
      return !this.howToPlayModal.classList.contains('hidden');
    }

    /* ==================== CATCHING DIALOGUE OVERLAY ==================== */
    showCatchingDialogue(entry, isMuted, onContinue) {
      if (!this.dialogueOverlay || !entry) {
        if (onContinue) onContinue();
        return;
      }

      this._onDialogueContinue = onContinue || null;

      // Exact Roman Urdu dialogue text
      if (this.dialogueText) this.dialogueText.textContent = entry.dialogue;
      if (this.dialogueSpeaker) this.dialogueSpeaker.textContent = 'SIR ASHRAF';
      if (this.dialogueToneBadge) this.dialogueToneBadge.textContent = entry.toneLabel || 'STRICT';
      if (this.dialogueEmblem) {
        this.dialogueEmblem.textContent = (entry.expression && entry.expression.emblem) || '💢';
      }

      // Character portraits
      if (this.dialogueSirPortrait) {
        this.dialogueSirPortrait.src = RFSA.SIR_ASHRAF_PORTRAIT || 'assets/characters/sir_ashraf_face.png';
      }
      if (this.dialogueStudentPortrait) {
        this.dialogueStudentPortrait.src = entry.portrait || `assets/characters/${entry.id}_face.png`;
        this.dialogueStudentPortrait.alt = entry.name || 'Caught Student';
      }
      if (this.dialogueStudentName) {
        this.dialogueStudentName.textContent = entry.name || 'Student';
      }

      // Expression / tone styling classes
      if (this.dialogueBubble) {
        this.dialogueBubble.className = 'dialogue-bubble ' + ((entry.expression && entry.expression.bubbleClass) || 'bubble-strict');
      }
      if (this.dialogueSirWrap) {
        this.dialogueSirWrap.className = 'dialogue-portrait-card is-sir ' + ((entry.expression && entry.expression.sirAnim) || 'expr-strict');
      }

      // Optional voice playback
      if (this.dialogueVoiceBadge) {
        this.dialogueVoiceBadge.classList.add('hidden');
      }
      if (RFSA.playDialogueVoice) {
        this._activeVoiceAudio = RFSA.playDialogueVoice(entry.id, isMuted, (status) => {
          if (!this.dialogueVoiceBadge) return;
          this.dialogueVoiceBadge.classList.toggle('hidden', status !== 'playing');
        });
      }

      this.hud.classList.add('hidden');
      this.pauseMenu.classList.add('hidden');
      this.dialogueOverlay.classList.remove('hidden');

      // Restart entrance animation cleanly
      this.dialogueOverlay.classList.remove('dialogue-enter');
      void this.dialogueOverlay.offsetWidth;
      this.dialogueOverlay.classList.add('dialogue-enter');
    }

    isCatchingDialogueOpen() {
      return Boolean(this.dialogueOverlay && !this.dialogueOverlay.classList.contains('hidden'));
    }

    confirmCatchingDialogue() {
      const cb = this._onDialogueContinue;
      this.hideCatchingDialogue();
      if (cb) cb();
    }

    hideCatchingDialogue() {
      if (this._activeVoiceAudio) {
        try {
          this._activeVoiceAudio.pause();
          this._activeVoiceAudio.currentTime = 0;
        } catch (_err) {}
        this._activeVoiceAudio = null;
      }
      this._onDialogueContinue = null;
      if (this.dialogueOverlay) {
        this.dialogueOverlay.classList.add('hidden');
        this.dialogueOverlay.classList.remove('dialogue-enter');
      }
    }

    /* ==================== DEV ASSET WARNING BANNER ==================== */
    updateAssetWarnings() {
      if (!this.devAssetBanner) return;
      const warnings = RFSA.ASSET_WARNINGS || [];
      if (warnings.length === 0) {
        this.devAssetBanner.classList.add('hidden');
        this.devAssetBanner.innerHTML = '';
        return;
      }
      const uniqueIds = Array.from(new Set(warnings.map((w) => w.characterId)));
      this.devAssetBanner.classList.remove('hidden');
      this.devAssetBanner.textContent =
        `⚠ Missing 3D GLB/GLTF/FBX models (${uniqueIds.length}): ${uniqueIds.join(', ')} — place files in assets/models/ (no block fallback used).`;
    }

    showGameOver(stats) {
      this.pauseMenu.classList.add('hidden');
      this.hud.classList.add('hidden');
      this.hideCatchingDialogue();
      this.setDangerLevel(0);

      this.goScore.textContent = Math.floor(stats.score).toLocaleString();
      this.goDistance.textContent = Math.floor(stats.distance).toLocaleString() + ' m';
      this.goPages.textContent = Math.floor(stats.pages).toLocaleString();
      this.goBest.textContent = Math.floor(stats.bestScore).toLocaleString();
      this.newBestBanner.classList.toggle('hidden', !stats.isNewBest);

      this.gameOverScreen.classList.remove('hidden');
    }

    updatePowerUps(popCopTimer, mentosTimer, extraLives) {
      const pcSec = popCopTimer > 0 ? Math.ceil(popCopTimer) : 0;
      if (pcSec !== this._lastPopCopSec) {
        this._lastPopCopSec = pcSec;
        if (this.puPopCop) this.puPopCop.classList.toggle('hidden', pcSec <= 0);
        if (this.puPopCopTimer && pcSec > 0) this.puPopCopTimer.textContent = String(pcSec);
      }

      const mtSec = mentosTimer > 0 ? Math.ceil(mentosTimer) : 0;
      if (mtSec !== this._lastMentosSec) {
        this._lastMentosSec = mtSec;
        if (this.puMentos) this.puMentos.classList.toggle('hidden', mtSec <= 0);
        if (this.puMentosTimer && mtSec > 0) this.puMentosTimer.textContent = String(mtSec);
      }

      const hasLife = extraLives > 0;
      if (hasLife !== this._lastFriesState) {
        this._lastFriesState = hasLife;
        if (this.puFries) this.puFries.classList.toggle('hidden', !hasLife);
      }
    }

    updateHUD(score, distance, pages, chaseNormalized) {
      const s = Math.floor(score);
      if (s !== this._lastScore) {
        this._lastScore = s;
        this.hudScore.textContent = s.toLocaleString();
      }

      const d = Math.floor(distance);
      if (d !== this._lastDistance) {
        this._lastDistance = d;
        this.hudDistance.textContent = d + ' m';
      }

      const p = Math.floor(pages);
      if (p !== this._lastPages) {
        this._lastPages = p;
        this.hudPages.textContent = String(p);
      }

      const pct = Math.max(0, Math.min(100, Math.round(chaseNormalized * 100)));
      if (pct !== this._lastChasePct) {
        this._lastChasePct = pct;
        this.chaseFill.style.width = pct + '%';

        let state = 'safe';
        let label = 'SAFE';
        if (chaseNormalized < 0.34) {
          state = 'danger';
          label = 'CLOSE!';
        } else if (chaseNormalized < 0.62) {
          state = 'warn';
          label = 'NEAR';
        }

        if (state !== this._lastChaseState) {
          this._lastChaseState = state;
          this.chaseMeter.classList.toggle('warn', state === 'warn');
          this.chaseMeter.classList.toggle('danger', state === 'danger');
          this.chaseTag.textContent = label;
        }
      }
    }

    setDangerLevel(level) {
      const clamped = Math.max(0, Math.min(1, level));
      if (clamped > 0.55) {
        this.dangerVignette.classList.add('pulse');
        this.dangerVignette.style.opacity = '';
      } else {
        this.dangerVignette.classList.remove('pulse');
        this.dangerVignette.style.opacity = clamped > 0.02 ? clamped.toFixed(2) : '0';
      }
    }

    flashScreen(colorType) {
      const cls = colorType === 'white' ? 'flash-white' : 'flash-red';
      this.hitFlash.classList.remove('flash-red', 'flash-white');
      void this.hitFlash.offsetWidth;
      this.hitFlash.classList.add(cls);
      if (this._flashTimer) clearTimeout(this._flashTimer);
      this._flashTimer = setTimeout(() => {
        this.hitFlash.classList.remove('flash-red', 'flash-white');
      }, 360);
    }

    spawnFloatingText(text, screenX, screenY, isWarning) {
      const el = document.createElement('div');
      el.className = isWarning ? 'float-plus warn' : 'float-plus';
      el.textContent = text;
      el.style.left = Math.round(screenX) + 'px';
      el.style.top = Math.round(screenY) + 'px';
      this.floatingLayer.appendChild(el);
      setTimeout(() => {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 760);
    }

    clearFloatingPopups() {
      this.floatingLayer.innerHTML = '';
    }

    showToast(message, durationMs) {
      this.statusToast.textContent = message;
      this.statusToast.classList.remove('hidden');
      if (this._toastTimer) clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        this.statusToast.classList.add('hidden');
      }, durationMs || 1400);
    }
  }

  RFSA.UIManager = UIManager;
})(window);
