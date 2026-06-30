/* =====================================================================
 * Final Fantasy: Crystal of Light
 * engine.js — core namespace, RNG, input, graphics + scene manager
 * ===================================================================== */
(function () {
  'use strict';

  const FF = (window.FF = window.FF || {});

  /* ---------------- Constants ---------------- */
  FF.VIEW = { W: 320, H: 240, TILE: 16 };

  /* ---------------- Palette ---------------- */
  FF.COL = {
    black: '#0b0b13',
    white: '#ffffff',
    cream: '#f4f4dc',
    gray: '#9a9a9a',
    dgray: '#454552',
    shadow: '#000000',
    winFill1: '#101a4a',
    winFill2: '#04031a',
    winBorder: '#ffffff',
    blue: '#3a5bd0',
    cyan: '#6fd0e0',
    green: '#56c25a',
    dgreen: '#2f7a39',
    red: '#e23b3b',
    pink: '#f08fb0',
    yellow: '#f4d24a',
    orange: '#e8862e',
    purple: '#8a52c0',
    brown: '#7a4a28',
    hpgood: '#7dd66b',
    hplow: '#f4d24a',
    hpcrit: '#e23b3b',
    mp: '#6fa8e0',
  };

  /* ---------------- Math / RNG ---------------- */
  FF.clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  FF.lerp = (a, b, t) => a + (b - a) * t;
  FF.randInt = (lo, hi) => Math.floor(Math.random() * (hi - lo + 1)) + lo;
  FF.chance = (p) => Math.random() < p;
  FF.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  FF.shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  /* =====================================================================
   * Input
   * ===================================================================== */
  const Input = (FF.input = {
    held: new Set(),
    _touchDir: null,
    _listeners: [],
  });

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Enter: 'confirm', Space: 'confirm', KeyZ: 'confirm', KeyJ: 'confirm',
    Escape: 'cancel', KeyX: 'cancel', KeyK: 'cancel', Backspace: 'cancel',
  };

  const DIRS = { up: 'up', down: 'down', left: 'left', right: 'right' };

  Input.onAction = function (fn) { this._listeners.push(fn); };
  Input.dispatch = function (action) {
    for (const fn of this._listeners) fn(action);
  };

  Input.heldDir = function () {
    if (this._touchDir) return this._touchDir;
    // priority: vertical over horizontal feels natural for grid RPG
    if (this.held.has('up')) return 'up';
    if (this.held.has('down')) return 'down';
    if (this.held.has('left')) return 'left';
    if (this.held.has('right')) return 'right';
    return null;
  };

  function bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const action = KEYMAP[e.code];
      if (!action) return;
      e.preventDefault();
      if (DIRS[action]) Input.held.add(action);
      if (!e.repeat) Input.dispatch(action);
    });
    window.addEventListener('keyup', (e) => {
      const action = KEYMAP[e.code];
      if (!action) return;
      if (DIRS[action]) Input.held.delete(action);
    });
    window.addEventListener('blur', () => Input.held.clear());
  }

  function bindTouch() {
    document.querySelectorAll('#touch-controls .btn').forEach((btn) => {
      const key = btn.getAttribute('data-key');
      const isDir = !!DIRS[key];
      const press = (e) => {
        e.preventDefault();
        FF.audio && FF.audio.unlock();
        if (isDir) {
          Input._touchDir = key;
          Input.held.add(key);
        }
        Input.dispatch(key);
      };
      const release = (e) => {
        e.preventDefault();
        if (isDir) {
          Input.held.delete(key);
          if (Input._touchDir === key) Input._touchDir = null;
        }
      };
      btn.addEventListener('touchstart', press, { passive: false });
      btn.addEventListener('touchend', release, { passive: false });
      btn.addEventListener('touchcancel', release, { passive: false });
      btn.addEventListener('mousedown', press);
      btn.addEventListener('mouseup', release);
      btn.addEventListener('mouseleave', release);
    });
    // Reveal touch controls if a touch happens anywhere
    window.addEventListener('touchstart', () => {
      document.body.classList.add('show-touch');
    }, { once: true, passive: true });
  }

  /* =====================================================================
   * Graphics
   * ===================================================================== */
  const G = (FF.gfx = {});
  let canvas, ctx, scale = 1, dpr = 1;

  G.init = function () {
    canvas = document.getElementById('screen');
    ctx = canvas.getContext('2d', { alpha: false });
    G.ctx = ctx;
    G.canvas = canvas;
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 200));
  };

  function resize() {
    dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 3));
    const availW = window.innerWidth;
    const availH = window.innerHeight;
    const s = Math.max(1, Math.floor(Math.min(availW / FF.VIEW.W, availH / FF.VIEW.H)));
    scale = s;
    canvas.width = Math.round(FF.VIEW.W * s * dpr);
    canvas.height = Math.round(FF.VIEW.H * s * dpr);
    canvas.style.width = FF.VIEW.W * s + 'px';
    canvas.style.height = FF.VIEW.H * s + 'px';
    ctx.imageSmoothingEnabled = false;
  }

  G.begin = function () {
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, FF.VIEW.W, FF.VIEW.H);
  };

  G.clear = function (color) {
    ctx.fillStyle = color || '#000';
    ctx.fillRect(0, 0, FF.VIEW.W, FF.VIEW.H);
  };

  G.rect = function (x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x | 0, y | 0, w | 0, h | 0);
  };

  G.rectO = function (x, y, w, h, color, lw) {
    ctx.fillStyle = color;
    lw = lw || 1;
    ctx.fillRect(x, y, w, lw);
    ctx.fillRect(x, y + h - lw, w, lw);
    ctx.fillRect(x, y, lw, h);
    ctx.fillRect(x + w - lw, y, lw, h);
  };

  /* Classic FF blue window */
  G.box = function (x, y, w, h, opts) {
    opts = opts || {};
    x |= 0; y |= 0; w |= 0; h |= 0;
    // outer black outline
    ctx.fillStyle = '#000';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    // gradient fill
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, opts.fill1 || FF.COL.winFill1);
    g.addColorStop(1, opts.fill2 || FF.COL.winFill2);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    // white border
    G.rectO(x, y, w, h, opts.border || FF.COL.winBorder, 1);
    if (opts.inner !== false) {
      // subtle inner shading
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + 1, y + 1, w - 2, 1);
    }
  };

  /* Text — uses Press Start 2P with black drop shadow for readability */
  G.font = function (size) {
    ctx.font = (size || 8) + "px 'Press Start 2P', monospace";
    ctx.textBaseline = 'top';
  };

  G.text = function (str, x, y, opts) {
    opts = opts || {};
    const size = opts.size || 8;
    G.font(size);
    ctx.textAlign = opts.align || 'left';
    str = String(str);
    if (opts.shadow !== false) {
      ctx.fillStyle = opts.shadowColor || '#000';
      ctx.fillText(str, x + 1, y + 1);
    }
    ctx.fillStyle = opts.color || FF.COL.white;
    ctx.fillText(str, x, y);
    ctx.textAlign = 'left';
  };

  G.measure = function (str, size) {
    G.font(size || 8);
    return ctx.measureText(String(str)).width;
  };

  G.wrap = function (str, maxW, size) {
    G.font(size || 8);
    const words = String(str).split(/\s+/);
    const lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) {
        lines.push(line);
        line = w;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  };

  /* selection cursor triangle */
  G.cursor = function (x, y, color) {
    ctx.fillStyle = color || FF.COL.white;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 5, y + 3);
    ctx.lineTo(x, y + 6);
    ctx.closePath();
    ctx.fill();
  };

  /* ---- Sprite cache ---- */
  const spriteCache = {};

  // Build an offscreen canvas from a pixel-string definition.
  // def = { w, h, rows:[...strings], pal:{char:color} }  ('.' / ' ' = transparent)
  G.makeSprite = function (key, def) {
    const c = document.createElement('canvas');
    c.width = def.w;
    c.height = def.h;
    const cx = c.getContext('2d');
    const img = cx.createImageData(def.w, def.h);
    for (let y = 0; y < def.h; y++) {
      const row = def.rows[y] || '';
      for (let x = 0; x < def.w; x++) {
        const ch = row[x] || '.';
        const col = def.pal[ch];
        if (!col || ch === '.' || ch === ' ') continue;
        const rgba = hexToRgba(col);
        const i = (y * def.w + x) * 4;
        img.data[i] = rgba[0];
        img.data[i + 1] = rgba[1];
        img.data[i + 2] = rgba[2];
        img.data[i + 3] = rgba[3];
      }
    }
    cx.putImageData(img, 0, 0);
    spriteCache[key] = c;
    return c;
  };

  G.putCanvas = function (key, c) { spriteCache[key] = c; };
  G.getSprite = function (key) { return spriteCache[key]; };

  G.sprite = function (key, x, y, opts) {
    const s = spriteCache[key];
    if (!s) return;
    opts = opts || {};
    const w = opts.w || s.width;
    const h = opts.h || s.height;
    if (opts.flipX || opts.alpha != null) {
      ctx.save();
      if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
      if (opts.flipX) {
        ctx.translate((x | 0) + w, y | 0);
        ctx.scale(-1, 1);
        ctx.drawImage(s, 0, 0, w, h);
      } else {
        ctx.drawImage(s, x | 0, y | 0, w, h);
      }
      ctx.restore();
    } else {
      ctx.drawImage(s, x | 0, y | 0, w, h);
    }
  };

  function hexToRgba(hex) {
    if (hex[0] === '#') hex = hex.slice(1);
    if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
    const n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
  }
  FF.hexToRgba = hexToRgba;

  /* =====================================================================
   * Scene manager (stack)
   * ===================================================================== */
  const Scenes = (FF.scenes = {
    stack: [],

    get current() { return this.stack[this.stack.length - 1]; },

    push(scene, params) {
      this.stack.push(scene);
      if (scene.enter) scene.enter(params || {});
      return scene;
    },
    pop(result) {
      const s = this.stack.pop();
      if (s && s.exit) s.exit();
      const cur = this.current;
      if (cur && cur.resume) cur.resume(result);
      return s;
    },
    replace(scene, params) {
      while (this.stack.length) {
        const s = this.stack.pop();
        if (s && s.exit) s.exit();
      }
      return this.push(scene, params);
    },
    // pop back to a specific scene (by reference) then optionally resume
    popTo(scene) {
      while (this.stack.length && this.current !== scene) {
        const s = this.stack.pop();
        if (s && s.exit) s.exit();
      }
    },
  });

  Input.onAction((action) => {
    const cur = Scenes.current;
    if (cur && cur.onAction) cur.onAction(action);
  });

  /* =====================================================================
   * Main loop
   * ===================================================================== */
  let lastT = 0;
  function frame(t) {
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0);
    lastT = t;
    const cur = Scenes.current;
    if (cur && cur.update) cur.update(dt);
    G.begin();
    // render every scene bottom->top so overlays stack over the world
    for (let i = 0; i < Scenes.stack.length; i++) {
      const s = Scenes.stack[i];
      if (s.render) s.render(ctx, dt);
    }
    requestAnimationFrame(frame);
  }

  FF.boot = function (rootScene, params) {
    G.init();
    bindKeyboard();
    bindTouch();
    Scenes.replace(rootScene, params);
    requestAnimationFrame(frame);
  };

  FF.ctx = () => ctx;
})();
