/* The home page's motion. It does three small things: marks elements as they come into view,
   tells each scene how far the reader has scrolled through it (a number from 0 to 1, as the CSS
   variable --p), and types one search query. Nothing is fetched and nothing is recorded. */
(() => {
  const root = document.documentElement;
  if (!root.classList.contains('js')) return;

  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  // ---- as each element is reached
  const seen = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('in');
        entry.target.dispatchEvent(new Event('reveal'));
        seen.unobserve(entry.target);
      }
    },
    { threshold: 0.18, rootMargin: '0px 0px -6% 0px' },
  );
  document.querySelectorAll('[data-reveal]').forEach((el) => seen.observe(el));

  // ---- reading a report: each row of the list appears as the line crosses its row on the paper
  function measureRows() {
    document.querySelectorAll('.read').forEach((scene) => {
      const sheet = scene.querySelector('.sheet');
      const printed = scene.querySelectorAll('.sh-row');
      const read = scene.querySelectorAll('.rd-row');
      const height = sheet.offsetHeight || 1;
      printed.forEach((row, i) => {
        const k = (0.12 + 0.5 * ((row.offsetTop + row.offsetHeight / 2) / height)).toFixed(3);
        row.style.setProperty('--k', k);
        if (read[i]) read[i].style.setProperty('--k', k);
      });
    });
  }

  // ---- how far through each scene
  const scenes = [...document.querySelectorAll('[data-scene]')].map((el) => ({
    el,
    kind: el.dataset.scene,
    last: -1,
  }));

  const extra = {
    // The papers gather late in the scene, slowly at first and at the end.
    drawer(scene, p) {
      scene.el.style.setProperty('--t', ease(clamp((p - 0.48) / 0.4)).toFixed(4));
    },
  };

  let queued = false;
  function frame() {
    queued = false;
    const vh = window.innerHeight;
    for (const scene of scenes) {
      const box = scene.el.getBoundingClientRect();
      if (box.bottom < -vh || box.top > 2 * vh) continue;
      // "pass": from entering at the bottom of the window to leaving at the top.
      // Anything else is pinned: from its top reaching the top, to its end reaching the bottom.
      const p = scene.kind === 'pass' ? clamp((vh - box.top) / (vh + box.height)) : clamp(-box.top / Math.max(1, box.height - vh));
      if (Math.abs(p - scene.last) < 0.0004) continue;
      scene.last = p;
      scene.el.style.setProperty('--p', p.toFixed(4));
      if (extra[scene.kind]) extra[scene.kind](scene, p);
    }
  }
  const ask = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(frame);
    }
  };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', () => {
    measureRows();
    for (const scene of scenes) scene.last = -1;
    ask();
  });
  addEventListener('load', () => {
    measureRows();
    ask();
  });
  measureRows();
  frame();

  // ---- the search that forgives a slip: typed a letter at a time, then the result
  document.querySelectorAll('[data-type]').forEach((el) => {
    const text = el.dataset.type;
    const tile = el.closest('[data-reveal]');
    if (!tile) return;
    el.textContent = '';
    tile.addEventListener(
      'reveal',
      () => {
        let i = 0;
        const next = () => {
          el.textContent = text.slice(0, ++i);
          if (i < text.length) setTimeout(next, 70 + Math.random() * 90);
          else setTimeout(() => tile.classList.add('typed'), 350);
        };
        setTimeout(next, 600);
      },
      { once: true },
    );
  });
})();
