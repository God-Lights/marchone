/** Procedural crowd murmur (no audio assets). Starts only after a user gesture. */
export class Ambience {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  volume = 0.5;
  level = 0.25;

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      const ctx = (this.ctx = new AC());
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      this.filter = ctx.createBiquadFilter(); this.filter.type = "lowpass"; this.filter.frequency.value = 700;
      this.gain = ctx.createGain(); this.gain.gain.value = 0;
      src.connect(this.filter).connect(this.gain).connect(ctx.destination);
      src.start();
      this.apply();
    } catch { this.ctx = null; }
  }
  apply() { if (this.gain && this.ctx) this.gain.gain.setTargetAtTime(this.volume * this.level, this.ctx.currentTime, 0.3); }
  setVolume(v: number) { this.volume = v; this.apply(); }
  /** 0 outside .. 1 in the bowl (crowd level scales with it). */
  setLevel(l: number) { this.level = l; this.apply(); if (this.filter && this.ctx) this.filter.frequency.setTargetAtTime(400 + 700 * l, this.ctx.currentTime, 0.3); }
  suspend() { void this.ctx?.suspend(); }
  resume() { void this.ctx?.resume(); }
  dispose() { void this.ctx?.close(); this.ctx = null; }
}
