// Short synthesized envelopes are scheduled on the audio clock, including the
// pitch ladder for a combo. No decoded assets or network audio are needed.
export class Sound {
  constructor(settings) {
    this.settings = settings;
  }
  unlock() {
    if (!this.settings.sound) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!this.ctx) this.ctx = new Audio();
      if (['suspended', 'interrupted'].includes(this.ctx.state)) this.ctx.resume().catch(() => {});
    } catch {
      /* The game stays playable without Web Audio. */
    }
  }
  tone(from, to, length, volume = 0.045, delay = 0, type = 'sine') {
    if (!this.ctx || !this.settings.sound) return;
    const ctx = this.ctx,
      time = ctx.currentTime + delay;
    const wave = ctx.createOscillator(),
      gain = ctx.createGain();
    wave.type = type;
    wave.frequency.setValueAtTime(from, time);
    wave.frequency.exponentialRampToValueAtTime(to, time + length);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
    wave.connect(gain);
    gain.connect(ctx.destination);
    wave.start(time);
    wave.stop(time + length + 0.01);
  }
  play(name, n = 0) {
    switch (name) {
      case 'tap':
        this.tone(480, 760, 0.12);
        break;
      case 'swap':
        this.tone(480, 780, 0.15);
        this.tone(640, 920, 0.13, 0.04, 0.07);
        break;
      case 'fire':
        this.tone(350, 900, 0.16, 0.06);
        this.tone(200, 55, 0.16, 0.06);
        break;
      case 'bounce':
        this.tone(900, 550, 0.1, 0.045);
        break;
      case 'land':
        this.tone(340, 120, 0.12, 0.065);
        break;
      case 'pop':
        for (let i = 0; i < Math.min(6, n + 2); i++) {
          const base = 330 * 2 ** ((n * 2 + i * 2) / 12);
          this.tone(base, base * 1.8, 0.16, 0.053, i * 0.037);
        }
        break;
      case 'fall':
        [1320, 1100, 880, 660].forEach((f, i) => this.tone(f, f / 2, 0.23, 0.043, 0.13 + i * 0.06));
        break;
      case 'bomb':
        this.tone(175, 28, 0.55, 0.14, 0, 'triangle');
        this.tone(110, 35, 0.35, 0.12);
        break;
      case 'freeze':
        this.tone(940, 1670, 0.47, 0.08);
        break;
      case 'rainbow':
      case 'blast':
      case 'lightning':
      case 'sniper':
        this.tone(1460, 120, 0.36, 0.05, 0, 'triangle');
        break;
      case 'drop':
        this.tone(280, 120, 0.36, 0.05, 0.1, 'triangle');
        break;
      case 'won':
      case 'timeout':
        [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, f * 1.01, 0.36, 0.07, i * 0.09, 'triangle'));
        break;
      case 'lost':
        [440, 330, 277, 220].forEach((f, i) => this.tone(f, f * 0.83, 0.5, 0.062, i * 0.12, 'triangle'));
        break;
    }
  }
}
