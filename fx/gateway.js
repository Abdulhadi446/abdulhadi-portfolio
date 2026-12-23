/* ============================================================
   fx/gateway.js  -  index.html signature
   Boot wordmark fills with boot progress, track hover retints the
   page and tunes the WebGL core (fx/gateway-gl.js), and the role
   cards tilt in 3D toward the pointer.
   Optional: without it the gateway is unchanged.
   ============================================================ */
(() => {
  'use strict';
  if (window.__isBot || document.documentElement.classList.contains('bot')) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const gateway = document.getElementById('gateway');
  if (!gateway) return;

  /* ---- boot wordmark, filled by progress ---- */
  const boot = document.getElementById('boot');
  const pct = document.getElementById('bootPct');
  const term = boot?.querySelector('.boot-term');
  if (term && pct) {
    const mark = document.createElement('div');
    mark.className = 'boot-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.innerHTML = '<span>ABDULHADI</span>';
    term.appendChild(mark);
    const sync = () => {
      const value = parseFloat(pct.textContent) || 0;
      mark.style.setProperty('--p', (value / 100).toFixed(3));
    };
    new MutationObserver(sync).observe(pct, { childList: true, characterData: true, subtree: true });
    sync();
  }

  /* ---- track tuning: retint the page, tune the WebGL core ---- */
  const root = document.documentElement;
  const GREEN = '#4ade80';
  const TENSION = {
    'ai-ml': .32,
    'ai-automation': .78,
    'founder': .18,
    'fullstack': .58,
    'fde': .70
  };
  const hexToRgb = hex => {
    const value = (hex || '').replace('#', '').trim();
    if (value.length !== 6) return { r: 74, g: 222, b: 128 };
    return {
      r: parseInt(value.slice(0, 2), 16),
      g: parseInt(value.slice(2, 4), 16),
      b: parseInt(value.slice(4, 6), 16)
    };
  };
  const signal = (hex, tension) => {
    const rgb = hexToRgb(hex);
    document.dispatchEvent(new CustomEvent('tracktune', {
      detail: { rgb: [rgb.r / 255, rgb.g / 255, rgb.b / 255], tension }
    }));
  };
  const tune = button => {
    const role = button.dataset.role;
    const accent = getComputedStyle(button).getPropertyValue('--rc').trim() || GREEN;
    const rgb = hexToRgb(accent);
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--accent-dim', `rgba(${rgb.r},${rgb.g},${rgb.b},.14)`);
    root.style.setProperty('--accent-line', `rgba(${rgb.r},${rgb.g},${rgb.b},.42)`);
    signal(accent, TENSION[role] ?? .25);
  };
  const reset = () => {
    root.style.removeProperty('--accent');
    root.style.removeProperty('--accent-dim');
    root.style.removeProperty('--accent-line');
    signal(GREEN, .25);
  };
  document.querySelectorAll('.role-btn').forEach(button => {
    button.addEventListener('pointerenter', () => tune(button));
    button.addEventListener('focus', () => tune(button));
  });
  document.querySelector('.roles')?.addEventListener('pointerleave', reset);

  /* ---- 3D card stage: the deck leans toward the pointer ---- */
  const stage = document.querySelector('.roles');
  const cards = [...document.querySelectorAll('.role-btn')];
  if (!stage || !cards.length) return;

  let stageW = 1, stageH = 1;
  let centers = [];
  let targetX = 0, targetY = 0, currentX = 0, currentY = 0;

  const measure = () => {
    cards.forEach(card => { card.style.transform = ''; });
    const stageRect = stage.getBoundingClientRect();
    stageW = Math.max(1, stageRect.width);
    stageH = Math.max(1, stageRect.height);
    centers = cards.map(card => {
      const rect = card.getBoundingClientRect();
      return {
        x: rect.left - stageRect.left + rect.width / 2,
        y: rect.top - stageRect.top + rect.height / 2
      };
    });
  };
  measure();
  addEventListener('resize', measure, { passive: true });

  stage.addEventListener('pointermove', event => {
    const rect = stage.getBoundingClientRect();
    targetX = (event.clientX - rect.left) / rect.width - .5;
    targetY = (event.clientY - rect.top) / rect.height - .5;
  }, { passive: true });
  stage.addEventListener('pointerleave', () => { targetX = 0; targetY = 0; });

  const lean = () => {
    requestAnimationFrame(lean);
    currentX += (targetX - currentX) * .07;
    currentY += (targetY - currentY) * .07;
    if (document.hidden) return;

    const pointerX = (currentX + .5) * stageW;
    const pointerY = (currentY + .5) * stageH;
    cards.forEach((card, index) => {
      const center = centers[index];
      if (!center) return;
      const dx = (pointerX - center.x) / stageW;
      const dy = (pointerY - center.y) / stageH;
      const fall = Math.max(0, 1 - Math.hypot(dx, dy) * 1.5);
      const lift = card.matches(':hover, :focus-visible') ? -3 : 0;
      card.style.transform =
        `perspective(1000px) translateY(${lift}px) ` +
        `rotateX(${(dy * 5 * fall).toFixed(2)}deg) ` +
        `rotateY(${(dx * 7 * fall).toFixed(2)}deg) ` +
        `translateZ(${(fall * 12).toFixed(1)}px)`;
    });
  };
  lean();
})();
