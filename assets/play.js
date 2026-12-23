/* Blob Knight play page: hide the beUI loader when the game frame is ready */
(function () {
  var stage = document.getElementById('stage');
  var frame = document.getElementById('game-frame');
  var loader = document.getElementById('loader');
  var note = document.getElementById('loader-note');
  if (!stage || !frame || !loader) return;

  var MIN_SHOW_MS = 700;    /* keep the loader up long enough to be seen on fast loads */
  var SLOW_NOTE_MS = 15000; /* show a hint if the game frame takes too long */
  var done = false;

  function now() {
    return (window.performance && performance.now) ? performance.now() : Date.now();
  }
  var started = now();

  var slowTimer = window.setTimeout(function () {
    if (!done && note) note.textContent = 'Still loading \u2014 check your connection\u2026';
  }, SLOW_NOTE_MS);

  function ready() {
    if (done) return;
    done = true;
    window.clearTimeout(slowTimer);
    var wait = Math.max(0, MIN_SHOW_MS - (now() - started));
    window.setTimeout(function () {
      stage.classList.add('is-ready');
      window.setTimeout(function () { loader.setAttribute('aria-hidden', 'true'); }, 500);
      try { frame.focus(); } catch (e) { /* focus is optional */ }
    }, wait);
  }

  frame.addEventListener('load', ready);
  /* fallback: the window load event fires after all frames have loaded */
  window.addEventListener('load', ready);
})();
