// Ember Ridge GP — sound, synthesised in code with WebAudio.
// One job: engine hum, skid noise and countdown beeps. No audio files.
// Everything is guarded: if audio is unavailable the game plays on
// silently and nothing throws.

export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let skidSource = null;
  let skidGain = null;
  let muted = false;
  let unlocked = false;

  function ensureContext() {
    if (context) return context;
    try {
      const AudioContext =
        window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      // Engine: a low sawtooth whose pitch follows speed.
      engineOsc = context.createOscillator();
      engineOsc.type = "sawtooth";
      engineOsc.frequency.value = 55;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      const engineFilter = context.createBiquadFilter();
      engineFilter.type = "lowpass";
      engineFilter.frequency.value = 420;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(context.destination);
      engineOsc.start();
      // Skid: looped white noise through a bandpass.
      const noiseLength = context.sampleRate;
      const noiseBuffer = context.createBuffer(1, noiseLength, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < noiseLength; i++) data[i] = Math.random() * 2 - 1;
      skidSource = context.createBufferSource();
      skidSource.buffer = noiseBuffer;
      skidSource.loop = true;
      const skidFilter = context.createBiquadFilter();
      skidFilter.type = "bandpass";
      skidFilter.frequency.value = 900;
      skidGain = context.createGain();
      skidGain.gain.value = 0;
      skidSource.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(context.destination);
      skidSource.start();
    } catch (error) {
      context = null;
    }
    return context;
  }

  // Browsers need a user gesture before sound starts; call this from
  // the first key press or click.
  function unlock() {
    const ctx = ensureContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    unlocked = true;
  }

  function beep(frequency, duration, when = 0) {
    const ctx = ensureContext();
    if (!ctx || muted) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.22, ctx.currentTime + when);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + when);
      osc.stop(ctx.currentTime + when + duration + 0.02);
    } catch (error) {
      // Silence is always a safe fallback.
    }
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (skidGain) skidGain.gain.value = 0;
      return muted;
    },
    // Countdown: three low beeps, then a high GO beep.
    countdownBeep(step) {
      if (step < 3) beep(440, 0.16);
      else beep(880, 0.4);
    },
    // Call every frame while racing.
    update(speedKmh, drifting, scraping) {
      if (!unlocked || muted || !context) return;
      try {
        const rpm = 55 + (speedKmh / 230) * 165;
        engineOsc.frequency.setTargetAtTime(rpm, context.currentTime, 0.05);
        const targetEngine = speedKmh > 4 ? 0.045 + (speedKmh / 230) * 0.05 : 0;
        engineGain.gain.setTargetAtTime(targetEngine, context.currentTime, 0.08);
        const targetSkid = drifting || scraping ? 0.06 : 0;
        skidGain.gain.setTargetAtTime(targetSkid, context.currentTime, 0.05);
      } catch (error) {
        // Keep the race running even if the audio graph breaks.
      }
    },
    stopEngine() {
      if (engineGain) engineGain.gain.value = 0;
      if (skidGain) skidGain.gain.value = 0;
    },
  };
}
