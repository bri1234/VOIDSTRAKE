import { Score } from "./score";
import type { Effect } from "../core/game";
export class Sound {
  enabled = true;
  context?: AudioContext;
  private effects?: GainNode;
  private music?: GainNode;
  private score?: Score;
  private world = 0;
  private musicVolume = 0.38;
  private fxVolume = 0.8;
  mix(music: number, fx: number, world: number) {
    this.musicVolume = music;
    this.fxVolume = fx;
    this.world = world;
    if (!this.context) return;
    if (this.score) this.score.world = world;
    this.effects?.gain.setTargetAtTime(
      this.enabled ? fx : 0,
      this.context.currentTime,
      0.025,
    );
    this.music?.gain.setTargetAtTime(
      this.enabled ? music : 0,
      this.context.currentTime,
      0.025,
    );
  }
  private engine?: GainNode;
  private running = false;
  thrust(on: boolean) {
    const ctx = this.context;
    if (!ctx || this.running === on) return;
    this.running = on;
    if (!this.engine) {
      const oscillator = ctx.createOscillator();
      oscillator.type = "triangle";
      oscillator.frequency.value = 67;
      this.engine = ctx.createGain();
      this.engine.gain.value = 0;
      oscillator.connect(this.engine).connect(this.effects!);
      oscillator.start();
    }
    this.engine.gain.setTargetAtTime(on ? 0.052 : 0, ctx.currentTime, 0.04);
  }
  unlock() {
    if (!this.enabled || !window.AudioContext) return;
    if (!this.context) {
      const ctx = (this.context = new AudioContext());
      this.effects = ctx.createGain();
      this.music = ctx.createGain();
      this.effects.connect(ctx.destination);
      this.music.connect(ctx.destination);
      this.music.gain.value = this.musicVolume;
      this.effects.gain.value = this.fxVolume;
      this.score = new Score(ctx, this.music, this.world);
    }
    if (this.context.state === "suspended") void this.context.resume();
  }
  play(kind: Effect["kind"] | "clear") {
    const ctx = this.context;
    if (!ctx || !this.enabled) return;
    const [start, end, len, level] = {
      alert: [490, 1460, 0.19, 0.075],
      hostile: [330, 105, 0.17, 0.036],
      jump: [100, 2100, 0.45, 0.085],
      seeker: [240, 780, 0.32, 0.08],
      tridex: [550, 90, 0.32, 0.11],
      fire: [1030, 230, 0.1, 0.047],
      flare: [440, 60, 0.32, 0.11],
      damage: [154, 38, 0.36, 0.15],
      destroy: [136, 25, 1.05, 0.34],
      impact: [125, 33, 0.12, 0.08],
      kill: [165, 26, 0.42, 0.15],
      intercept: [670, 60, 0.17, 0.08],
      clear: [440, 1320, 0.65, 0.1],
    }[kind];
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      now = ctx.currentTime;
    if (kind === "destroy") {
      // A sharp burst of noise fades into the low pitch sweep.
      const noise = ctx.createBufferSource();
      noise.buffer = ctx.createBuffer(
        1,
        Math.ceil(ctx.sampleRate * 1.4),
        ctx.sampleRate,
      );
      const samples = noise.buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 3;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(6600, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.75);
      const crackle = ctx.createGain();
      crackle.gain.value = 0.35;
      noise.connect(filter).connect(crackle).connect(this.effects!);
      noise.start(now);
    }
    osc.type = kind === "fire" || kind === "clear" ? "sine" : "triangle";
    osc.frequency.setValueAtTime(start, now);
    osc.frequency.exponentialRampToValueAtTime(end, now + len);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(level, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + len);
    osc.connect(gain);
    gain.connect(this.effects!);
    osc.start();
    osc.stop(now + len);
  }
}
