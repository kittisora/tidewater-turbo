// Every sound is synthesised with Web Audio, nothing is loaded: a two-oscillator engine whose pitch
// follows the gearbox, tyre squeal and wind from filtered noise, start-light beeps, knocks and
// scrapes, a lap chime, a finish fanfare and a little looping menu tune.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let engine = null;
  let squeal = null;
  let wind = null;
  let music = null;
  let noiseBuffer = null;

  function ensure() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let seed = 7;
    for (let i = 0; i < data.length; i += 1) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 2147483647) * 2 - 1;
    }
    return true;
  }

  function noiseSource() {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    return src;
  }

  function startLoops() {
    if (engine) return;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const a = ctx.createOscillator();
    a.type = 'sawtooth';
    const b = ctx.createOscillator();
    b.type = 'square';
    const bGain = ctx.createGain();
    bGain.gain.value = 0.35;
    a.connect(filter);
    b.connect(bGain).connect(filter);
    filter.connect(gain).connect(master);
    a.start();
    b.start();
    engine = { a, b, filter, gain };

    const sq = noiseSource();
    const sqFilter = ctx.createBiquadFilter();
    sqFilter.type = 'bandpass';
    sqFilter.frequency.value = 1400;
    sqFilter.Q.value = 3;
    const sqGain = ctx.createGain();
    sqGain.gain.value = 0;
    sq.connect(sqFilter).connect(sqGain).connect(master);
    sq.start();
    squeal = { gain: sqGain, filter: sqFilter };

    const wn = noiseSource();
    const wFilter = ctx.createBiquadFilter();
    wFilter.type = 'lowpass';
    wFilter.frequency.value = 500;
    const wGain = ctx.createGain();
    wGain.gain.value = 0;
    wn.connect(wFilter).connect(wGain).connect(master);
    wn.start();
    wind = { gain: wGain, filter: wFilter };
  }

  function blip(freq, length, type = 'square', volume = 0.25, when = 0, slide = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + length);
    const g = ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  function burst(length, freq, type, volume) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const src = noiseSource();
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(f).connect(g).connect(master);
    src.start(t);
    src.stop(t + length + 0.02);
  }

  const MELODY = [0, 4, 7, 11, 12, 11, 7, 4, 2, 5, 9, 12, 14, 12, 9, 5];
  const BASS = [0, 0, -5, -3];
  function startMusic() {
    if (!ctx || music) return;
    let step = 0;
    const timer = setInterval(() => {
      if (muted) return;
      const root = 196 * 2 ** (BASS[Math.floor(step / 16) % 4] / 12);
      blip(root * 2 ** (MELODY[step % 16] / 12), 0.16, 'triangle', 0.06);
      if (step % 4 === 0) blip(root / 2, 0.35, 'sine', 0.12);
      step += 1;
    }, 150);
    music = { timer };
  }

  return {
    /** Call from a user gesture: browsers only allow sound after one. */
    unlock() {
      if (!ensure()) return;
      if (ctx.state === 'suspended') ctx.resume();
      startLoops();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
    get muted() {
      return muted;
    },
    /** Per frame: the player's car drives the engine, squeal and wind (null silences them). */
    updateCar(car, active) {
      if (!ctx || !engine) return;
      const t = ctx.currentTime;
      if (!car || !active) {
        engine.gain.gain.setTargetAtTime(0, t, 0.1);
        squeal.gain.gain.setTargetAtTime(0, t, 0.05);
        wind.gain.gain.setTargetAtTime(0, t, 0.1);
        return;
      }
      const freq = 48 + car.rpm * 150 + car.gear * 6;
      engine.a.frequency.setTargetAtTime(freq, t, 0.03);
      engine.b.frequency.setTargetAtTime(freq * 0.5, t, 0.03);
      engine.filter.frequency.setTargetAtTime(500 + car.rpm * 2200 * (0.4 + car.throttle * 0.6), t, 0.05);
      engine.gain.gain.setTargetAtTime(0.1 + car.throttle * 0.08, t, 0.05);
      squeal.gain.gain.setTargetAtTime(car.offroad ? 0 : car.skidding * 0.22, t, 0.04);
      const speed = Math.hypot(car.vx, car.vz);
      wind.gain.gain.setTargetAtTime(Math.min(0.18, speed / 400) + (car.offroad ? Math.min(0.2, speed / 150) : 0), t, 0.1);
      wind.filter.frequency.setTargetAtTime(car.offroad ? 260 : 400 + speed * 10, t, 0.1);
    },
    light() { blip(440, 0.25, 'square', 0.18); },
    go() { blip(880, 0.6, 'square', 0.22); },
    bump(power) { burst(0.25, 180, 'lowpass', Math.min(0.6, power / 20)); },
    scrape() { burst(0.12, 2400, 'highpass', 0.08); },
    lap() { blip(660, 0.15, 'triangle', 0.2); blip(990, 0.3, 'triangle', 0.2, 0.12); },
    finalLap() { [523, 659, 784].forEach((f, k) => blip(f, 0.2, 'triangle', 0.2, k * 0.1)); },
    finish(place) {
      const notes = place === 1 ? [523, 659, 784, 1047, 784, 1047] : [523, 587, 659, 523];
      notes.forEach((f, k) => blip(f, 0.25, 'square', 0.16, k * 0.13));
    },
    boost() { blip(220, 0.5, 'sawtooth', 0.16, 0, 400); },
    click() { blip(720, 0.06, 'square', 0.12); },
    startMusic,
    stopMusic() {
      if (music) clearInterval(music.timer);
      music = null;
    },
  };
}
