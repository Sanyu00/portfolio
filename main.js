// Motion: scroll reveals, count-ups, the dock's sliding pill, button ripples and the cursor-lit grid.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- count-ups ---------- */
const countUp = (el) => {
  const target = parseFloat(el.dataset.count);
  const decimals = parseInt(el.dataset.decimals || '0', 10);
  const comma = el.dataset.format === 'comma';
  const fmt = (v) => (comma ? Math.round(v).toLocaleString('en-GB') : v.toFixed(decimals));
  if (reduce) { el.textContent = fmt(target); return; }
  const start = performance.now();
  const dur = 1400;
  const tick = (now) => {
    const t = Math.min(1, (now - start) / dur);
    el.textContent = fmt(target * (1 - Math.pow(1 - t, 4)));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

/* ---------- reveals ---------- */
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in');
    e.target.querySelectorAll('[data-count]').forEach(countUp);
    io.unobserve(e.target);
  });
}, { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));

/* ---------- dock: active section and sliding pill ---------- */
const dock = document.querySelector('[data-dock]');
const links = [...dock.querySelectorAll('a')];
const pill = dock.querySelector('.dock__pill');
const setActive = (link) => {
  links.forEach((a) => a.classList.toggle('is-active', a === link));
  links.forEach((a) => a.removeAttribute('aria-current'));
  link.setAttribute('aria-current', 'location');
  pill.style.setProperty('--x', `${link.offsetLeft - links[0].offsetLeft}px`);
};
const sections = links.map((a) => document.querySelector(a.getAttribute('href')));
const spy = () => {
  const y = window.scrollY + window.innerHeight * 0.35;
  let current = links[0];
  sections.forEach((s, i) => { if (s && i > 0 && s.getBoundingClientRect().top + window.scrollY <= y) current = links[i]; });
  if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) current = links[links.length - 1];
  if (!current.classList.contains('is-active') || !pill.style.getPropertyValue('--x')) setActive(current);
};
let spyTick = false;
window.addEventListener('scroll', () => {
  if (spyTick) return;
  spyTick = true;
  requestAnimationFrame(() => { spy(); spyTick = false; });
}, { passive: true });
window.addEventListener('resize', spy);
spy();

/* ---------- project rows open and close ---------- */
document.querySelectorAll('.project__head').forEach((head) => {
  const body = document.getElementById(head.getAttribute('aria-controls'));
  const row = head.closest('.project');
  head.addEventListener('click', () => {
    const open = head.getAttribute('aria-expanded') !== 'true';
    head.setAttribute('aria-expanded', String(open));
    body.hidden = !open;
    row.classList.toggle('is-open', open);
  });
});

/* ---------- button ripples ---------- */
document.querySelectorAll('[data-ripple]').forEach((btn) => {
  btn.addEventListener('pointerdown', (e) => {
    if (reduce) return;
    const r = btn.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2;
    const dot = document.createElement('span');
    dot.className = 'ripple';
    dot.style.width = dot.style.height = `${size}px`;
    dot.style.left = `${e.clientX - r.left - size / 2}px`;
    dot.style.top = `${e.clientY - r.top - size / 2}px`;
    btn.appendChild(dot);
    dot.addEventListener('animationend', () => dot.remove(), { once: true });
  });
});

/* ---------- cursor-lit grid ---------- */
(() => {
  const canvas = document.querySelector('.gridfx');
  const ctx = canvas.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const cell = parseFloat(css.getPropertyValue('--cell')) || 56;
  const lineColor = css.getPropertyValue('--color-grid').trim();
  const glow = css.getPropertyValue('--color-accent').trim();
  const fine = matchMedia('(pointer: fine)').matches;
  const lit = new Map(); // "col,row" -> strength 0..1
  let w = 0, h = 0, dpr = 1, running = false, offY = 0;

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  };

  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    offY = -(window.scrollY % cell);
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0.5; x <= w; x += cell) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = offY + 0.5; y <= h; y += cell) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
    const rowShift = Math.floor(window.scrollY / cell);
    lit.forEach((s, key) => {
      const [c, r] = key.split(',').map(Number);
      const x = c * cell, y = (r - rowShift) * cell + offY;
      if (y < -cell || y > h) return;
      ctx.globalAlpha = s * 0.22;
      ctx.fillStyle = glow;
      ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      ctx.globalAlpha = s * 0.9;
      ctx.strokeStyle = glow;
      ctx.strokeRect(x + 1.5, y + 1.5, cell - 3, cell - 3);
    });
    ctx.globalAlpha = 1;
  };

  const loop = () => {
    lit.forEach((s, k) => { const n = s - 0.025; if (n <= 0) lit.delete(k); else lit.set(k, n); });
    draw();
    if (lit.size && !document.hidden) requestAnimationFrame(loop); else running = false;
  };
  const kick = () => { if (!running) { running = true; requestAnimationFrame(loop); } };

  window.addEventListener('resize', resize);
  window.addEventListener('scroll', () => { if (!running) draw(); }, { passive: true });
  if (fine && !reduce) {
    window.addEventListener('pointermove', (e) => {
      const c = Math.floor(e.clientX / cell);
      const r = Math.floor((e.clientY + window.scrollY) / cell);
      lit.set(`${c},${r}`, 1);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dc, dr]) => {
        const k = `${c + dc},${r + dr}`;
        lit.set(k, Math.max(lit.get(k) || 0, 0.45));
      });
      kick();
    }, { passive: true });
  }
  resize();
})();
