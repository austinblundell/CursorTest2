/* =====================================================================
 * sprites.js — procedurally drawn pixel-art tiles, heroes, enemies, boss
 * ===================================================================== */
(function () {
  'use strict';
  const FF = (window.FF = window.FF || {});
  const G = FF.gfx;

  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const cx = c.getContext('2d');
    cx.imageSmoothingEnabled = false;
    return { c, cx };
  }
  const R = (cx, x, y, w, h, col) => { cx.fillStyle = col; cx.fillRect(x, y, w, h); };

  // deterministic hash for stable texture noise
  function h2(x, y) {
    let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) >>> 0) / 4294967295;
  }

  /* ============================ TILES ============================ */
  function buildTiles() {
    const T = 16;

    function tile(key, draw) {
      const { c, cx } = mk(T, T);
      draw(cx);
      G.putCanvas('tile.' + key, c);
    }

    tile('grass', (cx) => {
      R(cx, 0, 0, T, T, '#3fae57');
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const r = h2(x, y);
        if (r > 0.82) R(cx, x, y, 1, 1, '#56c25a');
        else if (r < 0.06) R(cx, x, y, 1, 1, '#2f8a45');
      }
    });

    tile('forest', (cx) => {
      R(cx, 0, 0, T, T, '#3fae57');
      // two little trees
      const tree = (ox, oy) => {
        R(cx, ox + 3, oy + 6, 2, 3, '#6b3f1f');
        R(cx, ox + 1, oy + 1, 6, 6, '#1f7a3a');
        R(cx, ox + 2, oy, 4, 5, '#2f9c4a');
        R(cx, ox + 2, oy + 1, 2, 2, '#46b85c');
      };
      tree(0, 1); tree(8, 5);
    });

    tile('mountain', (cx) => {
      R(cx, 0, 0, T, T, '#3fae57');
      R(cx, 1, 9, 14, 7, '#7a6f63');
      // peaks
      cx.fillStyle = '#9a8e80';
      for (let i = 0; i < 7; i++) R(cx, 2 + i, 8 - 0, 0, 0, '#9a8e80');
      R(cx, 3, 5, 4, 4, '#9a8e80'); R(cx, 9, 6, 4, 4, '#8a7e70');
      R(cx, 4, 3, 2, 3, '#b8ad9e'); R(cx, 10, 4, 2, 3, '#b8ad9e');
      R(cx, 4, 3, 1, 1, '#ffffff'); R(cx, 10, 4, 1, 1, '#ffffff');
      R(cx, 1, 14, 14, 2, '#5f564c');
    });

    tile('water', (cx) => {
      R(cx, 0, 0, T, T, '#2a6cd0');
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const r = h2(x, y + 99);
        if (r > 0.88) R(cx, x, y, 2, 1, '#6fb0ee');
        else if (r < 0.1) R(cx, x, y, 1, 1, '#1f53a8');
      }
    });

    tile('deep', (cx) => {
      R(cx, 0, 0, T, T, '#1c3f93');
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        if (h2(x, y + 7) > 0.9) R(cx, x, y, 2, 1, '#3a6fd0');
      }
    });

    tile('road', (cx) => {
      R(cx, 0, 0, T, T, '#3fae57');
      R(cx, 2, 0, 12, T, '#caa46a');
      for (let y = 0; y < T; y++) for (let x = 2; x < 14; x++) {
        if (h2(x, y + 3) > 0.85) R(cx, x, y, 1, 1, '#b08c52');
      }
      R(cx, 2, 0, 1, T, '#a07c46'); R(cx, 13, 0, 1, T, '#a07c46');
    });

    tile('sand', (cx) => {
      R(cx, 0, 0, T, T, '#e2cf8e');
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        if (h2(x, y + 21) > 0.85) R(cx, x, y, 1, 1, '#cdb874');
      }
    });

    tile('bridge', (cx) => {
      R(cx, 0, 0, T, T, '#2a6cd0');
      R(cx, 0, 3, T, 10, '#9a6a36');
      for (let x = 0; x < T; x += 3) R(cx, x, 3, 1, 10, '#6f4a24');
      R(cx, 0, 3, T, 1, '#c89a5a'); R(cx, 0, 12, T, 1, '#6f4a24');
    });

    // overworld structures
    tile('town', (cx) => {
      R(cx, 0, 0, T, T, '#3fae57');
      R(cx, 2, 7, 12, 8, '#c8b48a');
      R(cx, 1, 5, 14, 3, '#b04634'); // roof
      R(cx, 1, 5, 14, 1, '#d86a52');
      R(cx, 6, 10, 4, 5, '#5a3a1c'); // door
      R(cx, 3, 9, 2, 2, '#7fd0e0'); R(cx, 11, 9, 2, 2, '#7fd0e0');
    });

    tile('castle', (cx) => {
      R(cx, 0, 0, T, T, '#3fae57');
      R(cx, 2, 4, 12, 11, '#8b8f9c');
      // battlements
      for (let x = 2; x < 14; x += 3) R(cx, x, 2, 2, 3, '#6f7382');
      R(cx, 6, 9, 4, 6, '#2a2230'); // gate
      R(cx, 4, 6, 2, 2, '#2a2230'); R(cx, 10, 6, 2, 2, '#2a2230');
      R(cx, 2, 4, 12, 1, '#b0b4c0');
    });

    // interior tiles
    tile('floor', (cx) => {
      R(cx, 0, 0, T, T, '#5a5066');
      R(cx, 0, 0, T, T, '#564c62');
      for (let y = 0; y < T; y += 8) for (let x = 0; x < T; x += 8) {
        R(cx, x, y, 7, 7, '#625870');
      }
      R(cx, 0, 0, T, 1, '#6e6480'); R(cx, 0, 8, T, 1, '#6e6480');
    });

    tile('wall', (cx) => {
      R(cx, 0, 0, T, T, '#3a3450');
      // bricks
      for (let y = 0; y < T; y += 4) {
        const off = (y / 4) % 2 ? 4 : 0;
        for (let x = -8; x < T; x += 8) {
          R(cx, x + off + 1, y + 1, 6, 2, '#4a4468');
        }
      }
      R(cx, 0, 0, T, 1, '#5a5480');
    });

    tile('door', (cx) => {
      R(cx, 0, 0, T, T, '#564c62');
      R(cx, 3, 1, 10, 14, '#7a4a24');
      R(cx, 3, 1, 10, 1, '#a06a34');
      for (let y = 2; y < 15; y += 3) R(cx, 4, y, 8, 1, '#5f3a1c');
      R(cx, 10, 8, 2, 2, '#f4d24a'); // knob
    });

    tile('stairs', (cx) => {
      R(cx, 0, 0, T, T, '#564c62');
      for (let i = 0; i < 5; i++) {
        R(cx, 2 + i, 3 + i * 2, 12 - i * 2, 2, '#9a90a8');
        R(cx, 2 + i, 3 + i * 2 + 2, 12 - i * 2, 1, '#3a3450');
      }
    });

    tile('inn', (cx) => {
      R(cx, 0, 0, T, T, '#564c62');
      R(cx, 2, 6, 12, 9, '#caa46a');
      R(cx, 1, 4, 14, 3, '#3a7ab0');
      R(cx, 6, 9, 4, 6, '#5a3a1c');
      // 'i' bed/Z symbol
      R(cx, 4, 8, 8, 1, '#ffffff');
      R(cx, 10, 8, 1, 3, '#ffffff'); R(cx, 4, 10, 7, 1, '#ffffff');
    });

    tile('shop', (cx) => {
      R(cx, 0, 0, T, T, '#564c62');
      R(cx, 2, 6, 12, 9, '#caa46a');
      R(cx, 1, 4, 14, 3, '#b04634');
      R(cx, 6, 9, 4, 6, '#5a3a1c');
      R(cx, 5, 8, 6, 2, '#f4d24a'); // gold sign
    });

    tile('pillar', (cx) => {
      R(cx, 0, 0, T, T, '#3a3450');
      R(cx, 4, 0, 8, T, '#6e6480');
      R(cx, 4, 0, 2, T, '#8a80a0');
      R(cx, 4, 1, 8, 2, '#9a90b0'); R(cx, 4, 13, 8, 2, '#2a2438');
    });

    tile('throne', (cx) => {
      R(cx, 0, 0, T, T, '#564c62');
      R(cx, 4, 1, 8, 14, '#7a3a8a');
      R(cx, 4, 1, 8, 2, '#f4d24a');
      R(cx, 5, 4, 6, 8, '#b04634');
    });

    tile('lava', (cx) => {
      R(cx, 0, 0, T, T, '#7a1e10');
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const r = h2(x, y + 55);
        if (r > 0.8) R(cx, x, y, 2, 1, '#f08020');
        else if (r > 0.6) R(cx, x, y, 1, 1, '#e8552a');
      }
    });

    tile('darkfloor', (cx) => {
      R(cx, 0, 0, T, T, '#241a30');
      for (let y = 0; y < T; y += 8) for (let x = 0; x < T; x += 8) R(cx, x, y, 7, 7, '#2e2440');
      R(cx, 0, 0, T, 1, '#3a2e50');
    });

    tile('darkwall', (cx) => {
      R(cx, 0, 0, T, T, '#15101f');
      for (let y = 0; y < T; y += 4) {
        const off = (y / 4) % 2 ? 4 : 0;
        for (let x = -8; x < T; x += 8) R(cx, x + off + 1, y + 1, 6, 2, '#241a33');
      }
    });
  }

  /* ============================ HEROES ============================ */
  // 16x16 front-facing chibi. opts: skin, body, bodyS, boot, hair, plus type.
  function heroBase(cx, o) {
    // shadow
    R(cx, 4, 15, 8, 1, 'rgba(0,0,0,0.25)');
    // boots
    R(cx, 4, 13, 3, 2, o.boot); R(cx, 9, 13, 3, 2, o.boot);
    // body
    R(cx, 4, 8, 8, 6, o.body);
    R(cx, 10, 8, 2, 6, o.bodyS);
    R(cx, 4, 8, 8, 1, o.bodyH || o.body);
    // arms
    R(cx, 3, 8, 1, 4, o.body); R(cx, 12, 8, 1, 4, o.bodyS);
    // head
    R(cx, 5, 3, 6, 5, o.skin);
    R(cx, 5, 3, 6, 1, o.skin);
    // eyes
    R(cx, 6, 5, 1, 2, '#1a1a2a'); R(cx, 9, 5, 1, 2, '#1a1a2a');
  }

  function buildHeroes() {
    const defs = {
      knight: (cx) => {
        heroBase(cx, { skin: '#e8b890', body: '#3a5bd0', bodyS: '#27409a', bodyH: '#5a7ce8', boot: '#3a3450' });
        // helmet
        R(cx, 4, 1, 8, 3, '#c8d0e0'); R(cx, 4, 4, 8, 1, '#8088a8');
        R(cx, 4, 1, 8, 1, '#e8eefc');
        R(cx, 4, 4, 1, 3, '#c8d0e0'); R(cx, 11, 4, 1, 3, '#c8d0e0');
        // gold trim + chest emblem
        R(cx, 4, 7, 8, 1, '#f4d24a');
        R(cx, 7, 9, 2, 3, '#f4d24a');
      },
      white: (cx) => {
        heroBase(cx, { skin: '#e8b890', body: '#eef0f4', bodyS: '#c4c8d0', bodyH: '#ffffff', boot: '#8a5a2a' });
        // hood
        R(cx, 4, 1, 8, 3, '#eef0f4'); R(cx, 4, 4, 8, 1, '#c4c8d0');
        // red triangle trim (classic white mage)
        R(cx, 4, 11, 2, 2, '#d83a3a'); R(cx, 7, 11, 2, 2, '#d83a3a'); R(cx, 10, 11, 2, 2, '#d83a3a');
        R(cx, 4, 4, 8, 1, '#d83a3a');
      },
      black: (cx) => {
        heroBase(cx, { skin: '#5a4a6a', body: '#2a2440', bodyS: '#1a1630', bodyH: '#3a3458', boot: '#1a1630' });
        // big pointed hat
        R(cx, 3, 4, 10, 2, '#1a1630');
        R(cx, 5, 2, 6, 2, '#1a1630'); R(cx, 6, 0, 4, 2, '#1a1630');
        R(cx, 3, 5, 10, 1, '#3a3458');
        // glowing eyes
        R(cx, 6, 5, 1, 2, '#f4d24a'); R(cx, 9, 5, 1, 2, '#f4d24a');
      },
      thief: (cx) => {
        heroBase(cx, { skin: '#e8b890', body: '#2f8a45', bodyS: '#1f6a33', bodyH: '#46b85c', boot: '#5a3a1c' });
        // bandana
        R(cx, 4, 2, 8, 2, '#d83a3a'); R(cx, 4, 4, 8, 1, '#b02828');
        R(cx, 11, 2, 2, 4, '#d83a3a'); // tail
        // belt
        R(cx, 4, 11, 8, 1, '#5a3a1c');
      },
    };
    for (const k in defs) {
      const { c, cx } = mk(16, 16);
      defs[k](cx);
      G.putCanvas('hero.' + k, c);
    }
  }

  /* ============================ NPCs ============================ */
  function buildNPCs() {
    const defs = {
      king: (cx) => {
        heroBase(cx, { skin: '#e8b890', body: '#7a3a8a', bodyS: '#5a2868', bodyH: '#9a52aa', boot: '#3a2418' });
        // beard
        R(cx, 5, 7, 6, 2, '#e8e8e8'); R(cx, 6, 6, 4, 1, '#e8e8e8');
        // crown
        R(cx, 4, 1, 8, 2, '#f4d24a');
        R(cx, 4, 0, 1, 2, '#f4d24a'); R(cx, 7, 0, 2, 1, '#f4d24a'); R(cx, 11, 0, 1, 2, '#f4d24a');
        R(cx, 6, 1, 1, 1, '#e23b3b'); R(cx, 9, 1, 1, 1, '#3a5bd0');
      },
      sage: (cx) => {
        heroBase(cx, { skin: '#e0c0a0', body: '#6a6a7a', bodyS: '#4a4a5a', bodyH: '#8a8a9a', boot: '#3a3445' });
        R(cx, 4, 1, 8, 3, '#dfe2e8'); R(cx, 4, 4, 8, 1, '#b4b8c0'); // hood
        R(cx, 4, 7, 8, 4, '#eef0f4'); R(cx, 5, 6, 6, 1, '#eef0f4'); // long beard
        R(cx, 6, 5, 1, 1, '#1a1a2a'); R(cx, 9, 5, 1, 1, '#1a1a2a');
      },
      villager: (cx) => {
        heroBase(cx, { skin: '#e8b890', body: '#b06a34', bodyS: '#8a4e22', bodyH: '#caa46a', boot: '#5a3a1c' });
        R(cx, 4, 2, 8, 2, '#7a4a28'); R(cx, 5, 1, 6, 1, '#8a5a30'); // hair
      },
      girl: (cx) => {
        heroBase(cx, { skin: '#f0c8a8', body: '#e070a0', bodyS: '#c0507f', bodyH: '#f49ac0', boot: '#9a5a2a' });
        R(cx, 4, 1, 8, 3, '#f4d24a'); R(cx, 3, 3, 2, 4, '#f4d24a'); R(cx, 11, 3, 2, 4, '#f4d24a'); // hair
        R(cx, 6, 5, 1, 2, '#1a1a2a'); R(cx, 9, 5, 1, 2, '#1a1a2a');
      },
      guard: (cx) => {
        heroBase(cx, { skin: '#e8b890', body: '#5a6068', bodyS: '#3a4048', bodyH: '#7a8088', boot: '#2a2a32' });
        R(cx, 4, 1, 8, 3, '#9aa0aa'); R(cx, 4, 4, 8, 1, '#6a7078'); // helm
        R(cx, 13, 2, 1, 12, '#9a9a9a'); R(cx, 12, 1, 2, 2, '#c0c0c0'); // spear
      },
    };
    for (const k in defs) {
      const { c, cx } = mk(16, 16);
      defs[k](cx);
      G.putCanvas('npc.' + k, c);
    }
  }

  /* ============================ ENEMIES ============================ */
  function buildEnemies() {
    // imp / goblin (humanoid)
    function imp(cx, body, bodyS) {
      R(cx, 5, 14, 3, 2, '#1a2a18'); R(cx, 9, 14, 3, 2, '#1a2a18'); // feet
      R(cx, 4, 6, 8, 8, body); R(cx, 10, 6, 2, 8, bodyS);
      R(cx, 5, 2, 6, 5, body); R(cx, 9, 2, 2, 5, bodyS); // head
      R(cx, 3, 1, 2, 2, body); R(cx, 11, 1, 2, 2, body); // ears/horns
      R(cx, 6, 4, 2, 1, '#f4d24a'); R(cx, 9, 4, 1, 1, '#f4d24a'); // eyes
      R(cx, 6, 6, 4, 1, '#7a1010'); // mouth
      R(cx, 3, 7, 1, 4, body); R(cx, 12, 7, 1, 4, bodyS); // arms
    }
    // wolf / beast (quadruped)
    function beast(cx, body, bodyS) {
      R(cx, 2, 12, 2, 3, bodyS); R(cx, 6, 12, 2, 3, bodyS);
      R(cx, 9, 12, 2, 3, bodyS); R(cx, 13, 12, 2, 3, bodyS); // legs
      R(cx, 3, 6, 11, 7, body); // body
      R(cx, 11, 3, 4, 5, body); // head
      R(cx, 14, 4, 2, 2, body); R(cx, 12, 2, 2, 2, body); // ears
      R(cx, 13, 5, 1, 1, '#f4d24a'); // eye
      R(cx, 15, 6, 1, 1, '#e8e8e8'); // fang
      R(cx, 1, 7, 3, 2, body); // tail
    }
    // bat (flying)
    function bat(cx, body, bodyS) {
      R(cx, 6, 5, 4, 5, body); // body
      R(cx, 6, 4, 1, 1, body); R(cx, 9, 4, 1, 1, body); // ears
      R(cx, 6, 6, 1, 1, '#f4d24a'); R(cx, 9, 6, 1, 1, '#f4d24a');
      // wings
      R(cx, 0, 4, 6, 2, body); R(cx, 1, 6, 4, 2, bodyS); R(cx, 0, 3, 2, 2, body);
      R(cx, 10, 4, 6, 2, body); R(cx, 11, 6, 4, 2, bodyS); R(cx, 14, 3, 2, 2, body);
    }
    // ooze / slime (blob)
    function ooze(cx, body, bodyS) {
      R(cx, 3, 8, 10, 6, body);
      R(cx, 2, 10, 12, 4, body);
      R(cx, 4, 6, 8, 3, body);
      R(cx, 3, 12, 10, 2, bodyS);
      R(cx, 5, 9, 2, 2, '#ffffff'); R(cx, 9, 9, 2, 2, '#ffffff');
      R(cx, 5, 10, 1, 1, '#1a1a2a'); R(cx, 9, 10, 1, 1, '#1a1a2a');
      R(cx, 5, 5, 1, 1, body); R(cx, 11, 7, 1, 1, body);
    }
    // skeleton (humanoid white)
    function skel(cx) {
      const b = '#e8e4d4', s = '#b0ac98';
      R(cx, 5, 13, 2, 2, b); R(cx, 9, 13, 2, 2, b); // feet
      R(cx, 6, 7, 4, 6, b); // spine
      for (let y = 8; y < 13; y += 2) { R(cx, 4, y, 8, 1, b); } // ribs
      R(cx, 5, 2, 6, 5, b); R(cx, 9, 3, 2, 4, s); // skull
      R(cx, 6, 4, 2, 2, '#1a1a2a'); R(cx, 9, 4, 1, 2, '#1a1a2a'); // sockets
      R(cx, 6, 6, 4, 1, '#1a1a2a');
      R(cx, 3, 7, 1, 4, b); R(cx, 12, 7, 1, 4, b); // arms
    }
    // ogre (big humanoid 20x20)
    function ogre(cx) {
      const b = '#7a4a28', s = '#5e3819';
      R(cx, 6, 17, 4, 3, s); R(cx, 11, 17, 4, 3, s);
      R(cx, 4, 7, 13, 11, b); R(cx, 13, 7, 4, 11, s);
      R(cx, 7, 1, 8, 6, b); R(cx, 12, 1, 3, 6, s);
      R(cx, 8, 3, 2, 2, '#f4d24a'); R(cx, 12, 3, 2, 2, '#f4d24a');
      R(cx, 8, 6, 5, 1, '#3a1810');
      R(cx, 9, 5, 1, 1, '#ffffff'); R(cx, 11, 5, 1, 1, '#ffffff'); // tusks
      R(cx, 2, 8, 3, 7, b); R(cx, 16, 8, 3, 7, s); // arms
      R(cx, 1, 12, 4, 4, '#9a9a9a'); // club
    }

    const list = [
      ['imp', 16, 16, (cx) => imp(cx, '#56a050', '#3a7a36')],
      ['goblin', 16, 16, (cx) => imp(cx, '#9a7a40', '#7a5e2a')],
      ['wolf', 16, 16, (cx) => beast(cx, '#8a8e98', '#5e626c')],
      ['hound', 16, 16, (cx) => beast(cx, '#6a4a30', '#4a3220')],
      ['bat', 16, 12, (cx) => bat(cx, '#8a52c0', '#5e3488')],
      ['ooze', 16, 14, (cx) => ooze(cx, '#3a8ad0', '#2a6aa8')],
      ['poison', 16, 14, (cx) => ooze(cx, '#7a52c0', '#5a3a98')],
      ['skeleton', 16, 16, skel],
      ['ogre', 20, 20, ogre],
    ];
    for (const [k, w, h, draw] of list) {
      const { c, cx } = mk(w, h);
      draw(cx);
      G.putCanvas('enemy.' + k, c);
    }
  }

  /* ============================ BOSS ============================ */
  function buildBoss() {
    const { c, cx } = mk(48, 48);
    const body = '#7a1e2e', dark = '#4a0e1c', skin = '#b0394a', horn = '#e8e4d4', wing = '#2a1020';
    // wings
    R(cx, 0, 10, 14, 18, wing); R(cx, 2, 8, 10, 4, wing);
    R(cx, 34, 10, 14, 18, wing); R(cx, 36, 8, 10, 4, wing);
    R(cx, 0, 9, 3, 6, dark); R(cx, 45, 9, 3, 6, dark);
    // legs
    R(cx, 16, 40, 6, 8, dark); R(cx, 26, 40, 6, 8, dark);
    R(cx, 14, 46, 8, 2, '#1a0810'); R(cx, 26, 46, 8, 2, '#1a0810');
    // torso
    R(cx, 14, 20, 20, 22, body); R(cx, 28, 20, 6, 22, dark);
    R(cx, 17, 24, 14, 12, skin); // chest highlight
    R(cx, 14, 20, 20, 2, '#a04050');
    // arms + claws
    R(cx, 8, 22, 6, 16, body); R(cx, 34, 22, 6, 16, dark);
    R(cx, 7, 36, 6, 5, skin); R(cx, 35, 36, 6, 5, skin);
    R(cx, 6, 40, 2, 3, horn); R(cx, 10, 40, 2, 3, horn);
    R(cx, 38, 40, 2, 3, horn); R(cx, 42, 40, 2, 3, horn);
    // head
    R(cx, 18, 8, 12, 13, skin); R(cx, 26, 8, 4, 13, body);
    R(cx, 20, 13, 3, 3, '#f4d24a'); R(cx, 26, 13, 3, 3, '#f4d24a'); // eyes
    R(cx, 21, 14, 1, 1, '#1a0808'); R(cx, 27, 14, 1, 1, '#1a0808');
    R(cx, 20, 18, 8, 1, '#3a0810'); // mouth
    R(cx, 21, 19, 1, 1, '#ffffff'); R(cx, 24, 19, 1, 1, '#ffffff'); R(cx, 26, 19, 1, 1, '#ffffff');
    // horns
    R(cx, 16, 2, 3, 7, horn); R(cx, 14, 0, 2, 4, horn);
    R(cx, 29, 2, 3, 7, horn); R(cx, 32, 0, 2, 4, horn);
    G.putCanvas('boss.chaos', c);
  }

  /* crystal icon for title / HUD */
  function buildMisc() {
    const { c, cx } = mk(16, 16);
    R(cx, 7, 1, 2, 2, '#bff0ff');
    R(cx, 5, 3, 6, 4, '#7fd0ff'); R(cx, 4, 6, 8, 5, '#4aa8f0');
    R(cx, 5, 10, 6, 3, '#2a7ad0'); R(cx, 7, 12, 2, 2, '#1a5aa8');
    R(cx, 6, 4, 2, 4, '#dffaff'); // shine
    G.putCanvas('misc.crystal', c);

    const ch = mk(14, 12); // chest
    R(ch.cx, 1, 4, 12, 8, '#7a4a24'); R(ch.cx, 1, 4, 12, 2, '#a06a34');
    R(ch.cx, 0, 3, 14, 3, '#caa46a'); R(ch.cx, 6, 6, 2, 3, '#f4d24a');
    G.putCanvas('misc.chest', ch.c);
  }

  FF.sprites = {
    build() {
      buildTiles();
      buildHeroes();
      buildNPCs();
      buildEnemies();
      buildBoss();
      buildMisc();
    },
  };
})();
