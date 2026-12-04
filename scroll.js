/* PromptSite cinematic scroll player (original code, PromptSite / Tangaza Creative).
   The hero video is a series of WebP frames drawn on a canvas as the visitor scrolls through #film.
   - the poster image shows at once (fast first paint); frames load after the page, coarse to fine
   - portrait phones get the 3:4 frames (assets/frames/m), others the 16:9 ones (assets/frames/d)
   - reduced motion or data saver: the poster stays, no frames are downloaded
   Text "beats" inside #film use data-in / data-out (0 → 1 = start → end of the scroll). */
(() => {
  const C = window.FILM, film = document.getElementById('film');
  if (!C || !film) return;
  const beats = [...film.querySelectorAll('[data-in]')];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection || {}).saveData;
  if (still) { film.classList.add('still'); beats.forEach(b => b.classList.add('on')); return; }

  const cv = film.querySelector('canvas'), ctx = cv.getContext('2d');
  const phone = matchMedia('(max-aspect-ratio: 4/5)').matches;
  const dir = phone ? C.m : C.d, n = C.count, imgs = [], ready = [];
  let want = 0, shown = -1, queued = false;

  const src = i => dir + 'f_' + String(i + 1).padStart(4, '0') + '.webp';
  // load order: every 16th frame, then every 8th, 4th, 2nd, all → the film is scrubbable early
  const order = [];
  for (const s of [16, 8, 4, 2, 1]) for (let i = 0; i < n; i += s) if (!order.includes(i)) order.push(i);

  function fit() {
    const r = Math.min(devicePixelRatio || 1, 2);
    cv.width = innerWidth * r; cv.height = innerHeight * r; shown = -1; paint();
  }
  function nearest(i) {
    for (let d = 0; d < n; d++) { if (ready[i - d]) return i - d; if (ready[i + d]) return i + d; }
    return -1;
  }
  function draw() {
    queued = false;
    const i = nearest(want);
    if (i < 0 || i === shown) return;
    const im = imgs[i], s = Math.max(cv.width / im.naturalWidth, cv.height / im.naturalHeight);
    const w = im.naturalWidth * s, h = im.naturalHeight * s;
    ctx.drawImage(im, (cv.width - w) / 2, (cv.height - h) / 2, w, h);
    if (shown < 0) film.classList.add('live');      // hide the poster once the first frame is on the canvas
    shown = i;
  }
  const paint = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };

  function onScroll() {
    const r = film.getBoundingClientRect(), span = r.height - innerHeight;
    const p = Math.min(1, Math.max(0, -r.top / (span || 1)));
    want = Math.round(p * (n - 1));
    beats.forEach(b => b.classList.toggle('on', p >= +b.dataset.in && p <= +b.dataset.out));
    paint();
  }

  let next = 0;
  function loadMore() {                          // 6 downloads at a time
    if (next >= order.length) return;
    const i = order[next++], im = new Image();
    im.decoding = 'async';
    im.onload = () => { ready[i] = true; if (Math.abs(i - want) < 8) paint(); loadMore(); };
    im.onerror = loadMore;
    im.src = src(i); imgs[i] = im;
  }
  function start() { for (let k = 0; k < 6; k++) loadMore(); }

  addEventListener('resize', fit);
  addEventListener('scroll', onScroll, { passive: true });
  fit(); onScroll();
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
})();
