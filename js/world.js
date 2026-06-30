/* =====================================================================
 * world.js — overworld / town / dungeon exploration scene
 * ===================================================================== */
(function () {
  'use strict';
  const FF = (window.FF = window.FF || {});
  const G = FF.gfx;
  const T = FF.VIEW.TILE;

  const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const MOVE_DUR = 0.14;

  const World = (FF.world = {
    map: null,
    moving: false,
    offX: 0, offY: 0, // pixel offset during a step (toward 0)
    t: 0,
    stepDir: 'down',
    bob: 0,
    nameTimer: 0,
  });

  World.enter = function () { this.load(); };
  World.resume = function () {
    // returning from battle / menu — refresh map + music
    this.load(true);
  };

  World.load = function (isResume) {
    const g = FF.game;
    this.map = FF.MAPS[g.map];
    this.moving = false;
    this.offX = 0; this.offY = 0; this.t = 0;
    this.stepDir = g.dir || 'down';
    if (!isResume) this.nameTimer = 1.6;
    if (FF.audio) FF.audio.playMusic(this.map.music || 'overworld');
  };

  /* ---------------- helpers ---------------- */
  function tileAt(map, x, y) {
    if (x < 0 || y < 0 || x >= map.W || y >= map.H) return null;
    const ch = map.tiles[y][x];
    return FF.TILES[ch] || null;
  }
  function solidAt(map, x, y) {
    const t = tileAt(map, x, y);
    if (!t) return true;
    if (t.solid) return true;
    if (npcAt(map, x, y)) return true;
    return false;
  }
  function npcAt(map, x, y) {
    if (!map.npcs) return null;
    for (const n of map.npcs) {
      if (n.hideIfFlag && FF.game.flags[n.hideIfFlag]) continue;
      if (n.x === x && n.y === y) return n;
    }
    return null;
  }
  function warpAt(map, x, y) {
    if (!map.warps) return null;
    for (const w of map.warps) if (w.x === x && w.y === y) return w;
    return null;
  }

  /* ---------------- update ---------------- */
  World.update = function (dt) {
    const g = FF.game;
    g.playtime += dt;
    if (this.nameTimer > 0) this.nameTimer -= dt;

    if (this.moving) {
      this.t += dt / MOVE_DUR;
      this.bob += dt * 14;
      if (this.t >= 1) {
        this.t = 1;
        this.moving = false;
        this.offX = 0; this.offY = 0;
        this.onArrive();
      } else {
        const d = DIRV[this.stepDir];
        this.offX = -d[0] * (1 - this.t) * T;
        this.offY = -d[1] * (1 - this.t) * T;
      }
      return;
    }

    // accept new movement
    const dir = FF.input.heldDir();
    if (dir) {
      this.stepDir = dir;
      g.dir = dir;
      const d = DIRV[dir];
      const nx = g.x + d[0], ny = g.y + d[1];
      if (!solidAt(this.map, nx, ny)) {
        g.x = nx; g.y = ny;
        this.moving = true;
        this.t = 0;
        const dd = DIRV[dir];
        this.offX = -dd[0] * T;
        this.offY = -dd[1] * T;
      }
    }
  };

  World.onArrive = function () {
    const g = FF.game;
    const map = this.map;
    // warp?
    const w = warpAt(map, g.x, g.y);
    if (w) {
      if (FF.audio) FF.audio.sfx('confirm');
      g.map = w.to;
      g.x = w.tx; g.y = w.ty; g.dir = w.dir || 'down';
      this.load();
      return;
    }
    // encounter?
    const t = tileAt(map, g.x, g.y);
    if (map.encounter && t && t.enc > 0) {
      g.stepsToEnc -= t.enc;
      if (g.stepsToEnc <= 0) {
        const [lo, hi] = map.encounter.rate;
        g.stepsToEnc = FF.randInt(lo, hi);
        this.triggerEncounter();
      }
    }
  };

  World.triggerEncounter = function () {
    const map = this.map;
    const groups = FF.FORMATIONS[map.encounter.groups];
    const group = FF.pick(groups);
    if (FF.audio) FF.audio.sfx('encounter');
    FF.scenes.push(FF.battle, { group, music: map.id === 'shrine' ? 'battle' : 'battle' });
  };

  World.startBoss = function () {
    const g = FF.game;
    FF.scenes.push(FF.dialog, {
      lines: FF.STORY.bossIntro,
      onClose() {
        FF.scenes.push(FF.battle, {
          group: ['chaos'], boss: true, music: 'boss',
          onWin() {
            g.flags.bossDefeated = true;
            FF.save();
            FF.scenes.replace(FF.victory);
          },
        });
      },
    });
  };

  /* ---------------- interaction ---------------- */
  World.onAction = function (action) {
    if (this.moving) return;
    if (action === 'confirm') this.interact();
    else if (action === 'cancel') FF.scenes.push(FF.menu);
  };

  World.interact = function () {
    const g = FF.game;
    const d = DIRV[g.dir];
    const fx = g.x + d[0], fy = g.y + d[1];
    const npc = npcAt(this.map, fx, fy);
    if (!npc) return;
    const talk = npc.talk;
    if (!talk) return;
    if (FF.audio) FF.audio.sfx('confirm');
    if (talk.type === 'dialog') {
      FF.scenes.push(FF.dialog, { lines: talk.lines, speaker: npc.name });
    } else if (talk.type === 'inn') {
      FF.scenes.push(FF.inn, { cost: talk.cost });
    } else if (talk.type === 'shop') {
      FF.scenes.push(FF.shop, { shop: talk.shop });
    } else if (talk.type === 'king') {
      const first = !g.flags.metKing;
      g.flags.metKing = true;
      FF.scenes.push(FF.dialog, {
        lines: first ? FF.STORY.king : FF.STORY.kingAgain,
        speaker: 'KING',
      });
    } else if (talk.type === 'boss') {
      if (g.flags.bossDefeated) {
        FF.scenes.push(FF.dialog, { lines: ['The shrine is quiet now. The CRYSTAL shines softly.'] });
      } else {
        this.startBoss();
      }
    }
  };

  /* ---------------- render ---------------- */
  World.render = function (ctx) {
    const g = FF.game;
    const map = this.map;
    const mapPixW = map.W * T, mapPixH = map.H * T;
    const px = g.x * T + this.offX;
    const py = g.y * T + this.offY;

    let camX, camY;
    if (mapPixW <= FF.VIEW.W) camX = Math.round((mapPixW - FF.VIEW.W) / 2);
    else camX = Math.round(FF.clamp(px + T / 2 - FF.VIEW.W / 2, 0, mapPixW - FF.VIEW.W));
    if (mapPixH <= FF.VIEW.H) camY = Math.round((mapPixH - FF.VIEW.H) / 2);
    else camY = Math.round(FF.clamp(py + T / 2 - FF.VIEW.H / 2, 0, mapPixH - FF.VIEW.H));

    // background
    G.clear(map.dark ? '#0a0612' : '#1a2a4a');

    // tiles
    const x0 = Math.max(0, Math.floor(camX / T));
    const y0 = Math.max(0, Math.floor(camY / T));
    const x1 = Math.min(map.W - 1, Math.floor((camX + FF.VIEW.W) / T));
    const y1 = Math.min(map.H - 1, Math.floor((camY + FF.VIEW.H) / T));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const tinfo = FF.TILES[map.tiles[y][x]];
        if (!tinfo) continue;
        G.sprite('tile.' + tinfo.key, x * T - camX, y * T - camY);
      }
    }

    // NPCs
    if (map.npcs) {
      for (const n of map.npcs) {
        if (n.hideIfFlag && g.flags[n.hideIfFlag]) continue;
        const sx = n.x * T - camX, sy = n.y * T - camY;
        if (sx < -48 || sx > FF.VIEW.W || sy < -48 || sy > FF.VIEW.H) continue;
        if (n.big) {
          const s = G.getSprite(n.sprite);
          G.sprite(n.sprite, sx + T / 2 - s.width / 2, sy + T - s.height + 2);
        } else {
          G.sprite(n.sprite, sx, sy - 2);
        }
      }
    }

    // player (leader sprite)
    const leader = FF.game.party[0];
    const heroKey = FF.CLASSES[leader.cls].sprite;
    const bob = this.moving && Math.floor(this.bob) % 2 === 0 ? -1 : 0;
    G.sprite(heroKey, Math.round(px - camX), Math.round(py - camY) - 2 + bob, {
      flipX: g.dir === 'left',
    });

    // darkness for dungeon
    if (map.dark) this.renderDark(ctx, px - camX + T / 2, py - camY + T / 2);

    // location banner
    if (this.nameTimer > 0) {
      const a = Math.min(1, this.nameTimer);
      ctx.globalAlpha = a;
      G.box(FF.VIEW.W / 2 - 70, 8, 140, 18);
      G.text(map.name, FF.VIEW.W / 2, 13, { align: 'center', size: 8, color: FF.COL.cream });
      ctx.globalAlpha = 1;
    }
  };

  World.renderDark = function (ctx, cx, cy) {
    const r = 64;
    const grd = ctx.createRadialGradient(cx, cy, 12, cx, cy, r);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(0.7, 'rgba(0,0,0,0.25)');
    grd.addColorStop(1, 'rgba(2,1,8,0.92)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, FF.VIEW.W, FF.VIEW.H);
  };
})();
