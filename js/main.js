/* =====================================================================
 * main.js — boot the game
 * ===================================================================== */
(function () {
  'use strict';
  const FF = window.FF;
  let started = false;

  function start() {
    if (started) return;
    started = true;
    FF.sprites.build();
    FF.boot(FF.title);
  }

  function whenReady() {
    // Wait for the pixel font so text metrics are correct, with a safety timeout.
    let done = false;
    const go = () => { if (!done) { done = true; start(); } };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(go);
    }
    // load a specific weight to be sure, then go
    if (document.fonts && document.fonts.load) {
      try { document.fonts.load("8px 'Press Start 2P'").then(go).catch(go); } catch (e) { go(); }
    }
    setTimeout(go, 1500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', whenReady);
  } else {
    whenReady();
  }
})();
