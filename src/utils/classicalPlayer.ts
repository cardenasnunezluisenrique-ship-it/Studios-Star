import { CLASSICAL_PLAYLIST, ClassicalPiece } from '../data/classicalPlaylist';

export type ClassicalLoopMode = 'playlist' | 'single';

export interface ClassicalPlayerSnapshot {
  trackIndex: number;
  currentTrack: ClassicalPiece;
  isPlaying: boolean;
  autoPlayPending: boolean;
  elapsedSec: number;
  durationSec: number;
  progressPct: number;
  volume: number;
  loopMode: ClassicalLoopMode;
}

type SnapshotListener = (snapshot: ClassicalPlayerSnapshot) => void;

const LOOKAHEAD_SEC = 0.16;
const SCHEDULER_POLL_MS = 25;

// Acoustic Piano harmonic tables (PeriodicWave Fourier cosine/sine partials)
const PIANO_BASS_IMAG = new Float32Array([
  0, 1.0, 0.72, 0.5, 0.34, 0.22, 0.14, 0.085, 0.048, 0.024, 0.012,
]);
const PIANO_MID_IMAG = new Float32Array([
  0, 1.0, 0.44, 0.21, 0.105, 0.052, 0.024, 0.011, 0.005,
]);
const PIANO_TREBLE_IMAG = new Float32Array([0, 1.0, 0.26, 0.095, 0.036, 0.014]);

export class ClassicalSalonPlayer {
  private ctx: AudioContext | null = null;
  private voiceBus: GainNode | null = null;
  private masterGain: GainNode | null = null;

  private waveBass: PeriodicWave | null = null;
  private waveMid: PeriodicWave | null = null;
  private waveTreble: PeriodicWave | null = null;
  private hammerNoiseBuffer: AudioBuffer | null = null;

  private trackIndex = 0;
  private stepIndex = 0;
  private elapsedBeats = 0;
  private playing = false;
  private userPaused = false;
  private autoPlayArmed = false;
  private volume = 90; // 0..100
  private loopMode: ClassicalLoopMode = 'playlist';

  private schedulerId: number | null = null;
  private nextStepTime = 0;
  private listeners = new Set<SnapshotListener>();
  private gestureCleanup: (() => void) | null = null;

