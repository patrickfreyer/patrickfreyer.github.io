// Home page behaviour: split-flap name and counters, Denver clock, filters, hover peek,
// the hero postcard stack, the jump palette, postcard flipping, the boarding-pass tilt and scroll reveals.
document.documentElement.classList.add('js');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/** Flip a tile through random glyphs, settling on its data-final letter. */
function flap(tile: HTMLElement, delay: number, turns: number, pool = GLYPHS) {
  const final = tile.dataset.final ?? tile.textContent ?? '';
  let n = 0;
  window.setTimeout(function step() {
    if (n++ >= turns) { tile.textContent = final; return; }
    tile.textContent = pool[Math.floor(Math.random() * pool.length)];
    tile.classList.remove('flip'); void tile.offsetWidth; tile.classList.add('flip');
    window.setTimeout(step, 55 + Math.random() * 30);
  }, delay);
}

const nameTiles = [...document.querySelectorAll<HTMLElement>('.flap-name .tile')];
if (!reduced) nameTiles.forEach((t, i) => flap(t, 120 + i * 70, 6 + Math.floor(Math.random() * 6)));

// Counters: turn "464" into three tiles that roll digits, then settle
for (const el of document.querySelectorAll<HTMLElement>('.flaps')) {
  const text = el.dataset.flap ?? el.textContent ?? '';
  el.setAttribute('aria-label', text);
  el.textContent = '';
  [...text].forEach((ch, i) => {
    const t = document.createElement('span');
    t.className = 'tile'; t.dataset.final = ch; t.textContent = reduced ? ch : '0'; t.setAttribute('aria-hidden', 'true');
    el.appendChild(t);
    if (!reduced) flap(t, 900 + i * 90, 8 + i * 2, '0123456789');
  });
}

// Status labels on the board scramble once when they scroll into view
const scrambling = new WeakMap<HTMLElement, number>();
const scramble = (el: HTMLElement) => {
  // the settled text is kept on the element, so two overlapping scrambles cannot capture a garbled one
  if (!el.dataset.text || !scrambling.has(el)) el.dataset.text = el.textContent ?? '';
  const final = el.dataset.text;
  window.clearInterval(scrambling.get(el));
  let n = 0;
  const id = window.setInterval(() => {
    n++;
    el.textContent = [...final].map((c, i) => (c === ' ' || i < n - 3 ? c : GLYPHS[Math.floor(Math.random() * 26)])).join('');
    if (n > final.length + 3) { el.textContent = final; window.clearInterval(id); scrambling.delete(el); }
  }, 45);
  scrambling.set(el, id);
};

// Denver local time, like the clock over a departures board
const clock = document.getElementById('clock');
const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', hour: '2-digit', minute: '2-digit', hour12: false });
const tick = () => { if (clock) clock.textContent = fmt.format(new Date()); };
tick();
window.setInterval(tick, 10_000);

// Filters
const buttons = [...document.querySelectorAll<HTMLButtonElement>('.filters button')];
const rows = [...document.querySelectorAll<HTMLElement>('.rows .row')];
rows.forEach((r, i) => r.style.setProperty('--i', String(i % 2)));
for (const b of buttons) {
  b.addEventListener('click', () => {
    const g = b.dataset.group;
    for (const o of buttons) o.setAttribute('aria-pressed', String(o === b));
    let i = 0;
    for (const r of rows) {
      r.hidden = g !== 'all' && r.dataset.group !== g;
      if (!r.hidden && !reduced) { const st = r.querySelector<HTMLElement>('.st-text'); if (st) window.setTimeout(() => scramble(st), i++ * 60); }
    }
  });
}

// Hover peek: a larger preview that flaps open next to the pointer
const peek = document.querySelector<HTMLElement>('.peek');
const peekImg = peek?.querySelector('img');
if (peek && peekImg && finePointer) {
  const W = 360, H = 225, GAP = 28;
  let raf = 0;
  const place = (e: PointerEvent) => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const flip = e.clientX + GAP + W > window.innerWidth - 16;
      const x = flip ? e.clientX - GAP - W : e.clientX + GAP;
      const y = Math.min(Math.max(e.clientY - H / 2, 76), window.innerHeight - H - 16);
      peek.style.setProperty('--x', `${x}px`);
      peek.style.setProperty('--y', `${y}px`);
    });
  };
  for (const s of document.querySelectorAll<HTMLElement>('.row summary')) {
    const src = s.querySelector('img')?.getAttribute('src');
    s.addEventListener('pointerenter', (e) => {
      if (s.parentElement?.hasAttribute('open') || !src) return;
      if (peekImg.getAttribute('src') !== src) peekImg.src = src;
      place(e);
      peek.classList.add('on');
    });
    s.addEventListener('pointermove', place);
    s.addEventListener('pointerleave', () => peek.classList.remove('on'));
    s.addEventListener('click', () => peek.classList.remove('on'));
  }
}

