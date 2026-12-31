// 台味背景音樂：那卡西（台語歌伴奏）風格——五聲音階原創旋律、
// 薩克斯風主奏帶轉音滑音與抖音、電子琴切分和弦、八分音符貝斯、
// 爵士鼓；副歌段換柔和版嗩吶音色，句尾加小鑼與木魚點綴廟口味。
// 以 WebAudio 即時合成，不需要外部音檔。
// 瀏覽器規定要有使用者互動才能出聲，所以第一次點擊/按鍵後才啟動。

type Note = [number, number] | [number, number, number];
// [midi, beats] 或 [midi, beats, slideFromMidi]（轉音：從下方滑入）

const BPM = 116; // 那卡西中板：夜市走跳的步調，不拖不趕
const BEAT = 60 / BPM;
const BEATS_PER_BAR = 4;

// 台語歌常用進行（每小節 4 拍）
// A 段：C – Am – F – G / C – Am – Dm – G
// B 段：F – G – Em – Am / F – G – C – G（回 A 段）
const CHORDS_A: { bass: number; chord: number[] }[] = [
  { bass: 48, chord: [60, 64, 67] }, // C
  { bass: 45, chord: [57, 60, 64] }, // Am
  { bass: 41, chord: [57, 60, 65] }, // F
  { bass: 43, chord: [59, 62, 67] }, // G
  { bass: 48, chord: [60, 64, 67] }, // C
  { bass: 45, chord: [57, 60, 64] }, // Am
  { bass: 50, chord: [57, 62, 65] }, // Dm
  { bass: 43, chord: [59, 62, 67] }, // G
];
const CHORDS_B: { bass: number; chord: number[] }[] = [
  { bass: 41, chord: [57, 60, 65] }, // F
  { bass: 43, chord: [59, 62, 67] }, // G
  { bass: 40, chord: [59, 64, 67] }, // Em
  { bass: 45, chord: [57, 60, 64] }, // Am
  { bass: 41, chord: [57, 60, 65] }, // F
  { bass: 43, chord: [59, 62, 67] }, // G
  { bass: 48, chord: [60, 64, 67] }, // C
  { bass: 43, chord: [59, 62, 67] }, // G
];

// 主旋律：C 宮調五聲音階（C D E G A），原創。
// 長音多從下方五聲鄰音滑入（轉音），是台語歌唱腔的招牌。
const MELODY_A: Note[][] = [
  [[76, 1], [79, 0.5], [81, 0.5], [79, 1], [76, 1]],
  [[81, 1.5, 79], [79, 0.5], [76, 1], [74, 1]],
  [[76, 1], [74, 0.5], [72, 0.5], [74, 1], [76, 1]],
  [[74, 1.5, 72], [72, 0.5], [74, 2]],
  [[79, 1], [81, 0.5], [84, 0.5], [81, 1], [79, 1]],
  [[81, 1.5, 79], [79, 0.5], [76, 1], [79, 1]],
  [[81, 1], [79, 0.5], [76, 0.5], [74, 1], [76, 1]],
  [[74, 1], [76, 0.5], [74, 0.5], [72, 2, 74]],
];
// B 段（嗩吶）：音域更高、裝飾音更多，廟會熱鬧感
const MELODY_B: Note[][] = [
  [[81, 0.5], [84, 0.5], [81, 1], [79, 0.5], [81, 0.5], [76, 1]],
  [[74, 1], [76, 0.5], [79, 0.5], [81, 2, 79]],
  [[79, 1], [76, 0.5], [74, 0.5], [76, 1], [79, 1]],
  [[81, 3, 79], [79, 1]],
  [[84, 1, 81], [81, 0.5], [79, 0.5], [81, 1], [79, 1]],
  [[76, 0.5], [74, 0.5], [76, 1], [74, 2, 72]],
  [[76, 1], [79, 1], [81, 1], [79, 1]],
  [[76, 0.5], [74, 0.5], [72, 1], [74, 2]],
];

const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

class NightMarketMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private timer: number | null = null;
  private nextBarTime = 0;
  private bar = 0;
  playing = false;
  enabled = true;
  onChange: (() => void) | null = null;

  constructor() {
    try {
      // 沿用舊 key，玩家先前關掉音樂的偏好不被重置
      this.enabled = localStorage.getItem("bistro-music") !== "off";
    } catch { /* private mode */ }
  }

  private ensureCtx(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.connect(this.ctx.destination);
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    // 那卡西卡拉OK的殘響感：短回音
    const delay = this.ctx.createDelay(0.6);
    delay.delayTime.value = 0.14;
    const fb = this.ctx.createGain();
    fb.gain.value = 0.2;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.14;
    this.master.connect(comp);
    this.master.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(wet);
    wet.connect(comp);
    // 共用噪音 buffer（鼓組用，不每下重建）
    const len = Math.floor(this.ctx.sampleRate * 0.5);
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return this.ctx;
  }

  /** 在使用者互動後呼叫；enabled 時開始播放 */
  start() {
    if (!this.enabled) return;
    const ctx = this.ensureCtx();
    if (!ctx || !this.master) return;
    // 被瀏覽器暫停（切分頁/來電/省電）後，下一次點擊要能恢復，
    // 不能因為 playing 還掛著就永遠沒聲音。
    if (this.playing) {
      if (ctx.state !== "running") void ctx.resume().catch(() => {});
      return;
    }
    void ctx.resume().catch(() => {});
    this.playing = true;
    this.bar = 0;
    this.nextBarTime = ctx.currentTime + 0.08;
    const tick = () => {
      if (!this.ctx) return;
      // 背景分頁計時器被節流，回來時不要把落後的小節一次全部補播
      if (this.nextBarTime < this.ctx.currentTime - 0.5) {
        this.nextBarTime = this.ctx.currentTime + 0.08;
      }
      while (this.nextBarTime < this.ctx.currentTime + 0.35) {
        this.scheduleBar(this.bar, this.nextBarTime);
        this.nextBarTime += BEAT * BEATS_PER_BAR;
        this.bar += 1;
      }
    };
    tick();
    this.timer = window.setInterval(tick, 120);
    this.onChange?.();
  }

  stop() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.playing = false;
    if (this.ctx) void this.ctx.suspend();
    this.onChange?.();
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    try { localStorage.setItem("bistro-music", on ? "on" : "off"); } catch { /* ignore */ }
    if (on) this.start();
    else this.stop();
    this.onChange?.();
  }

  /** 主奏：A 段薩克斯風（圓潤）、B 段嗩吶（明亮但壓低不刺耳） */
  private lead(note: Note, at: number, suona: boolean) {
    const ctx = this.ctx!;
    const [midi, beats, slideFrom] = note;
    const dur = beats * BEAT;
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = suona ? 3400 : 1900;
    filter.Q.value = suona ? 1.1 : 0.5;
    // 抖音：長音尾巴才出來，像台語歌的拖腔
    const lfo = ctx.createOscillator();
    lfo.frequency.value = suona ? 6.2 : 5.2;
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(0, at);
    lfoGain.gain.linearRampToValueAtTime(
      suona ? 14 : 9, at + Math.min(0.45, dur * 0.8));
    lfo.connect(lfoGain);
    lfo.start(at);
    lfo.stop(at + dur + 0.05);
    const layers: [OscillatorType, number, number][] = suona
      ? [["sawtooth", -6, 0.42], ["sawtooth", 6, 0.42], ["square", 0, 0.16]]
      : [["sawtooth", -3, 0.5], ["triangle", 0, 0.34], ["square", 0, 0.1]];
    for (const [type, detune, level] of layers) {
      const osc = ctx.createOscillator();
      osc.type = type;
      if (slideFrom !== undefined) {
        // 轉音：從鄰音滑進來
        osc.frequency.setValueAtTime(freq(slideFrom), at);
        osc.frequency.exponentialRampToValueAtTime(freq(midi), at + 0.15);
      } else {
        osc.frequency.value = freq(midi);
      }
      osc.detune.value = detune;
      lfoGain.connect(osc.detune);
      const og = ctx.createGain();
      og.gain.value = level;
      osc.connect(og);
      og.connect(filter);
      osc.start(at);
      osc.stop(at + dur + 0.05);
    }
    filter.connect(gain);
    gain.connect(this.master!);
    const peak = suona ? 0.115 : 0.15;
    const attack = suona ? 0.02 : 0.045;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.setValueAtTime(peak, at + Math.max(attack + 0.02, dur - 0.08));
    gain.gain.linearRampToValueAtTime(0, at + dur + 0.03);
  }

  private bass(midi: number, at: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = freq(midi);
    const sub = ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.value = freq(midi - 12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.26, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, at + BEAT * 0.48);
    const sg = ctx.createGain();
    sg.gain.value = 0.5;
    osc.connect(gain);
    sub.connect(sg);
    sg.connect(gain);
    gain.connect(this.master!);
    osc.start(at); osc.stop(at + BEAT * 0.55);
    sub.start(at); sub.stop(at + BEAT * 0.55);
  }

  /** 電子琴切分和弦（那卡西招牌的反拍「鏘」） */
  private keyboardStab(notes: number[], at: number) {
    const ctx = this.ctx!;
    for (const midi of notes) {
      for (const [type, level] of [
        ["triangle", 0.07], ["square", 0.022],
      ] as [OscillatorType, number][]) {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = freq(midi + 12);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(level, at + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.001, at + BEAT * 0.42);
        osc.connect(gain);
        gain.connect(this.master!);
        osc.start(at);
        osc.stop(at + BEAT * 0.5);
      }
    }
  }

  private noise(
    at: number, dur: number, filterType: BiquadFilterType,
    filterFreq: number, q: number, level: number,
  ) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFreq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master!);
    src.start(at, Math.random() * 0.3);
    src.stop(at + dur + 0.02);
  }

  private kick(at: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(130, at);
    osc.frequency.exponentialRampToValueAtTime(46, at + 0.11);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.42, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
    osc.connect(gain);
    gain.connect(this.master!);
    osc.start(at);
    osc.stop(at + 0.2);
  }

  private snare(at: number) {
    this.noise(at, 0.13, "bandpass", 1900, 0.8, 0.16);
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = 196;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.09, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.08);
    osc.connect(gain);
    gain.connect(this.master!);
    osc.start(at);
    osc.stop(at + 0.1);
  }

  /** 小鑼：非諧和泛音的金屬聲，句尾點一下廟口味 */
  private gong(at: number, level = 0.05) {
    const ctx = this.ctx!;
    const base = 523;
    for (const [ratio, amp] of [
      [1, 1], [1.48, 0.55], [2.09, 0.4], [2.94, 0.24], [4.2, 0.12],
    ] as [number, number][]) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = base * ratio;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(level * amp, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 1.1);
      osc.connect(gain);
      gain.connect(this.master!);
      osc.start(at);
      osc.stop(at + 1.15);
    }
  }

  /** 木魚：短促木頭敲擊，B 段反拍點綴 */
  private woodblock(at: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(920, at);
    osc.frequency.exponentialRampToValueAtTime(640, at + 0.04);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.045, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.06);
    osc.connect(gain);
    gain.connect(this.master!);
    osc.start(at);
    osc.stop(at + 0.08);
  }

  private scheduleBar(bar: number, at: number) {
    const idx = bar % 8;
    const sectionB = Math.floor(bar / 8) % 2 === 1;
    // 三首輪播：每 16 小節換一首（轉調變奏 C→F→A），不單曲循環。
    const transpose = [0, 5, -3][Math.floor(bar / 16) % 3] ?? 0;
    const raw = (sectionB ? CHORDS_B : CHORDS_A)[idx]!;
    const bass = raw.bass + transpose;
    const chord = raw.chord.map((n) => n + transpose);

    // 鼓組：大鼓 1、3 拍，小鼓 2、4 拍，踩鈸八分音符（反拍稍重）
    this.kick(at);
    this.kick(at + BEAT * 2);
    if (sectionB) this.kick(at + BEAT * 3.5); // B 段推一把
    this.snare(at + BEAT);
    this.snare(at + BEAT * 3);
    for (let eighth = 0; eighth < 8; eighth++) {
      this.noise(
        at + BEAT * eighth * 0.5, 0.05, "highpass", 7200, 0.7,
        eighth % 2 === 1 ? 0.045 : 0.026);
    }
    // 段落開頭輕鈸，句尾小鑼收尾
    if (idx === 0) this.noise(at, 0.7, "highpass", 6000, 0.6, 0.05);
    if (idx === 7) this.gong(at + BEAT * 3.5, sectionB ? 0.065 : 0.05);
    if (sectionB && idx % 2 === 1) {
      this.woodblock(at + BEAT * 1.5);
      this.woodblock(at + BEAT * 3.5);
    }

    // 貝斯：八分音符根音-五度-八度走動（那卡西的律動底盤）
    const bassLine = [0, 0, 7, 0, 12, 7, 0, 7];
    bassLine.forEach((interval, eighth) => {
      this.bass(bass + interval, at + BEAT * eighth * 0.5);
    });

    // 電子琴反拍和弦
    for (const offbeat of [0.5, 1.5, 2.5, 3.5]) {
      this.keyboardStab(chord, at + BEAT * offbeat);
    }

    // 主旋律
    const melody = (sectionB ? MELODY_B : MELODY_A)[idx]!;
    let t = at;
    for (const note of melody) {
      const shifted: Note = note.length === 3
        ? [note[0] + transpose, note[1], note[2] + transpose]
        : [note[0] + transpose, note[1]];
      this.lead(shifted, t, sectionB);
      t += note[1] * BEAT;
    }
  }
}

export const nightMarketMusic = new NightMarketMusic();
