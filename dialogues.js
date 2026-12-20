/* ============================================================
   dialogues.js — Centralized Character-Specific Catching Dialogues
   Exact Roman Urdu wording preserved verbatim.
   Includes portraits, tone badges, expressions, & optional voice support.
   ============================================================ */
(function (global) {
  'use strict';

  const RFSA = (global.RFSA = global.RFSA || {});

  RFSA.SIR_ASHRAF_PORTRAIT = 'assets/characters/sir_ashraf_face.png';

  /**
   * Each playable student entry defines:
   *  - id: Character ID matching RFSA.CHARACTER_ROSTER
   *  - name: Display name
   *  - portrait: Caught student portrait image path
   *  - dialogue: EXACT written Roman Urdu dialogue spoken by Sir Ashraf
   *  - tone: 'angry' | 'questioning' | 'strict' | 'sarcastic'
   *  - toneLabel: Short UI badge describing Sir Ashraf's mood
   *  - expression: Facial reaction style applied to Sir Ashraf's portrait & speech bubble
   *  - voiceAudioPath: Optional MP3/OGG recording path (silent fallback if missing)
   */
  RFSA.CHARACTER_DIALOGUES = {
    urwa_bhati: {
      id: 'urwa_bhati',
      name: 'Urwa Bhati',
      portrait: 'assets/characters/urwa_bhati_face.png',
      dialogue: 'Jhoot or Safaid Jhoot mai kia farq hai ?',
      tone: 'angry',
      toneLabel: 'ANGRY',
      expression: {
        sirAnim: 'expr-angry',
        bubbleClass: 'bubble-angry',
        emblem: '💢',
        browTilt: 16
      },
      voiceAudioPath: 'assets/audio/dialogue_urwa_bhati.mp3'
    },

    ammar_casper: {
      id: 'ammar_casper',
      name: 'Ammar Casper',
      portrait: 'assets/characters/ammar_casper_face.png',
      dialogue: 'Ya larka lab attend krta hai ya nhi ??',
      tone: 'questioning',
      toneLabel: 'FRUSTRATED',
      expression: {
        sirAnim: 'expr-questioning',
        bubbleClass: 'bubble-questioning',
        emblem: '❓',
        browTilt: 10
      },
      voiceAudioPath: 'assets/audio/dialogue_ammar_casper.mp3'
    },

    zeeshan: {
      id: 'zeeshan',
      name: 'Zeeshan',
      portrait: 'assets/characters/zeeshan_face.png',
      dialogue: 'Zeeshan Bachy kaha thy tm ?? Class ku nhi le ?',
      tone: 'strict',
      toneLabel: 'STRICT',
      expression: {
        sirAnim: 'expr-strict',
        bubbleClass: 'bubble-strict',
        emblem: '😠',
        browTilt: 18
      },
      voiceAudioPath: 'assets/audio/dialogue_zeeshan.mp3'
    },

    areena_don: {
      id: 'areena_don',
      name: 'Areena Don',
      portrait: 'assets/characters/areena_don_face.png',
      dialogue: 'Ya Glasses kaha sy le hai tm ny ?',
      tone: 'sarcastic',
      toneLabel: 'SARCASTIC',
      expression: {
        sirAnim: 'expr-sarcastic',
        bubbleClass: 'bubble-sarcastic',
        emblem: '🧐',
        browTilt: 6
      },
      voiceAudioPath: 'assets/audio/dialogue_areena_don.mp3'
    }
  };

  /**
   * Automatically retrieves exact dialogue configuration for the caught student.
   */
  RFSA.getDialogueForCharacter = function (characterId) {
    return (
      RFSA.CHARACTER_DIALOGUES[characterId] ||
      RFSA.CHARACTER_DIALOGUES.areena_don
    );
  };

  /**
   * Optional voice playback helper with guaranteed silent fallback
   * (never throws or shows console errors if recording files aren't added yet).
   */
  RFSA.playDialogueVoice = function (characterId, isMuted, onStatus) {
    if (isMuted) return null;
    const entry = RFSA.getDialogueForCharacter(characterId);
    if (!entry || !entry.voiceAudioPath || typeof Audio !== 'function') return null;

    try {
      const audio = new Audio(entry.voiceAudioPath);
      audio.volume = 0.92;
      audio.addEventListener('canplaythrough', () => {
        if (onStatus) onStatus('playing');
      });
      audio.addEventListener('ended', () => {
        if (onStatus) onStatus('ended');
      });
      audio.addEventListener('error', () => {
        if (onStatus) onStatus('unavailable');
      });
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (onStatus) onStatus('unavailable');
        });
      }
      return audio;
    } catch (_err) {
      if (onStatus) onStatus('unavailable');
      return null;
    }
  };
})(window);
