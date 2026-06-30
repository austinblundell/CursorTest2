# Final Fantasy — Crystal of Light

A retro, turn-based RPG that runs entirely in the browser. No build step, no
dependencies — just static HTML, CSS, and vanilla JavaScript with the HTML5
Canvas. Built as a tribute to the classic 8‑bit *Final Fantasy*.

**Play it:** https://austinblundell.github.io/CursorTest2/

![Title](https://img.shields.io/badge/play-in%20browser-blue)

## Features

- **Overworld exploration** — walk a procedurally generated world map, enter the
  town of Cornelia, and storm the Shrine of Chaos.
- **Turn-based battles** — Attack, Magic, Item, Defend and Run. Speed decides
  turn order, with criticals, elemental weaknesses and resistances.
- **A party of four** — Knight, White Mage, Black Mage and Thief, each with their
  own stats, equipment and spells.
- **Growth** — gain EXP and gil, level up, learn new spells and buy stronger
  weapons and armor.
- **Magic & items** — Fire / Blizzard / Thunder / Fira, Cure / Cura / Dia,
  Potions, Ethers and Phoenix Downs.
- **Town services** — an Inn to restore HP/MP and a Shop to buy and sell.
- **A final boss** — defeat Chaos to restore the Crystal of Light.
- **Save anywhere** — progress is stored in your browser via `localStorage`.
- **Chiptune audio** — music and sound effects generated live with the Web Audio
  API (no audio files).
- **Touch controls** — an on-screen D-pad and A/B buttons appear on touch devices.

## Controls

| Action            | Keyboard                     | Touch        |
| ----------------- | ---------------------------- | ------------ |
| Move / navigate   | Arrow keys or **WASD**       | D-pad        |
| Confirm / talk    | **Z**, **Enter** or **Space**| **A** button |
| Cancel / open menu| **X**, **Esc**               | **B** button |

In the field, press **X / Esc** to open the menu (Item, Magic, Equip, Status,
Save). Press **Z / Enter** to talk to people and interact.

## Running locally

Because the game uses ES-free plain scripts, you can open it with any static
server:

```bash
# from the repository root
python3 -m http.server 8080
# then open http://localhost:8080/
```

(Opening `index.html` directly via `file://` also works, but a local server is
recommended.)

## Deploying to GitHub Pages

This repo includes a GitHub Actions workflow (`.github/workflows/deploy.yml`)
that publishes the site automatically.

1. Push to `main`.
2. In the repository, go to **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.

The site will be served at `https://<user>.github.io/<repo>/`
(here: `https://austinblundell.github.io/CursorTest2/`).

Alternatively you can use **Deploy from a branch** → `main` / root, since
`index.html` lives at the repository root.

## Project layout

```
index.html        # entry point
css/style.css     # layout, scaling, touch controls
js/engine.js      # canvas, input, scene manager, draw helpers
js/audio.js       # Web Audio chiptune + SFX
js/sprites.js     # procedurally drawn pixel art
js/data.js        # classes, spells, items, enemies, maps, story
js/party.js       # characters, stats, leveling, inventory, save/load
js/world.js       # overworld / town / dungeon exploration
js/battle.js      # turn-based battle system
js/menus.js       # title, dialog, menu, shop, inn, game over, victory
js/main.js        # boot
```

Enjoy, and may the Light guide you.
