/**
 * Procedural Web Audio synthesizer for V10 supercar engine,
 * gear-shift exhaust crackles, tire drift screech, nitro boost roar,
 * impacts, and race countdown / lap chimes.
 */
export class RacingAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;

  private nitroGain: GainNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private started = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.42;
    master.connect(ctx.destination);
    this.masterGain = master;

    // Create shared white noise buffer for tires, nitro, and crashes
    const bufLen = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;

    // 1. Multi-oscillator V10 Supercar Engine
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    filter.Q.value = 2.4;

    const engGain = ctx.createGain();
    engGain.gain.value = 0.0;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 58;

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 116;

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = 29;

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = 0.55;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.65;

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);

    filter.connect(engGain);
    engGain.connect(master);

    osc1.start();
    osc2.start();
    sub.start();

    this.engineOsc1 = osc1;
    this.engineOsc2 = osc2;
    this.engineSub = sub;
    this.engineFilter = filter;
    this.engineGain = engGain;

    // 2. Continuous Tire Drift Screech channel
    const screechSource = ctx.createBufferSource();
    screechSource.buffer = buffer;
    screechSource.loop = true;

    const screechFilter = ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.value = 1450;
    screechFilter.Q.value = 6.5;

    const screechGain = ctx.createGain();
    screechGain.gain.value = 0;

    screechSource.connect(screechFilter);
    screechFilter.connect(screechGain);
    screechGain.connect(master);
    screechSource.start();

    this.screechFilter = screechFilter;
    this.screechGain = screechGain;

    // 3. Nitro Jet Afterburner channel
    const nitroSource = ctx.createBufferSource();
    nitroSource.buffer = buffer;
    nitroSource.loop = true;

    const nitroFilter = ctx.createBiquadFilter();
    nitroFilter.type = 'bandpass';
    nitroFilter.frequency.value = 620;
    nitroFilter.Q.value = 1.4;

    const nitroGain = ctx.createGain();
    nitroGain.gain.value = 0;

    nitroSource.connect(nitroFilter);
    nitroFilter.connect(nitroGain);
    nitroGain.connect(master);
    nitroSource.start();

    this.nitroFilter = nitroFilter;
    this.nitroGain = nitroGain;

    this.started = true;
  }

  public updateContinuous(params: {
    active: boolean;
    rpmRatio: number;
    throttle: number;
    driftAmount: number;
    boosting: boolean;
    speedRatio: number;
  }): void {
    if (!this.started || !this.ctx || !this.engineGain || !this.engineOsc1 || !this.engineOsc2 || !this.engineSub || !this.engineFilter) {
      return;
    }

    const now = this.ctx.currentTime;
    if (!params.active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain?.gain.setTargetAtTime(0, now, 0.06);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    // Engine harmonics climb steeply like a high-revving V10
    const baseFreq = 52 + params.rpmRatio * 185 + (params.boosting ? 28 : 0);
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.035);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.995, now, 0.035);
    this.engineSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);

    const filterCut = 260 + params.rpmRatio * 1450 + params.throttle * 680 + (params.boosting ? 650 : 0);
    this.engineFilter.frequency.setTargetAtTime(filterCut, now, 0.045);

    const engVol = 0.14 + params.throttle * 0.11 + params.rpmRatio * 0.08;
    this.engineGain.gain.setTargetAtTime(engVol, now, 0.05);

    // Tire screech proportional to lateral drift slip
    if (this.screechGain && this.screechFilter) {
      const screechLevel = Math.min(1, params.driftAmount) * Math.min(1, params.speedRatio * 2.2) * 0.22;
      this.screechGain.gain.setTargetAtTime(screechLevel, now, 0.04);
      this.screechFilter.frequency.setTargetAtTime(1250 + params.speedRatio * 520, now, 0.05);
    }

    // Nitro turbine roar
    if (this.nitroGain && this.nitroFilter) {
      this.nitroGain.gain.setTargetAtTime(params.boosting ? 0.24 : 0, now, 0.06);
      this.nitroFilter.frequency.setTargetAtTime(params.boosting ? 840 + params.speedRatio * 500 : 400, now, 0.08);
    }
  }

  public playGearShift(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.075);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playCollision(intensity: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const clamped = Math.min(1, Math.max(0.15, intensity));

    // Low impact thud
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(120 * clamped + 40, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.16);
    oscGain.gain.setValueAtTime(0.4 * clamped, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);

    // Metallic crunch burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 900;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.28 * clamped, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    src.connect(flt);
    flt.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.16);
  }

  public playBoostPad(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.22);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playCountdownTone(isGo: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.42 : 0.18));
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (isGo ? 0.45 : 0.2));
  }

  public playLapChime(isFinish: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = isFinish ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.09;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public dispose(): void {
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.engineSub?.stop();
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close();
      }
    } catch {
      // ignore cleanup errors
    }
    this.started = false;
  }
}
