import type { AudioMetrics } from '../types';

export interface LoadedTrackInfo {
  name: string;
  duration: number;
  peaks: number[];
  isDemo: boolean;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private demoGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private loadSeq = 0;

  private buffer: AudioBuffer | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private isPlaying = false;
  private isDemoMode = false;
  private startCtxTime = 0;
  private pauseOffset = 0;
  private duration = 0;
  private trackName = '';
  private volume = 0.85;
  private muted = false;

  // Demo groove scheduler
  private demoTimer: number | null = null;
  private demoStep = 0;
  private demoNextNoteTime = 0;
  private demoStartTime = 0;
  private demoDuration = 64; // 64s seamless loop

  // Analysis buffers & smoothed states
  private freqData: Uint8Array<ArrayBuffer> = new Uint8Array(1024);
  private prevFreqData: Float32Array = new Float32Array(1024);
  private sSub = 0;
  private sKick = 0;
  private sBass = 0;
  private sMids = 0;
  private sHighs = 0;
  private sEnergy = 0;
  private sFlux = 0;
  private sCentroid = 0.5;
  private prevKickEnergy = 0;
  private beatPhase = 0;

  private onEndedCallback: (() => void) | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.65;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
      this.prevFreqData = new Float32Array(this.analyser.frequencyBinCount);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.recordDest = this.ctx.createMediaStreamDestination();

      // Route master -> analyser -> destination + recordDest
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
      this.analyser.connect(this.recordDest);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getMediaStream(): MediaStream | null {
    this.ensureContext();
    return this.recordDest?.stream ?? null;
  }

  public setOnEnded(cb: () => void): void {
    this.onEndedCallback = cb;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  public async loadFile(file: File): Promise<LoadedTrackInfo> {
    const seq = ++this.loadSeq;
    this.stopInternal();
    const ctx = this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer);

    if (seq !== this.loadSeq) {
      throw new Error('Superseded by newer audio load');
    }

    this.buffer = decoded;
    this.isDemoMode = false;
    this.duration = decoded.duration;
    this.pauseOffset = 0;
    this.trackName = file.name.replace(/\.[^.]+$/, '');

    const peaks = this.extractPeaks(decoded, 64);
    return {
      name: this.trackName,
      duration: this.duration,
      peaks,
      isDemo: false,
    };
  }

  public loadDemoGroove(): LoadedTrackInfo {
    this.loadSeq++;
    this.stopInternal();
    this.ensureContext();
    this.buffer = null;
    this.isDemoMode = true;
    this.duration = this.demoDuration;
    this.pauseOffset = 0;
    this.trackName = 'Pulse Lab (built-in synth)';

    const peaks: number[] = [];
    for (let i = 0; i < 64; i++) {
      const barPos = i % 16;
      const kick = barPos % 4 === 0 ? 0.92 : 0;
      const snare = barPos === 4 || barPos === 12 ? 0.78 : 0;
      const phrase = 0.55 + 0.45 * Math.sin((i / 64) * Math.PI * 4);
      const hat = barPos % 2 === 1 ? 0.38 : 0.25;
      peaks.push(Math.min(1, Math.max(0.18, (kick + snare * 0.5 + hat) * phrase)));
    }

    return {
      name: this.trackName,
      duration: this.duration,
      peaks,
      isDemo: true,
    };
  }

  public unload(): void {
    this.loadSeq++;
    this.stopInternal();
    this.buffer = null;
    this.isDemoMode = false;
    this.duration = 0;
    this.pauseOffset = 0;
    this.trackName = '';
  }

