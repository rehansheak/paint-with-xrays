import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Plan, inBody, N, PENCILS, BODY, FADE, place, goal, score, draw, SHAPES } from '../docs/beams.js';

const solve = (marks, beams, opts, rounds = 250) => { const p = new Plan(beams, opts), g = goal(marks); p.aim(g.want, g.care); for (let i = 0; i < rounds; i++) p.improve(); return p; };
const at = (x, y) => { let best = 0, d = 9; inBody.forEach((c, m) => { const e = Math.hypot(place(c % N) - x, place(Math.floor(c / N)) - y); if (e < d) { d = e; best = m; } }); return best; };

test('one beam fades the way it should as it goes deeper', () => {
  const p = new Plan(1), d = p.dose(new Float32Array(PENCILS).fill(1)); // comes in from the top, y rises with depth
  assert.ok(Math.abs(d[at(0, .4)] / d[at(0, -.4)] - Math.exp(-FADE * 8)) < .01);
});
test('reading the beams forwards and backwards agree', () => {
  const p = new Plan(7), a = Float32Array.from({ length: 7 * PENCILS }, (_, i) => Math.sin(i * 1.7)), f = Float32Array.from(inBody, (_, i) => Math.cos(i * .37));
  const l = p.dose(a).reduce((s, v, m) => s + v * f[m], 0), r = p.touch(f).reduce((s, v, k) => s + v * a[k], 0); assert.ok(Math.abs(l - r) < 1e-2 * Math.abs(l) + 1e-2, `${l} ${r}`);
});
test('no pencil is ever negative, unless you ask for the impossible one', () => {
  const m = draw('Wrapped around'); assert.ok(solve(m, 12).power.every(v => v >= 0)); assert.ok(solve(m, 12, { minus: true }).power.some(v => v < 0));
});
test('every correction from start to finish leaves the film closer to the plan', () => {
  const p = new Plan(12), g = goal(draw('A star')); p.aim(g.want, g.care); const start = p.wrong(); for (let i = 0; i < 60; i++) p.improve(); const mid = p.wrong(); for (let i = 0; i < 200; i++) p.improve(); assert.ok(mid < start && p.wrong() <= mid * 1.001);
});
test('beams from more sides do better', () => {
  for (const shape of Object.keys(SHAPES)) { const m = draw(shape), e = [2, 4, 8, 16, 32].map(b => solve(m, b).wrong()); for (let i = 1; i < e.length; i++) assert.ok(e[i] < e[i - 1] * 1.01, `${shape} ${e.map(v => v.toFixed(1))}`); }
});
test('allowing minus beams is never worse', () => { for (const s of Object.keys(SHAPES)) { const m = draw(s); assert.ok(solve(m, 24, { minus: true }).wrong() < solve(m, 24).wrong() * 1.01, s); } });

// Brahme, Roos and Lax (1982) solved the ring by hand: to paint an even ring and leave the hole empty, switch off
// every pencil that would cross the hole, and make the others x / sqrt(x^2 - r^2) strong, where r is the size of the hole.
test('for a ring, the computer finds the beam that was worked out by hand in 1982', () => {
  const r0 = .3, r1 = .7, p = new Plan(72, { fade: 0 }), want = new Float32Array(inBody.length), care = new Float32Array(inBody.length);
  inBody.forEach((c, m) => { const r = Math.hypot(place(c % N), place(Math.floor(c / N))); if (r < r0 - .02) care[m] = 1; else if (r > r0 + .02 && r < r1) { want[m] = 1; care[m] = 1; } });
  p.aim(want, care); for (let i = 0; i < 1500; i++) p.improve();
  const beam = Array.from({ length: PENCILS }, (_, k) => { let s = 0; for (let b = 0; b < 72; b++) s += p.power[b * PENCILS + k]; return s / 72; }), x = k => Math.abs((k + .5) / PENCILS * 2 - 1);
  const law = k => x(k) / Math.sqrt(x(k) ** 2 - r0 ** 2), ks = beam.map((_, k) => k).filter(k => x(k) > r0 + .06 && x(k) < r1 - .06);
  const size = ks.reduce((s, k) => s + beam[k] / law(k), 0) / ks.length, off = Math.max(...ks.map(k => Math.abs(beam[k] / (law(k) * size) - 1)));
  const middle = beam.filter((_, k) => x(k) < r0 - .06); console.log('largest gap from the 1982 formula', (100 * off).toFixed(1) + '%', '| strongest pencil through the hole', (100 * Math.max(...middle) / size).toFixed(1) + '%');
  assert.ok(off < .12, off); assert.ok(Math.max(...middle) < .05 * size);
});
test('print the scores that the README quotes', () => {
  for (const s of Object.keys(SHAPES)) for (const [b, minus] of [[1], [4], [9], [36], [36, true]]) { const m = draw(s), p = solve(m, b, { minus }), q = score(p.dose(), m); console.log(s.padEnd(16), String(b).padStart(2), minus ? 'minus' : '     ', 'full', (100 * q.full).toFixed(0), 'safe', q.safe === null ? '-' : (100 * q.safe).toFixed(0), 'rest', (100 * q.rest).toFixed(0)); }
});
