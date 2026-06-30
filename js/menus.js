/* =====================================================================
 * menus.js — title, dialog, pause menu, shop, inn, game over, victory
 * ===================================================================== */
(function () {
  'use strict';
  const FF = (window.FF = window.FF || {});
  const G = FF.gfx;
  const C = FF.COL;

  function move(cur, len, a) {
    if (len <= 0) return 0;
    if (a === 'up' || a === 'left') return (cur - 1 + len) % len;
    if (a === 'down' || a === 'right') return (cur + 1) % len;
    return cur;
  }
  const cur = () => FF.audio && FF.audio.sfx('cursor');
  const ok = () => FF.audio && FF.audio.sfx('confirm');
  const no = () => FF.audio && FF.audio.sfx('cancel');
  const err = () => FF.audio && FF.audio.sfx('error');

  /* =====================================================================
   * TITLE
   * ===================================================================== */
  FF.title = {
    stars: [],
    enter() {
      this.cursor = 0;
      this.t = 0;
      this.options = ['NEW GAME'];
      if (FF.hasSave()) this.options.push('CONTINUE');
      if (!this.stars.length) {
        for (let i = 0; i < 60; i++) {
          this.stars.push({ x: Math.random() * FF.VIEW.W, y: Math.random() * FF.VIEW.H, s: Math.random() * 2 + 0.5, tw: Math.random() * 6 });
        }
      }
      if (FF.audio) FF.audio.playMusic('town');
    },
    update(dt) { this.t += dt; },
    onAction(a) {
      if (a === 'up' || a === 'down') { this.cursor = move(this.cursor, this.options.length, a); cur(); }
      else if (a === 'confirm') {
        ok();
        const choice = this.options[this.cursor];
        if (choice === 'NEW GAME') {
          FF.newGame();
          FF.scenes.replace(FF.world);
          FF.scenes.push(FF.dialog, { lines: FF.STORY.intro, title: 'PROLOGUE' });
        } else {
          if (FF.load()) FF.scenes.replace(FF.world);
        }
      }
    },
    render(ctx) {
      const W = FF.VIEW.W, H = FF.VIEW.H;
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#05030f'); g.addColorStop(0.6, '#0a0a28'); g.addColorStop(1, '#161640');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (const s of this.stars) {
        const a = 0.4 + 0.6 * Math.abs(Math.sin(this.t * 2 + s.tw));
        ctx.globalAlpha = a; ctx.fillStyle = '#cfe0ff';
        ctx.fillRect(s.x | 0, s.y | 0, s.s, s.s);
      }
      ctx.globalAlpha = 1;
      G.sprite('misc.crystal', W / 2 - 16, 34 + Math.sin(this.t * 2) * 3, { w: 32, h: 32 });
      G.text('FINAL FANTASY', W / 2, 86, { align: 'center', size: 16, color: C.cream, shadowColor: '#3a2a00' });
      G.text('CRYSTAL OF LIGHT', W / 2, 108, { align: 'center', size: 8, color: C.cyan });
      // menu
      this.options.forEach((o, i) => {
        const y = 150 + i * 18;
        if (i === this.cursor) G.cursor(W / 2 - 52, y + 1, C.white);
        G.text(o, W / 2 - 42, y, { size: 8, color: i === this.cursor ? C.white : C.gray });
      });
      G.text('A FINAL FANTASY TRIBUTE', W / 2, H - 22, { align: 'center', size: 8, color: '#5a5a8a' });
      if (Math.floor(this.t * 1.5) % 2 === 0)
        G.text('PRESS Z / ENTER', W / 2, H - 38, { align: 'center', size: 8, color: '#8a8ad0' });
    },
  };

  /* =====================================================================
   * DIALOG (typewriter overlay)
   * ===================================================================== */
  FF.dialog = {
    enter(p) {
      this.lines = p.lines || [''];
      this.speaker = p.speaker || p.title || null;
      this.onClose = p.onClose || null;
      this.li = 0;
      this.setLine();
    },
    setLine() {
      this.wrapped = G.wrap(this.lines[this.li] || '', FF.VIEW.W - 36, 8);
      this.total = this.wrapped.join('').length;
      this.shown = 0;
    },
    update(dt) { if (this.shown < this.total) this.shown += dt * 60; },
    onAction(a) {
      if (a !== 'confirm' && a !== 'cancel') return;
      if (this.shown < this.total) { this.shown = this.total; ok(); return; }
      ok();
      this.li++;
      if (this.li >= this.lines.length) {
        FF.scenes.pop();
        if (this.onClose) this.onClose();
      } else this.setLine();
    },
    render(ctx) {
      const W = FF.VIEW.W;
      const bh = 56, by = FF.VIEW.H - bh - 6;
      G.box(6, by, W - 12, bh);
      if (this.speaker) {
        G.box(10, by - 12, G.measure(this.speaker, 8) + 12, 14);
        G.text(this.speaker, 16, by - 8, { size: 8, color: C.cyan });
      }
      let remaining = Math.floor(this.shown);
      this.wrapped.forEach((ln, i) => {
        const vis = ln.slice(0, Math.max(0, remaining));
        remaining -= ln.length;
        G.text(vis, 16, by + 8 + i * 12, { size: 8, color: C.cream });
      });
      if (this.shown >= this.total && Math.floor(performance.now() / 400) % 2 === 0)
        G.text('\u25BC', W - 22, by + bh - 14, { size: 8, color: C.white });
    },
  };

  /* =====================================================================
   * PAUSE MENU
   * ===================================================================== */
  FF.menu = {
    enter() { this.mode = 'main'; this.cursor = 0; this.sub = 0; this.selChar = 0; this.slot = 0; this.msg = ''; },
    main: ['ITEM', 'MAGIC', 'EQUIP', 'STATUS', 'SAVE'],

    onAction(a) {
      const m = this.mode;
      if (m === 'main') return this.mainInput(a);
      if (m === 'item') return this.itemInput(a);
      if (m === 'item-target') return this.targetInput(a, 'item');
      if (m === 'magic-char') return this.magicCharInput(a);
      if (m === 'magic-list') return this.magicListInput(a);
      if (m === 'magic-target') return this.targetInput(a, 'magic');
      if (m === 'status-char') return this.statusCharInput(a);
      if (m === 'status') return this.statusInput(a);
      if (m === 'equip-char') return this.equipCharInput(a);
      if (m === 'equip-slot') return this.equipSlotInput(a);
      if (m === 'equip-list') return this.equipListInput(a);
    },

    mainInput(a) {
      if (a === 'cancel') { no(); FF.scenes.pop(); return; }
      if (a === 'up' || a === 'down') { this.cursor = move(this.cursor, this.main.length, a); cur(); return; }
      if (a !== 'confirm') return;
      ok();
      const c = this.main[this.cursor];
      if (c === 'ITEM') { this.mode = 'item'; this.sub = 0; }
      else if (c === 'MAGIC') { this.mode = 'magic-char'; this.selChar = 0; }
      else if (c === 'EQUIP') { this.mode = 'equip-char'; this.selChar = 0; }
      else if (c === 'STATUS') { this.mode = 'status-char'; this.selChar = 0; }
      else if (c === 'SAVE') { const okv = FF.save(); FF.scenes.push(FF.dialog, { lines: [okv ? 'Game saved!' : 'Could not save.'] }); }
    },

    /* --- items --- */
    itemList() { return FF.inv.itemList().filter((it) => it.data.field); },
    itemInput(a) {
      const list = this.itemList();
      if (a === 'cancel') { no(); this.mode = 'main'; return; }
      if (a === 'up' || a === 'down') { this.sub = move(this.sub, Math.max(1, list.length), a); cur(); return; }
      if (a !== 'confirm') return;
      if (!list.length) { err(); return; }
      ok();
      this.pendItem = list[this.sub].id;
      this.mode = 'item-target'; this.selChar = 0;
    },

    /* --- magic --- */
    fieldCasters() { return FF.game.party.filter((c) => FF.spellsKnown(c).some((s) => s.field)); },
    magicCharInput(a) {
      const casters = this.fieldCasters();
      if (a === 'cancel') { no(); this.mode = 'main'; return; }
      if (!casters.length) { this.mode = 'main'; return; }
      if (a === 'up' || a === 'down') { this.selChar = move(this.selChar, casters.length, a); cur(); return; }
      if (a === 'confirm') { ok(); this.caster = casters[this.selChar]; this.mode = 'magic-list'; this.sub = 0; }
    },
    fieldSpells() { return FF.spellsKnown(this.caster).filter((s) => s.field); },
    magicListInput(a) {
      const spells = this.fieldSpells();
      if (a === 'cancel') { no(); this.mode = 'magic-char'; return; }
      if (a === 'up' || a === 'down') { this.sub = move(this.sub, Math.max(1, spells.length), a); cur(); return; }
      if (a !== 'confirm') return;
      const sp = spells[this.sub];
      if (!sp) return;
      if (this.caster.mp < sp.cost) { err(); return; }
      ok();
      this.pendSpell = sp.id; this.mode = 'magic-target'; this.selChar = 0;
    },

    /* --- shared target selector (party) --- */
    targetInput(a, kind) {
      const party = FF.game.party;
      if (a === 'cancel') { no(); this.mode = kind === 'item' ? 'item' : 'magic-list'; return; }
      if (a === 'up' || a === 'down') { this.selChar = move(this.selChar, party.length, a); cur(); return; }
      if (a !== 'confirm') return;
      const target = party[this.selChar];
      if (kind === 'item') this.useItem(target);
      else this.castField(target);
    },
    useItem(target) {
      const it = FF.ITEMS[this.pendItem];
      if (FF.inv.count(it.id) <= 0) { err(); return; }
      let result = '';
      if (it.use === 'heal') {
        if (!FF.isAlive(target)) { err(); return; }
        const got = FF.healChar(target, it.amount); result = target.name + ' +' + got + ' HP';
      } else if (it.use === 'mp') {
        const got = FF.restoreMp(target, it.amount); result = target.name + ' +' + got + ' MP';
      } else if (it.use === 'revive') {
        if (!FF.reviveChar(target, it.amount)) { err(); return; }
        result = target.name + ' revived!';
      }
      FF.inv.removeItem(it.id, 1);
      if (FF.audio) FF.audio.sfx(it.use === 'mp' ? 'item' : 'heal');
      this.msg = result;
      if (!this.itemList().length) this.mode = 'item';
    },
    castField(target) {
      const sp = FF.SPELLS[this.pendSpell];
      if (this.caster.mp < sp.cost) { err(); return; }
      if (sp.kind === 'heal' && !FF.isAlive(target)) { err(); return; }
      this.caster.mp -= sp.cost;
      const amt = Math.floor(sp.power + FF.magOf(this.caster) * sp.scale);
      const got = FF.healChar(target, amt);
      if (FF.audio) FF.audio.sfx('heal');
      this.msg = this.caster.name + ' casts ' + sp.name + '. ' + target.name + ' +' + got + ' HP';
    },

    /* --- status --- */
    statusCharInput(a) {
      const party = FF.game.party;
      if (a === 'cancel') { no(); this.mode = 'main'; return; }
      if (a === 'up' || a === 'down') { this.selChar = move(this.selChar, party.length, a); cur(); return; }
      if (a === 'confirm') { ok(); this.mode = 'status'; }
    },
    statusInput(a) { if (a === 'cancel' || a === 'confirm') { no(); this.mode = 'status-char'; } },

    /* --- equip --- */
    equipCharInput(a) {
      const party = FF.game.party;
      if (a === 'cancel') { no(); this.mode = 'main'; return; }
      if (a === 'up' || a === 'down') { this.selChar = move(this.selChar, party.length, a); cur(); return; }
      if (a === 'confirm') { ok(); this.mode = 'equip-slot'; this.slot = 0; }
    },
    equipSlotInput(a) {
      if (a === 'cancel') { no(); this.mode = 'equip-char'; return; }
      if (a === 'up' || a === 'down') { this.slot = move(this.slot, 2, a); cur(); return; }
      if (a === 'confirm') { ok(); this.mode = 'equip-list'; this.sub = 0; }
    },
    equipOptions() {
      const slot = this.slot === 0 ? 'weapon' : 'armor';
      const char = FF.game.party[this.selChar];
      return FF.inv.gearList().filter((g) => g.data.slot === slot && FF.canEquip(char, g.data));
    },
    equipListInput(a) {
      const list = this.equipOptions();
      if (a === 'cancel') { no(); this.mode = 'equip-slot'; return; }
      if (a === 'up' || a === 'down') { this.sub = move(this.sub, Math.max(1, list.length), a); cur(); return; }
      if (a !== 'confirm') return;
      if (!list.length) { err(); return; }
      const g = list[this.sub];
      FF.equip(FF.game.party[this.selChar], g.id);
      ok();
      if (this.sub >= this.equipOptions().length) this.sub = Math.max(0, this.equipOptions().length - 1);
    },

    /* --- render --- */
    render(ctx) {
      const W = FF.VIEW.W, H = FF.VIEW.H;
      ctx.fillStyle = 'rgba(2,2,12,0.72)'; ctx.fillRect(0, 0, W, H);

      // left command box
      G.box(6, 6, 78, 92);
      this.main.forEach((m, i) => {
        const y = 14 + i * 15;
        if (this.mode === 'main' && i === this.cursor) G.cursor(10, y + 1, C.white);
        G.text(m, 20, y, { size: 8, color: this.mode === 'main' && i === this.cursor ? C.white : C.gray });
      });
      // gil + location
      G.box(6, 104, 78, 40);
      G.text('GIL', 12, 110, { size: 8, color: C.gray });
      G.text('' + FF.game.gil, 78, 122, { align: 'right', size: 8, color: C.yellow });

      // party strip (right/main area)
      G.box(90, 6, W - 96, 138);
      FF.game.party.forEach((c, i) => {
        const y = 14 + i * 32;
        G.sprite(FF.CLASSES[c.cls].sprite, 98, y);
        const nameCol = !FF.isAlive(c) ? C.hpcrit : C.white;
        G.text(c.name, 120, y, { size: 8, color: nameCol });
        G.text(FF.CLASSES[c.cls].job + ' Lv' + c.level, 120, y + 10, { size: 8, color: C.gray });
        const hpCol = !FF.isAlive(c) ? C.hpcrit : c.hp <= c.maxhp * 0.25 ? C.hpcrit : C.hpgood;
        G.text('HP ' + c.hp + '/' + c.maxhp, 200, y, { size: 8, color: hpCol });
        if (c.maxmp > 0) G.text('MP ' + c.mp + '/' + c.maxmp, 200, y + 10, { size: 8, color: C.mp });
        // selection highlight in char-select modes
        if (this.charSelectActive() && i === this.selChar) G.cursor(112, y + 4, C.yellow);
      });

      // bottom message / hint
      G.box(6, 150, W - 12, H - 156);
      if (this.msg) G.text(this.msg, 14, 158, { size: 8, color: C.cream });
      else G.text(this.hint(), 14, 158, { size: 8, color: C.gray });

      // overlays per mode
      if (this.mode === 'item') this.renderItem();
      else if (this.mode === 'magic-list') this.renderMagic();
      else if (this.mode === 'status') this.renderStatus();
      else if (this.mode === 'equip-slot' || this.mode === 'equip-list') this.renderEquip();
    },

    charSelectActive() {
      return ['item-target', 'magic-char', 'magic-target', 'status-char', 'equip-char'].includes(this.mode);
    },
    hint() {
      switch (this.mode) {
        case 'main': return 'X to close';
        case 'item-target': return 'Use item on whom?';
        case 'magic-char': return 'Who casts?';
        case 'magic-target': return 'Heal whom?';
        case 'status-char': return 'View whose status?';
        case 'equip-char': return 'Equip whom?';
        default: return 'Z select  X back';
      }
    },

    renderItem() {
      const list = this.itemList();
      const x = 70, y = 30, w = 180, h = 120;
      G.box(x, y, w, h);
      G.text('ITEMS', x + 8, y + 4, { size: 8, color: C.cyan });
      if (!list.length) G.text('- empty -', x + 16, y + 20, { size: 8, color: C.gray });
      list.forEach((it, i) => {
        const yy = y + 18 + i * 12;
        if (i === this.sub) G.cursor(x + 6, yy + 1, C.white);
        G.text(it.data.name, x + 16, yy, { size: 8 });
        G.text('x' + it.n, x + w - 10, yy, { align: 'right', size: 8, color: C.cream });
      });
      const sel = list[this.sub];
      if (sel) G.text(sel.data.desc || '', x + 8, y + h - 14, { size: 8, color: C.gray });
    },

    renderMagic() {
      const spells = this.fieldSpells();
      const x = 70, y = 30, w = 180, h = 110;
      G.box(x, y, w, h);
      G.text(this.caster.name + '  MP ' + this.caster.mp + '/' + this.caster.maxmp, x + 8, y + 4, { size: 8, color: C.mp });
      spells.forEach((s, i) => {
        const yy = y + 20 + i * 13;
        if (i === this.sub) G.cursor(x + 6, yy + 1, C.white);
        const col = this.caster.mp >= s.cost ? C.white : C.gray;
        G.text(s.name, x + 16, yy, { size: 8, color: col });
        G.text(s.cost + ' MP', x + w - 10, yy, { align: 'right', size: 8, color: C.mp });
      });
    },

    renderStatus() {
      const c = FF.game.party[this.selChar];
      const x = 30, y = 16, w = W2(), h = 200;
      G.box(x, y, w, h);
      G.sprite(FF.CLASSES[c.cls].sprite, x + 12, y + 12, { w: 32, h: 32 });
      G.text(c.name, x + 54, y + 12, { size: 8, color: C.white });
      G.text(FF.CLASSES[c.cls].job, x + 54, y + 24, { size: 8, color: C.cyan });
      G.text('Lv ' + c.level, x + 54, y + 36, { size: 8, color: C.cream });
      const rows = [
        ['EXP', c.exp + '/' + FF.expNext(c.level)],
        ['HP', c.hp + ' / ' + c.maxhp],
        ['MP', c.mp + ' / ' + c.maxmp],
        ['ATTACK', FF.atkOf(c)],
        ['DEFENSE', FF.defOf(c)],
        ['MAGIC', FF.magOf(c)],
        ['SPEED', FF.spdOf(c)],
      ];
      rows.forEach((r, i) => {
        const yy = y + 56 + i * 14;
        G.text(r[0], x + 14, yy, { size: 8, color: C.gray });
        G.text('' + r[1], x + 120, yy, { size: 8, color: C.white });
      });
      const w2 = FF.weaponOf(c), a2 = FF.armorOf(c);
      G.text('WEAPON', x + 14, y + 158, { size: 8, color: C.gray });
      G.text(w2 ? w2.name : '-', x + 120, y + 158, { size: 8, color: C.cream });
      G.text('ARMOR', x + 14, y + 172, { size: 8, color: C.gray });
      G.text(a2 ? a2.name : '-', x + 120, y + 172, { size: 8, color: C.cream });
      const sp = FF.spellsKnown(c).map((s) => s.name).join(' ');
      if (sp) G.text(sp, x + 14, y + 186, { size: 8, color: C.cyan });
    },

    renderEquip() {
      const c = FF.game.party[this.selChar];
      const x = 40, y = 16, w = 240, h = 160;
      G.box(x, y, w, h);
      G.text(c.name + '  ' + FF.CLASSES[c.cls].job, x + 8, y + 6, { size: 8, color: C.cyan });
      const w2 = FF.weaponOf(c), a2 = FF.armorOf(c);
      const slots = [['WEAPON', w2 ? w2.name : '-'], ['ARMOR', a2 ? a2.name : '-']];
      slots.forEach((s, i) => {
        const yy = y + 24 + i * 14;
        if (this.mode === 'equip-slot' && i === this.slot) G.cursor(x + 6, yy + 1, C.white);
        G.text(s[0], x + 16, yy, { size: 8, color: C.gray });
        G.text(s[1], x + 90, yy, { size: 8, color: C.cream });
      });
      G.text('ATK ' + FF.atkOf(c) + '  DEF ' + FF.defOf(c) + '  MAG ' + FF.magOf(c), x + 16, y + 56, { size: 8, color: C.white });
      if (this.mode === 'equip-list') {
        const list = this.equipOptions();
        G.text((this.slot === 0 ? 'WEAPONS' : 'ARMOR') + ' IN BAG', x + 16, y + 74, { size: 8, color: C.cyan });
        if (!list.length) G.text('- none -', x + 24, y + 88, { size: 8, color: C.gray });
        list.forEach((g, i) => {
          const yy = y + 88 + i * 12;
          if (i === this.sub) G.cursor(x + 14, yy + 1, C.white);
          G.text(g.data.name, x + 24, yy, { size: 8 });
          const stat = g.data.slot === 'weapon' ? 'ATK+' + g.data.atk : 'DEF+' + g.data.def;
          G.text(stat, x + w - 12, yy, { align: 'right', size: 8, color: C.cream });
        });
      }
    },
  };
  function W2() { return 200; }

  /* =====================================================================
   * SHOP
   * ===================================================================== */
  FF.shop = {
    enter(p) {
      this.shop = FF.SHOPS[p.shop];
      this.mode = 'main'; this.cursor = 0; this.sub = 0; this.msg = 'Welcome! What do you need?';
    },
    stockEntries() {
      return this.shop.stock.map((id) => {
        const data = FF.ITEMS[id] || FF.GEAR[id];
        return { id, data, price: data.price, kind: FF.ITEMS[id] ? 'item' : 'gear' };
      });
    },
    sellEntries() {
      const items = FF.inv.itemList().map((it) => ({ id: it.id, data: it.data, n: it.n, kind: 'item' }));
      const gear = FF.inv.gearList().map((g) => ({ id: g.id, data: g.data, n: g.n, kind: 'gear' }));
      return items.concat(gear);
    },
    onAction(a) {
      if (this.mode === 'main') {
        if (a === 'cancel') { no(); FF.scenes.pop(); return; }
        if (a === 'up' || a === 'down' || a === 'left' || a === 'right') { this.cursor = move(this.cursor, 3, a); cur(); return; }
        if (a === 'confirm') {
          ok();
          if (this.cursor === 0) { this.mode = 'buy'; this.sub = 0; }
          else if (this.cursor === 1) { this.mode = 'sell'; this.sub = 0; }
          else FF.scenes.pop();
        }
      } else if (this.mode === 'buy') {
        const list = this.stockEntries();
        if (a === 'cancel') { no(); this.mode = 'main'; return; }
        if (a === 'up' || a === 'down') { this.sub = move(this.sub, list.length, a); cur(); return; }
        if (a === 'confirm') {
          const e = list[this.sub];
          if (FF.game.gil < e.price) { err(); this.msg = "You can't afford that."; return; }
          FF.game.gil -= e.price;
          if (e.kind === 'item') FF.inv.addItem(e.id, 1); else FF.inv.addGear(e.id, 1);
          if (FF.audio) FF.audio.sfx('item');
          this.msg = 'Bought ' + e.data.name + '!';
        }
      } else if (this.mode === 'sell') {
        const list = this.sellEntries();
        if (a === 'cancel') { no(); this.mode = 'main'; return; }
        if (a === 'up' || a === 'down') { this.sub = move(this.sub, Math.max(1, list.length), a); cur(); return; }
        if (a === 'confirm') {
          if (!list.length) { err(); return; }
          const e = list[this.sub];
          const price = Math.floor((e.data.price || 0) / 2);
          if (e.kind === 'item') FF.inv.removeItem(e.id, 1); else FF.inv.removeGear(e.id, 1);
          FF.game.gil += price;
          if (FF.audio) FF.audio.sfx('item');
          this.msg = 'Sold ' + e.data.name + ' for ' + price + ' GIL.';
          if (this.sub >= this.sellEntries().length) this.sub = Math.max(0, this.sellEntries().length - 1);
        }
      }
    },
    render(ctx) {
      const W = FF.VIEW.W, H = FF.VIEW.H;
      // world is beneath; dim it
      ctx.fillStyle = 'rgba(2,2,12,0.72)'; ctx.fillRect(0, 0, W, H);
      G.box(6, 6, W - 12, 20);
      G.text(this.shop.name, W / 2, 11, { align: 'center', size: 8, color: C.cyan });
      G.box(6, 30, W - 12, 18);
      G.text('GIL ' + FF.game.gil, W - 14, 35, { align: 'right', size: 8, color: C.yellow });
      G.text(this.msg, 14, 35, { size: 8, color: C.cream });

      if (this.mode === 'main') {
        const opts = ['BUY', 'SELL', 'LEAVE'];
        opts.forEach((o, i) => {
          const y = 70 + i * 20;
          if (i === this.cursor) G.cursor(W / 2 - 40, y + 1, C.white);
          G.text(o, W / 2 - 28, y, { size: 8, color: i === this.cursor ? C.white : C.gray });
        });
      } else {
        const list = this.mode === 'buy' ? this.stockEntries() : this.sellEntries();
        G.box(6, 54, W - 12, H - 60);
        if (!list.length) G.text('- nothing -', 20, 70, { size: 8, color: C.gray });
        // simple scroll window
        const perPage = 11;
        const start = Math.max(0, Math.min(this.sub - 5, list.length - perPage));
        const s = Math.max(0, start);
        for (let i = s; i < Math.min(list.length, s + perPage); i++) {
          const e = list[i];
          const yy = 62 + (i - s) * 14;
          if (i === this.sub) G.cursor(12, yy + 1, C.white);
          G.text(e.data.name, 22, yy, { size: 8 });
          const price = this.mode === 'buy' ? e.price : Math.floor((e.data.price || 0) / 2);
          G.text(price + 'G', W - 60, yy, { align: 'right', size: 8, color: C.yellow });
          if (this.mode === 'sell') G.text('x' + e.n, W - 14, yy, { align: 'right', size: 8, color: C.cream });
          else if (e.kind === 'item') G.text('x' + FF.inv.count(e.id), W - 14, yy, { align: 'right', size: 8, color: C.cream });
        }
        const sel = list[this.sub];
        if (sel) {
          const d = sel.data;
          let info = d.desc || '';
          if (d.slot === 'weapon') info = 'Weapon  ATK +' + d.atk + (d.mag ? '  MAG +' + d.mag : '');
          else if (d.slot === 'armor') info = 'Armor  DEF +' + d.def;
          G.text(info, 14, H - 17, { size: 8, color: C.cyan });
        }
      }
    },
  };

  /* =====================================================================
   * INN
   * ===================================================================== */
  FF.inn = {
    enter(p) { this.cost = p.cost || 30; this.cursor = 1; this.phase = 'ask'; this.t = 0; },
    onAction(a) {
      if (this.phase !== 'ask') return;
      if (a === 'cancel') { no(); FF.scenes.pop(); return; }
      if (a === 'left' || a === 'right' || a === 'up' || a === 'down') { this.cursor = this.cursor ? 0 : 1; cur(); return; }
      if (a === 'confirm') {
        if (this.cursor === 0) {
          if (FF.game.gil < this.cost) { err(); FF.scenes.pop(); return; }
          ok();
          FF.game.gil -= this.cost;
          FF.game.party.forEach((c) => FF.fullHeal(c));
          this.phase = 'rest'; this.t = 0;
          if (FF.audio) FF.audio.sfx('heal');
        } else { no(); FF.scenes.pop(); }
      }
    },
    update(dt) {
      if (this.phase === 'rest') {
        this.t += dt;
        if (this.t > 1.8) { FF.scenes.pop(); }
      }
    },
    render(ctx) {
      const W = FF.VIEW.W, H = FF.VIEW.H;
      ctx.fillStyle = 'rgba(2,2,12,0.7)'; ctx.fillRect(0, 0, W, H);
      if (this.phase === 'ask') {
        G.box(W / 2 - 90, 70, 180, 70);
        G.text('Rest at the inn?', W / 2, 80, { align: 'center', size: 8, color: C.cream });
        G.text(this.cost + ' GIL', W / 2, 96, { align: 'center', size: 8, color: C.yellow });
        ['YES', 'NO'].forEach((o, i) => {
          const x = W / 2 - 40 + i * 60;
          if (i === this.cursor) G.cursor(x - 12, 117, C.white);
          G.text(o, x, 114, { size: 8, color: i === this.cursor ? C.white : C.gray });
        });
      } else {
        const fade = Math.sin(Math.min(Math.PI, this.t / 1.8 * Math.PI));
        ctx.fillStyle = 'rgba(0,0,10,' + fade.toFixed(2) + ')'; ctx.fillRect(0, 0, W, H);
        G.box(W / 2 - 80, 100, 160, 30);
        G.text('HP / MP restored!', W / 2, 110, { align: 'center', size: 8, color: C.hpgood });
      }
    },
  };

  /* =====================================================================
   * GAME OVER
   * ===================================================================== */
  FF.gameover = {
    enter() {
      this.cursor = 0; this.t = 0;
      this.options = FF.hasSave() ? ['CONTINUE', 'TITLE'] : ['TITLE'];
      if (FF.audio) FF.audio.stopMusic();
    },
    update(dt) { this.t += dt; },
    onAction(a) {
      if (this.t < 1) return;
      if (a === 'up' || a === 'down') { this.cursor = move(this.cursor, this.options.length, a); cur(); }
      else if (a === 'confirm') {
        ok();
        const c = this.options[this.cursor];
        if (c === 'CONTINUE') { if (FF.load()) FF.scenes.replace(FF.world); }
        else FF.scenes.replace(FF.title);
      }
    },
    render(ctx) {
      const W = FF.VIEW.W, H = FF.VIEW.H;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = Math.min(1, this.t);
      G.text('GAME OVER', W / 2, 70, { align: 'center', size: 16, color: C.hpcrit });
      ctx.globalAlpha = 1;
      if (this.t > 1) {
        this.options.forEach((o, i) => {
          const y = 130 + i * 18;
          if (i === this.cursor) G.cursor(W / 2 - 40, y + 1, C.white);
          G.text(o, W / 2 - 28, y, { size: 8, color: i === this.cursor ? C.white : C.gray });
        });
      }
    },
  };

  /* =====================================================================
   * VICTORY / ENDING
   * ===================================================================== */
  FF.victory = {
    enter() {
      this.t = 0; this.li = 0; this.lines = FF.STORY.victory;
      this.shown = 0; this.phase = 'story';
      if (FF.audio) FF.audio.playMusic('victory');
    },
    update(dt) {
      this.t += dt;
      if (this.phase === 'story') {
        const full = (this.lines[this.li] || '').length;
        if (this.shown < full) this.shown += dt * 40;
      }
    },
    onAction(a) {
      if (a !== 'confirm') return;
      if (this.phase === 'end') { ok(); FF.scenes.replace(FF.title); return; }
      const full = (this.lines[this.li] || '').length;
      if (this.shown < full) { this.shown = full; return; }
      ok();
      this.li++;
      this.shown = 0;
      if (this.li >= this.lines.length) this.phase = 'end';
    },
    render(ctx) {
      const W = FF.VIEW.W, H = FF.VIEW.H;
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#fdf6d8'); g.addColorStop(1, '#bcdcff');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      G.sprite('misc.crystal', W / 2 - 16, 28, { w: 32, h: 32 });
      if (this.phase === 'story') {
        G.box(20, 110, W - 40, 70);
        const txt = (this.lines[this.li] || '').slice(0, Math.floor(this.shown));
        const wrapped = G.wrap(txt, W - 60, 8);
        wrapped.forEach((ln, i) => G.text(ln, 32, 122 + i * 12, { size: 8, color: '#203050' }));
      } else {
        G.text('THE END', W / 2, 110, { align: 'center', size: 16, color: '#b06a10' });
        G.text('Thank you for playing!', W / 2, 140, { align: 'center', size: 8, color: '#305080' });
        if (Math.floor(this.t * 1.5) % 2 === 0)
          G.text('PRESS Z', W / 2, 170, { align: 'center', size: 8, color: '#406090' });
      }
    },
  };
})();