  public dispose(): void {
    this.unload();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.analyser = null;
      this.masterGain = null;
      this.recordDest = null;
      this.noiseBuffer = null;
    }
  }

  public play(): void {
    if (this.isPlaying) return;
    if (!this.buffer && !this.isDemoMode) return;

    const ctx = this.ensureContext();
    if (this.isDemoMode && this.masterGain) {
      this.demoGain = ctx.createGain();
      this.demoGain.gain.value = 1;
      this.demoGain.connect(this.masterGain);
      this.isPlaying = true;
      this.demoStartTime = ctx.currentTime - this.pauseOffset;
      this.demoNextNoteTime = ctx.currentTime + 0.04;
      this.demoStep = Math.floor(this.pauseOffset / (60 / 122 / 4)) % 64;
      this.scheduleDemoLoop();
      return;
    }

    if (this.buffer && this.masterGain) {
      const source = ctx.createBufferSource();
      source.buffer = this.buffer;
      source.loop = true;
      source.connect(this.masterGain);

      const offset = this.pauseOffset % this.buffer.duration;
      source.start(0, offset);
      this.sourceNode = source;
      this.startCtxTime = ctx.currentTime - offset;
      this.isPlaying = true;

      source.onended = () => {
        if (this.sourceNode === source && !source.loop) {
          this.isPlaying = false;
          this.onEndedCallback?.();
        }
      };
    }
  }

  public pause(): void {
    if (!this.isPlaying) return;
    this.pauseOffset = this.getCurrentTime();
    this.stopInternal();
  }

  public togglePlay(): boolean {
    if (this.isPlaying) {
      this.pause();
      return false;
    }
    this.play();
    return true;
  }

  public seek(seconds: number): void {
    if (this.duration <= 0) return;
    const clamped = Math.max(0, Math.min(this.duration, seconds));
    const wasPlaying = this.isPlaying;
    this.stopInternal();
    this.pauseOffset = clamped;
    if (wasPlaying) {
      this.play();
    }
  }

  public getCurrentTime(): number {
    if (!this.ctx || !this.isPlaying) return this.pauseOffset;
    if (this.isDemoMode) {
      return (this.ctx.currentTime - this.demoStartTime) % this.demoDuration;
    }
    if (this.duration > 0) {
      return (this.ctx.currentTime - this.startCtxTime) % this.duration;
    }
    return 0;
  }

  public getDuration(): number {
    return this.duration;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  private stopInternal(): void {
    this.isPlaying = false;
    if (this.sourceNode) {
      try {
        this.sourceNode.onended = null;
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // Already stopped
      }
      this.sourceNode = null;
    }
    if (this.demoTimer !== null) {
      window.clearInterval(this.demoTimer);
      this.demoTimer = null;
    }
    if (this.demoGain) {
      try {
        this.demoGain.disconnect();
      } catch {
        // Already disconnected
      }
      this.demoGain = null;
    }
  }

  private extractPeaks(buffer: AudioBuffer, bars: number): number[] {
    const channel = buffer.getChannelData(0);
    const step = Math.max(1, Math.floor(channel.length / bars));
    const peaks: number[] = new Array(bars).fill(0);
    let maxPeak = 0.001;

    for (let i = 0; i < bars; i++) {
      const start = i * step;
      const end = Math.min(channel.length, start + step);
      let sumSq = 0;
      let peak = 0;
      const stride = Math.max(1, Math.floor((end - start) / 256));
      let count = 0;
      for (let j = start; j < end; j += stride) {
        const v = Math.abs(channel[j]);
        if (v > peak) peak = v;
        sumSq += v * v;
        count++;
      }
      const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
      const val = rms * 0.65 + peak * 0.35;
      peaks[i] = val;
      if (val > maxPeak) maxPeak = val;
    }

    return peaks.map((p) => Math.max(0.08, Math.min(1, p / maxPeak)));
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  // --- Built-in 122 BPM Web Audio electronic synth groove ---
  private scheduleDemoLoop(): void {
    if (!this.ctx || !this.demoGain) return;
    const stepDur = 60 / 122 / 4; // 16th note

    const tick = () => {
      if (!this.ctx || !this.demoGain || !this.isPlaying || !this.isDemoMode) return;
      if (this.demoNextNoteTime < this.ctx.currentTime - 0.2) {
        this.demoNextNoteTime = this.ctx.currentTime + 0.02;
        const elapsed = (this.ctx.currentTime - this.demoStartTime) % this.demoDuration;
        this.demoStep = Math.floor(elapsed / stepDur) % 64;
      }
      while (this.demoNextNoteTime < this.ctx.currentTime + 0.12) {
        this.triggerDemoStep(this.demoStep, this.demoNextNoteTime, stepDur);
        this.demoNextNoteTime += stepDur;
        this.demoStep = (this.demoStep + 1) % 64;
      }
    };

    tick();
    this.demoTimer = window.setInterval(tick, 35);
  }

  private triggerDemoStep(step: number, time: number, stepDur: number): void {
    const ctx = this.ctx;
    const out = this.demoGain;
    if (!ctx || !out) return;

    const barStep = step % 16;

    // 1. Punchy analog kick on quarter notes + occasional syncopated ghost
    if (barStep % 4 === 0 || (step === 62)) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.085);
      osc.frequency.exponentialRampToValueAtTime(32, time + 0.24);
      gain.gain.setValueAtTime(0.95, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);
      osc.connect(gain);
      gain.connect(out);
      osc.start(time);
      osc.stop(time + 0.3);
    }

    // 2. Rolling sub bass (F minor progression: F1, Db1, Ab1, Eb1)
    const bassRoots = [43.65, 34.65, 51.91, 38.89];
    const chordIdx = Math.floor(step / 16) % 4;
    if (barStep % 2 === 0 && barStep % 4 !== 0) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bassRoots[chordIdx] * (barStep === 14 ? 2 : 1), time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, time);
      filter.frequency.exponentialRampToValueAtTime(140, time + stepDur * 1.7);
      gain.gain.setValueAtTime(0.38, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 1.8);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(time);
      osc.stop(time + stepDur * 1.9);
    }

    // 3. Clap / snare on 2 and 4
    if (barStep === 4 || barStep === 12) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1800, time);
      filter.Q.setValueAtTime(1.1, time);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.32, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      noise.start(time);
      noise.stop(time + 0.16);
    }

    // 4. Crisp off-beat hi-hats
    if (barStep % 2 === 1) {
      const dur = barStep % 4 === 3 ? 0.1 : 0.045;
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(7500, time);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(barStep === 15 ? 0.18 : 0.11, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
      noise.connect(hp);
      hp.connect(gain);
      gain.connect(out);
      noise.start(time);
      noise.stop(time + dur + 0.01);
    }

    // 5. Shimmering arpeggio synth (F minor pentatonic)
    const arpScale = [349.23, 415.3, 466.16, 523.25, 622.25, 698.46, 523.25, 415.3];
    const arpPattern = [0, 2, 3, 5, 4, 3, 2, 1, 0, 3, 5, 6, 4, 2, 3, 7];
    if (barStep % 2 === 0 || barStep === 11 || barStep === 15) {
      const freq = arpScale[arpPattern[barStep] % arpScale.length] * (chordIdx === 2 ? 1.122 : 1);
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400 + 800 * Math.sin(step * 0.2), time);
      gain.gain.setValueAtTime(0.14, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 1.6);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(time);
      osc.stop(time + stepDur * 1.7);
    }

    // 6. Warm atmospheric pad at start of each bar
    if (barStep === 0) {
      const padChords = [
        [174.61, 207.65, 261.63],
        [138.59, 174.61, 207.65],
        [207.65, 261.63, 311.13],
        [155.56, 196.0, 233.08],
      ];
      const freqs = padChords[chordIdx];
      for (const f of freqs) {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, time);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(750, time);
        gain.gain.setValueAtTime(0.001, time);
        gain.gain.linearRampToValueAtTime(0.045, time + 0.35);
        gain.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 15.5);
        osc.connect(lp);
        lp.connect(gain);
        gain.connect(out);
        osc.start(time);
        osc.stop(time + stepDur * 16);
      }
    }
  }

  public analyze(dt: number, inputGainPct: number, decayPct: number): AudioMetrics {
    // Gain multiplier: 50% = 1.0x unity, 0..100 -> 0.2x..3.0x
    const gainMul = inputGainPct <= 50 ? 0.2 + (inputGainPct / 50) * 0.8 : 1.0 + ((inputGainPct - 50) / 50) * 2.0;
    // Decay smoothing: higher decayPct holds hits longer
    const releaseRate = Math.max(0.02, 1 - (decayPct / 100) * 0.92);
    const smoothDown = Math.min(1, dt * (2.5 + releaseRate * 14));
    const smoothUp = Math.min(1, dt * 28);

    if (!this.analyser || !this.isPlaying) {
      // Gentle idle decay when paused
      const idleDecay = Math.min(1, dt * 5);
      this.sSub *= 1 - idleDecay;
      this.sKick *= 1 - idleDecay;
      this.sBass *= 1 - idleDecay;
      this.sMids *= 1 - idleDecay;
      this.sHighs *= 1 - idleDecay;
      this.sEnergy *= 1 - idleDecay;
      this.sFlux *= 1 - idleDecay;
      return {
        sub: this.sSub,
        kick: this.sKick,
        bass: this.sBass,
        mids: this.sMids,
        highs: this.sHighs,
        energy: this.sEnergy,
        flux: this.sFlux,
        centroid: this.sCentroid,
        beatPhase: this.beatPhase,
        playing: false,
      };
    }

    this.analyser.getByteFrequencyData(this.freqData);
    const bins = this.freqData.length;
    const sampleRate = this.ctx?.sampleRate ?? 48000;
    const hzPerBin = sampleRate / 2 / bins;

    const avgBand = (minHz: number, maxHz: number): number => {
      const start = Math.max(0, Math.floor(minHz / hzPerBin));
      const end = Math.min(bins - 1, Math.ceil(maxHz / hzPerBin));
      if (end <= start) return 0;
      let sum = 0;
      for (let i = start; i <= end; i++) {
        sum += this.freqData[i] / 255;
      }
      return Math.min(1.6, (sum / (end - start + 1)) * gainMul);
    };

    const rawSub = avgBand(20, 75);
    const rawKickBand = avgBand(45, 130);
    const rawBass = avgBand(60, 240);
    const rawMids = avgBand(250, 2200);
    const rawHighs = avgBand(2400, 12000);
    const rawEnergy = Math.min(1.5, rawSub * 0.3 + rawBass * 0.25 + rawMids * 0.25 + rawHighs * 0.2);

    // Spectral flux + centroid
    let fluxSum = 0;
    let weightedFreq = 0;
    let totalMag = 0.0001;
    for (let i = 1; i < Math.min(bins, 320); i++) {
      const cur = (this.freqData[i] / 255) * gainMul;
      const diff = cur - this.prevFreqData[i];
      if (diff > 0) fluxSum += diff;
      this.prevFreqData[i] = cur;
      weightedFreq += i * cur;
      totalMag += cur;
    }
    const rawFlux = Math.min(1.5, fluxSum / 26);
    const rawCentroid = Math.min(1, weightedFreq / totalMag / 140);

    // Kick onset detection (sharp upward transient in kick band)
    const kickDelta = Math.max(0, rawKickBand - this.prevKickEnergy * 1.06);
    this.prevKickEnergy = this.prevKickEnergy * 0.8 + rawKickBand * 0.2;
    const rawKick = Math.min(1.6, kickDelta * 4.2 + Math.max(0, rawKickBand - 0.55) * 0.9);

    const env = (cur: number, target: number) =>
      target > cur ? cur + (target - cur) * smoothUp : cur + (target - cur) * smoothDown;

    this.sSub = env(this.sSub, rawSub);
    this.sKick = env(this.sKick, rawKick);
    this.sBass = env(this.sBass, rawBass);
    this.sMids = env(this.sMids, rawMids);
    this.sHighs = env(this.sHighs, rawHighs);
    this.sEnergy = env(this.sEnergy, rawEnergy);
    this.sFlux = env(this.sFlux, rawFlux);
    this.sCentroid = this.sCentroid + (rawCentroid - this.sCentroid) * Math.min(1, dt * 6);

    if (this.sKick > 0.55) {
      this.beatPhase = (this.beatPhase + dt * 2.5) % 1;
    } else {
      this.beatPhase = (this.beatPhase + dt * 0.5) % 1;
    }

    return {
      sub: this.sSub,
      kick: this.sKick,
      bass: this.sBass,
      mids: this.sMids,
      highs: this.sHighs,
      energy: this.sEnergy,
      flux: this.sFlux,
      centroid: this.sCentroid,
      beatPhase: this.beatPhase,
      playing: true,
    };
  }
}
