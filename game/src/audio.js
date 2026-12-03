// Dune Rush Rally — synthesised sound.
// No audio files: a WebAudio oscillator hums like an engine, its pitch
// following the car's speed, with a thud on landing and a short jingle
// when the race ends. The context is created on the first key or click,
// since browsers block sound before the player interacts.

export function makeAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let enabled = true;

  function ensure() {
    if (ctx || !enabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
    } catch (err) {
      enabled = false;
    }
  }

  function unlock() {
    ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
  window.addEventListener('keydown', unlock);
  window.addEventListener('pointerdown', unlock);

  return {
    // Call every frame while racing: pitch and volume follow the car.
    engine(speedKmh, throttle, boosting, racing) {
      if (!ctx || !engineGain) return;
      const now = ctx.currentTime;
      const target = racing ? 0.045 + throttle * 0.05 + (boosting ? 0.03 : 0) : 0;
      engineGain.gain.setTargetAtTime(target, now, 0.08);
      const freq = 52 + speedKmh * 1.15 + (boosting ? 40 : 0);
      engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
      engineFilter.frequency.setTargetAtTime(380 + speedKmh * 6, now, 0.1);
    },
    // A short low thud when the car lands from a jump.
    thud(hard) {
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hard ? 110 : 80, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(hard ? 0.22 : 0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    },
    // A bright little jingle when the race finishes.
    jingle() {
      if (!ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const t = ctx.currentTime + i * 0.13;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.55);
      });
    },
    silence() {
      if (ctx && engineGain) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    },
  };
}