// Jump palette: press "/" (or Cmd/Ctrl-K, or Option-Space like JumpKey)
const dlg = document.querySelector<HTMLDialogElement>('dialog.jump');
if (dlg) {
  const input = dlg.querySelector('input')!;
  const items = [...dlg.querySelectorAll<HTMLLIElement>('.jump-list li')];
  let sel = 0;
  const visible = () => items.filter((li) => !li.hidden);
  const select = (i: number) => {
    const v = visible(); if (!v.length) return;
    sel = (i + v.length) % v.length;
    items.forEach((li) => li.setAttribute('aria-selected', 'false'));
    v[sel].setAttribute('aria-selected', 'true');
    v[sel].scrollIntoView({ block: 'nearest' });
  };
  const filter = () => {
    const words = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    for (const li of items) li.hidden = !words.every((w) => (li.dataset.q ?? '').includes(w));
    select(0);
  };
  const go = (li?: HTMLLIElement) => {
    if (!li) return;
    const href = li.dataset.href ?? '';
    dlg.close();
    if (li.dataset.ext) { window.open(href, '_blank', 'noopener'); return; }
    if (href.startsWith('#')) {
      const t = document.querySelector<HTMLElement>(href);
      if (t?.classList.contains('row')) {
        for (const b of buttons) if (b.dataset.group === 'all') b.click();
        const pc = t.querySelector<HTMLElement>('.postcard'); if (pc && window.matchMedia('(min-width: 761px)').matches) window.setTimeout(() => turn(pc, true), 500);
        t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash');
      }
      t?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', href);
      return;
    }
    window.location.href = href;
  };
  const open = () => { if (dlg.open) return; input.value = ''; filter(); dlg.showModal(); input.focus(); };
  document.querySelectorAll('[data-jump]').forEach((b) => b.addEventListener('click', open));
  document.addEventListener('keydown', (e) => {
    const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName));
    if ((e.key === '/' && !typing) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.altKey && e.code === 'Space')) {
      e.preventDefault(); open();
    }
  });
  input.addEventListener('input', filter);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); select(sel + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); select(sel - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); go(visible()[sel]); }
  });
  items.forEach((li) => {
    li.addEventListener('click', () => go(li));
    li.addEventListener('pointermove', () => { const i = visible().indexOf(li); if (i !== sel) select(i); });
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
}

// Boarding pass: tilt toward the pointer with a moving sheen
const pass = document.querySelector<HTMLElement>('[data-tilt]');
if (pass && finePointer && !reduced) {
  pass.addEventListener('pointermove', (e) => {
    const r = pass.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    pass.classList.add('tilting');
    pass.style.transform = `perspective(1200px) rotateX(${(0.5 - y) * 6}deg) rotateY(${(x - 0.5) * 8}deg) translateY(-3px)`;
    pass.style.setProperty('--gx', `${x * 100}%`);
    pass.style.setProperty('--gy', `${y * 100}%`);
  });
  pass.addEventListener('pointerleave', () => { pass.classList.remove('tilting'); pass.style.transform = ''; });
}

// Reveal sections as they scroll in; scramble the board's status labels once
const io = new IntersectionObserver((entries) => {
  for (const en of entries) {
    if (!en.isIntersecting) continue;
    const el = en.target as HTMLElement;
    el.classList.add('in');
    io.unobserve(el);
    if (el.id === 'board' && !reduced) el.querySelectorAll<HTMLElement>('.st-text').forEach((s, i) => window.setTimeout(() => scramble(s), 300 + i * 70));
  }
}, { threshold: 0, rootMargin: '0px 0px -12% 0px' });
document.querySelectorAll('[data-reveal], .rows .row').forEach((el) => io.observe(el));

// Ghost maps: their fade-and-draw cycle runs only while they are on screen
const ghostIo = new IntersectionObserver((entries) => {
  for (const en of entries) en.target.classList.toggle('on', en.isIntersecting);
}, { threshold: 0 });
document.querySelectorAll('.ghost').forEach((el) => ghostIo.observe(el));

// Arriving with a project anchor (#p-WRW): open that row
if (location.hash.startsWith('#p-')) { const pc = document.querySelector<HTMLElement>(`${location.hash} .postcard`); if (pc && window.matchMedia('(min-width: 761px)').matches) window.setTimeout(() => turn(pc, true), 600); }

// Postcards: click (or Enter) turns a card over; the hidden face is inert so tabbing skips it
const desktop = () => window.matchMedia('(min-width: 761px)').matches;
const cards = [...document.querySelectorAll<HTMLElement>('.postcard')];
const syncInert = (card: HTMLElement) => {
  const on = card.classList.contains('flipped');
  const front = card.querySelector<HTMLElement>('.pc-front'), back = card.querySelector<HTMLElement>('.pc-back');
  if (!desktop()) { front?.removeAttribute('inert'); back?.removeAttribute('inert'); return; }
  front?.toggleAttribute('inert', on); back?.toggleAttribute('inert', !on);
};
const turn = (card: HTMLElement, flip?: boolean) => {
  if (!desktop()) return;
  card.classList.toggle('flipped', flip ?? !card.classList.contains('flipped'));
  syncInert(card);
};
for (const c of cards) {
  syncInert(c);
  c.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) return; turn(c); });
  c.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === c) { e.preventDefault(); turn(c); } });
}
window.matchMedia('(min-width: 761px)').addEventListener('change', () => cards.forEach(syncInert));

