// Every sound is synthesised in the browser: soft plucked notes for pickups,
// a low chime for the gate, a breathy pad underneath. No audio files, so the
// game stays a handful of static files that play offline.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let padNodes = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startPad();
    return true;
  }

  function startPad() {
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    const notes = [110, 164.81, 220, 261.63];
    const oscillators = notes.map((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = i * 3 - 4;
      osc.connect(filter);
      osc.start();
      return osc;
    });
    filter.connect(gain);
    gain.connect(master);
    lfo.start();
    padNodes = { oscillators, lfo, gain };
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.05);
  }

  function arpeggio(notes, step, type, volume) {
    notes.forEach((freq, i) => {
      window.setTimeout(() => tone(freq, 0.55, type, volume), i * step * 1000);
    });
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
    step() {
      tone(180 + Math.random() * 40, 0.07, 'sine', 0.05, 120);
    },
    gem() {
      tone(1318.5, 0.22, 'sine', 0.16);
      window.setTimeout(() => tone(1760, 0.3, 'sine', 0.12), 55);
    },
    shard(count) {
      const base = [659.25, 783.99, 987.77][Math.min(count, 2)];
      arpeggio([base, base * 1.5], 0.09, 'triangle', 0.2);
    },
    gateOpen() {
      arpeggio([392, 523.25, 659.25, 783.99], 0.13, 'triangle', 0.22);
    },
    hurt() {
      tone(220, 0.4, 'sawtooth', 0.14, 82);
    },
    wispNear() {
      tone(1567.98, 0.35, 'sine', 0.045, 1174.66);
    },
    depthClear() {
      arpeggio([523.25, 659.25, 783.99, 1046.5], 0.14, 'triangle', 0.22);
    },
    victory() {
      arpeggio([523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98], 0.16, 'triangle', 0.24);
    },
    gameOver() {
      arpeggio([392, 329.63, 261.63, 196], 0.22, 'triangle', 0.2);
    },
    get padStarted() {
      return padNodes !== null;
    },
  };
}
