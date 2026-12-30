// The dream network in plain JavaScript. The same arithmetic as src/dreamdriver/dream.py, checked in tests/test_site.py.
const W = 64, H = 40, SPREAD = 0.125;
const silu = (x) => { for (let i = 0; i < x.length; i++) x[i] /= 1 + Math.exp(-x[i]); return x; };

function half(h) { // one 16-bit float
  const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023;
  return e ? s * 2 ** (e - 15) * (1 + f / 1024) : s * 2 ** -14 * (f / 1024);
}

// dream.bin: a 4-byte length, a JSON list of [name, shape], then every weight as a 16-bit float.
export function unpack(buffer) {
  const size = new DataView(buffer).getUint32(0, true);
  const list = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
  const raw = new Uint16Array(buffer.slice(4 + size)), out = {};
  let at = 0;
  for (const [name, shape] of list) {
    const n = shape.reduce((a, b) => a * b, 1);
    out[name] = Float32Array.from(raw.subarray(at, at + n), half);
    at += n;
  }
  return out;
}

function linear(w, b, x) {
  const y = Float32Array.from(b), n = x.length;
  for (let o = 0; o < y.length; o++) { let t = 0; for (let i = 0; i < n; i++) t += w[o * n + i] * x[i]; y[o] += t; }
  return y;
}

// 4 by 4 kernel, stride 2, padding 1. Halves the picture, or doubles it when up is true.
function conv(w, b, x, I, O, h, wd, up) {
  const h2 = up ? h * 2 : h / 2, w2 = up ? wd * 2 : wd / 2, y = new Float32Array(O * h2 * w2);
  for (let o = 0; o < O; o++) y.fill(b[o], o * h2 * w2, (o + 1) * h2 * w2);
  const [sh, sw] = up ? [h, wd] : [h2, w2], [bh, bw] = up ? [h2, w2] : [h, wd]; // small and big picture
  for (let o = 0; o < O; o++) for (let i = 0; i < I; i++) {
    const k = (up ? i * O + o : o * I + i) * 16, X = i * h * wd, Y = o * h2 * w2;
    for (let r = 0; r < sh; r++) for (let c = 0; c < sw; c++) for (let a = 0; a < 4; a++) {
      const R = 2 * r - 1 + a;
      if (R < 0 || R >= bh) continue;
      for (let d = 0; d < 4; d++) {
        const C = 2 * c - 1 + d;
        if (C < 0 || C >= bw) continue;
        const small = r * sw + c, big = R * bw + C;
        if (up) y[Y + big] += w[k + a * 4 + d] * x[X + small]; else y[Y + small] += w[k + a * 4 + d] * x[X + big];
      }
    }
  }
  return y;
}

function norm(w, b, x, C) { // group norm, 4 groups
  const g = x.length / 4, px = x.length / C;
  for (let j = 0; j < 4; j++) {
    let m = 0, v = 0;
    for (let i = j * g; i < (j + 1) * g; i++) m += x[i];
    m /= g;
    for (let i = j * g; i < (j + 1) * g; i++) v += (x[i] - m) ** 2;
    const s = 1 / Math.sqrt(v / g + 1e-5);
    for (let i = j * g; i < (j + 1) * g; i++) { const c = Math.floor(i / px); x[i] = (x[i] - m) * s * w[c] + b[c]; }
  }
  return x;
}

export class Dream {
  constructor(weights) {
    this.p = weights;
    this.width = weights["eye.0.bias"].length;
    this.wake();
  }

  wake() { this.h = new Float32Array(this.p["guess.0.bias"].length); this.code = null; }

  layer(kind, name, ...rest) { return kind(this.p[name + ".weight"], this.p[name + ".bias"], ...rest); }

  see(frame) { // colours 0 to 255 in three planes
    const n = this.width, avg = this.p.average;
    let x = Float32Array.from(frame, (v, i) => (v / 255 - avg[i]) / SPREAD);
    x = silu(this.layer(norm, "eye.1", this.layer(conv, "eye.0", x, 3, n, H, W, false), n));
    x = silu(this.layer(norm, "eye.4", this.layer(conv, "eye.3", x, n, 2 * n, H / 2, W / 2, false), 2 * n));
    x = silu(this.layer(norm, "eye.7", this.layer(conv, "eye.6", x, 2 * n, 3 * n, H / 4, W / 4, false), 3 * n));
    return this.layer(linear, "eye.10", x);
  }

  // One tenth of a second. Give it the frame the driver saw, or nothing, and it uses the frame it imagined last.
  step(steer, gas, frame) {
    const seen = frame ? this.see(frame) : this.code, x = Float32Array.from([...seen, steer, gas]), M = this.h.length, p = this.p;
    const a = linear(p["cell.weight_ih"], p["cell.bias_ih"], x), b = linear(p["cell.weight_hh"], p["cell.bias_hh"], this.h);
    const sig = (v) => 1 / (1 + Math.exp(-v));
    for (let i = 0; i < M; i++) {
      const reset = sig(a[i] + b[i]), keep = sig(a[M + i] + b[M + i]);
      this.h[i] = keep * this.h[i] + (1 - keep) * Math.tanh(a[2 * M + i] + reset * b[2 * M + i]);
    }
    const change = this.layer(linear, "guess.2", silu(this.layer(linear, "guess.0", this.h)));
    this.code = seen.map((v, i) => v + change[i]);
  }

  draw() { // what it imagines now, colours 0 to 255 in three planes
    const n = this.width, avg = this.p.average;
    let x = silu(this.layer(linear, "unflat", this.code));
    x = silu(this.layer(norm, "paint.2", this.layer(conv, "paint.1", x, 3 * n, 2 * n, H / 8, W / 8, true), 2 * n));
    x = silu(this.layer(norm, "paint.5", this.layer(conv, "paint.4", x, 2 * n, n, H / 4, W / 4, true), n));
    x = this.layer(conv, "paint.7", x, n, 3, H / 2, W / 2, true);
    return x.map((v, i) => 255 * Math.min(1, Math.max(0, v * SPREAD + avg[i])));
  }
}
