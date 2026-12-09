import { DEFAULT_SOUND_SETTINGS } from '../data/presets';
import { MelodyId, SoundAmbientLayerId, SoundMixSettings } from '../types/letter';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playWaxCrackSound(volumeScale = 1, enabled = true): void {
  if (!enabled || volumeScale <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const scale = Math.max(0.05, Math.min(1.5, volumeScale));
  const now = ctx.currentTime;

  const bufferSize = ctx.sampleRate * 0.08;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.18));
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1400, now);
  filter.Q.setValueAtTime(1.8, now);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.18 * scale, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);

  const osc = ctx.createOscillator();
  const chimeGain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(523.25, now + 0.04);
  chimeGain.gain.setValueAtTime(0.0001, now);
  chimeGain.gain.linearRampToValueAtTime(0.06 * scale, now + 0.06);
  chimeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

  osc.connect(chimeGain);
  chimeGain.connect(ctx.destination);
  osc.start(now + 0.04);
  osc.stop(now + 0.7);
}

export function playPaperSlideSound(volumeScale = 1, enabled = true): void {
  if (!enabled || volumeScale <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const scale = Math.max(0.05, Math.min(1.5, volumeScale));
  const now = ctx.currentTime;
  const duration = 0.28;
  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < bufferSize; i++) {
    const progress = i / bufferSize;
    const envelope = Math.sin(progress * Math.PI);
    data[i] = (Math.random() * 2 - 1) * envelope * 0.25;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(900, now);
  filter.frequency.linearRampToValueAtTime(1800, now + duration);
  filter.Q.setValueAtTime(0.9, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.07 * scale, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
}

type BuiltInMelodyId = Exclude<MelodyId, 'none' | 'custom_audio' | 'spotify' | 'youtube'>;

const MELODY_SEQUENCES: Record<
  BuiltInMelodyId,
  { notes: number[]; tempoMs: number; wave: OscillatorType; lpFreq: number }
> = {
  nocturne: {
    notes: [261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 220.0, 261.63, 329.63, 440.0, 392.0, 329.63],
    tempoMs: 560,
    wave: 'triangle',
    lpFreq: 1100,
  },
  waltz: {
    notes: [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 261.63, 329.63, 392.0, 493.88, 392.0, 329.63],
    tempoMs: 480,
    wave: 'triangle',
    lpFreq: 1200,
  },
  dawn: {
    notes: [392.0, 493.88, 587.33, 659.25, 587.33, 493.88, 329.63, 440.0, 523.25, 659.25, 587.33, 493.88],
    tempoMs: 430,
    wave: 'sine',
    lpFreq: 1600,
  },
  piano_lluvia: {
    notes: [246.94, 293.66, 369.99, 440.0, 369.99, 293.66, 196.0, 246.94, 329.63, 392.0, 329.63, 246.94],
    tempoMs: 620,
    wave: 'sine',
    lpFreq: 900,
  },
  guitarra: {
    notes: [164.81, 246.94, 329.63, 415.3, 329.63, 246.94, 196.0, 246.94, 293.66, 392.0, 293.66, 246.94],
    tempoMs: 440,
    wave: 'triangle',
    lpFreq: 1350,
  },
  lofi_sereno: {
    notes: [220.0, 261.63, 329.63, 392.0, 493.88, 392.0, 174.61, 220.0, 261.63, 349.23, 329.63, 261.63],
    tempoMs: 520,
    wave: 'sine',
    lpFreq: 760,
  },
  campanas_navidad: {
    notes: [659.25, 659.25, 659.25, 523.25, 659.25, 659.25, 659.25, 783.99, 523.25, 587.33, 659.25, 587.33],
    tempoMs: 420,
    wave: 'sine',
    lpFreq: 2100,
  },
  synth_gamer: {
    notes: [220.0, 261.63, 329.63, 440.0, 523.25, 440.0, 329.63, 293.66, 349.23, 440.0, 587.33, 523.25],
    tempoMs: 310,
    wave: 'sawtooth',
    lpFreq: 1450,
  },
};

export interface StartMelodyOptions {
  volume?: number; // 0..100
  loop?: boolean;
  customAudioSrc?: string | null;
  soundMix?: Partial<SoundMixSettings>;
  onEnded?: () => void;
}

export class AmbientMelodyPlayer {
  private timerId: number | null = null;
  private stepIndex = 0;
  private currentMelody: MelodyId = 'none';
  private playing = false;
  private volume = 0.75;
  private mediaEl: HTMLMediaElement | null = null;
  private mix: SoundMixSettings = { ...DEFAULT_SOUND_SETTINGS };

  // EQ & Master Web Audio Graph
  private bassNode: BiquadFilterNode | null = null;
  private midNode: BiquadFilterNode | null = null;
  private trebleNode: BiquadFilterNode | null = null;
  private masterGain: GainNode | null = null;

  // Procedural ambient layer state
  private ambientNoiseNode: AudioBufferSourceNode | null = null;
  private ambientOscs: OscillatorNode[] = [];
  private ambientGainNode: GainNode | null = null;
  private ambientTimerId: number | null = null;
  private activeAmbientLayer: SoundAmbientLayerId = 'none';

  private ensureAudioGraph(): {
    ctx: AudioContext;
    inputNode: AudioNode;
    masterGain: GainNode;
  } | null {
    const ctx = getAudioContext();
    if (!ctx) return null;
    if (!this.bassNode || !this.midNode || !this.trebleNode || !this.masterGain) {
      const bass = ctx.createBiquadFilter();
      bass.type = 'lowshelf';
      bass.frequency.value = 120;

      const mid = ctx.createBiquadFilter();
      mid.type = 'peaking';
      mid.frequency.value = 1000;
      mid.Q.value = 0.9;

      const treble = ctx.createBiquadFilter();
      treble.type = 'highshelf';
      treble.frequency.value = 5500;

      const master = ctx.createGain();
      master.gain.value = 1;

      bass.connect(mid);
      mid.connect(treble);
      treble.connect(master);
      master.connect(ctx.destination);

      this.bassNode = bass;
      this.midNode = mid;
      this.trebleNode = treble;
      this.masterGain = master;
    }
    this.applyEqNodes(ctx);
    return {
      ctx,
      inputNode: this.bassNode,
      masterGain: this.masterGain,
    };
  }

  private applyEqNodes(ctx: AudioContext): void {
    const now = ctx.currentTime;
    if (this.bassNode) {
      this.bassNode.gain.setTargetAtTime(this.mix.bassGain, now, 0.05);
    }
    if (this.midNode) {
      this.midNode.gain.setTargetAtTime(this.mix.midGain, now, 0.05);
    }
    if (this.trebleNode) {
      this.trebleNode.gain.setTargetAtTime(this.mix.trebleGain, now, 0.05);
    }
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public getCurrentMelody(): MelodyId {
    return this.currentMelody;
  }

  public setVolume(volumePercent: number): void {
    const normalized = Math.max(0, Math.min(100, volumePercent)) / 100;
    this.volume = normalized;
    if (this.mediaEl) {
      this.mediaEl.volume = normalized;
    }
  }

  public setLoop(loop: boolean): void {
    if (this.mediaEl) {
      this.mediaEl.loop = loop;
    }
  }

  public setSoundMix(nextMix?: Partial<SoundMixSettings>): void {
    if (!nextMix) return;
    const prevSpeed = this.mix.playbackSpeed;
    const prevLayer = this.mix.ambientLayer;
    this.mix = { ...DEFAULT_SOUND_SETTINGS, ...this.mix, ...nextMix };

    const ctx = getAudioContext();
    if (ctx) {
      this.applyEqNodes(ctx);
      if (this.ambientGainNode) {
        const targetAmb = (Math.max(0, Math.min(100, this.mix.ambientVolume)) / 100) * 0.22;
        this.ambientGainNode.gain.setTargetAtTime(targetAmb, ctx.currentTime, 0.08);
      }
    }
    if (this.mediaEl) {
      this.mediaEl.playbackRate = Math.max(0.75, Math.min(1.35, this.mix.playbackSpeed));
    }

    if (this.playing) {
      if (this.mix.ambientLayer !== prevLayer) {
        this.stopAmbientLayer();
        if (this.mix.ambientLayer !== 'none') {
          this.startAmbientLayer(this.mix.ambientLayer);
        }
      }
      // If built-in melody tempo changed live, adjust timer speed smoothly
      if (
        prevSpeed !== this.mix.playbackSpeed &&
        this.timerId !== null &&
        this.currentMelody !== 'custom_audio' &&
        this.currentMelody !== 'none' &&
        this.currentMelody !== 'spotify' &&
        this.currentMelody !== 'youtube'
      ) {
        const sequence = MELODY_SEQUENCES[this.currentMelody as BuiltInMelodyId];
        if (sequence) {
          window.clearInterval(this.timerId);
          const intervalMs = Math.max(
            180,
            Math.round(sequence.tempoMs / Math.max(0.75, Math.min(1.35, this.mix.playbackSpeed)))
          );
          this.timerId = window.setInterval(() => {
            if (!this.playing) return;
            const freq = sequence.notes[this.stepIndex % sequence.notes.length];
            this.triggerSoftNote(freq, sequence.wave, sequence.lpFreq);
            this.stepIndex += 1;
          }, intervalMs);
        }
      }
    }
  }

  public start(melodyId: MelodyId, options: StartMelodyOptions = {}): void {
    this.stop();
    if (options.soundMix) {
      this.mix = { ...DEFAULT_SOUND_SETTINGS, ...options.soundMix };
    }
    if (typeof options.volume === 'number') {
      this.volume = Math.max(0, Math.min(100, options.volume)) / 100;
    }

    // Even if melodyId === 'none', allow ambient soundscape layer if selected
    if (melodyId === 'none') {
      if (this.mix.ambientLayer !== 'none') {
        this.currentMelody = 'none';
        this.playing = true;
        this.startAmbientLayer(this.mix.ambientLayer);
      }
      return;
    }

    if (melodyId === 'spotify' || melodyId === 'youtube') return;

    const graph = this.ensureAudioGraph();
    if (graph && this.mix.fadeInSeconds > 0.05) {
      const now = graph.ctx.currentTime;
      graph.masterGain.gain.cancelScheduledValues(now);
      graph.masterGain.gain.setValueAtTime(0.01, now);
      graph.masterGain.gain.linearRampToValueAtTime(1, now + Math.min(6, this.mix.fadeInSeconds));
    }

    if (melodyId === 'custom_audio') {
      const src = options.customAudioSrc?.trim();
      if (!src) return;
      const media = document.createElement('video');
      media.playsInline = true;
      media.src = src;
      media.loop = options.loop ?? true;
      media.volume = this.volume;
      media.playbackRate = Math.max(0.75, Math.min(1.35, this.mix.playbackSpeed));

      const isLocalOrBlob =
        src.startsWith('blob:') ||
        src.startsWith('data:') ||
        (typeof window !== 'undefined' && src.startsWith(window.location.origin));
      if (isLocalOrBlob && graph) {
        try {
          const source = graph.ctx.createMediaElementSource(media);
          source.connect(graph.inputNode);
        } catch {
          // Direct HTMLMediaElement playback remains active
        }
      }

      media.onended = () => {
        if (!media.loop) {
          this.playing = false;
          this.stopAmbientLayer();
          options.onEnded?.();
        }
      };
      this.mediaEl = media;
      this.currentMelody = 'custom_audio';
      this.playing = true;
      if (this.mix.ambientLayer !== 'none') {
        this.startAmbientLayer(this.mix.ambientLayer);
      }
      media.play().catch(() => {
        this.playing = false;
        this.stopAmbientLayer();
        options.onEnded?.();
      });
      return;
    }

    const ctx = getAudioContext();
    if (!ctx) return;

    const sequence = MELODY_SEQUENCES[melodyId];
    if (!sequence) return;

    this.currentMelody = melodyId;
    this.playing = true;
    this.stepIndex = 0;

    if (this.mix.ambientLayer !== 'none') {
      this.startAmbientLayer(this.mix.ambientLayer);
    }

    const playStep = () => {
      if (!this.playing) return;
      if (
        options.loop === false &&
        this.stepIndex > 0 &&
        this.stepIndex % sequence.notes.length === 0
      ) {
        this.stop();
        options.onEnded?.();
        return;
      }
      const freq = sequence.notes[this.stepIndex % sequence.notes.length];
      this.triggerSoftNote(freq, sequence.wave, sequence.lpFreq);
      this.stepIndex += 1;
    };

    const intervalMs = Math.max(
      180,
      Math.round(sequence.tempoMs / Math.max(0.75, Math.min(1.35, this.mix.playbackSpeed)))
    );
    playStep();
    this.timerId = window.setInterval(playStep, intervalMs);
  }

  public stop(): void {
    this.playing = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.mediaEl) {
      this.mediaEl.pause();
      this.mediaEl.removeAttribute('src');
      this.mediaEl.load();
      this.mediaEl = null;
    }
    this.stopAmbientLayer();
  }

  private startAmbientLayer(layer: SoundAmbientLayerId): void {
    if (layer === 'none') return;
    const graph = this.ensureAudioGraph();
    if (!graph) return;

    this.stopAmbientLayer();
    this.activeAmbientLayer = layer;
    const { ctx, inputNode } = graph;
    const now = ctx.currentTime;

    const ambGain = ctx.createGain();
    const targetLevel = (Math.max(0, Math.min(100, this.mix.ambientVolume)) / 100) * 0.22;
    ambGain.gain.setValueAtTime(0.0001, now);
    ambGain.gain.linearRampToValueAtTime(targetLevel, now + 0.6);
    ambGain.connect(inputNode);
    this.ambientGainNode = ambGain;

    if (layer === 'rain' || layer === 'fireplace' || layer === 'snow_bells') {
      const durSec = 2;
      const bufSize = ctx.sampleRate * durSec;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.04 * white) / 1.04;
        data[i] = lastOut * 2.2;
      }

      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = buf;
      noiseSrc.loop = true;

      const filter = ctx.createBiquadFilter();
      if (layer === 'rain') {
        filter.type = 'bandpass';
        filter.frequency.value = 900;
        filter.Q.value = 0.65;
      } else if (layer === 'fireplace') {
        filter.type = 'lowpass';
        filter.frequency.value = 340;
      } else {
        filter.type = 'bandpass';
        filter.frequency.value = 1400;
        filter.Q.value = 1.2;
      }

      noiseSrc.connect(filter);
      filter.connect(ambGain);
      noiseSrc.start(now);
      this.ambientNoiseNode = noiseSrc;

      if (layer === 'fireplace') {
        this.ambientTimerId = window.setInterval(() => {
          if (!this.playing || this.activeAmbientLayer !== 'fireplace') return;
          this.triggerSoftCrackle();
        }, 520);
      } else if (layer === 'snow_bells') {
        const bellNotes = [1318.51, 1567.98, 1760.0, 2093.0];
        let bIdx = 0;
        this.ambientTimerId = window.setInterval(() => {
          if (!this.playing || this.activeAmbientLayer !== 'snow_bells') return;
          this.triggerWinterBell(bellNotes[bIdx % bellNotes.length]);
          bIdx += 1;
        }, 1850);
      }
    } else if (layer === 'arcade_hum') {
      const freqs = [110, 164.81, 220];
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 380;
      lp.connect(ambGain);

      for (const f of freqs) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now);
        osc.connect(lp);
        osc.start(now);
        this.ambientOscs.push(osc);
      }
    }
  }

  private stopAmbientLayer(): void {
    this.activeAmbientLayer = 'none';
    if (this.ambientTimerId !== null) {
      window.clearInterval(this.ambientTimerId);
      this.ambientTimerId = null;
    }
    if (this.ambientNoiseNode) {
      try {
        this.ambientNoiseNode.stop();
        this.ambientNoiseNode.disconnect();
      } catch {
        // Ignore
      }
      this.ambientNoiseNode = null;
    }
    for (const osc of this.ambientOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore
      }
    }
    this.ambientOscs = [];
    if (this.ambientGainNode) {
      try {
        this.ambientGainNode.disconnect();
      } catch {
        // Ignore
      }
      this.ambientGainNode = null;
    }
  }

  private triggerSoftCrackle(): void {
    const graph = this.ensureAudioGraph();
    if (!graph || !this.ambientGainNode) return;
    const { ctx } = graph;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.025);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'highpass';
    bp.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.35, now);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.ambientGainNode);
    src.start(now);
  }

  private triggerWinterBell(freq: number): void {
    const graph = this.ensureAudioGraph();
    if (!graph || !this.ambientGainNode) return;
    const { ctx } = graph;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
    osc.connect(g);
    g.connect(this.ambientGainNode);
    osc.start(now);
    osc.stop(now + 1.45);
  }

  private triggerSoftNote(freq: number, wave: OscillatorType, lpFreq: number): void {
    const graph = this.ensureAudioGraph();
    if (!graph) return;
    const { ctx, inputNode } = graph;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);

    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(lpFreq, now);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.16, now);

    const peakGain = Math.max(0.002, 0.08 * this.volume);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

    osc.connect(filter);
    subOsc.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);
    gain.connect(inputNode);

    osc.start(now);
    subOsc.start(now);
    osc.stop(now + 1.5);
    subOsc.stop(now + 1.5);
  }
}