  private createAcousticHallImpulse(ctx: AudioContext): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * 1.35);
    const impulse = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2.9);
        const white = (Math.random() * 2 - 1) * decay;
        // One-pole lowpass smoothing for warm wooden concert hall air
        prev = prev * 0.72 + white * 0.28;
        data[i] = prev * 0.55;
      }
    }
    return impulse;
  }

  private createHammerNoise(ctx: AudioContext): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.03);
    const buf = ctx.createBuffer(1, length, sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, 2.2);
      const raw = (Math.random() * 2 - 1) * env;
      last = last * 0.65 + raw * 0.35;
      data[i] = last;
    }
    return buf;
  }

  private buildWave(ctx: AudioContext, imag: Float32Array): PeriodicWave {
    const real = new Float32Array(imag.length);
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  }

  private ensureAudio(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      this.waveBass = this.buildWave(ctx, PIANO_BASS_IMAG);
      this.waveMid = this.buildWave(ctx, PIANO_MID_IMAG);
      this.waveTreble = this.buildWave(ctx, PIANO_TREBLE_IMAG);
      this.hammerNoiseBuffer = this.createHammerNoise(ctx);

      const bus = ctx.createGain();
      bus.gain.value = 1;

      // Sub-rumble clean cut
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 38;

      // Wooden piano soundboard resonance warmth (~220Hz)
      const soundboard = ctx.createBiquadFilter();
      soundboard.type = 'peaking';
      soundboard.frequency.value = 220;
      soundboard.Q.value = 0.75;
      soundboard.gain.value = 2.6;

      // Subtle natural recital-room clarity without electronic treble bite
      const airShelf = ctx.createBiquadFilter();
      airShelf.type = 'highshelf';
      airShelf.frequency.value = 2600;
      airShelf.gain.value = 1.8;

      // Gentle master dynamics limiter to keep chords full and never harsh
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 14;
      compressor.ratio.value = 3.2;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.22;

      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.88;

      const convolver = ctx.createConvolver();
      convolver.buffer = this.createAcousticHallImpulse(ctx);
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.24;

      const master = ctx.createGain();
      master.gain.value = this.volume / 100;

      bus.connect(hp);
      hp.connect(soundboard);
      soundboard.connect(airShelf);
      airShelf.connect(compressor);

      compressor.connect(dryGain);
      dryGain.connect(master);

      compressor.connect(convolver);
      convolver.connect(wetGain);
      wetGain.connect(master);

      master.connect(ctx.destination);

      this.voiceBus = bus;
      this.masterGain = master;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public armAutoPlay(): void {
    this.autoPlayArmed = true;
    if (this.userPaused || this.playing) return;

    const ctx = this.ensureAudio();
    if (!ctx) return;

    if (ctx.state === 'running') {
      this.beginPlaybackInternal();
      return;
    }

    // Attempt immediate resume; if browser requires a first user gesture, capture it globally once
    ctx
      .resume()
      .then(() => {
        if (this.autoPlayArmed && !this.userPaused && !this.playing && ctx.state === 'running') {
          this.detachGestureListeners();
          this.beginPlaybackInternal();
        }
      })
      .catch(() => {});

    this.attachGestureListeners();
    this.emit();
  }

  private attachGestureListeners(): void {
    if (typeof window === 'undefined' || this.gestureCleanup) return;

    const onFirstGesture = () => {
      if (!this.autoPlayArmed || this.userPaused || this.playing) {
        this.detachGestureListeners();
        return;
      }
      const ctx = this.ensureAudio();
      if (!ctx) return;
      ctx
        .resume()
        .then(() => {
          if (this.autoPlayArmed && !this.userPaused && !this.playing) {
            this.detachGestureListeners();
            this.beginPlaybackInternal();
          }
        })
        .catch(() => {});
    };

    const events: (keyof WindowEventMap)[] = [
      'pointerdown',
      'mousedown',
      'touchstart',
      'keydown',
      'click',
    ];
    events.forEach((ev) => window.addEventListener(ev, onFirstGesture, { capture: true, passive: true }));

    this.gestureCleanup = () => {
      events.forEach((ev) => window.removeEventListener(ev, onFirstGesture, { capture: true }));
      this.gestureCleanup = null;
    };
  }

  private detachGestureListeners(): void {
    if (this.gestureCleanup) {
      this.gestureCleanup();
    }
  }

  private beginPlaybackInternal(): void {
    if (this.playing) return;
    const ctx = this.ensureAudio();
    this.playing = true;
    this.nextStepTime = ctx ? ctx.currentTime + 0.04 : 0;
    this.emit();
    this.startScheduler();
  }

  public getSnapshot(): ClassicalPlayerSnapshot {
    const piece = CLASSICAL_PLAYLIST[this.trackIndex] ?? CLASSICAL_PLAYLIST[0];
    const ratio = piece.totalBeats > 0 ? Math.min(1, this.elapsedBeats / piece.totalBeats) : 0;
    return {
      trackIndex: this.trackIndex,
      currentTrack: piece,
      isPlaying: this.playing,
      autoPlayPending: this.autoPlayArmed && !this.playing && !this.userPaused,
      elapsedSec: Math.round(ratio * piece.durationSec),
      durationSec: piece.durationSec,
      progressPct: Math.round(ratio * 100),
      volume: this.volume,
      loopMode: this.loopMode,
    };
  }

  public subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(100, Math.round(vol)));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.volume / 100, this.ctx.currentTime, 0.03);
    }
    this.emit();
  }

  public toggleLoopMode(): void {
    this.loopMode = this.loopMode === 'playlist' ? 'single' : 'playlist';
    this.emit();
  }

  public playTrack(index: number): void {
    const safeIdx =
      ((index % CLASSICAL_PLAYLIST.length) + CLASSICAL_PLAYLIST.length) %
      CLASSICAL_PLAYLIST.length;
    this.userPaused = false;
    this.detachGestureListeners();
    this.clearScheduler();
    this.trackIndex = safeIdx;
    this.stepIndex = 0;
    this.elapsedBeats = 0;
    this.playing = true;
    const ctx = this.ensureAudio();
    this.nextStepTime = ctx ? ctx.currentTime + 0.03 : 0;
    this.emit();
    this.startScheduler();
  }

  public togglePlayPause(): void {
    if (this.playing) {
      this.pause(true);
    } else {
      this.resume();
    }
  }

  public resume(): void {
    if (this.playing) return;
    this.userPaused = false;
    this.detachGestureListeners();
    this.beginPlaybackInternal();
  }

  public pause(explicitByUser = false): void {
    if (explicitByUser) {
      this.userPaused = true;
    }
    this.playing = false;
    this.clearScheduler();
    this.emit();
  }

  public stop(): void {
    this.autoPlayArmed = false;
    this.detachGestureListeners();
    this.playing = false;
    this.clearScheduler();
    this.stepIndex = 0;
    this.elapsedBeats = 0;
    this.emit();
  }

  public next(): void {
    const nextIdx = (this.trackIndex + 1) % CLASSICAL_PLAYLIST.length;
    this.playTrack(nextIdx);
  }

  public prev(): void {
    if (this.elapsedBeats > 4) {
      this.playTrack(this.trackIndex);
      return;
    }
    const prevIdx =
      (this.trackIndex - 1 + CLASSICAL_PLAYLIST.length) % CLASSICAL_PLAYLIST.length;
    this.playTrack(prevIdx);
  }

  private clearScheduler(): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  private startScheduler(): void {
    this.clearScheduler();
    this.pumpSchedule();
    this.schedulerId = window.setInterval(() => this.pumpSchedule(), SCHEDULER_POLL_MS);
  }

  private pumpSchedule(): void {
    if (!this.playing) return;
    const ctx = this.ensureAudio();
    if (!ctx) return;

    if (this.nextStepTime < ctx.currentTime - 0.16) {
      this.nextStepTime = ctx.currentTime + 0.02;
    }

    let advanced = false;
    while (this.playing && this.nextStepTime < ctx.currentTime + LOOKAHEAD_SEC) {
      const piece = CLASSICAL_PLAYLIST[this.trackIndex] ?? CLASSICAL_PLAYLIST[0];
      if (this.stepIndex >= piece.steps.length) {
        if (this.loopMode === 'single') {
          this.stepIndex = 0;
          this.elapsedBeats = 0;
        } else {
          this.trackIndex = (this.trackIndex + 1) % CLASSICAL_PLAYLIST.length;
          this.stepIndex = 0;
          this.elapsedBeats = 0;
        }
        this.nextStepTime += 0.55;
        advanced = true;
        continue;
      }

      const step = piece.steps[this.stepIndex];
      const durationSec = Math.max(0.08, (60 / piece.tempoBpm) * step.beats);
      const startAt = Math.max(ctx.currentTime, this.nextStepTime);

      if (step.melody) {
        const notes = Array.isArray(step.melody) ? step.melody : [step.melody];
        notes.forEach((hz) => this.triggerAcousticPianoNote(ctx, startAt, hz, durationSec, false));
      }
      if (step.bass) {
        const bassNotes = Array.isArray(step.bass) ? step.bass : [step.bass];
        bassNotes.forEach((hz) =>
          this.triggerAcousticPianoNote(ctx, startAt, hz, durationSec * 1.35, true)
        );
      }

      this.elapsedBeats += step.beats;
      this.stepIndex += 1;
      this.nextStepTime += durationSec;
      advanced = true;
    }

    if (advanced) {
      this.emit();
    }
  }

  private triggerAcousticPianoNote(
    ctx: AudioContext,
    startAt: number,
    freq: number,
    durationSec: number,
    isBass: boolean
  ): void {
    if (!this.voiceBus) return;

    // Acoustic string physics: bass strings ring longer than high treble strings
    const registerScale = freq < 200 ? 1.55 : freq < 440 ? 1.25 : 0.95;
    const sustain = Math.max(0.28, Math.min(2.8, durationSec * 1.45 * registerScale));

    // Two acoustic unison strings with subtle physical detune (±0.18 Hz, no synth chorus!)
    const stringA = ctx.createOscillator();
    const stringB = ctx.createOscillator();
    const wave =
      freq < 220 ? this.waveBass : freq < 520 ? this.waveMid : this.waveTreble;
    if (wave) {
      stringA.setPeriodicWave(wave);
      stringB.setPeriodicWave(wave);
    } else {
      stringA.type = 'triangle';
      stringB.type = 'sine';
    }
    stringA.frequency.setValueAtTime(freq, startAt);
    stringB.frequency.setValueAtTime(freq + 0.18, startAt);

    const stringBGain = ctx.createGain();
    stringBGain.gain.setValueAtTime(0.45, startAt);

    // Non-resonant warm wooden lowpass mimicking felt hammer brightness rolloff
    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.Q.value = 0.55;
    const brightStart = Math.min(6800, freq * (isBass ? 7.5 : 6.2));
    const warmSettle = Math.max(850, Math.min(2700, freq * 3.1));
    toneFilter.frequency.setValueAtTime(brightStart, startAt);
    toneFilter.frequency.exponentialRampToValueAtTime(
      warmSettle,
      startAt + (freq < 240 ? 0.55 : 0.34)
    );

    const voiceGain = ctx.createGain();
    const peak = isBass ? 0.22 : 0.32;
    voiceGain.gain.setValueAtTime(0.0001, startAt);
    voiceGain.gain.linearRampToValueAtTime(peak, startAt + 0.005);
    voiceGain.gain.exponentialRampToValueAtTime(
      peak * 0.42,
      startAt + Math.min(sustain * 0.5, 0.38)
    );
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, startAt + sustain + 0.16);

    stringA.connect(toneFilter);
    stringB.connect(stringBGain);
    stringBGain.connect(toneFilter);
    toneFilter.connect(voiceGain);
    voiceGain.connect(this.voiceBus);

    const stopAt = startAt + sustain + 0.2;
    stringA.start(startAt);
    stringB.start(startAt);
    stringA.stop(stopAt);
    stringB.stop(stopAt);

    // Subtle acoustic felt-hammer strike transient (gives wooden grand-piano key feel)
    if (this.hammerNoiseBuffer) {
      const hammer = ctx.createBufferSource();
      hammer.buffer = this.hammerNoiseBuffer;
      const hammerFilter = ctx.createBiquadFilter();
      hammerFilter.type = 'bandpass';
      hammerFilter.frequency.setValueAtTime(Math.max(420, Math.min(1800, freq * 2.1)), startAt);
      hammerFilter.Q.value = 1.1;
      const hammerGain = ctx.createGain();
      hammerGain.gain.setValueAtTime(isBass ? 0.045 : 0.06, startAt);
      hammerGain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.025);
      hammer.connect(hammerFilter);
      hammerFilter.connect(hammerGain);
      hammerGain.connect(this.voiceBus);
      hammer.start(startAt);
      hammer.stop(startAt + 0.03);
    }
  }
}
