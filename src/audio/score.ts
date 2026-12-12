// Sixteenth-note grid, four bars per phrase. Each voicing starts with the bass.
const C = [36, 55, 60, 64],
  G = [31, 55, 59, 62],
  Am = [33, 57, 60, 64],
  F = [29, 57, 60, 65];
const progression = [C, G, Am, F, C, G, F, G, Am, F, C, G, Am, F, G, G];
// Each triple gives the onset, MIDI pitch and duration in sixteenths.
const hook = [
  [
    [0, 76, 3],
    [3, 79, 2],
    [6, 81, 3],
    [10, 79, 2],
    [12, 76, 3],
  ],
  [
    [2, 74, 2],
    [4, 76, 2],
    [7, 74, 4],
    [12, 71, 2],
    [14, 74, 2],
  ],
  [
    [0, 72, 3],
    [3, 76, 2],
    [6, 79, 3],
    [10, 76, 2],
    [12, 81, 3],
  ],
  [
    [2, 77, 3],
    [6, 76, 2],
    [8, 72, 5],
  ],
  [
    [0, 81, 3],
    [3, 79, 2],
    [6, 76, 4],
    [12, 72, 2],
    [14, 76, 2],
  ],
  [
    [0, 77, 4],
    [6, 81, 2],
    [8, 84, 3],
    [12, 81, 3],
  ],
  [
    [0, 79, 3],
    [3, 76, 2],
    [6, 72, 4],
    [12, 74, 2],
    [14, 76, 2],
  ],
  [
    [0, 74, 5],
    [7, 71, 3],
    [12, 74, 2],
    [14, 79, 2],
  ],
];
const melody = [0, 1, 2, 3, 0, 1, 5, 7, 4, 5, 6, 1, 4, 5, 7, 1];
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export class Score {
  private at: number;
  private step = 0;
  private noise: AudioBuffer;
  constructor(
    private ctx: AudioContext,
    private out: GainNode,
    public world = 0,
  ) {
    this.noise = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * 0.2),
      ctx.sampleRate,
    );
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    this.at = ctx.currentTime + 0.06;
    this.schedule();
    window.setInterval(() => this.schedule(), 100);
  }

  private envelope(length: number, volume: number, sustained = false) {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, this.at);
    gain.gain.linearRampToValueAtTime(
      volume,
      this.at + (sustained ? 0.009 : 0.002),
    );
    // Give pitched notes a sustained middle while keeping drums percussive.
    if (sustained)
      gain.gain.exponentialRampToValueAtTime(
        volume * 0.42,
        this.at + length * 0.45,
      );
    gain.gain.exponentialRampToValueAtTime(0.0001, this.at + length);
    gain.connect(this.out);
    return gain;
  }

  private tone(
    frequency: number,
    length: number,
    volume: number,
    wave: OscillatorType = "triangle",
    slideTo?: number,
  ) {
    const osc = this.ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(frequency, this.at);
    if (slideTo)
      osc.frequency.exponentialRampToValueAtTime(slideTo, this.at + 0.075);
    osc.connect(this.envelope(length, volume, !slideTo));
    osc.start(this.at);
    osc.stop(this.at + length);
  }

  private percussion(cutoff: number, length: number, volume: number) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = cutoff;
    source.connect(filter).connect(this.envelope(length, volume));
    source.start(this.at, 0, length);
  }

  private playStep(unit: number) {
    const i = this.step % 16,
      bar = Math.floor(this.step / 16);
    const [root, ...chord] = progression[bar];
    const chorus = bar >= 8;
    // Leave space between the kick and the syncopated bass notes.
    if (i % 4 === 0) this.tone(165, 0.32, 0.32, "sine", 48);
    if (i === 4 || i === 12) {
      this.tone(235, 0.16, 0.095, "sine", 165);
      this.percussion(1250, 0.19, 0.14);
    }
    if (i % 4 === 2) this.percussion(6800, i === 14 ? 0.16 : 0.095, 0.083);
    if ((chorus && i % 4 === 0) || (bar % 4 === 3 && i >= 13))
      this.percussion(7200, 0.045, 0.046);
    if (i % 4 === 2 || i === 7 || i === 15)
      this.tone(hz(root + (i % 4 === 3 ? 12 : 0)), unit * 2.7, 0.18);
    if ([0, 3, 6, 10, 14].includes(i))
      for (const pitch of chord) this.tone(hz(pitch), unit * 4, 0.046);
    for (const [onset, pitch, length] of hook[melody[bar]]) {
      if (onset !== i) continue;
      this.tone(hz(pitch), unit * (length + 1), 0.085);
      this.tone(hz(pitch) * 1.004, unit * (length + 1.5), 0.048, "sine");
      if (chorus) this.tone(hz(pitch - 12), unit * length, 0.055);
    }
  }

  private schedule() {
    if (this.ctx.state !== "running") return;
    const unit = 60 / (128 + this.world * 2) / 4;
    if (this.at < this.ctx.currentTime) this.at = this.ctx.currentTime + 0.04;
    while (this.at < this.ctx.currentTime + 0.3) {
      this.playStep(unit);
      this.at += unit;
      this.step = (this.step + 1) % (16 * progression.length);
    }
  }
}
