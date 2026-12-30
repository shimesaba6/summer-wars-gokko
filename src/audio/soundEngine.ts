class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private muted = false;
  private readonly bgmTargetVolume = 0.34;
  private fadeInterval: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureBgm(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.bgmAudio) {
      const audio = new Audio('./summer-wars.mp3');
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = this.muted ? 0 : this.bgmTargetVolume;
      audio.muted = this.muted;
      this.bgmAudio = audio;
    }
    return this.bgmAudio;
  }

  public unlock(): void {
    this.ensureContext();
    this.ensureBgm();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.85,
        this.ctx.currentTime,
        0.015
      );
    }
    if (this.bgmAudio) {
      this.bgmAudio.muted = muted;
      if (!muted) {
        this.bgmAudio.volume = this.bgmTargetVolume;
      }
    }
  }

  public startBgm(restart = true): void {
    const bgm = this.ensureBgm();
    if (!bgm) return;
    if (this.fadeInterval !== null) {
      window.clearInterval(this.fadeInterval);
      this.fadeInterval = null;
    }
    if (restart) {
      try {
        bgm.currentTime = 0;
      } catch {
        // ignore if metadata not loaded yet
      }
    }
    bgm.muted = this.muted;
    bgm.volume = this.muted ? 0 : this.bgmTargetVolume;
    bgm.play().catch(() => {
      // Autoplay policies may reject before user gesture; safely ignore.
    });
  }

  public stopBgm(): void {
    if (this.fadeInterval !== null) {
      window.clearInterval(this.fadeInterval);
      this.fadeInterval = null;
    }
    if (this.bgmAudio) {
      this.bgmAudio.pause();
    }
  }

  public fadeOutBgm(durationMs = 500): void {
    if (!this.bgmAudio || this.bgmAudio.paused) return;
    if (this.fadeInterval !== null) {
      window.clearInterval(this.fadeInterval);
    }
    const startVol = this.bgmAudio.volume;
    const steps = 15;
    const stepMs = Math.max(16, Math.floor(durationMs / steps));
    let currentStep = 0;
    this.fadeInterval = window.setInterval(() => {
      currentStep += 1;
      if (!this.bgmAudio) {
        if (this.fadeInterval !== null) window.clearInterval(this.fadeInterval);
        this.fadeInterval = null;
        return;
      }
      const ratio = Math.max(0, 1 - currentStep / steps);
      this.bgmAudio.volume = startVol * ratio;
      if (currentStep >= steps) {
        this.bgmAudio.pause();
        this.bgmAudio.volume = this.muted ? 0 : this.bgmTargetVolume;
        if (this.fadeInterval !== null) window.clearInterval(this.fadeInterval);
        this.fadeInterval = null;
      }
    }, stepMs);
  }

  public playUiClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1150, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.045);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playTick(urgent: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (urgent) {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1480, now);
      osc.frequency.exponentialRampToValueAtTime(1280, now + 0.075);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

      // Sharp overtone for intense final 10s tension
      const overtone = ctx.createOscillator();
      const overGain = ctx.createGain();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(2220, now);
      overGain.gain.setValueAtTime(0.1, now);
      overGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      overtone.connect(overGain);
      overGain.connect(this.masterGain);
      overtone.start(now);
      overtone.stop(now + 0.065);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(940, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.055);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    }

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playVoiceLocked(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const notes = [1046.5, 1318.5, 1567.98]; // C6, E6, G6
    notes.forEach((freq, i) => {
      const start = now + i * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.12, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 0.18);
    });
  }

  public playEnterImpact(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;

    // 1. Heavy Sub-Bass Slam Drop
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(195, now);
    subOsc.frequency.exponentialRampToValueAtTime(34, now + 0.42);
    subGain.gain.setValueAtTime(0.95, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i * 2) / 256 - 1;
      curve[i] = Math.tanh(x * 2.8);
    }
    shaper.curve = curve;

    subOsc.connect(shaper);
    shaper.connect(subGain);
    subGain.connect(this.masterGain);
    subOsc.start(now);
    subOsc.stop(now + 0.58);

    // 2. Crisp Mechanical Keycap Clack + Shockwave Noise
    const bufferSize = Math.floor(ctx.sampleRate * 0.45);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const clickNoise = ctx.createBufferSource();
    clickNoise.buffer = noiseBuffer;
    const clickFilter = ctx.createBiquadFilter();
    clickFilter.type = 'bandpass';
    clickFilter.frequency.setValueAtTime(2400, now);
    clickFilter.Q.value = 1.4;
    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.65, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    clickNoise.connect(clickFilter);
    clickFilter.connect(clickGain);
    clickGain.connect(this.masterGain);
    clickNoise.start(now);
    clickNoise.stop(now + 0.06);

    const boomNoise = ctx.createBufferSource();
    boomNoise.buffer = noiseBuffer;
    const boomFilter = ctx.createBiquadFilter();
    boomFilter.type = 'lowpass';
    boomFilter.frequency.setValueAtTime(1600, now);
    boomFilter.frequency.exponentialRampToValueAtTime(110, now + 0.42);
    const boomGain = ctx.createGain();
    boomGain.gain.setValueAtTime(0.55, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    boomNoise.connect(boomFilter);
    boomFilter.connect(boomGain);
    boomGain.connect(this.masterGain);
    boomNoise.start(now);
    boomNoise.stop(now + 0.45);

    // 3. Bright Cyber Resonance Ring
    const ring = ctx.createOscillator();
    const ringGain = ctx.createGain();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(880, now);
    ring.frequency.exponentialRampToValueAtTime(440, now + 0.25);
    ringGain.gain.setValueAtTime(0.24, now);
    ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    ring.connect(ringGain);
    ringGain.connect(this.masterGain);
    ring.start(now);
    ring.stop(now + 0.32);
  }

  public playVictoryFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;

    // Triumphant rising melody (C5 -> E5 -> G5 -> C6) + shimmering chord
    const melody: Array<{ freq: number; delay: number; dur: number; vol: number }> = [
      { freq: 523.25, delay: 0.0, dur: 0.14, vol: 0.22 },
      { freq: 659.25, delay: 0.11, dur: 0.14, vol: 0.22 },
      { freq: 783.99, delay: 0.22, dur: 0.16, vol: 0.24 },
      { freq: 1046.5, delay: 0.35, dur: 0.75, vol: 0.28 },
    ];

    for (const note of melody) {
      const start = now + note.delay;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, start);
      osc2.frequency.setValueAtTime(note.freq * 2, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(note.vol, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + note.dur);

      const g2 = ctx.createGain();
      g2.gain.value = 0.28;

      osc.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      gain.connect(this.masterGain);

      osc.start(start);
      osc2.start(start);
      osc.stop(start + note.dur + 0.05);
      osc2.stop(start + note.dur + 0.05);
    }

    // Warm sustaining final chord
    const chord = [523.25, 659.25, 783.99, 987.77, 1318.5];
    chord.forEach((freq) => {
      const start = now + 0.35;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 1.15);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 1.2);
    });
  }

  public playFailAlarm(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;

    // Two harsh low alert buzzes
    [0, 0.26].forEach((offset) => {
      const start = now + offset;
      [135, 143].forEach((freq) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, start);
        osc.frequency.linearRampToValueAtTime(freq * 0.88, start + 0.21);
        filter.type = 'lowpass';
        filter.frequency.value = 650;
        gain.gain.setValueAtTime(0.22, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(start);
        osc.stop(start + 0.24);
      });
    });

    // Low explosion rumble
    const bufferSize = Math.floor(ctx.sampleRate * 0.85);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now + 0.08);
    filter.frequency.exponentialRampToValueAtTime(65, now + 0.85);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.42, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now + 0.08);
    noise.stop(now + 0.88);
  }
}

export const soundEngine = new SoundEngine();
