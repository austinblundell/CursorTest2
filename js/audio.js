/* =====================================================================
 * audio.js — WebAudio chiptune music + sound effects (no asset files)
 * ===================================================================== */
(function () {
  'use strict';
  const FF = (window.FF = window.FF || {});

  const NOTES = (function () {
    const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const map = {};
    for (let oct = 1; oct <= 6; oct++) {
      for (let i = 0; i < 12; i++) {
        const freq = 440 * Math.pow(2, (oct * 12 + i - 57) / 12);
        map[names[i] + oct] = freq;
      }
    }
    map['R'] = 0; // rest
    return map;
  })();

  const Audio = (FF.audio = {
    ctx: null,
    master: null,
    musicGain: null,
    muted: false,
    _musicTimer: null,
    _musicVoices: [],
    _current: null,
  });

  Audio.unlock = function () {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.32;
      this.musicGain.connect(this.master);
    } catch (e) {
      this.ctx = null;
    }
  };

  Audio.toggleMute = function () {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  };

  function blip(type, freq, t, dur, vol, dest) {
    const ctx = Audio.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest || Audio.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
    return { osc, g };
  }

  /* ---------------- Sound effects ---------------- */
  const SFX = {
    cursor() { const t = Audio.ctx.currentTime; blip('square', 740, t, 0.06, 0.18); },
    confirm() { const t = Audio.ctx.currentTime; blip('square', 660, t, 0.06, 0.2); blip('square', 990, t + 0.06, 0.08, 0.2); },
    cancel() { const t = Audio.ctx.currentTime; blip('square', 300, t, 0.09, 0.2); },
    hit() {
      const t = Audio.ctx.currentTime;
      blip('square', 180, t, 0.09, 0.25);
      // noise burst
      noise(t, 0.08, 0.18);
    },
    crit() {
      const t = Audio.ctx.currentTime;
      blip('sawtooth', 140, t, 0.16, 0.3);
      noise(t, 0.14, 0.25);
    },
    magic() {
      const t = Audio.ctx.currentTime;
      for (let i = 0; i < 6; i++) blip('triangle', 500 + i * 120, t + i * 0.03, 0.12, 0.16);
    },
    heal() {
      const t = Audio.ctx.currentTime;
      [523, 659, 784, 1047].forEach((f, i) => blip('triangle', f, t + i * 0.06, 0.14, 0.18));
    },
    item() { const t = Audio.ctx.currentTime; blip('square', 880, t, 0.05, 0.2); blip('square', 1175, t + 0.05, 0.1, 0.2); },
    error() { const t = Audio.ctx.currentTime; blip('square', 160, t, 0.18, 0.22); },
    levelup() {
      const t = Audio.ctx.currentTime;
      [523, 659, 784, 1047, 1319].forEach((f, i) => blip('square', f, t + i * 0.08, 0.18, 0.2));
    },
    flee() { const t = Audio.ctx.currentTime; [880, 740, 620, 500].forEach((f, i) => blip('square', f, t + i * 0.05, 0.08, 0.18)); },
    encounter() {
      const t = Audio.ctx.currentTime;
      for (let i = 0; i < 8; i++) blip('square', i % 2 ? 700 : 480, t + i * 0.05, 0.05, 0.22);
    },
    dead() { const t = Audio.ctx.currentTime; [400, 360, 300, 240].forEach((f, i) => blip('sawtooth', f, t + i * 0.1, 0.18, 0.2)); },
  };

  function noise(t, dur, vol) {
    const ctx = Audio.ctx;
    const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(g);
    g.connect(Audio.master);
    src.start(t);
  }

  Audio.sfx = function (name) {
    if (!this.ctx || this.muted) return;
    try { if (SFX[name]) SFX[name](); } catch (e) {}
  };

  /* ---------------- Music (looping melody + bass) ---------------- */
  const M = (s) => s.trim().split(/\s+/);

  const SONGS = {
    overworld: {
      tempo: 150,
      wave: 'triangle',
      lead: M(`E4 G4 A4 B4 A4 G4 E4 D4 E4 G4 A4 C5 B4 A4 G4 R
               E4 G4 A4 B4 D5 C5 B4 A4 G4 E4 D4 E4 G4 R R R`),
      bass: M(`E2 R E3 R A2 R A3 R E2 R E3 R G2 R G3 R
               E2 R E3 R F2 R F3 R G2 R G3 R E2 R B2 R`),
    },
    town: {
      tempo: 120,
      wave: 'triangle',
      lead: M(`C5 R E5 R G5 R E5 R F5 R A5 R G5 R E5 R
               D5 R F5 R A5 R F5 R E5 R G5 R C5 R R R`),
      bass: M(`C3 R G3 R C3 R G3 R F3 R C4 R F3 R C4 R
               G3 R D4 R G3 R D4 R C3 R G3 R C3 R R R`),
    },
    battle: {
      tempo: 200,
      wave: 'square',
      lead: M(`A4 A4 C5 A4 E5 A4 D5 C5 B4 G4 B4 D5 C5 A4 R A4
               A4 A4 C5 A4 E5 A4 G5 F5 E5 C5 E5 G5 A5 R R R`),
      bass: M(`A2 A2 A2 A2 A2 A2 A2 A2 G2 G2 G2 G2 F2 F2 E2 E2
               A2 A2 A2 A2 C3 C3 C3 C3 E3 E3 E3 E3 A2 A2 R R`),
    },
    boss: {
      tempo: 220,
      wave: 'sawtooth',
      lead: M(`D4 D4 F4 D4 A4 G4 F4 E4 D4 D4 F4 A4 A#4 A4 G4 F4
               D5 C5 A#4 A4 G4 F4 E4 D4 C4 D4 F4 E4 D4 R R R`),
      bass: M(`D2 D2 D2 D2 D2 D2 D2 D2 A#1 A#1 A#1 A#1 A1 A1 A1 A1
               D2 D2 D2 D2 F2 F2 F2 F2 A2 A2 A2 A2 D2 D2 R R`),
    },
    victory: {
      tempo: 150,
      wave: 'square',
      lead: M(`C5 C5 C5 C5 G#4 A#4 C5 R A#4 C5 R R R R R R`),
      bass: M(`C3 C3 C3 C3 G#2 A#2 C3 R A#2 C3 R R R R R R`),
      loop: false,
    },
  };

  Audio.playMusic = function (name) {
    if (!this.ctx) { this._current = name; return; }
    if (this._current === name && this._musicTimer) return;
    this.stopMusic();
    this._current = name;
    const song = SONGS[name];
    if (!song) return;
    const beat = 60 / song.tempo / 2; // sixteenth-ish step
    const ctx = this.ctx;
    let step = 0;
    const len = Math.max(song.lead.length, song.bass.length);
    const schedule = () => {
      const start = ctx.currentTime + 0.05;
      for (let i = 0; i < len; i++) {
        const t = start + i * beat;
        const ln = song.lead[i % song.lead.length];
        const bn = song.bass[i % song.bass.length];
        if (ln && ln !== 'R' && NOTES[ln]) blip(song.wave, NOTES[ln], t, beat * 0.9, 0.22, this.musicGain);
        if (bn && bn !== 'R' && NOTES[bn]) blip('triangle', NOTES[bn], t, beat * 0.9, 0.28, this.musicGain);
      }
      if (song.loop === false) {
        this._musicTimer = null;
        return;
      }
      this._musicTimer = setTimeout(schedule, len * beat * 1000 - 40);
    };
    schedule();
  };

  Audio.stopMusic = function () {
    if (this._musicTimer) {
      clearTimeout(this._musicTimer);
      this._musicTimer = null;
    }
  };

  // resume any requested music once unlocked
  const origUnlock = Audio.unlock.bind(Audio);
  Audio.unlock = function () {
    origUnlock();
    if (this._current && !this._musicTimer && this.ctx) {
      const name = this._current;
      this._current = null;
      this.playMusic(name);
    }
  };

  window.addEventListener('keydown', () => Audio.unlock(), { once: true });
  window.addEventListener('pointerdown', () => Audio.unlock(), { once: true });
})();
