import { Plan, N, PENCILS, BODY, inBody, goal, score, draw, SHAPES } from './beams.js';
const $ = id => document.getElementById(id), view = $('film'), pen = view.getContext('2d'), S = view.width, WIDE = 1.3; // the film reaches 1.3 body-units from the middle
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const px = v => (v / WIDE + 1) / 2 * S;

// Real radiation film starts pale yellow-green and turns blue, then nearly black, as the dose goes up.
const INK = [[0, 233, 230, 180], [.12, 208, 220, 172], [.3, 150, 187, 164], [.55, 84, 138, 150], [.8, 38, 88, 124], [1, 20, 54, 94], [1.35, 9, 22, 48]];
const lut = Array.from({ length: 256 }, (_, i) => { const v = i / 255 * 1.35; let k = 1; while (INK[k][0] < v) k++; const a = INK[k - 1], b = INK[k], t = (v - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(j => a[j] + (b[j] - a[j]) * t); });

let marks = draw('Wrapped around'), plan, count = 9, shape = 'Wrapped around', rounds = 0, tool = 1, dose = new Float32Array(inBody.length), shown = new Float32Array(inBody.length), top = 1, turn = 0, told = '';
const small = document.createElement('canvas'); small.width = small.height = N; const dots = small.getContext('2d'), pic = dots.createImageData(N, N);

function start() {
  plan = new Plan(count, { minus: $('minus').checked });
  if (marks.some(v => v === 1)) { const g = goal(marks); plan.aim(g.want, g.care); }
  rounds = 0; told = '';
}
const empty = () => !marks.some(v => v === 1);

// ---- the grease pencil ----
const rough = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647 - .5; })(), shake = Float32Array.from({ length: N * N * 4 }, rough);
function pencil() {
  const step = S / N / WIDE;
  for (const kind of [2, 1]) {
    pen.fillStyle = kind === 1 ? '#c8291a' : '#171717';
    for (const c of inBody) {
      if (marks[c] !== kind) continue; const i = c % N, j = Math.floor(c / N);
      for (const [dx, dy, ex, ey] of [[1, 0, 1, .5], [-1, 0, 0, .5], [0, 1, .5, 1], [0, -1, .5, 0]]) {
        if (marks[c + dx + dy * N] === kind) continue;
        const x = px((i + ex) / N * 2 - 1), y = px((j + ey) / N * 2 - 1), r = c * 4 % shake.length;
        for (let k = 0; k < 7; k++) { const a = shake[(r + k * 5) % shake.length], b = shake[(r + k * 11 + 3) % shake.length]; pen.globalAlpha = .55 + b * .6; pen.fillRect(x + (dy ? (k / 6 - .5) * step * 1.3 : a * 5) - 1.6, y + (dx ? (k / 6 - .5) * step * 1.3 : a * 5) - 1.6, 3.4 + a * 1.5, 3.4 + b * 1.5); }
      }
    }
  }
  pen.globalAlpha = 1;
}

// ---- one frame ----
function paint() {
  pen.fillStyle = `rgb(${lut[0].map(Math.round)})`; pen.fillRect(0, 0, S, S);
  for (let m = 0; m < inBody.length; m++) {
    const v = Math.max(0, Math.min(255, shown[m] / 1.35 * 255 | 0)), q = inBody[m] * 4, c = lut[v];
    pic.data[q] = c[0]; pic.data[q + 1] = c[1]; pic.data[q + 2] = c[2]; pic.data[q + 3] = 255;
  }
  dots.putImageData(pic, 0, 0);
  pen.save(); pen.beginPath(); pen.arc(S / 2, S / 2, BODY / WIDE * S / 2 - 3, 0, 7); pen.clip(); pen.imageSmoothingEnabled = true; pen.imageSmoothingQuality = 'high';
  const o = px(-1); pen.drawImage(small, o, o, px(1) - o, px(1) - o); pen.restore();
  pen.strokeStyle = '#5f7f78'; pen.lineWidth = 2; pen.beginPath(); pen.arc(S / 2, S / 2, BODY / WIDE * S / 2 - 2, 0, 7); pen.stroke();
  if (!empty()) machine();
  pencil();
}
// the machine walks around the body. The comb is the beam from where it is standing: longer teeth are stronger pencils
function machine() {
  const b = Math.floor(turn) % count, a = plan.angle(b), ux = Math.cos(a), uy = Math.sin(a), R = BODY + .025; let most = 1e-6; for (const v of plan.power) most = Math.max(most, Math.abs(v));
  pen.strokeStyle = '#24454a'; pen.lineWidth = 3; for (let k = 0; k < count; k++) { const q = plan.angle(k); pen.globalAlpha = k === b ? 0 : .5; pen.beginPath(); pen.moveTo(px(-Math.cos(q) * R), px(-Math.sin(q) * R)); pen.lineTo(px(-Math.cos(q) * (R + .035)), px(-Math.sin(q) * (R + .035))); pen.stroke(); }
  pen.globalAlpha = 1; pen.lineWidth = S / PENCILS / WIDE * .62;
  for (let k = 0; k < PENCILS; k++) {
    const v = plan.power[b * PENCILS + k] / most, s = (k + .5) / PENCILS * 2 - 1; if (Math.abs(v) < .012 || Math.abs(s) > BODY) continue;
    const far = R, len = Math.abs(v) * .21, x = -ux * far - uy * s, y = -uy * far + ux * s; pen.strokeStyle = v < 0 ? '#b3271a' : '#173d5c';
    pen.beginPath(); pen.moveTo(px(x), px(y)); pen.lineTo(px(x - ux * len), px(y - uy * len)); pen.stroke();
  }
}

