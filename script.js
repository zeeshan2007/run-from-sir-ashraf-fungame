/* ============================================================
   script.js — Storage, Web Audio Synthesizer & Bootstrap
   ============================================================ */
(function (global) {
  'use strict';

  const RFSA = (global.RFSA = global.RFSA || {});

  /* ==================== LOCALSTORAGE MANAGER ==================== */
  class StorageManager {
    constructor() {
      this.keys = {
        bestScore: 'rfsa_best_score_v1',
        totalPages: 'rfsa_total_pages_v1',
        muted: 'rfsa_sound_muted_v1',
        selectedCharacter: 'rfsa_selected_char_v1'
      };
    }

    _get(key, fallback) {
      try {
        const val = global.localStorage.getItem(key);
        return val !== null ? val : fallback;
      } catch (_err) {
        return fallback;
      }
    }

    _set(key, value) {
      try {
        global.localStorage.setItem(key, String(value));
      } catch (_err) {
        // Silently ignore storage quota / privacy mode restrictions
      }
    }

    load() {
      const savedChar = this._get(this.keys.selectedCharacter, 'areena_don');
      return {
        bestScore: Math.max(0, parseInt(this._get(this.keys.bestScore, '0'), 10) || 0),
        totalPages: Math.max(0, parseInt(this._get(this.keys.totalPages, '0'), 10) || 0),
        muted: this._get(this.keys.muted, '0') === '1',
        selectedCharacter: savedChar || 'areena_don'
      };
    }

    saveSelectedCharacter(id) {
      this._set(this.keys.selectedCharacter, id);
    }

    saveMuted(muted) {
      this._set(this.keys.muted, muted ? '1' : '0');
    }

    recordRun(score, pages) {
      const current = this.load();
      const s = Math.max(0, Math.floor(score));
      const p = Math.max(0, Math.floor(pages));
      const isNewBest = s > current.bestScore;
      const bestScore = isNewBest ? s : current.bestScore;
      const totalPages = current.totalPages + p;

      this._set(this.keys.bestScore, bestScore);
      this._set(this.keys.totalPages, totalPages);

      return { bestScore, totalPages, isNewBest };
    }
  }

  /* ==================== PROCEDURAL WEB AUDIO ENGINE ==================== */
  class SoundManager {
    constructor(initialMuted) {
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.noiseBuffer = null;
      this.muted = Boolean(initialMuted);
      this.unlocked = false;

      // Background music scheduler
      this._musicTimer = null;
      this._musicPlaying = false;
      this._stepIndex = 0;
      this._intensity = 0;
      this._bassNotes = [130.81, 130.81, 164.81, 196.0, 146.83, 146.83, 174.61, 196.0];
      this._melodyNotes = [523.25, 0, 659.25, 587.33, 523.25, 0, 392.0, 440.0, 523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 0];
    }

    unlock() {
      if (this.unlocked && this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }

      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.72;
        this.masterGain.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.22;
        this.musicGain.connect(this.masterGain);

        this._buildNoiseBuffer();
        this.unlocked = true;

        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      } catch (_err) {
        this.ctx = null;
      }
    }

    _buildNoiseBuffer() {
      if (!this.ctx) return;
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.4);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.02);
      }
      return this.muted;
    }

    setIntensity(value) {
      this._intensity = Math.max(0, Math.min(1, value));
    }

    suspendForBackground() {
      this.pauseMusic();
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    }

    resumeFromBackground() {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    _ready() {
      return this.unlocked && this.ctx && !this.muted && this.ctx.state === 'running';
    }

    playCollectPage() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;

      // Crisp ascending marimba/bell double ping
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(988, now + 0.055);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.24);

      // Subtle paper flip rustle
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(3200, now);
        filter.Q.value = 1.6;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.08, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        src.connect(filter);
        filter.connect(ng);
        ng.connect(this.masterGain);
        src.start(now);
        src.stop(now + 0.08);
      }
    }

    playJump() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(560, now + 0.14);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.18);
    }

    playSlide() {
      if (!this._ready() || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1750, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.24);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.28);
    }

    playSwoosh(pitch) {
      if (!this._ready() || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1000 * (pitch || 1), now);
      filter.frequency.exponentialRampToValueAtTime(520 * (pitch || 1), now + 0.09);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.11);
    }

    playHit(heavy) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;

      // Low impact thud
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = heavy ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(heavy ? 155 : 210, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + (heavy ? 0.26 : 0.16));
      gain.gain.setValueAtTime(heavy ? 0.34 : 0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.28 : 0.18));
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.3);

      // Tiny crunch
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(heavy ? 0.2 : 0.12, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        src.connect(ng);
        ng.connect(this.masterGain);
        src.start(now);
        src.stop(now + 0.14);
      }
    }

    playCaught() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;

      // Stern teacher whistle chirp
      const wh = this.ctx.createOscillator();
      const wGain = this.ctx.createGain();
      wh.type = 'sine';
      wh.frequency.setValueAtTime(2150, now);
      wh.frequency.setValueAtTime(2380, now + 0.05);
      wh.frequency.setValueAtTime(2150, now + 0.1);
      wh.frequency.setValueAtTime(2320, now + 0.15);
      wGain.gain.setValueAtTime(0.001, now);
      wGain.gain.linearRampToValueAtTime(0.18, now + 0.02);
      wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      wh.connect(wGain);
      wGain.connect(this.masterGain);
      wh.start(now);
      wh.stop(now + 0.3);

      // Comedic descending "caught!" horn sting
      const freqs = [392, 349.23, 311.13, 220];
      for (let i = 0; i < freqs.length; i++) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const t = now + 0.18 + i * 0.14;
        osc.frequency.setValueAtTime(freqs[i], t);
        g.gain.setValueAtTime(0.24, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.26);
      }
    }

    playPowerUp(type) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const freqs =
        type === 'popcop' ? [523.25, 659.25, 783.99, 1046.5] :
        type === 'mentos' ? [440, 587.33, 880] :
        [587.33, 739.99, 880, 1174.66];
      for (let i = 0; i < freqs.length; i++) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = type === 'popcop' ? 'triangle' : 'sine';
        const t = now + i * 0.055;
        osc.frequency.setValueAtTime(freqs[i], t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.22, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.24);
      }
    }

    playExtraLifeUsed() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      [659.25, 523.25, 783.99].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.065;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.24, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    }

    /* Optional bouncy procedural campus chase loop */
    startMusic() {
      if (this._musicPlaying || !this.unlocked || !this.ctx) return;
      this._musicPlaying = true;
      this._scheduleNextBeat();
    }

    pauseMusic() {
      this._musicPlaying = false;
      if (this._musicTimer) {
        clearTimeout(this._musicTimer);
        this._musicTimer = null;
      }
    }

    stopMusic() {
      this.pauseMusic();
      this._stepIndex = 0;
    }

    _scheduleNextBeat() {
      if (!this._musicPlaying) return;
      const stepMs = 215 - this._intensity * 36; // 139 BPM -> 168 BPM feel

      if (this._ready()) {
        const now = this.ctx.currentTime;
        const step = this._stepIndex;

        // Playful bassline on even steps
        if (step % 2 === 0) {
          const bf = this._bassNotes[(step >> 1) % this._bassNotes.length];
          const bOsc = this.ctx.createOscillator();
          const bGain = this.ctx.createGain();
          bOsc.type = 'triangle';
          bOsc.frequency.setValueAtTime(bf, now);
          bGain.gain.setValueAtTime(0.26, now);
          bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          bOsc.connect(bGain);
          bGain.connect(this.musicGain);
          bOsc.start(now);
          bOsc.stop(now + 0.2);
        }

        // Light plucked melody
        const mf = this._melodyNotes[step % this._melodyNotes.length];
        if (mf > 0) {
          const mOsc = this.ctx.createOscillator();
          const mGain = this.ctx.createGain();
          mOsc.type = 'sine';
          mOsc.frequency.setValueAtTime(mf, now);
          mGain.gain.setValueAtTime(0.11, now);
          mGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
          mOsc.connect(mGain);
          mGain.connect(this.musicGain);
          mOsc.start(now);
          mOsc.stop(now + 0.15);
        }

        // Subtle offbeat hi-hat tick
        if (step % 2 === 1 && this.noiseBuffer) {
          const hat = this.ctx.createBufferSource();
          hat.buffer = this.noiseBuffer;
          const hf = this.ctx.createBiquadFilter();
          hf.type = 'highpass';
          hf.frequency.value = 6200;
          const hg = this.ctx.createGain();
          hg.gain.setValueAtTime(0.055, now);
          hg.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
          hat.connect(hf);
          hf.connect(hg);
          hg.connect(this.musicGain);
          hat.start(now);
          hat.stop(now + 0.04);
        }

        this._stepIndex = (step + 1) % 32;
      }

      this._musicTimer = setTimeout(() => this._scheduleNextBeat(), stepMs);
    }
  }

  /* ==================== BOOTSTRAP ==================== */
  function showWebGLError(container) {
    container.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:center;height:100%;padding:24px;text-align:center;color:#1b2432;background:#c8e7fb;font-family:sans-serif;">' +
      '<div style="background:#fff;padding:24px;border-radius:18px;max-width:380px;box-shadow:0 12px 30px rgba(0,0,0,0.18);">' +
      '<h2 style="margin-bottom:8px;">WebGL Required</h2>' +
      '<p>Please enable hardware acceleration or open Run from Sir Ashraf in a modern browser with WebGL support.</p>' +
      '</div></div>';
  }

  /* ==================== TITLE FONT LOAD & VERIFICATION ==================== */
  function verifyTitleFont() {
    const titleEl = document.getElementById('game-title');
    if (!titleEl) return;

    const reveal = (status) => {
      titleEl.classList.remove('title-font-loading');
      titleEl.classList.add('title-font-ready');
      titleEl.dataset.fontStatus = status;
    };

    if (!document.fonts || !document.fonts.load) {
      reveal('unsupported-api');
      return;
    }

    const loadPrimary = document.fonts.load('400 56px "Jungle Adventure"').catch(() => []);
    const loadFallback = document.fonts.load('400 56px "Luckiest Guy"').catch(() => []);

    Promise.all([loadPrimary, loadFallback, document.fonts.ready])
      .then(() => {
        let jungleLoaded = false;
        let fallbackLoaded = false;
        document.fonts.forEach((f) => {
          const fam = (f.family || '').replace(/['"]/g, '').toLowerCase();
          if (fam === 'jungle adventure' && f.status === 'loaded') jungleLoaded = true;
          if (fam === 'luckiest guy' && f.status === 'loaded') fallbackLoaded = true;
        });

        if (jungleLoaded) {
          console.info('[RFSA Typography] Custom "Jungle Adventure" font loaded and applied to title.');
          reveal('jungle-adventure-loaded');
        } else if (fallbackLoaded) {
          console.warn(
            '[RFSA Typography] Local "Jungle Adventure" font file not found at assets/fonts/JungleAdventure.woff2 (.ttf/.otf). ' +
            'Using visually similar cartoon adventure FALLBACK font: "Luckiest Guy".'
          );
          reveal('fallback-luckiest-guy');
        } else {
          console.warn(
            '[RFSA Typography] Neither "Jungle Adventure" nor "Luckiest Guy" loaded. ' +
            'Place JungleAdventure.woff2 in assets/fonts/ for the exact requested title style.'
          );
          reveal('system-fallback');
        }
      })
      .catch(() => reveal('error'));
  }

  function init() {
    verifyTitleFont();
    const container = document.getElementById('game-container');
    if (!container) return;

    if (!global.THREE) {
      showWebGLError(container);
      return;
    }

    const storage = new StorageManager();
    const saved = storage.load();
    const audio = new SoundManager(saved.muted);
    const ui = new RFSA.UIManager();

    let game;
    let charSelect;

    const openCharacterSelect = () => {
      audio.unlock();
      if (charSelect) {
        game.enterSelectMode();
        charSelect.show();
      } else {
        game.startWithIntro(game.selectedCharacter);
      }
    };

    try {
      game = new RFSA.Game({
        container: container,
        ui: ui,
        audio: audio,
        storage: storage,
        selectedCharacter: saved.selectedCharacter,
        onOpenCharSelect: openCharacterSelect
      });
    } catch (err) {
      console.error('Failed to initialize Run from Sir Ashraf:', err);
      showWebGLError(container);
      return;
    }

    if (RFSA.CharacterSelectScreen) {
      charSelect = new RFSA.CharacterSelectScreen({
        initialSelectedId: saved.selectedCharacter,
        onSelectSound: () => {
          audio.unlock();
          audio.playCollectPage();
        },
        onContinue: (selectedId) => {
          charSelect.hide();
          game.startWithIntro(selectedId);
        },
        onBack: () => {
          charSelect.hide();
          game.returnToMainMenu();
        }
      });

      game.onBackFromSelect = () => {
        charSelect.hide();
        game.returnToMainMenu();
      };
    }

    ui.bindCallbacks({
      onPlay: openCharacterSelect,
      onOpenCharacters: openCharacterSelect,
      onPauseToggle: () => game.togglePause(),
      onResume: () => game.resume(),
      onRestart: () => game.startGame(),
      onMainMenu: () => {
        if (charSelect) charSelect.hide();
        game.returnToMainMenu();
      },
      onToggleSound: () => game.toggleSound()
    });

    // Expose cleanly for debugging / future plugin hooks
    RFSA.instance = game;
    RFSA.charSelect = charSelect;

    // Clean disposal on page unload
    window.addEventListener('beforeunload', () => {
      if (charSelect && charSelect.dispose) charSelect.dispose();
      if (game && game.dispose) game.dispose();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
