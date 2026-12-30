// The real road, one car. The same arithmetic as src/dreamdriver/road.py, checked against it in tests/test_site.py.
export const W = 64, H = 40, HORIZON = 15, DT = 0.1, CAMERA = 0.55, FOCAL = 40;
const V_MIN = 3, V_MAX = 9, N = 65;
const clip = (x, a, b) => Math.min(b, Math.max(a, x));
const mod = (x, m) => ((x % m) + m) % m;

export class Road {
  constructor(random = Math.random) {
    const u = (a, b) => a + (b - a) * random();
    this.freq = Array.from({ length: 4 }, () => u(0.02, 0.16));
    this.phase = Array.from({ length: 4 }, () => u(0, 2 * Math.PI));
    this.amp = Array.from({ length: 4 }, () => u(0.01, 0.035));
    this.s = 0; this.d = u(-0.2, 0.2); this.h = 0; this.v = 6; this.face = u(-0.6, 0.6);
  }

  curvature(s) {
    let k = 0;
    for (let i = 0; i < 4; i++) k += this.amp[i] * Math.sin(this.freq[i] * s + this.phase[i]);
    return k;
  }

  step(steer, gas) {
    steer = clip(steer, -1, 1);
    const turn = steer * 0.12 * this.v;
    this.v = clip(this.v + 4 * clip(gas, -1, 1) * DT, V_MIN, V_MAX);
    const along = this.v * Math.cos(this.h);
    this.h = clip(this.h + (turn - this.curvature(this.s) * along) * DT, -0.9, 0.9);
    this.d = clip(this.d + this.v * Math.sin(this.h) * DT, -4, 4);
    this.s += along * DT;
    this.face = mod(this.face + turn * DT + Math.PI, 2 * Math.PI) - Math.PI;
  }

  // Colours 0 to 255, laid out as three planes (red, green, blue), which is what the network reads.
  render() {
    const img = new Float32Array(3 * W * H), P = W * H;
    const put = (p, c) => { img[p] = Math.round(c[0]); img[P + p] = Math.round(c[1]); img[2 * P + p] = Math.round(c[2]); };
    const sunX = -FOCAL * Math.tan(clip(this.face, -1.3, 1.3)), sun = Math.abs(this.face) < 1.2 ? 1 : 0;
    for (let r = 0; r < HORIZON; r++) {
      const t = r / (HORIZON - 1);
      for (let c = 0; c < W; c++) {
        const g = clip(4.5 - Math.hypot(c - (W - 1) / 2 - sunX, r - 7), 0, 1) * sun;
        put(r * W + c, [[70, 225, 255], [130, 235, 200], [200, 240, 60]].map(([a, b, s]) => (a * (1 - t) + b * t) * (1 - g) + s * g));
      }
    }
    const far = FOCAL * CAMERA / 0.7, dz = far / (N - 1), middle = new Float64Array(N);
    let angle = -this.h, x = -this.d;
    for (let i = 0; i < N; i++) {
      angle += this.curvature(this.s + i * dz) * dz;
      x += Math.sin(clip(angle, -1.2, 1.2)) * dz;
      middle[i] = x;
    }
    for (let r = HORIZON; r < H; r++) {
      const z = FOCAL * CAMERA / (r - HORIZON + 0.7), at = z / dz, i = Math.min(Math.floor(at), N - 2);
      const centre = middle[i] * (1 - (at - i)) + middle[i + 1] * (at - i);
      const band = mod(Math.floor((this.s + z) / 2.5), 2), dashed = mod(this.s + z, 3) < 1.4;
      for (let c = 0; c < W; c++) {
        const y = Math.abs(z * (c - (W - 1) / 2) / FOCAL - centre);
        put(r * W + c, Math.abs(y - 0.93) < 0.06 || (dashed && y < 0.05) ? [240, 240, 235]
          : y < 1 ? (band ? [84, 84, 90] : [92, 92, 98]) : (band ? [70, 130, 58] : [86, 150, 70]));
      }
    }
    return img;
  }
}