const pct = v => v === null ? '–' : Math.round(100 * v) + '%';
function read() {
  const q = empty() ? null : score(dose, marks); $('full').textContent = q ? pct(q.full) : '–'; $('safe').textContent = q ? pct(q.safe) : '–'; $('rest').textContent = q ? pct(Math.max(0, q.rest)) : '–'; return q;
}
function explain(q) {
  if (!q) return 'Draw a shape in red. Then mark anything the beams should stay away from in black.';
  if (plan.minus) return 'Almost perfect, and impossible. The red teeth are beams that would have to pull radiation back out. A CT scan does this same math in reverse, and it’s allowed to subtract because it’s only working with numbers.';
  if (count === 1) return 'One beam hits everything in front of the tumor and everything behind it. Slide up to a few more.';
  if (count < 5) return 'You can still see the beams crossing. Every place where two of them overlap gets hit twice.';
  if (shape === 'A ring') return 'The hole stays almost empty, even though it’s surrounded. Every beam leaves a gap in its middle and still reaches the whole ring.';
  if (shape === 'Two spots') return 'The tissue between two tumors is the hard part. Beams that reach both have to go through it.';
  if (q.safe !== null && q.safe < .12) return 'The black part barely gets touched. Watch the comb as it goes around: the teeth disappear wherever a beam would cross it.';
  if (q.safe !== null && q.safe > .4) return 'The black part is taking a lot. Some shapes can’t be saved. Try more beams, or move it a little.';
  return 'More sides means the damage gets spread thinner. It doesn’t go away. It gets shared by more of the body.';
}

let last = 0;
function frame(now) {
  const dt = Math.min(60, now - last || 16); last = now;
  if (!empty() && rounds < 260) { const until = performance.now() + 9; do { plan.improve(); rounds++; } while (performance.now() < until && rounds < 260); dose = plan.dose(); const q = read(); top = q ? q.mean : 1; if (rounds >= 60) { const t = explain(q); if (t !== told) $('note').textContent = told = t; } }
  if (empty()) { dose.fill(0); top = 1; }
  let moving = 0; const k = calm.matches ? 1 : 1 - Math.exp(-dt / 170); for (let m = 0; m < shown.length; m++) { const d = dose[m] / top - shown[m]; shown[m] += d * k; if (Math.abs(d) > .004) moving = 1; }
  if (!calm.matches) turn += dt / 1000 * Math.min(9, Math.max(1.1, count / 4)); // about four seconds to walk all the way round
  paint(); if (!calm.matches || moving || rounds < 260) requestAnimationFrame(frame); else idle = true;
}
let idle = false; const wake = () => { if (idle) { idle = false; requestAnimationFrame(frame); } };

// ---- hands ----
let hand = null;
const where = e => { const r = view.getBoundingClientRect(); return [((e.clientX - r.left) / r.width * 2 - 1) * WIDE, ((e.clientY - r.top) / r.height * 2 - 1) * WIDE]; };
function rub([x, y]) {
  const r = tool === 0 ? .1 : .075; for (const c of inBody) { const a = (c % N + .5) / N * 2 - 1, b = (Math.floor(c / N) + .5) / N * 2 - 1; if (Math.hypot(a - x, b - y) < r && Math.hypot(a, b) < BODY - .05) marks[c] = tool; }
}
view.addEventListener('pointerdown', e => { view.setPointerCapture(e.pointerId); hand = where(e); if (shape) { if (tool === 1) marks.fill(0); shape = ''; press(); } rub(hand); start(); wake(); });
view.addEventListener('pointermove', e => { if (!hand) return; const to = where(e), n = Math.ceil(Math.hypot(to[0] - hand[0], to[1] - hand[1]) / .03); for (let i = 1; i <= n; i++) rub([hand[0] + (to[0] - hand[0]) * i / n, hand[1] + (to[1] - hand[1]) * i / n]); hand = to; refresh(); wake(); });
for (const e of ['pointerup', 'pointercancel']) view.addEventListener(e, () => { if (hand) { hand = null; start(); wake(); } });
function refresh() { if (empty()) return; const g = goal(marks); plan.want = g.want; plan.care = g.care; rounds = Math.min(rounds, 40); } // while you draw, keep going from the beams you already have

function press() { for (const b of $('shapes').children) b.setAttribute('aria-pressed', b.textContent === shape); for (const b of document.querySelectorAll('[data-pen]')) b.setAttribute('aria-pressed', +b.dataset.pen === tool); }
for (const name of Object.keys(SHAPES)) { const b = document.createElement('button'); b.textContent = name; b.onclick = () => { shape = name; marks = draw(name); press(); start(); wake(); }; $('shapes').append(b); }
for (const b of document.querySelectorAll('[data-pen]')) b.onclick = () => { tool = +b.dataset.pen; press(); };
$('wipe').onclick = () => { marks.fill(0); shape = ''; tool = 1; press(); start(); read(); $('note').textContent = told = explain(null); wake(); };
$('beams').oninput = e => { count = +e.target.value; $('many').textContent = count; start(); wake(); };
$('minus').onchange = () => { start(); wake(); };
press(); start(); requestAnimationFrame(frame);
