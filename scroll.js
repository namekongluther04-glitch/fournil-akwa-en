/* PromptSite cinematic scroll player (original code, PromptSite / Tangaza Creative).
   The hero video is a series of WebP frames drawn on a canvas as the visitor scrolls through #film.
   - the poster image shows at once (fast first paint); after the page has loaded, a light first pass of
     frames is fetched, and the rest only once the visitor starts to scroll
   - phones use every 2nd frame, slow connections every 4th; downloads pause when the film is far away
   - portrait phones get the 3:4 frames (assets/frames/m), others the 16:9 ones (assets/frames/d)
   - reduced motion or data saver: the poster stays, no frames are downloaded
   Text "beats" inside #film use data-in / data-out (0 → 1 = start → end of the scroll). */
(() => {
  const C = window.FILM, film = document.getElementById('film');
  if (!C || !film) return;
  const beats = [...film.querySelectorAll('[data-in]')];
  const net = navigator.connection || {};
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || net.saveData || /2g/.test(net.effectiveType || '');
  if (still) { film.classList.add('still'); beats.forEach(b => b.classList.add('on')); return; }

  const cv = film.querySelector('canvas'), ctx = cv.getContext('2d');
  const phone = matchMedia('(max-aspect-ratio: 4/5)').matches;
  const dir = phone ? C.m : C.d, n = C.count, imgs = [], ready = [];
  let want = 0, shown = -1, queued = false;

  const src = i => dir + 'f_' + String(i + 1).padStart(4, '0') + '.webp' + (C.v ? '?v=' + C.v : '');
  // load order: every 16th frame, then every 8th, 4th, 2nd, all → the film is scrubbable early
  const order = [];
  const step = net.effectiveType === '3g' ? 4 : phone ? 2 : 1;
  for (const s of [16, 8, 4, 2, 1]) if (s >= step) for (let i = 0; i < n; i += s) if (!order.includes(i)) order.push(i);
  if (!order.includes(n - 1)) order.push(n - 1);               // always have the last picture
  const first = order.filter(i => i % 8 === 0).length;         // the light first pass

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

  let next = 0, busy = 0, limit = 0, near = true;
  function loadMore() {                          // up to 6 downloads at a time
    while (near && busy < 6 && next < limit) {
      const i = order[next++], im = new Image();
      busy++;
      im.decoding = 'async';
      im.onload = () => { busy--; ready[i] = true; if (Math.abs(i - want) < 8) paint(); loadMore(); };
      im.onerror = () => { busy--; loadMore(); };
      im.src = src(i); imgs[i] = im;
    }
  }
  const wake = ['scroll', 'wheel', 'touchstart', 'keydown'];
  function all() {                               // the visitor is interacting: fetch the rest
    wake.forEach(e => removeEventListener(e, all));
    limit = order.length; loadMore();
  }
  function start() {
    setTimeout(() => {
      limit = Math.max(limit, first); loadMore();
      if (scrollY > 0) all();
    }, 300);
    wake.forEach(e => addEventListener(e, all, { passive: true }));
    if ('IntersectionObserver' in window)        // pause when the film is more than a screen away
      new IntersectionObserver(es => { near = es[es.length - 1].isIntersecting; loadMore(); }, { rootMargin: '100% 0px' }).observe(film);
  }

  addEventListener('resize', fit);
  addEventListener('scroll', onScroll, { passive: true });
  fit(); onScroll();
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
})();
