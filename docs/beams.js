// Flat, two-dimensional radiation treatment. The body is a disc of water 20 cm across.
// A beam is a row of thin pencils side by side. Each pencil can only be made stronger or weaker.
export const N = 100;          // the film is N by N squares
export const PENCILS = 80;     // pencils in one beam
export const BODY = 0.95;      // radius of the body. 1 is 10 cm
export const FADE = 0.045;     // the beam loses about 4.5% of its strength per centimetre of water

export const place = i => (i + .5) / N * 2 - 1;
const cells = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (Math.hypot(place(i), place(j)) < BODY) cells.push(j * N + i);
export const inBody = Uint32Array.from(cells);

export class Plan {
  constructor(count, { fade = FADE, minus = false } = {}) {
    this.count = count; this.minus = minus; const M = inBody.length;
    this.pencil = new Int16Array(count * M); this.near = new Float32Array(count * M); this.far = new Float32Array(count * M);
    for (let b = 0; b < count; b++) {
      const a = this.angle(b), ux = Math.cos(a), uy = Math.sin(a);
      for (let m = 0; m < M; m++) {
        const c = inBody[m], x = place(c % N), y = place(Math.floor(c / N)), side = y * ux - x * uy;
        const depth = (x * ux + y * uy + Math.sqrt(Math.max(0, BODY * BODY - side * side))) * 10; // cm of water crossed so far
        const at = (side + 1) / 2 * PENCILS - .5, k = Math.max(0, Math.min(PENCILS - 2, Math.floor(at))), f = Math.max(0, Math.min(1, at - k)), left = Math.exp(-fade * depth);
        const q = b * M + m; this.pencil[q] = b * PENCILS + k; this.near[q] = (1 - f) * left; this.far[q] = f * left;
      }
    }
    this.power = new Float32Array(count * PENCILS); this.ahead = this.power.slice(); this.t = 1;
  }
  angle(b) { return b / this.count * 2 * Math.PI + Math.PI / 2; }
  // what the film gets from these pencil strengths
  dose(power = this.power) {
    const M = inBody.length, d = new Float32Array(M);
    for (let b = 0, q = 0; b < this.count; b++) for (let m = 0; m < M; m++, q++) { const k = this.pencil[q]; d[m] += power[k] * this.near[q] + power[k + 1] * this.far[q]; }
    return d;
  }
  // the same thing read backwards: how much each pencil touches a picture on the film
  touch(film) {
    const M = inBody.length, p = new Float32Array(this.count * PENCILS);
    for (let b = 0, q = 0; b < this.count; b++) for (let m = 0; m < M; m++, q++) { const k = this.pencil[q], v = film[m]; p[k] += v * this.near[q]; p[k + 1] += v * this.far[q]; }
    return p;
  }
  // want: the dose we would like. care: how much each square matters.
  aim(want, care) {
    this.want = want; this.care = care; this.t = 1; this.ahead = this.power.slice();
    let v = new Float32Array(this.power.length).fill(1), size = 1;
    for (let i = 0; i < 12; i++) { const d = this.dose(v); for (let m = 0; m < d.length; m++) d[m] *= care[m]; v = this.touch(d); size = Math.hypot(...v) || 1; v = v.map(x => x / size); }
    this.stride = 1 / (size * 1.05);
  }
  // one small correction: see where the film is wrong, and turn the pencils that caused it up or down
  improve() {
    const d = this.dose(this.ahead); for (let m = 0; m < d.length; m++) d[m] = (d[m] - this.want[m]) * this.care[m];
    const g = this.touch(d), next = new Float32Array(g.length), t = (1 + Math.sqrt(1 + 4 * this.t * this.t)) / 2, push = (this.t - 1) / t;
    for (let k = 0; k < g.length; k++) { const p = this.ahead[k] - this.stride * g[k]; next[k] = this.minus ? p : Math.max(0, p); this.ahead[k] = next[k] + push * (next[k] - this.power[k]); }
    this.t = t; this.power = next;
  }
  wrong() { const d = this.dose(); let s = 0; for (let m = 0; m < d.length; m++) s += this.care[m] * (d[m] - this.want[m]) ** 2; return s; }
}

// marks: 0 plain body, 1 tumor, 2 keep safe
export function goal(marks) {
  const M = inBody.length, want = new Float32Array(M), care = new Float32Array(M);
  for (let m = 0; m < M; m++) { const k = marks[inBody[m]]; want[m] = k === 1 ? 1 : 0; care[m] = k === 1 ? 1 : k === 2 ? .8 : .04; }
  return { want, care };
}

// everything as a share of the average dose in the tumor
export function score(dose, marks) {
  const sum = [0, 0, 0], n = [0, 0, 0]; for (let m = 0; m < dose.length; m++) { const k = marks[inBody[m]]; sum[k] += dose[m]; n[k]++; }
  const mean = n[1] ? sum[1] / n[1] : 0; if (!mean) return null;
  let full = 0; for (let m = 0; m < dose.length; m++) if (marks[inBody[m]] === 1 && dose[m] > .9 * mean) full++;
  return { mean, full: full / n[1], safe: n[2] ? sum[2] / n[2] / mean : null, rest: sum[0] / n[0] / mean };
}

const disc = (x, y, cx, cy, r) => Math.hypot(x - cx, y - cy) < r;
export const SHAPES = {
  'Wrapped around': (x, y) => { const r = Math.hypot(x, y - .05); return disc(x, y, 0, .12, .15) ? 2 : r > .24 && r < .5 && y < .28 ? 1 : 0; },
  'A ring': (x, y) => { const r = Math.hypot(x, y); return r < .2 ? 2 : r > .26 && r < .5 ? 1 : 0; },
  'Two spots': (x, y) => disc(x, y, -.38, -.05, .17) || disc(x, y, .38, .05, .17) ? 1 : disc(x, y, 0, 0, .12) ? 2 : 0,
  'Off to one side': (x, y) => disc(x, y, .52, -.2, .2) ? 1 : disc(x, y, .15, .1, .2) ? 2 : 0,
  'A star': (x, y) => { const a = Math.atan2(y, x) + Math.PI / 2, k = 2 * Math.PI / 5, t = Math.abs(((a % k) + k) % k - k / 2) / (k / 2); return Math.hypot(x, y) < .24 + .34 * t ** 1.4 ? 1 : 0; },
};
export function draw(shape) { const m = new Uint8Array(N * N); for (const c of inBody) m[c] = SHAPES[shape](place(c % N), place(Math.floor(c / N))); return m; }
