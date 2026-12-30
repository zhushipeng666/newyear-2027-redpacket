/* =====================================================================
 * 《2027 · 不太正规的红包领取中心》纯 Web Audio 程序化音效引擎
 * 零外部 MP3 依赖，微信点开即用，支持全局静音切换与前后台自动恢复
 * ===================================================================== */

window.AudioEngine = (function () {
  let ctx = null;
  let muted = false;
  let heartbeatTimer = null;
  let heartbeatProgress = 0;
  let tensionOsc = null;
  let tensionGain = null;
  let printerTimer = null;
  let noiseBuffer = null;

  let unlocked = false;

  function unlockSilentBuffer(c) {
    if (unlocked || !c) return;
    try {
      const b = c.createBuffer(1, 1, 22050);
      const src = c.createBufferSource();
      src.buffer = b;
      src.connect(c.destination);
      if (typeof src.start === 'function') src.start(0);
      unlocked = true;
    } catch (_) {}
  }

  function ensureContext() {
    try {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
      }
      if (ctx.state !== 'running') {
        ctx.resume().catch(() => {});
      }
      unlockSilentBuffer(ctx);
      if (!noiseBuffer && ctx) {
        const sr = ctx.sampleRate;
        const len = Math.floor(sr * 1.2);
        const buf = ctx.createBuffer(1, len, sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        noiseBuffer = buf;
      }
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function tone({
    freq = 440,
    endFreq = null,
    type = 'sine',
    duration = 0.12,
    gain = 0.12,
    delay = 0,
  } = {}) {
    if (muted) return;
    const c = ensureContext();
    if (!c) return;
    try {
      const now = c.currentTime + delay;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(30, freq), now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
      }
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gain, now + Math.min(0.015, duration * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (_) {}
  }

  function noiseBurst({
    duration = 0.12,
    gain = 0.08,
    filterType = 'bandpass',
    freq = 1600,
    q = 1.2,
    delay = 0,
  } = {}) {
    if (muted) return;
    const c = ensureContext();
    if (!c || !noiseBuffer) return;
    try {
      const now = c.currentTime + delay;
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = c.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(freq, now);
      filter.Q.setValueAtTime(q, now);
      const g = c.createGain();
      g.gain.setValueAtTime(gain, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      src.connect(filter);
      filter.connect(g);
      g.connect(c.destination);
      src.start(now, Math.random() * 0.3, duration);
      src.stop(now + duration + 0.02);
    } catch (_) {}
  }

  function scheduleHeartbeat() {
    if (heartbeatTimer) {
      clearTimeout(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (muted) return;
    // 心跳间隔从 480ms 加速到 145ms
    const p = Math.min(1, Math.max(0, heartbeatProgress));
    const interval = Math.round(480 - p * 335);
    tone({ freq: 72 + p * 30, endFreq: 42, type: 'sine', duration: 0.11, gain: 0.22 + p * 0.12 });
    tone({ freq: 88 + p * 32, endFreq: 48, type: 'sine', duration: 0.09, gain: 0.13 + p * 0.1, delay: 0.08 });
    heartbeatTimer = setTimeout(scheduleHeartbeat, interval);
  }

  // iOS Safari / 微信 WKWebView：首个触摸/点击手势立即解锁音频上下文
  const firstGestureUnlock = () => {
    if (!muted) ensureContext();
  };
  document.addEventListener('touchstart', firstGestureUnlock, { once: true, passive: true, capture: true });
  document.addEventListener('click', firstGestureUnlock, { once: true, passive: true, capture: true });

  // 微信前后台切换及 iOS 来电/Siri/语音中断后自动恢复音频上下文
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && ctx && ctx.state !== 'running' && !muted) {
      ctx.resume().catch(() => {});
    }
  });

  return {
    init() {
      ensureContext();
    },
    resume() {
      if (ctx && ctx.state !== 'running') {
        ctx.resume().catch(() => {});
      }
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (muted) {
        this.stopHeartbeatAbrupt();
        this.stopPrinterBuzz();
      } else {
        ensureContext();
        this.playTap();
      }
      return muted;
    },

    playTap() {
      tone({ freq: 520, endFreq: 680, type: 'triangle', duration: 0.055, gain: 0.08 });
    },
    playWin98Click() {
      tone({ freq: 920, endFreq: 620, type: 'square', duration: 0.035, gain: 0.055 });
    },
    playWin98Boot() {
      const notes = [392.0, 523.25, 659.25, 783.99];
      notes.forEach((f, idx) => {
        tone({ freq: f, type: 'triangle', duration: idx === 3 ? 0.42 : 0.2, gain: 0.08, delay: idx * 0.11 });
      });
    },
    playWin98Error() {
      tone({ freq: 240, endFreq: 196, type: 'sawtooth', duration: 0.16, gain: 0.09 });
      tone({ freq: 185, endFreq: 138, type: 'square', duration: 0.22, gain: 0.06, delay: 0.09 });
    },
    playShuffleTick() {
      noiseBurst({ duration: 0.065, gain: 0.09, filterType: 'bandpass', freq: 2100, q: 1.8 });
      tone({ freq: 310 + Math.random() * 80, endFreq: 210, type: 'triangle', duration: 0.05, gain: 0.04 });
    },
    playFlip() {
      noiseBurst({ duration: 0.075, gain: 0.08, filterType: 'highpass', freq: 1400, q: 0.9 });
      tone({ freq: 420, endFreq: 760, type: 'triangle', duration: 0.09, gain: 0.08 });
    },
    playTauntPop() {
      tone({ freq: 290, endFreq: 195, type: 'sawtooth', duration: 0.14, gain: 0.06 });
      tone({ freq: 240, endFreq: 160, type: 'triangle', duration: 0.18, gain: 0.07, delay: 0.06 });
    },

    startHeartbeat() {
      this.stopHeartbeatAbrupt();
      if (muted) return;
      const c = ensureContext();
      if (!c) return;
      heartbeatProgress = 0;
      scheduleHeartbeat();
      try {
        tensionOsc = c.createOscillator();
        tensionGain = c.createGain();
        tensionOsc.type = 'sawtooth';
        tensionOsc.frequency.setValueAtTime(110, c.currentTime);
        const filter = c.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(420, c.currentTime);
        tensionGain.gain.setValueAtTime(0.001, c.currentTime);
        tensionGain.gain.linearRampToValueAtTime(0.045, c.currentTime + 1.4);
        tensionOsc.connect(filter);
        filter.connect(tensionGain);
        tensionGain.connect(c.destination);
        tensionOsc.start();
      } catch (_) {}
    },
    updateHeartbeatProgress(p) {
      heartbeatProgress = Math.min(1, Math.max(0, p));
      if (tensionOsc && ctx) {
        try {
          tensionOsc.frequency.setTargetAtTime(110 + heartbeatProgress * 290, ctx.currentTime, 0.05);
        } catch (_) {}
      }
    },
    stopHeartbeatAbrupt() {
      if (heartbeatTimer) {
        clearTimeout(heartbeatTimer);
        heartbeatTimer = null;
      }
      if (tensionOsc) {
        try {
          tensionOsc.stop();
          tensionOsc.disconnect();
        } catch (_) {}
        tensionOsc = null;
      }
      if (tensionGain) {
        try {
          tensionGain.disconnect();
        } catch (_) {}
        tensionGain = null;
      }
      heartbeatProgress = 0;
    },

    playCctvStatic(duration = 0.5) {
      noiseBurst({ duration, gain: 0.055, filterType: 'bandpass', freq: 1100, q: 0.7 });
      tone({ freq: 120, endFreq: 95, type: 'sawtooth', duration: duration * 0.8, gain: 0.025 });
    },
    playStampSlam() {
      tone({ freq: 140, endFreq: 42, type: 'triangle', duration: 0.18, gain: 0.25 });
      noiseBurst({ duration: 0.12, gain: 0.16, filterType: 'lowpass', freq: 650, q: 1.0 });
    },
    playSmashHit(stage = 1) {
      const pitchBoost = stage * 18;
      tone({ freq: 175 + pitchBoost, endFreq: 52, type: 'square', duration: 0.14, gain: 0.16 });
      noiseBurst({ duration: 0.11, gain: 0.18, filterType: 'bandpass', freq: 900 + stage * 140, q: 1.1 });
      if (stage >= 3) {
        tone({ freq: 1400 + stage * 120, endFreq: 680, type: 'sine', duration: 0.09, gain: 0.05, delay: 0.02 });
      }
    },
    playGlassShatter() {
      noiseBurst({ duration: 0.45, gain: 0.22, filterType: 'highpass', freq: 2400, q: 0.8 });
      for (let i = 0; i < 6; i++) {
        tone({
          freq: 2200 + Math.random() * 2600,
          endFreq: 900 + Math.random() * 800,
          type: 'triangle',
          duration: 0.12 + Math.random() * 0.18,
          gain: 0.06,
          delay: i * 0.032,
        });
      }
    },

    playAlarmBuzzer() {
      for (let i = 0; i < 3; i++) {
        tone({ freq: 680, endFreq: 420, type: 'sawtooth', duration: 0.16, gain: 0.09, delay: i * 0.21 });
      }
    },
    playSlotTick() {
      tone({ freq: 760 + Math.random() * 110, endFreq: 460, type: 'square', duration: 0.03, gain: 0.045 });
    },
    playSlotStop(isLast = false) {
      if (isLast) {
        tone({ freq: 523.25, duration: 0.14, gain: 0.14 });
        tone({ freq: 659.25, duration: 0.16, gain: 0.14, delay: 0.08 });
        tone({ freq: 783.99, duration: 0.24, gain: 0.16, delay: 0.16 });
      } else {
        tone({ freq: 320, endFreq: 160, type: 'triangle', duration: 0.09, gain: 0.11 });
      }
    },
    playFanfare() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        tone({ freq: f, type: 'triangle', duration: idx === 3 ? 0.45 : 0.18, gain: 0.11, delay: idx * 0.09 });
      });
    },
    playCoinLeakClink() {
      tone({ freq: 1520, endFreq: 1980, type: 'sine', duration: 0.11, gain: 0.09 });
      tone({ freq: 2180, type: 'sine', duration: 0.18, gain: 0.06, delay: 0.04 });
    },

    playCoinChime(combo = 1) {
      // 中国五声音阶上行连击（C5 D5 E5 G5 A5 C6 D6 E6 G6）
      const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];
      const idx = Math.min(scale.length - 1, Math.max(0, combo - 1));
      const base = scale[idx];
      tone({ freq: base, type: 'sine', duration: 0.09, gain: 0.11 });
      tone({ freq: base * 1.498, type: 'triangle', duration: 0.15, gain: 0.08, delay: 0.042 });
      if (combo >= 5) {
        tone({ freq: base * 2, type: 'sine', duration: 0.11, gain: 0.045, delay: 0.08 });
      }
    },
    playBossSlap() {
      noiseBurst({ duration: 0.085, gain: 0.19, filterType: 'bandpass', freq: 1700, q: 1.0 });
      tone({ freq: 620, endFreq: 170, type: 'sawtooth', duration: 0.16, gain: 0.09 });
    },
    playDoubleMode() {
      const notes = [587.33, 739.99, 880, 1174.66];
      notes.forEach((f, idx) => {
        tone({ freq: f, type: 'sawtooth', duration: 0.16, gain: 0.06, delay: idx * 0.06 });
      });
    },
    playPrinterBuzz(durationMs = 1500) {
      this.stopPrinterBuzz();
      if (muted) return;
      const start = Date.now();
      const tick = () => {
        if (muted || Date.now() - start >= durationMs) {
          printerTimer = null;
          return;
        }
        noiseBurst({ duration: 0.045, gain: 0.032, filterType: 'bandpass', freq: 2900, q: 2.2 });
        printerTimer = setTimeout(tick, 68);
      };
      tick();
    },
    stopPrinterBuzz() {
      if (printerTimer) {
        clearTimeout(printerTimer);
        printerTimer = null;
      }
    },
    playFireworkPop() {
      tone({ freq: 280 + Math.random() * 140, endFreq: 980, type: 'sine', duration: 0.22, gain: 0.035 });
      noiseBurst({ duration: 0.28, gain: 0.045, filterType: 'lowpass', freq: 1900, q: 0.8, delay: 0.2 });
    },
    playPaperRip() {
      noiseBurst({ duration: 0.19, gain: 0.16, filterType: 'bandpass', freq: 2400, q: 0.9 });
      tone({ freq: 520, endFreq: 210, type: 'sawtooth', duration: 0.12, gain: 0.05 });
    },
    playCameraShutter() {
      noiseBurst({ duration: 0.06, gain: 0.18, filterType: 'highpass', freq: 2200, q: 1.1 });
      noiseBurst({ duration: 0.05, gain: 0.12, filterType: 'bandpass', freq: 1600, q: 1.4, delay: 0.065 });
    },
    playBsodBeep() {
      tone({ freq: 760, type: 'square', duration: 0.18, gain: 0.08 });
      tone({ freq: 420, type: 'square', duration: 0.26, gain: 0.07, delay: 0.19 });
    },
    playBombBoom() {
      tone({ freq: 130, endFreq: 34, type: 'sawtooth', duration: 0.34, gain: 0.24 });
      noiseBurst({ duration: 0.36, gain: 0.22, filterType: 'lowpass', freq: 720, q: 0.8 });
    },
    playSpotlightAlarm() {
      for (let i = 0; i < 2; i++) {
        tone({ freq: 880, endFreq: 640, type: 'sawtooth', duration: 0.18, gain: 0.085, delay: i * 0.22 });
      }
    },
  };
})();
