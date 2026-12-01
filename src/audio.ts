export class AudioEngine {
  private context: AudioContext | null = null;
  enabled = true;
  volume = 0.35;
  unlock() {
    if (!this.enabled) return;
    this.context ??= new AudioContext();
    if (this.context.state === "suspended") void this.context.resume();
  }
  play(
    kind:
      | "click"
      | "buy"
      | "merge"
      | "score"
      | "block"
      | "start"
      | "win"
      | "lose"
      | "rally",
  ) {
    if (!this.enabled || !this.context || this.context.state !== "running")
      return;
    const ctx = this.context;
    const t = ctx.currentTime;
    const notes: Record<string, number[]> = {
      click: [380],
      buy: [520, 690],
      merge: [440, 660, 880],
      score: [660, 880],
      block: [120, 80],
      start: [440, 660],
      win: [440, 554, 660, 880],
      lose: [280, 220, 165],
      rally: [600, 800, 1000],
    };
    for (const [i, f] of notes[kind].entries()) {
      const osc = ctx.createOscillator(),
        g = ctx.createGain();
      osc.type = kind === "block" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(f, t + i * 0.075);
      g.gain.setValueAtTime(0, t + i * 0.075);
      g.gain.linearRampToValueAtTime(this.volume * 0.12, t + i * 0.075 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.075 + 0.19);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t + i * 0.075);
      osc.stop(t + i * 0.075 + 0.21);
    }
  }
}
