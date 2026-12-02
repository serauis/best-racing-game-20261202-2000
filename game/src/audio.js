// audio.js — all sound is synthesised live with WebAudio (no audio files):
// a two-oscillator engine whose pitch follows speed, filtered noise for
// drifting and scrapes, countdown beeps and a finish jingle. The context is
// only created after the first user interaction, as browsers require.

export class GameAudio {
  constructor() {
    this.context = null;
    this.muted = false;
    this.engineNodes = null;
    this.noiseGain = null;
  }

  ensureStarted() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    this.context = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(ctx.destination);

    // Engine: sawtooth + square sub-oscillator through a low-pass filter.
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.value = 70;
    const sub = ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.value = 35;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.55;
    saw.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(this.master);
    saw.start();
    sub.start();
    this.engineNodes = { saw, sub, filter, engineGain };

    // Looping filtered noise for drift / scrape / wind.
    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 1100;
    noiseFilter.Q.value = 0.7;
    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.value = 0;
    noise.connect(noiseFilter);
    noiseFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.master);
    noise.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  // Called every frame while racing. speedFraction 0..1, throttleHeld bool.
  updateEngine(speedFraction, throttleHeld, drifting, boosting) {
    if (!this.context || !this.engineNodes) return;
    const now = this.context.currentTime;
    const rpm = 62 + speedFraction * 235 + (throttleHeld ? 16 : 0) + (boosting ? 26 : 0);
    this.engineNodes.saw.frequency.setTargetAtTime(rpm, now, 0.05);
    this.engineNodes.sub.frequency.setTargetAtTime(rpm / 2, now, 0.05);
    this.engineNodes.filter.frequency.setTargetAtTime(520 + speedFraction * 1900, now, 0.08);
    this.engineNodes.engineGain.gain.setTargetAtTime(0.075, now, 0.09);
    const noiseLevel = drifting ? 0.16 : boosting ? 0.07 : speedFraction * 0.028;
    this.noiseGain.gain.setTargetAtTime(noiseLevel, now, 0.07);
  }

  silenceEngine() {
    if (!this.context || !this.engineNodes) return;
    const now = this.context.currentTime;
    this.engineNodes.engineGain.gain.setTargetAtTime(0, now, 0.12);
    this.noiseGain.gain.setTargetAtTime(0, now, 0.12);
  }

  beep(final) {
    if (!this.context) return;
    const ctx = this.context;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = final ? 880 : 440;
    gain.gain.setValueAtTime(0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (final ? 0.55 : 0.24));
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start();
    oscillator.stop(ctx.currentTime + (final ? 0.6 : 0.3));
  }

  scrape() {
    if (!this.context) return;
    const ctx = this.context;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2400;
    const source = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    source.buffer = buffer;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
  }

  lapChime(finalLap) {
    this.tone(finalLap ? 784 : 659, 0, 0.16);
    this.tone(finalLap ? 1047 : 880, 0.13, 0.24);
  }

  finishJingle() {
    [523, 659, 784, 1047, 784, 1047].forEach((frequency, index) => {
      this.tone(frequency, index * 0.15, 0.34);
    });
  }

  tone(frequency, delay, duration) {
    if (!this.context) return;
    const ctx = this.context;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = frequency;
    const start = ctx.currentTime + delay;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.2, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  }
}
