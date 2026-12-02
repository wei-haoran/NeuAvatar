(function () {
'use strict';
var D = document, root = D.documentElement;
root.classList.add('js');
var CFG = window.NEU;
var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var conn = navigator.connection || {};
var demoVideo = $('#demo-video');
var lean = !!conn.saveData || /(^|-)(2g|3g)$/.test(conn.effectiveType || '');
function $(s, c) { return (c || D).querySelector(s); }
function fmt(t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2); }

/* Sticky navigation follows the heading nearest the 35% viewport line. */
(function () {
  var bar = $('#bar'), top = $('.hero-top'), nav = $('.nav');
  var links = [].slice.call(bar.querySelectorAll('li a'));
  var sections = links.map(function (link) { return $(link.getAttribute('href')); });
  var queued = false;
  function update() {
    queued = false;
    var probe = window.innerHeight * 0.35, active = -1;
    var shown = top.getBoundingClientRect().bottom <= 0 &&
      !D.fullscreenElement && !D.webkitFullscreenElement && !demoVideo.webkitDisplayingFullscreen;
    bar.classList.toggle('is-on', shown);
    sections.forEach(function (section, i) {
      if (section.getBoundingClientRect().top <= probe) active = i;
    });
    [bar, nav].forEach(function (menu) {
      [].forEach.call(menu.querySelectorAll('li a'), function (link, i) {
        if (i === active) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    });
  }
  function schedule() {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(update);
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('load', schedule);
  D.addEventListener('fullscreenchange', schedule);
  D.addEventListener('webkitfullscreenchange', schedule);
  demoVideo.addEventListener('webkitbeginfullscreen', schedule);
  demoVideo.addEventListener('webkitendfullscreen', schedule);
  update();
})();

/* The crowd loop is decorative. The poster also covers any playback failure. */
(function () {
  if (!('IntersectionObserver' in window)) return;
  var band = $('.hero-band'), video = $('#hero-loop');
  var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var visible = false, loaded = false, failed = false;
  function fallback() {
    failed = true;
    video.pause();
    band.classList.remove('is-moving');
  }
  function sync() {
    if (motion.matches || conn.saveData) {
      band.classList.remove('is-moving');
      video.pause();
      return;
    }
    if (!loaded || failed || !visible || D.hidden || !demoVideo.paused) {
      video.pause();
      return;
    }
    if (!video.getAttribute('src')) {
      var width = window.innerWidth;
      var size = width >= 1100 ? 1920 : width >= 600 ? 1280 : 960;
      video.src = 'static/videos/hero_crowd-' + size + '.mp4';
    }
    if (video.paused) {
      var play = video.play();
      if (play && play.catch) play.catch(function (error) {
        if (error.name !== 'AbortError') fallback();
      });
    }
  }
  video.addEventListener('playing', function () { band.classList.add('is-moving'); });
  video.addEventListener('error', fallback);
  D.addEventListener('visibilitychange', sync);
  demoVideo.addEventListener('play', sync);
  demoVideo.addEventListener('pause', sync);
  if (motion.addEventListener) motion.addEventListener('change', sync);
  if (conn.addEventListener) conn.addEventListener('change', sync);
  new IntersectionObserver(function (entries) {
    visible = entries[entries.length - 1].intersectionRatio >= 0.25;
    sync();
  }, { threshold: [0, 0.25] }).observe(band);
  function afterLoad() { loaded = true; sync(); }
  if (D.readyState === 'complete') afterLoad();
  else window.addEventListener('load', afterLoad, { once: true });
})();

/* Reveal content once. Focused controls and reduced-motion content stay visible. */
(function () {
  if (reduced || !('IntersectionObserver' in window)) return;
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.intersectionRatio < 0.08) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
  [].forEach.call(D.querySelectorAll('.reveal'), function (el) { observer.observe(el); });
  root.classList.add('has-reveals');
})();

/* --- BibTeX copy --- */
(function () {
  var btn = $('#bib-copy'), code = $('#bib'), live = $('#bib-live'), msg = $('#bib-msg'), t = 0;
  function ok() { msg.hidden = true; btn.textContent = 'Copied'; btn.classList.add('is-ok'); live.textContent = 'BibTeX copied';
    clearTimeout(t); t = setTimeout(function () { btn.textContent = 'Copy'; btn.classList.remove('is-ok'); live.textContent = ''; }, 1600); }
  function manual() {
    var r = D.createRange(); r.selectNodeContents(code); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    var done = false; try { done = D.execCommand('copy'); } catch (e) {}
    if (done) ok(); else msg.hidden = false; }
  btn.addEventListener('click', function () {
    var text = code.textContent;
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, manual); else manual(); });
})();

/* --- demo player (own control row; the browser's controls only in full screen) --- */
(function () {
  var inner = $('.demo-inner'), plate = $('#demo-plate'), dv = $('#demo-video'), btn = $('#demo-play'), btnT = $('#demo-play-t'),
      cc = $('#demo-cc'), line = $('#demo-line'), seek = $('#demo-seek'), timeEl = $('#demo-time'), mute = $('#demo-mute'),
      fsb = $('#demo-fs'), dmsg = $('#demo-msg'), dretry = $('#demo-retry'),
      started = false, capsOn = true, track = null, dragging = false, raf = 0,
      plateVisible = !('IntersectionObserver' in window), heroScroll = 0;
  function cueAt(t) { for (var i = 0; i < CFG.CUES.length; i++) { var c = CFG.CUES[i]; if (t >= c[0] && t < c[1]) return c[2]; } return ''; }
  function isFs() { return (D.fullscreenElement || D.webkitFullscreenElement) === dv || !!dv.webkitDisplayingFullscreen; }
  function dur() { return (dv.duration && isFinite(dv.duration)) ? dv.duration : CFG.DEMO_DUR; }
  function render() {
    var native = !!track && track.mode === 'showing';
    var t = (started && capsOn && !native) ? cueAt(dv.currentTime) : '';
    if (line.textContent !== t) line.textContent = t;
    line.classList.toggle('is-on', !!t); }
  function paint() {
    var d = dur(), r = d ? Math.min(1, dv.currentTime / d) : 0;
    if (!dragging) seek.value = String(Math.round(r * 1000));
    seek.style.setProperty('--p', (r * 100).toFixed(2) + '%');
    timeEl.textContent = fmt(dv.currentTime) + ' / ' + fmt(Math.round(d)); }
  function loop() { paint(); raf = dv.paused ? 0 : window.requestAnimationFrame(loop); }
  function syncFs() { var f = isFs(); dv.controls = f; if (track) track.mode = (capsOn && f) ? 'showing' : 'hidden'; render(); }
  function buildTrack() {
    try {
      var Cue = window.VTTCue || window.TextTrackCue;
      track = dv.addTextTrack('captions', 'English', 'en'); track.mode = 'hidden';
      CFG.CUES.forEach(function (c) { track.addCue(new Cue(c[0], c[1], c[2])); });
      track.addEventListener('cuechange', render);
      dv.textTracks.addEventListener('change', render);
    } catch (e) { track = null; }
    dv.addEventListener('timeupdate', function () { render(); paint(); });
    dv.addEventListener('seeked', function () { render(); paint(); }); }
  function start(restart) {
    if (!started) { started = true; dv.src = CFG.DEMO_SRC; inner.classList.add('is-started'); buildTrack(); paint(); }
    if (restart) { dv.currentTime = 0; dv.muted = false; }
    var p = dv.play(); if (p && p.catch) p.catch(function (err) {
      if (!err || err.name === 'AbortError') return;                 /* superseded by pause / new load: ignore */
      plate.classList.remove('is-playing');
      if (err.name === 'NotAllowedError') return;                     /* refused by the browser: stay on the poster, button reads "Play film" */
      dmsg.hidden = false; }); }                                      /* anything else: the visible "could not be loaded / Try again" state */
  function pauseOffscreen() {
    if (!plateVisible && !heroScroll && started && !dv.paused && !isFs()) dv.pause();
  }
  function toggle() { if (!started || dv.paused) start(); else dv.pause(); }
  btn.addEventListener('click', toggle);
  var watchLink = $('#hero-play'), watchButton = D.createElement('button');
  watchButton.type = 'button';
  watchButton.id = watchLink.id;
  watchButton.className = watchLink.className;
  while (watchLink.firstChild) watchButton.appendChild(watchLink.firstChild);
  watchLink.parentNode.replaceChild(watchButton, watchLink);
  watchButton.addEventListener('click', function () {
    clearTimeout(heroScroll);
    heroScroll = setTimeout(function () { heroScroll = 0; pauseOffscreen(); }, 1200);
    $('#film').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    start(true);
  });
  $('#plate-play').addEventListener('click', function (e) {
    e.stopPropagation();
    start(false);
  });
  plate.addEventListener('click', function () { if (isFs()) return; toggle(); });      /* in full screen the browser's controls act */
  dv.addEventListener('playing', function () { if (D.activeElement === $('#plate-play')) btn.focus({ preventScroll: true });
    plate.classList.add('is-playing'); dmsg.hidden = true;
    pauseOffscreen();
  });
  dv.addEventListener('error', function () { if (!started) return; plate.classList.remove('is-playing'); dmsg.hidden = false; });
  dretry.addEventListener('click', function () { dmsg.hidden = true; dv.src = CFG.DEMO_SRC; dv.load(); start(); });
  dv.addEventListener('play', function () { btn.classList.add('is-playing'); btnT.textContent = 'Pause film'; if (!raf) loop(); });
  dv.addEventListener('pause', function () { btn.classList.remove('is-playing'); btnT.textContent = dv.ended ? 'Play again' : 'Play film'; paint(); });
  dv.addEventListener('ended', function () { btn.classList.remove('is-playing'); btnT.textContent = 'Play again'; });
  dv.addEventListener('volumechange', function () { mute.textContent = dv.muted ? 'Unmute' : 'Mute'; });
  seek.addEventListener('pointerdown', function () { dragging = true; });
  seek.addEventListener('input', function () { if (!started) return; dv.currentTime = (+seek.value) / 1000 * dur(); paint(); render(); });
  seek.addEventListener('change', function () { dragging = false; });
  window.addEventListener('pointerup', function () { dragging = false; });
  mute.addEventListener('click', function () { dv.muted = !dv.muted; });
  fsb.addEventListener('click', function () {
    function sys() { if (dv.webkitEnterFullscreen) { try { dv.webkitEnterFullscreen(); } catch (e) {} } }
    if (dv.requestFullscreen) { var p = dv.requestFullscreen(); if (p && p.catch) p.catch(sys); } else sys(); });
  cc.addEventListener('click', function () { capsOn = !capsOn; cc.setAttribute('aria-pressed', String(capsOn)); syncFs(); });
  D.addEventListener('fullscreenchange', syncFs); D.addEventListener('webkitfullscreenchange', syncFs);
  dv.addEventListener('webkitbeginfullscreen', function () { if (track && capsOn) track.mode = 'showing'; });
  dv.addEventListener('webkitendfullscreen', function () { dv.controls = false; if (track) track.mode = 'hidden'; render(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
    plateVisible = es[es.length - 1].intersectionRatio >= 0.05;
    if (plateVisible) { clearTimeout(heroScroll); heroScroll = 0; }
    pauseOffscreen();
  }, { threshold: [0, 0.05] }).observe(plate);
})();

/* --- comparison --- */
(function () {
  var band = $('#comparison'), cmp = $('#cmp'), tabsEl = $('#cmp-tabs'),
      tabs = [].slice.call(tabsEl.querySelectorAll('[role="tab"]')), film = $('#cmp-panel'),
      btnPlay = $('#cmp-play'), seek = $('#cmp-seek'), timeEl = $('#cmp-time'), btnFs = $('#cmp-fs'),
      liveEl = $('#cmp-live'), msg = $('#cmp-msg'), retry = $('#cmp-retry'), star = $('#k-star'), foot = $('#k-foot');
  var N = CFG.N, cur = 1, liveV = null, pool = {}, token = 0, wantPlay = !reduced, armed = false, inView = false,
      dragging = false, tOut = 0, tWait = 0, tHover = 0, hoverN = 0, outN = 0, tDead = 0, warmPending = false;
  var OUT = reduced ? 0 : 160, IN = reduced ? 0 : 200;

  function srcOf(n) { return 'static/videos/NeuAvatar_comparison_example_' + ('0' + n).slice(-2) + '.mp4'; }
  function wrapN(n) { return ((n - 1) % N + N) % N + 1; }
  function say(t) { liveEl.textContent = t; }
  function makeRoom(n) {                          /* hard cap: never more than four comparison videos */
    if (Object.keys(pool).length < 4) return;
    var a = wrapN(cur - 1), b = wrapN(cur + 1), order = [];
    function free(k) { return pool[k] && k !== cur && k !== outN && k !== n && order.indexOf(k) < 0; }
    each(function (v, k) { if (k !== hoverN && k !== a && k !== b && free(k)) order.push(k); });   /* strangers first */
    if (free(hoverN)) order.push(hoverN);
    if (free(a)) order.push(a);
    if (free(b)) order.push(b);
    while (Object.keys(pool).length >= 4 && order.length) drop(order.shift()); }
  function deck(n) {
    var v = pool[n]; if (v) return v;
    makeRoom(n);
    v = D.createElement('video'); v.className = 'deck';
    v.muted = true; v.defaultMuted = true; v.setAttribute('muted', ''); v.loop = true;
    v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
    v.disablePictureInPicture = true; v.setAttribute('disableremoteplayback', '');
    v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
    v.src = srcOf(n); film.appendChild(v); pool[n] = v; return v; }
  function drop(n) { var v = pool[n]; if (!v) return; v.pause(); v.removeAttribute('src'); v.load(); if (v.parentNode) v.parentNode.removeChild(v); delete pool[n]; }
  function each(fn) { Object.keys(pool).forEach(function (k) { fn(pool[k], +k); }); }
  function trim() { var keep = {}; keep[cur] = keep[wrapN(cur - 1)] = keep[wrapN(cur + 1)] = 1;
    if (hoverN) keep[hoverN] = 1; if (outN) keep[outN] = 1;
    each(function (v, k) { if (!keep[k]) drop(k); }); }
  function warm() { deck(wrapN(cur + 1)); if (!lean) deck(wrapN(cur - 1)); }
  function mark(n, focus) {
    tabs.forEach(function (t, i) { var on = i === n - 1; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    film.setAttribute('aria-labelledby', 'tab-' + n);
    var s = CFG.STARRED.indexOf(n) >= 0; star.hidden = !s; foot.hidden = !s;
    if (focus) tabs[n - 1].focus(); }
  function loading(on) {
    film.setAttribute('aria-busy', String(!!on));
    tabsEl.classList.toggle('is-loading', !!on);
  }
  function syncUi() { btnPlay.textContent = wantPlay ? 'Pause' : 'Play'; }
  function park(v) { try { if (v.currentTime < 0.3) v.currentTime = CFG.PARK_T; } catch (e) {} }
  function play(v) { if (!demoVideo.paused) return; var p = v.play(); if (p && p.catch) p.catch(function (err) {
    if (v !== liveV || !err || err.name !== 'NotAllowedError') return; wantPlay = false; park(v); syncUi(); }); }
  function fail(n) { clearTimeout(tWait); clearTimeout(tDead); loading(false); msg.hidden = false; say('Example ' + n + ' could not be loaded.');
    seek.value = '0'; seek.style.setProperty('--p', '0%'); timeEl.textContent = '0:00 / 0:00';
    btnPlay.disabled = true; }

  function arrive(n, my) {
    var v = deck(n), shown = false;
    clearTimeout(tDead);
    tDead = setTimeout(function () { if (my === token && !shown) fail(n); }, 8000);      /* load deadline; a late arrival still shows */
    function show() {
      if (shown || my !== token) return; shown = true;
      clearTimeout(tWait); clearTimeout(tDead); loading(false); msg.hidden = true;
      liveV = v; v.classList.add('is-on'); btnPlay.disabled = false;
      if (wantPlay && inView && !D.hidden) play(v);
      setTimeout(function () { if (my !== token) return; trim(); steady(v, my); }, IN + 40); }
    function ready() {                            /* data is there: put the film on its start frame, reveal only after "seeked" */
      if (shown || my !== token) return;
      var t0 = wantPlay ? 0 : CFG.PARK_T;         /* read now, so a Pause pressed while loading is honoured */
      if (!v.seeking && Math.abs(v.currentTime - t0) <= 0.05) { show(); return; }
      v.addEventListener('seeked', ready, { once: true });
      if (!v.seeking) { try { v.currentTime = t0; } catch (e) { fail(n); } } }
    v.addEventListener('error', function () { if (my !== token) return;
      if (shown) { v.classList.remove('is-on'); if (liveV === v) liveV = null; }
      fail(n); }, { once: true });
    if (v.error) { fail(n); return; }
    if (v.readyState >= 2) { ready(); return; }
    tWait = setTimeout(function () { if (my === token && !shown) { loading(true); say('Loading Example ' + n); } }, 400);
    v.addEventListener('loadeddata', ready, { once: true }); }
  function steady(v, my) { var done = false;
    function w() { if (done || my !== token) return; done = true; if (inView) warm(); else warmPending = true; }
    if (v.readyState >= 4) w(); else { v.addEventListener('canplaythrough', w, { once: true }); setTimeout(w, 1500); } }

  function select(n, focus) {
    if (n === cur) { if (focus) tabs[n - 1].focus(); return; }
    var my = ++token, prev = cur;
    cur = n; mark(n, focus); say('Example ' + n);
    try { history.replaceState(null, '', '#example-' + n); } catch (e) {}
    if (!armed) return;
    clearTimeout(tOut); clearTimeout(tWait); clearTimeout(tDead); loading(false); msg.hidden = true;
    if (liveV) outN = prev;                        /* the film that is fading out must not be released under the fade */
    each(function (v) { v.classList.remove('is-on'); });
    liveV = null; warmPending = false;
    seek.value = '0'; seek.style.setProperty('--p', '0%'); timeEl.textContent = '0:00 / 0:00';
    tOut = setTimeout(function () { if (my !== token) return;
      each(function (v, k) { if (k !== n) { v.pause(); try { v.currentTime = 0; } catch (e) {} } });
      outN = 0; arrive(n, my); }, OUT); }
  function arm() { armed = true; arrive(cur, ++token); }

  function toggle() { wantPlay = !wantPlay; syncUi(); if (!liveV) return;     /* also while a film is still loading */
    if (wantPlay) { if (inView && !D.hidden) play(liveV); }                  /* out of view: it starts when it comes into view */
    else { liveV.pause(); park(liveV); } }                                   /* paused on the empty first frames -> 2.0 s */
  function fs() {
    if (D.fullscreenElement) { D.exitFullscreen(); return; }
    if (cmp.requestFullscreen) { var p = cmp.requestFullscreen(); if (p && p.catch) p.catch(function () {
      if (liveV && liveV.webkitEnterFullscreen) { try { liveV.webkitEnterFullscreen(); } catch (e) {} } }); }
    else if (liveV && liveV.webkitEnterFullscreen) liveV.webkitEnterFullscreen(); }
  function paint() {
    if (!liveV || !liveV.duration) return;
    var r = liveV.currentTime / liveV.duration;
    if (!dragging) seek.value = String(Math.round(r * 1000));
    seek.style.setProperty('--p', (r * 100).toFixed(2) + '%');
    timeEl.textContent = fmt(liveV.currentTime) + ' / ' + fmt(liveV.duration); }

  tabs.forEach(function (t, i) {
    var label = 'Example ' + (i + 1) + ' · ' + CFG.EXAMPLE_LABELS[i];
    t.title = label;
    t.setAttribute('aria-label', label);
    t.addEventListener('click', function () { select(i + 1, false); });
    t.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'mouse' || !armed || lean || !inView) return;
      clearTimeout(tHover); tHover = setTimeout(function () { if (!inView) return; hoverN = i + 1; deck(hoverN); }, 120); });
    t.addEventListener('pointerleave', function () { clearTimeout(tHover); });
  });
  tabsEl.addEventListener('keydown', function (e) {
    var i = tabs.indexOf(D.activeElement); if (i < 0) return;
    var n = i + 1, m = 0, k = e.key, grid = window.matchMedia('(max-width: 760px)').matches;
    if (k === 'ArrowRight') m = wrapN(n + 1); else if (k === 'ArrowLeft') m = wrapN(n - 1);
    else if (k === 'Home') m = 1; else if (k === 'End') m = N;
    else if (grid && k === 'ArrowDown') m = n <= 5 ? n + 5 : n; else if (grid && k === 'ArrowUp') m = n > 5 ? n - 5 : n;
    else return;
    e.preventDefault(); select(m, true); });
  film.addEventListener('click', function (e) { if (e.target.closest('.cmp-msg')) return; toggle(); });
  film.addEventListener('keydown', function (e) { if (e.target !== film) return;
    if (e.key === ' ' || e.key === 'k' || e.key === 'K') { e.preventDefault(); toggle(); }
    else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); fs(); } });
  btnPlay.addEventListener('click', toggle);
  btnFs.addEventListener('click', fs);
  retry.addEventListener('click', function () { msg.hidden = true; drop(cur); btnPlay.disabled = false; arrive(cur, ++token); });
  seek.addEventListener('pointerdown', function () { dragging = true; });
  seek.addEventListener('input', function () { if (liveV && liveV.duration) { liveV.currentTime = (+seek.value) / 1000 * liveV.duration; paint(); } });
  seek.addEventListener('change', function () { dragging = false; });
  window.addEventListener('pointerup', function () { dragging = false; });
  D.addEventListener('fullscreenchange', function () {
    btnFs.textContent = D.fullscreenElement === cmp ? 'Exit full screen' : 'Full screen'; });
  demoVideo.addEventListener('play', function () { each(function (v) { v.pause(); }); });
  demoVideo.addEventListener('pause', function () { if (liveV && inView && wantPlay && !D.hidden) play(liveV); });
  D.addEventListener('visibilitychange', function () { if (!liveV) return;
    if (D.hidden) liveV.pause(); else if (inView && wantPlay) play(liveV); });
  (function loop() {
    if (inView && !D.hidden) {
      if (liveV && !wantPlay && !dragging && liveV.paused && !liveV.seeking && liveV.readyState >= 1 && liveV.currentTime < 0.3) park(liveV);
      paint(); }
    window.requestAnimationFrame(loop); })();

  function fromHash() { var m = /^#example-(\d{1,2})$/.exec(location.hash), n = m ? +m[1] : 0; return (n >= 1 && n <= N) ? n : 0; }
  var h0 = fromHash(); if (h0) cur = h0;
  mark(cur, false); syncUi();
  window.addEventListener('hashchange', function () { var n = fromHash(); if (n) { select(n, false); band.scrollIntoView(); } });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es, ob) { if (es.some(function (e) { return e.isIntersecting; })) { ob.disconnect(); arm(); } },
      { rootMargin: '200px 0px' }).observe(band);
    new IntersectionObserver(function (es) { var r = es[es.length - 1].intersectionRatio;
      if (r >= 0.35) { inView = true; if (warmPending) { warmPending = false; warm(); } if (liveV && wantPlay && !D.hidden) play(liveV); }
      else if (r < 0.1) { inView = false; if (liveV) liveV.pause(); } }, { threshold: [0, 0.1, 0.35] }).observe(film);
  } else { inView = true; arm(); }
  if (h0) band.scrollIntoView();
})();
})();
