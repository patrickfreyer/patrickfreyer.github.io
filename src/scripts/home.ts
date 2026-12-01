// Home page behaviour: split-flap name, Denver clock, project filters.
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/** Flip a tile through random glyphs, settling on its data-final letter. */
function flap(tile: HTMLElement, delay: number, turns: number) {
  const final = tile.dataset.final ?? tile.textContent ?? '';
  let n = 0;
  window.setTimeout(function step() {
    if (n++ >= turns) { tile.textContent = final; return; }
    tile.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
    tile.classList.remove('flip'); void tile.offsetWidth; tile.classList.add('flip');
    window.setTimeout(step, 55 + Math.random() * 30);
  }, delay);
}

const tiles = [...document.querySelectorAll<HTMLElement>('.flap-name .tile')];
if (!reduced) tiles.forEach((t, i) => flap(t, 120 + i * 70, 6 + Math.floor(Math.random() * 6)));

// Denver local time, like the clock over a departures board
const clock = document.getElementById('clock');
const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', hour: '2-digit', minute: '2-digit', hour12: false });
const tick = () => { if (clock) clock.textContent = fmt.format(new Date()); };
tick();
window.setInterval(tick, 10_000);

// Filters
const buttons = [...document.querySelectorAll<HTMLButtonElement>('.filters button')];
const rows = [...document.querySelectorAll<HTMLElement>('.rows .row')];
for (const b of buttons) {
  b.addEventListener('click', () => {
    const g = b.dataset.group;
    for (const o of buttons) o.setAttribute('aria-pressed', String(o === b));
    for (const r of rows) r.hidden = g !== 'all' && r.dataset.group !== g;
  });
}
