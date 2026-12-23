/* ============================================================
   instrument.js  -  shared motion choreography
   Loaded after effects.js on every page. Optional: delete this
   file and the site renders and behaves exactly the same.

   Layers on one shared rAF ticker:
     cursor    context readout that follows the pointer
     cells     block-cell text reveal for [data-reveal="cells"]
     preview   hover-follow image for [data-preview="..."]
     progress  hairline scroll progress at the top edge

   All layers are off under reduced motion; cursor and preview
   are pointer-only. Nothing here is load-bearing.
   Tune CONFIG; window.INSTRUMENT.off() / .on() toggles live.
   ============================================================ */
(() => {
  'use strict';

  // crawlers / automation: never the decorative layer
  if (window.__isBot || document.documentElement.classList.contains('bot')) return;

  const CONFIG = {
    cursor:   { on: true, follow: .35, offset: 18 },
    cells:    { on: true, hold: 420, staggerCap: 28 },
    preview:  { on: true, follow: .16, offset: 22 },
    progress: { on: true }
  };

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer: coarse)');
  const tickers = [];
  const teardowns = [];
  let raf = 0;

  /* one pointer read shared by every layer */
  const pointer = { x: 0, y: 0, seen: false };
  addEventListener('pointermove', event => {
    pointer.x = event.clientX; pointer.y = event.clientY; pointer.seen = true;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer.seen = false; });

  const tick = () => {
    raf = requestAnimationFrame(tick);
    for (let i = tickers.length - 1; i >= 0; i--) {
      try { tickers[i](); }
      catch (error) { console.warn('instrument: layer disabled', error); tickers.splice(i, 1); }
    }
  };
  const start = () => { if (!raf && tickers.length && !document.hidden) raf = requestAnimationFrame(tick); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });

  /* ---- layer 1: context readout ----
     The label is resolved on pointermove (never per frame), and the
     element is measured only when the label changes, so the loop
     writes a transform and nothing else. */
  const cursor = () => {
    const el = document.createElement('div');
    el.className = 'fx-readout';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);

    let label = '';
    let width = 0, height = 0;
    let x = pointer.x, y = pointer.y;

    const resolve = target => {
      if (!target || typeof target.closest !== 'function') return '';
      const tagged = target.closest('[data-cursor]');
      if (tagged) return tagged.getAttribute('data-cursor') || '';
      if (target.closest('.work-item, .work-row, .record-row')) return 'view';
      const link = target.closest('a');
      if (link) {
        if (link.classList.contains('role-btn')) return 'enter';
        const href = link.getAttribute('href') || '';
        if (href.startsWith('#')) return 'jump';
        if (href.startsWith('mailto:')) return 'mail';
        return 'open';
      }
      if (target.closest('button')) return 'press';
      return '';
    };

    const onMove = event => {
      const next = resolve(event.target);
      if (next === label) return;
      label = next;
      el.textContent = label;
      el.classList.toggle('on', Boolean(label));
      if (label) { width = el.offsetWidth; height = el.offsetHeight; }
    };
    const onLeave = () => {
      label = '';
      el.classList.remove('on');
    };
    addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);

    tickers.push(() => {
      if (!pointer.seen) return;
      x += (pointer.x - x) * CONFIG.cursor.follow;
      y += (pointer.y - y) * CONFIG.cursor.follow;
      let px = x + CONFIG.cursor.offset;
      let py = y + CONFIG.cursor.offset;
      if (width && px + width > innerWidth - 8) px = x - width - 12;
      if (height && py + height > innerHeight - 8) py = y - height - 12;
      el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
    });

    return () => {
      el.remove();
      removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  };

  /* ---- layer 2: block-cell text reveal ----
     Wraps each glyph of every text node in place, so nested styling
     (<em>, .cond, links) survives. The element is restored to its
     original markup once the last cell has resolved. */
  const cells = () => {
    const targets = [...document.querySelectorAll('[data-reveal="cells"]')];
    if (!targets.length || !('IntersectionObserver' in window)) return;

    const timers = new Set();

    const run = el => {
      if (el.dataset.fxSplit) return;
      el.dataset.fxSplit = '1';
      const original = el.innerHTML;
      el.setAttribute('aria-label', el.textContent.trim().replace(/\s+/g, ' '));

      let index = 0;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);

      nodes.forEach(node => {
        if (!node.nodeValue.trim()) return;
        const fragment = document.createDocumentFragment();
        for (const char of node.nodeValue) {
          if (/\s/.test(char)) { fragment.appendChild(document.createTextNode(char)); continue; }
          const span = document.createElement('span');
          span.className = 'fx-cell';
          span.style.setProperty('--i', Math.min(index++, CONFIG.cells.staggerCap));
          span.textContent = char;
          fragment.appendChild(span);
        }
        node.replaceWith(fragment);
      });

      const total = CONFIG.cells.hold + Math.min(index, CONFIG.cells.staggerCap) * 22 + 340;
      const timer = setTimeout(() => {
        el.innerHTML = original;
        el.removeAttribute('aria-label');
        delete el.dataset.fxSplit;
        timers.delete(timer);
      }, total);
      timers.add(timer);
    };

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        run(entry.target);
      });
    }, { threshold: .35 });

    targets.forEach(el => observer.observe(el));
    return () => { observer.disconnect(); timers.forEach(timer => clearTimeout(timer)); };
  };

  /* ---- layer 3: hover-follow preview ----
     Reads the image path from [data-preview]; the box is measured
     once per image load, never inside the loop. */
  const preview = () => {
    const items = [...document.querySelectorAll('[data-preview]')];
    if (!items.length) return;

    const box = document.createElement('div');
    box.className = 'fx-preview';
    box.setAttribute('aria-hidden', 'true');
    const image = new Image();
    image.alt = '';
    image.decoding = 'async';
    box.appendChild(image);
    document.body.appendChild(box);

    let active = false, src = '';
    let width = 0, height = 0;
    let x = pointer.x, y = pointer.y;

    const show = item => {
      const next = item.getAttribute('data-preview');
      if (!next) return;
      if (next !== src) { src = next; image.src = next; }
      active = true;
      box.classList.add('on');
    };
    const hide = () => { active = false; box.classList.remove('on'); };

    const listeners = [];
    items.forEach(item => {
      const enter = () => show(item);
      const leave = hide;
      item.addEventListener('pointerenter', enter);
      item.addEventListener('pointerleave', leave);
      item.addEventListener('focusin', enter);
      item.addEventListener('focusout', leave);
      listeners.push([item, enter, leave]);
    });

    image.addEventListener('load', () => {
      const rect = box.getBoundingClientRect();
      width = rect.width; height = rect.height;
    });

    tickers.push(() => {
      if (!active || !pointer.seen) return;
      x += (pointer.x - x) * CONFIG.preview.follow;
      y += (pointer.y - y) * CONFIG.preview.follow;
      const px = Math.max(8, Math.min(innerWidth - (width || 300) - 8, x + CONFIG.preview.offset));
      const py = Math.max(8, Math.min(innerHeight - (height || 188) - 8, y + CONFIG.preview.offset));
      box.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
    });

    return () => {
      box.remove();
      listeners.forEach(([item, enter, leave]) => {
        item.removeEventListener('pointerenter', enter);
        item.removeEventListener('pointerleave', leave);
        item.removeEventListener('focusin', enter);
        item.removeEventListener('focusout', leave);
      });
    };
  };

  /* ---- layer 4: scroll progress ---- */
  const progress = () => {
    const rail = document.createElement('div');
    rail.className = 'fx-progress';
    rail.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('span');
    rail.appendChild(fill);
    document.body.appendChild(rail);

    let queued = false;
    const update = () => {
      queued = false;
      const max = document.documentElement.scrollHeight - innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
      fill.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };
    const request = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    };
    addEventListener('scroll', request, { passive: true });
    addEventListener('resize', request, { passive: true });
    update();

    return () => {
      rail.remove();
      removeEventListener('scroll', request);
      removeEventListener('resize', request);
    };
  };

  const init = () => {
    if (reduce.matches) return;
    if (CONFIG.cursor.on && !coarse.matches) teardowns.push(cursor());
    if (CONFIG.cells.on) teardowns.push(cells());
    if (CONFIG.preview.on && !coarse.matches) teardowns.push(preview());
    if (CONFIG.progress.on) teardowns.push(progress());
    start();
  };

  const off = () => {
    stop();
    tickers.length = 0;
    while (teardowns.length) {
      try { teardowns.pop()(); } catch (error) { console.warn('instrument: teardown', error); }
    }
  };

  reduce.addEventListener('change', () => { off(); init(); });
  window.INSTRUMENT = { config: CONFIG, off, on: init };
  init();
})();
