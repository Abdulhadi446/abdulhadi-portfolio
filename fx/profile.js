/* ============================================================
   fx/profile.js  -  abdulhadi-junaid.html signature
   A fixed editorial index lamp in the right margin: four section
   stops, the active one lit, a lamp that slides as you read.
   Optional: without it the page is unchanged.
   ============================================================ */
(() => {
  'use strict';
  if (window.__isBot || document.documentElement.classList.contains('bot')) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const STOPS = [
    { id: 'work', label: 'Work' },
    { id: 'skills', label: 'Skills' },
    { id: 'record', label: 'Record' },
    { id: 'contact', label: 'Contact' }
  ].map(stop => ({ ...stop, section: document.getElementById(stop.id) }))
    .filter(stop => stop.section);
  if (STOPS.length < 2) return;

  const rail = document.createElement('nav');
  rail.className = 'fx-index';
  rail.setAttribute('aria-label', 'Section index');

  STOPS.forEach(stop => {
    const link = document.createElement('a');
    link.className = 'fx-index-item';
    link.href = '#' + stop.id;
    link.innerHTML = '<span class="fx-index-tick" aria-hidden="true"></span><span class="fx-index-label"></span>';
    link.querySelector('.fx-index-label').textContent = stop.label;
    link.addEventListener('click', event => {
      event.preventDefault();
      stop.section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      history.replaceState(null, '', '#' + stop.id);
    });
    stop.link = link;
    rail.appendChild(link);
  });

  const lamp = document.createElement('span');
  lamp.className = 'fx-index-lamp';
  lamp.setAttribute('aria-hidden', 'true');
  rail.appendChild(lamp);
  document.body.appendChild(rail);

  let active = -1;
  const place = index => {
    if (index === active) return;
    active = index;
    STOPS.forEach((stop, i) => {
      stop.link.classList.toggle('active', i === index);
      if (i === index) stop.link.setAttribute('aria-current', 'true');
      else stop.link.removeAttribute('aria-current');
    });
    const link = STOPS[index]?.link;
    if (!link) return;
    const offset = link.offsetTop + link.offsetHeight / 2;
    lamp.style.transform = `translateY(${offset}px)`;
  };

  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const index = STOPS.findIndex(stop => stop.section === entry.target);
      if (index >= 0) place(index);
    });
  }, { rootMargin: '-42% 0px -50% 0px' });
  STOPS.forEach(stop => io.observe(stop.section));

  place(0);
  addEventListener('resize', () => { const index = active; active = -1; place(index); }, { passive: true });
})();
