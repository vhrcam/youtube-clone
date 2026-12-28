export const H = 720;
export const TAU = Math.PI * 2;

type ToneOptions = { type?: OscillatorType; gain?: number; delay?: number };

export type Sound = {
  tone: (from: number, to: number, seconds: number, options?: ToneOptions) => void;
  noise: (seconds: number, cutoff: number, gain?: number) => void;
};

export type Host = { score: (points: number) => void; over: (reason: string) => void; sound: Sound };

export type Game = {
  frame: (ctx: CanvasRenderingContext2D, dt: number, w: number, playing: boolean) => void;
  down?: (x: number, y: number) => void;
  up?: () => void;
  move?: (x: number, y: number) => void;
  key?: (code: string, pressed: boolean) => void;
};

export type Make = (host: Host) => Game;

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const between = (min: number, max: number) => min + Math.random() * (max - min);
export const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

export function makeSound(silent: () => boolean) {
  let audio: AudioContext | null = null;

  const play = (context: AudioContext, source: AudioScheduledSourceNode, last: AudioNode, gain: number, at: number, seconds: number) => {
    const volume = context.createGain();
    volume.gain.setValueAtTime(gain, at);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    last.connect(volume).connect(context.destination);
    source.start(at);
    source.stop(at + seconds);
  };

  return {
    tone(from: number, to: number, seconds: number, { type = "sine", gain = 0.15, delay = 0 }: ToneOptions = {}) {
      if (silent()) return;
      audio ??= new AudioContext();
      const at = audio.currentTime + delay;
      const wave = audio.createOscillator();
      wave.type = type;
      wave.frequency.setValueAtTime(from, at);
      wave.frequency.exponentialRampToValueAtTime(to, at + seconds);
      play(audio, wave, wave, gain, at, seconds);
    },
    noise(seconds: number, cutoff: number, gain = 0.2) {
      if (silent()) return;
      audio ??= new AudioContext();
      const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * seconds), audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const source = new AudioBufferSourceNode(audio, { buffer });
      const filter = new BiquadFilterNode(audio, { type: "lowpass", frequency: cutoff });
      source.connect(filter);
      play(audio, source, filter, gain, audio.currentTime, seconds);
    },
    close: () => void audio?.close(),
  };
}
