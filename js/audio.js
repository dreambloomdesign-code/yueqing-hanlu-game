// 《触摸时间：寒露·纸纹秋信》音频引擎（原创四乐章江南室内乐 + 12镜旁白 + Web Audio 工艺拟音）
class HanluAudioEngine {
  constructor() {
    this.bgm = new Audio("assets/audio/bgm_score.mp3");
    this.bgm.loop = true;
    this.bgm.volume = 0.34;
    this.vo = new Audio();
    this.vo.volume = 0.92;
    this.muted = false;
    this.bgmPlaying = false;
    this.voEnabled = true;
    this.ctx = null;

    this.vo.addEventListener("play", () => {
      if (!this.muted) this.bgm.volume = 0.16;
    });
    this.vo.addEventListener("ended", () => {
      if (!this.muted) this.bgm.volume = 0.34;
    });
    this.vo.addEventListener("pause", () => {
      if (!this.muted) this.bgm.volume = 0.34;
    });
  }

  ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  startBgm() {
    this.ensureCtx();
    if (this.muted) return;
    if (!this.bgmPlaying) {
      this.bgm.play().then(() => {
        this.bgmPlaying = true;
      }).catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.bgm.muted = this.muted;
    this.vo.muted = this.muted;
    if (!this.muted && !this.bgmPlaying) this.startBgm();
    return this.muted;
  }

  playVo(shotNum) {
    if (!this.voEnabled || this.muted) return;
    const id = String(shotNum).padStart(2, "0");
    this.vo.pause();
    this.vo.src = `assets/audio/vo_${id}.mp3`;
    this.vo.currentTime = 0;
    this.vo.play().catch(() => {});
  }

  stopVo() {
    this.vo.pause();
    this.vo.currentTime = 0;
  }

  // 细微纸张与木雕机关点击拟音
  playClick(freq = 520, dur = 0.055) {
    if (this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.48, now + dur);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  // 五声音阶古筝解锁和弦（D宫羽调：D5-E5-G5-A5-D6）
  playGuzhengChord() {
    if (this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const notes = [587.33, 659.25, 783.99, 880.0, 1174.66];
    const now = this.ctx.currentTime;
    notes.forEach((f, idx) => {
      const t = now + idx * 0.075;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 1.15);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 1.2);
    });
  }

  // 清越水滴凝落音
  playDewChime() {
    if (this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(1480, now + 0.14);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }
}

window.hanluAudio = new HanluAudioEngine();
