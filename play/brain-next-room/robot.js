// The hallway, the camera, the networks and the balancing robot, ported from nextroom/*.py. tests/test_site.py compares the two.
const SIZE = 64, F = 1 / Math.tan(32 * Math.PI / 180), CAM = .35, TILT = .12, WALL = 1.6, PATH = .6;
const G = 9.81, L = .6, M = 3, m = 12, DT = .005, FRAME = 20;
const K = [-31.622776601683448, -41.60816272698408, -400.17105516648513, -63.80187230131732];
const rnd = (a, b) => a + (b - a) * Math.random(), clip = (v, a, b) => v < a ? a : v > b ? b : v;
const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

function hallway(length = 400) {
  const h = { f: [], r: [], wall: rnd(.5, .85), floor: rnd(.35, .7), light: rnd(.8, 1.15), cat: rnd(.08, .92), stripe: rnd(0, .15), tall: rnd(.26, .34) };
  for (let i = 0; i < length / 1.083; i++) {
    const w = rnd(.1, .22);
    h.f.push({ x: (i + Math.random()) * 1.083, k: Math.floor(rnd(0, 3)), w, h: rnd(.2, .7), y: (Math.random() < .5 ? -1 : 1) * (rnd(.8, 1.35) + w * .5), c: rnd(.08, .9) });
  }
  for (let i = 0; i < length / 1.625; i++) h.r.push({ x: (i + Math.random()) * 1.625, y: rnd(-1, 1), a: rnd(.08, .5), b: rnd(.06, .3), c: rnd(.1, .9) });
  return h;
}
const ell = (u, w, a, b, ra, rb) => (Math.sqrt(((u - a) / ra) ** 2 + ((w - b) / rb) ** 2 + 1e-9) - 1) * Math.min(ra, rb);
const rect = (u, w, a, b, ra, rb) => Math.max(Math.abs(u - a) - ra, Math.abs(w - b) - rb);
const ear = (u, w, a, b, ra, rb) => Math.max(Math.abs(u - a) / ra + (w - b) / rb - 1, -(w - b) / rb) * ra * .7;
function catShape(u, w, walk, step) {
  if (!walk) return Math.min(ell(u, w, 0, .3, .26, .32), ell(u, w, 0, .72, .19, .17), ear(u, w, -.11, .84, .075, .16), ear(u, w, .11, .84, .075, .16), ell(u, w, .3, .08, .2, .06));
  let d = Math.min(ell(u, w, 0, .5, .48, .17), ell(u, w, .55, .68, .18, .16), ear(u, w, .45, .79, .07, .16), ear(u, w, .65, .79, .07, .16));
  [-.36, -.24, .22, .34].forEach((a, k) => { d = Math.min(d, rect(u - step * (k % 2 ? -1 : 1) * .1 * (1 - w / .5), w, a, .2, .045, .2)); });
  return Math.min(d, rect(u + .55 + .15 * (w - .5), w, 0, .75, .035, .25));
}
function thing(u, w, k, a, b) {
  const box = (hw, mid, hh) => Math.max(Math.abs(u) - hw, Math.abs(w - mid) - hh);
  if (k === 0) return box(a, b / 2, b / 2);
  if (k === 1) return Math.min(box(a, b * .5, .025), Math.max(Math.abs(Math.abs(u) - a + .02) - .018, Math.abs(w - b * .25) - b * .25), Math.max(Math.abs(u - a + .02) - .02, Math.abs(w - b * .75) - b * .25));
  return Math.min(box(a * .5, b * .15, b * .15), (Math.sqrt((u / a) ** 2 + ((w - b * .65) / (b * .35)) ** 2 + 1e-9) - 1) * a * (1 + .25 * Math.sin(u * 60)));
}
// cat: {x, y, walk, way, step} or null
function look(h, x, pitch, cat, noise = .03, out = new Float32Array(SIZE * SIZE)) {
  const ahead = (list, k, more) => list.filter(o => o.x > x + more && o.x < x + 32).slice(0, k);
  const flats = ahead(h.r, 4, .15), stuff = ahead(h.f, 5, .15).reverse();
  const cp = Math.cos(pitch + TILT), sp = Math.sin(pitch + TILT), px1 = 2 / F / SIZE;
  const back = cat ? stuff.filter(o => o.x >= cat.x) : stuff, front = cat ? stuff.filter(o => o.x < cat.x) : [];
  for (let r = 0, i = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++, i++) {
    const dy = ((c + .5) / SIZE * 2 - 1) / F, b = -((r + .5) / SIZE * 2 - 1) / F, dx = cp + b * sp, dz = b * cp - sp;
    const tf = dz < -1e-4 ? CAM / -dz : 60, tw = Math.abs(dy) > 1e-4 ? WALL / Math.abs(dy) : 60, t = Math.min(tf, tw, 60);
    const X = x + t * dx, Y = t * dy, Z = CAM + t * dz;
    let v;
    if (tf < tw) {
      v = h.floor + .05 * Math.sin(Y * 42) + .03 * Math.sin(X * 9 + 4 * Math.sin(Y * 21));
      for (const o of flats) {
        const q = (Math.sqrt(((X - o.x) / o.b) ** 2 + ((Y - o.y) / o.a) ** 2 + 1e-9) - 1) * o.b, al = clip(.5 - q / (t * px1 * 2), 0, 1) * .8;
        v = v * (1 - al) + o.c * al;
      }
    } else v = h.wall - (Z < .1 ? .25 : 0);
    v *= .45 + .55 * Math.exp(-t / 6);
    const paint = (d, w, sdf, shade) => {
      if (w <= 0 || d <= .1) return;
      const al = clip(.5 - sdf / (d * px1), 0, 1);
      v = v * (1 - al) + shade * (.45 + .55 * Math.exp(-d / 6)) * al;
    };
    const put = o => { const d = (o.x - x) / dx; paint(d, CAM + d * dz, thing(d * dy - o.y, CAM + d * dz, o.k, o.w, o.h), o.c); };
    back.forEach(put);
    if (cat && cat.x - x > .1 && cat.x - x < 30) {
      const d = (cat.x - x) / dx, u = (d * dy - cat.y) / h.tall * cat.way, w = (CAM + d * dz) / h.tall;
      paint(d, w, catShape(u, w, cat.walk, cat.step) * h.tall, h.cat + h.stripe * Math.sign(Math.sin(u * 22)));
    }
    front.forEach(put);
    out[i] = clip(v * h.light + (noise ? noise * normal() : 0), 0, 1);
  }
  return out;
}

