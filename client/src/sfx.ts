// 音效回饋：WebAudio 即時合成短音效（點餐金幣聲、售完下行音、
// 翻牌琶音、結算賺錢小號角、叫賣兩聲），不需外部音檔。
// 可在「更多」選單開關，偏好存在 localStorage，與背景音樂分開控制。

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private lastOrderAt = 0;
  enabled = true;
  onChange: (() => void) | null = null;

  constructor() {
    try {
      this.enabled = localStorage.getItem("night-market-sfx") !== "off";
    } catch { /* private mode */ }
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    try { localStorage.setItem("night-market-sfx", on ? "on" : "off"); } catch { /* ignore */ }
    if (on) this.flip(); // 開啟時立刻示範一聲，讓玩家知道音量
    this.onChange?.();
  }

  private ensure(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext
        ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.connect(this.ctx.destination);
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(comp);
    }
    if (this.ctx.state !== "running") void this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  private tone(
    freq: number, delay: number, dur: number,
    type: OscillatorType = "triangle", vol = 0.14, slideTo?: number,
  ) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(vol, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }

  /** 點餐完成：金幣叮一聲（連續點餐時節流，不吵） */
  order() {
    const now = performance.now();
    if (now - this.lastOrderAt < 170) return;
    this.lastOrderAt = now;
    const lift = 1 + (Math.random() - 0.5) * 0.06;
    this.tone(1318 * lift, 0, 0.09, "square", 0.045);
    this.tone(1975 * lift, 0.055, 0.16, "square", 0.04);
  }

  /** 售完：下行三音，提醒備料見底 */
  soldOut() {
    this.tone(659, 0, 0.16, "triangle", 0.16);
    this.tone(494, 0.14, 0.16, "triangle", 0.16);
    this.tone(370, 0.28, 0.3, "triangle", 0.16);
  }

  /** 翻牌：上行琶音 + 亮點 */
  flip() {
    [523, 659, 784, 1046].forEach((f, i) =>
      this.tone(f, i * 0.07, 0.22, "triangle", 0.15));
    this.tone(1568, 0.3, 0.3, "sine", 0.1);
  }

  /** 結算：賺錢小號角；虧本低沉下行（不刺耳） */
  settle(profit: number) {
    if (profit > 0) {
      [523, 659, 784].forEach((f, i) =>
        this.tone(f, i * 0.11, 0.3, "triangle", 0.17));
      this.tone(1046, 0.34, 0.55, "triangle", 0.19);
      this.tone(1318, 0.34, 0.55, "sine", 0.08);
      // 金幣灑落的閃爍聲
      for (let i = 0; i < 5; i++) {
        this.tone(1568 + Math.random() * 900, 0.4 + i * 0.09, 0.12, "square", 0.028);
      }
    } else if (profit < 0) {
      this.tone(262, 0, 0.3, "triangle", 0.14);
      this.tone(233, 0.22, 0.3, "triangle", 0.14);
      this.tone(196, 0.44, 0.5, "triangle", 0.14);
    } else {
      this.tone(523, 0, 0.25, "triangle", 0.13);
      this.tone(523, 0.2, 0.35, "triangle", 0.13);
    }
  }

  /** 叫賣成功：大聲公兩聲短鳴 */
  shout() {
    this.tone(880, 0, 0.11, "sawtooth", 0.05, 1174);
    this.tone(1174, 0.13, 0.16, "sawtooth", 0.05, 880);
  }
}

export const sfx = new Sfx();