// Hero stack: the top postcard is tossed to the bottom every few seconds, or when clicked or flicked
interface Card { code: string; name: string; greet: string; gate: string; href: string; ext: boolean }
const stackEl = document.getElementById('stack');
const stackData: Card[] = JSON.parse(document.getElementById('stack-data')?.textContent ?? '[]');
if (stackEl && stackData.length) {
  const items = [...stackEl.querySelectorAll<HTMLElement>('.sc')];
  const cap = document.getElementById('stack-cap') as HTMLAnchorElement;
  const capName = cap.querySelector<HTMLElement>('.cap-name')!, capGate = cap.querySelector<HTMLElement>('.cap-gate')!;
  let order = items.map((_, i) => i);
  let busy = false, timer = 0, paused = false;
  const VISIBLE = 5, DWELL = 4800;
  const layout = () => order.forEach((idx, pos) => {
    const el = items[idx];
    el.dataset.pos = String(pos);
    el.style.zIndex = String(items.length - pos);
    el.classList.toggle('deep', pos >= VISIBLE);
    el.setAttribute('aria-hidden', pos === 0 ? 'false' : 'true');
  });
  const caption = () => {
    const c = stackData[order[0]];
    capName.textContent = c.name;
    capGate.innerHTML = `${c.gate} <span aria-hidden="true">→</span>`;
    cap.href = c.href;
    if (c.ext) { cap.target = '_blank'; cap.rel = 'noopener noreferrer'; } else { cap.removeAttribute('target'); cap.removeAttribute('rel'); }
    if (!reduced) scramble(capName);
  };
  const toss = (dx = 1, dy = -0.15) => {
    if (busy) return;
    busy = true;
    const top = items[order[0]];
    const done = () => {
      order = [...order.slice(1), order[0]];
      top.classList.add('no-t'); top.classList.remove('toss');
      top.style.transform = ''; top.style.opacity = '';
      layout(); void top.offsetWidth; top.classList.remove('no-t');
      caption(); busy = false; arm();
    };
    if (reduced) { done(); return; }
    top.classList.add('toss');
    top.style.transform = `translate(${dx * 115}%, ${dy * 100}%) rotate(${dx * 16}deg)`;
    top.style.opacity = '0';
    window.setTimeout(done, 500);
  };
  const arm = () => { window.clearTimeout(timer); if (!paused && !reduced) timer = window.setTimeout(() => toss(), DWELL); };
  const wrap = stackEl.closest('.stack-wrap')!;
  wrap.addEventListener('pointerenter', () => { paused = true; window.clearTimeout(timer); });
  wrap.addEventListener('pointerleave', () => { paused = false; arm(); });
  document.addEventListener('visibilitychange', () => { paused = document.hidden; arm(); });

  // drag the top card; a short drag or a plain click tosses it
  let sx = 0, sy = 0, dragging = false, moved = false;
  stackEl.addEventListener('pointerdown', (e) => {
    const top = items[order[0]];
    if (busy || !(e.target as HTMLElement).closest('.sc') || (e.target as HTMLElement).closest('.sc') !== top) return;
    dragging = true; moved = false; sx = e.clientX; sy = e.clientY;
    top.classList.add('no-t'); top.setPointerCapture(e.pointerId);
  });
  stackEl.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
    items[order[0]].style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 18}deg)`;
  });
  const end = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    const top = items[order[0]];
    top.classList.remove('no-t');
    const dx = e.clientX - sx, dy = e.clientY - sy, w = stackEl.clientWidth;
    if (!moved || Math.hypot(dx, dy) > w * 0.18) toss(moved ? Math.sign(dx || 1) : 1, moved ? dy / w : -0.15);
    else top.style.transform = '';
  };
  stackEl.addEventListener('pointerup', end);
  stackEl.addEventListener('pointercancel', end);
  layout(); arm();
}