// One network. w: {size, cut, layers: [[inputs, outputs, weights, bias], ...]}, the last two layers are dense.
function shrink(img, size) {
  const k = SIZE / size, z = new Float32Array(size * size);
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) z[Math.floor(r / k) * size + Math.floor(c / k)] += img[r * SIZE + c] / k / k;
  return z;
}
function ask(net, img) {
  let s = net.size, z = shrink(img, s).map(v => v * 4 - 2);
  const n = net.layers.length;
  net.layers.forEach(([a, b, w, bias], l) => {
    if (l < n - 2) {
      const o = s / 2, y = new Float32Array(b * o * o);
      for (let q = 0; q < b; q++) for (let r = 0; r < o; r++) for (let c = 0; c < o; c++) {
        let t = bias[q];
        for (let p = 0; p < a; p++) for (let i = 0; i < 3; i++) {
          const R = r * 2 + i - 1; if (R < 0 || R >= s) continue;
          for (let j = 0; j < 3; j++) { const C = c * 2 + j - 1; if (C >= 0 && C < s) t += w[((q * a + p) * 3 + i) * 3 + j] * z[(p * s + R) * s + C]; }
        }
        y[(q * o + r) * o + c] = t > 0 ? t : 0;
      }
      z = y; s = o;
    } else {
      const y = new Float32Array(b);
      for (let q = 0; q < b; q++) { let t = bias[q]; for (let p = 0; p < a; p++) t += w[q * a + p] * z[p]; y[q] = l < n - 1 && t < 0 ? 0 : t; }
      z = y;
    }
  });
  return z[0];
}

const move = ([, v, t, w], u) => {
  const S = Math.sin(t), C = Math.cos(t), d = M + m * S * S, a = u + m * L * w * w * S;
  return [v, (a - m * G * S * C) / d, w, ((M + m) * G * S - C * a) / (L * d)];
};
const after = (s, u) => { const d = move(s, u); return s.map((v, i) => v + DT * d[i]); };
const push = (s, goal) => clip(-(K[1] * (s[1] - goal) + K[2] * s[2] + K[3] * s[3]), -120, 120);

// A long drive without cats, only balance: the loop of nextroom/robot.py with the brain next door or on board.
// After a fall it is put back on its wheels, once the link is up again. Call the result with a number of seconds to roll on.
function longDrive({ remote, gap, every, shove, speed = 1 }, rand = Math.random) {
  const D = 10, fresh = () => [0, speed, 0, 0];
  const out = { time: 0, falls: [], silences: [] };
  const bell = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(6.283185 * rand());
  let s, mind, sent, moves, at, quiet = 0;
  const up = () => { s = mind = fresh(); sent = Array(D).fill(s); moves = Array(D).fill(0); at = 0; }; up();
  return seconds => {
    for (let i = Math.round(seconds / DT); i > 0; i--) {
      quiet = Math.max(0, quiet - DT);
      if (gap && quiet <= 1e-6 && rand() < DT / every) { quiet = gap; out.silences.push(out.time); }
      if (remote && quiet <= 1e-6) { mind = sent[at]; for (let k = 0; k < D; k++) mind = after(mind, moves[(at + k) % D]); }
      const u = push(remote ? mind : s, speed), kick = rand() < DT ? shove * bell() / DT * .1 : 0;
      sent[at] = s; moves[at] = u; at = (at + 1) % D;
      s = after(s, u + kick); if (remote) mind = after(mind, u).map(v => clip(v, -200, 200));
      out.time += DT;
      if (Math.abs(s[2]) > .8) { out.falls.push(out.time); quiet = 0; up(); }
    }
    return out;
  };
}
if (typeof module !== "undefined") module.exports = { look, ask, move, push, after, longDrive };
