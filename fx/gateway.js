/* ============================================================
   fx/gateway.js  -  index.html signature
   Boot wordmark fills with boot progress (konrad-style intro),
   then an ambient signal wave behind the gateway retunes to the
   hovered/focused track and retints the page accent.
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

  /* ---- ambient signal wave ---- */
  const canvas = document.createElement('canvas');
  canvas.className = 'gw-signal';
  canvas.setAttribute('aria-hidden', 'true');
  gateway.prepend(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const TRACKS = {
    'ai-ml':         { freq: 1.15, amp: .085, speed: .00020, harm: 2.0 },
    'ai-automation': { freq: 2.30, amp: .105, speed: .00075, harm: 3.0 },
    'founder':       { freq: .75,  amp: .140, speed: .00014, harm: 2.0 },
    'fullstack':     { freq: 1.70, amp: .115, speed: .00042, harm: 4.0 },
    'fde':           { freq: 2.90, amp: .080, speed: .00058, harm: 2.0 }
  };
  const IDLE = { freq: 1.0, amp: .055, speed: .00018, harm: 2.0 };
  const GREEN = { r: 74, g: 222, b: 128 };

  let target = IDLE;
  let targetColor = GREEN;
  let wave = { ...IDLE };
  let color = { ...GREEN };
  let width = 0, height = 0, dpr = 1;
  let raf = 0;
  let running = false;

  const lerp = (a, b, k) => a + (b - a) * k;
  const mix = (a, b, k) => ({ r: lerp(a.r, b.r, k), g: lerp(a.g, b.g, k), b: lerp(a.b, b.b, k) });

  const hexToRgb = hex => {
    const value = hex.replace('#', '').trim();
    if (value.length !== 6) return GREEN;
    return {
      r: parseInt(value.slice(0, 2), 16),
      g: parseInt(value.slice(2, 4), 16),
      b: parseInt(value.slice(4, 6), 16)
    };
  };

  const resize = () => {
    const rect = gateway.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(gateway);
  else addEventListener('resize', resize);

  const draw = now => {
    raf = requestAnimationFrame(draw);
    wave.freq = lerp(wave.freq, target.freq, .045);
    wave.amp = lerp(wave.amp, target.amp, .045);
    wave.speed = lerp(wave.speed, target.speed, .045);
    wave.harm = lerp(wave.harm, target.harm, .045);
    color = mix(color, targetColor, .045);

    ctx.clearRect(0, 0, width, height);

    const mid = height * .30;
    const taper = t => Math.sin(Math.PI * t);
    const lines = [
      { alpha: .30, scale: 1, phase: 0 },
      { alpha: .14, scale: 1.9, phase: 1.7 },
      { alpha: .07, scale: 3.1, phase: 3.1 }
    ];

    lines.forEach(line => {
      ctx.beginPath();
      for (let x = 0; x <= width; x += 2) {
        const t = x / width;
        const angle = t * Math.PI * 2 * wave.freq * line.scale + now * wave.speed * line.scale + line.phase;
        const y = mid
          + Math.sin(angle) * wave.amp * height * taper(t)
          + Math.sin(angle * 2.7 - now * wave.speed * .7) * wave.amp * height * .32 * taper(t)
          + Math.sin(angle * wave.harm + now * wave.speed * .35) * wave.amp * height * .16;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(${color.r | 0},${color.g | 0},${color.b | 0},${line.alpha})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    });
  };

  const start = () => {
    if (running || document.hidden) return;
    running = true;
    raf = requestAnimationFrame(draw);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
    raf = 0;
  };

  if (gateway.classList.contains('show')) start();
  else {
    const observer = new MutationObserver(() => {
      if (!gateway.classList.contains('show')) return;
      observer.disconnect();
      start();
    });
    observer.observe(gateway, { attributes: true, attributeFilter: ['class'] });
  }
  document.addEventListener('visibilitychange', () => { document.hidden ? stop() : (gateway.classList.contains('show') && start()); });

  /* ---- retune on hover / focus, adopt the track accent ---- */
  const root = document.documentElement;
  const retint = hex => {
    const rgb = hexToRgb(hex);
    root.style.setProperty('--accent', hex);
    root.style.setProperty('--accent-dim', `rgba(${rgb.r},${rgb.g},${rgb.b},.14)`);
    root.style.setProperty('--accent-line', `rgba(${rgb.r},${rgb.g},${rgb.b},.42)`);
    targetColor = rgb;
  };
  const reset = () => {
    target = IDLE;
    targetColor = GREEN;
    root.style.removeProperty('--accent');
    root.style.removeProperty('--accent-dim');
    root.style.removeProperty('--accent-line');
  };

  document.querySelectorAll('.role-btn').forEach(button => {
    const tune = () => {
      target = TRACKS[button.dataset.role] || IDLE;
      const accent = getComputedStyle(button).getPropertyValue('--rc').trim();
      if (accent) retint(accent);
    };
    button.addEventListener('pointerenter', tune);
    button.addEventListener('focus', tune);
  });
  document.querySelector('.roles')?.addEventListener('pointerleave', reset);
})();
