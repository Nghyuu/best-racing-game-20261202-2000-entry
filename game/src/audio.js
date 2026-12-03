// Neon Coast Rush — engine hum and race sounds, all synthesised with WebAudio.
// No audio files: every sound is an oscillator shaped in code.

export class SoundEngine {
  constructor() {
    this.context = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.boostGain = null;
    this.muted = false;
  }

  /** Creates the audio graph on the first user gesture (browsers demand one). */
  ensure() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.context = new AudioContext();

    // A low sawtooth hum whose pitch follows the speed, plus a soft sub tone.
    this.engineOsc = this.context.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    const lowpass = this.context.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 480;
    this.engineGain = this.context.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(lowpass);
    lowpass.connect(this.engineGain);
    this.engineGain.connect(this.context.destination);
    this.engineOsc.start();

    // A rising airy tone layered on top while boosting.
    const boostOsc = this.context.createOscillator();
    boostOsc.type = 'sine';
    boostOsc.frequency.value = 880;
    this.boostGain = this.context.createGain();
    this.boostGain.gain.value = 0;
    boostOsc.connect(this.boostGain);
    this.boostGain.connect(this.context.destination);
    boostOsc.start();
  }

  /** Called every frame: pitch and loudness follow speed, boost adds its tone. */
  update(speedFraction, boosting) {
    if (!this.context || !this.engineOsc || !this.engineGain) return;
    const target = this.muted ? 0 : 0.02 + speedFraction * 0.075;
    this.engineOsc.frequency.setTargetAtTime(52 + speedFraction * 150, this.context.currentTime, 0.08);
    this.engineGain.gain.setTargetAtTime(target, this.context.currentTime, 0.1);
    if (this.boostGain) {
      this.boostGain.gain.setTargetAtTime(boosting && !this.muted ? 0.05 : 0, this.context.currentTime, 0.08);
    }
  }

  /** A short countdown beep; the GO beep is higher and longer. */
  beep(go) {
    if (!this.context || this.muted) return;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = 'square';
    osc.frequency.value = go ? 880 : 440;
    gain.gain.setValueAtTime(0.12, this.context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.context.currentTime + (go ? 0.5 : 0.22));
    osc.connect(gain);
    gain.connect(this.context.destination);
    osc.start();
    osc.stop(this.context.currentTime + (go ? 0.5 : 0.22));
  }

  /** A dull thud when the car clips traffic. */
  thud() {
    if (!this.context || this.muted) return;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, this.context.currentTime);
    osc.frequency.exponentialRampToValueAtTime(45, this.context.currentTime + 0.18);
    gain.gain.setValueAtTime(0.22, this.context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.context.currentTime + 0.2);
    osc.connect(gain);
    gain.connect(this.context.destination);
    osc.start();
    osc.stop(this.context.currentTime + 0.2);
  }
}
