// Reads the road's position from a frame. The same reader as src/dreamdriver/eyes.py.
import { W, H, HORIZON, CAMERA, FOCAL } from "./road.js";
const TOP = HORIZON + 2, P = W * (H - TOP), SHARP = 0.12;
const clip = (x) => Math.min(W, Math.max(0, x));
const roads = [], spans = [], areas = [];
for (let i = 0; i < 25; i++) for (let j = 0; j < 13; j++) for (let k = 0; k < 7; k++) {
  const d = -2.4 + i * 0.2, h = -0.6 + j * 0.1, b = -0.12 + k * 0.04, span = [];
  let area = 0;
  for (let r = TOP; r < H; r++) { // the road covers columns a to b of each row
    const z = FOCAL * CAMERA / (r - HORIZON + 0.7), c = -d - h * z + b * z * z / 2, mid = (W - 1) / 2, e = 1e-6;
    const from = clip(Math.ceil(mid + (c - 1) * FOCAL / z + e)), to = Math.max(from, clip(Math.floor(mid + (c + 1) * FOCAL / z - e) + 1));
    span.push(from, to); area += to - from;
  }
  if (area > 60) { roads.push([d, h, b]); spans.push(span); areas.push(area); }
}

export function read(img) {
  const G = W * H, sums = new Float64Array((W + 1) * (H - TOP));
  let total = 0;
  for (let r = TOP; r < H; r++) for (let c = 0, s = 0; c < W; c++) {
    const p = r * W + c, grey = 1 - Math.min(1, Math.max(0, (img[G + p] - img[p]) / 62));
    s += grey; total += grey; sums[(r - TOP) * (W + 1) + c + 1] = s;
  }
  const match = new Float64Array(roads.length);
  let best = 0, inBest = 0;
  for (let t = 0; t < roads.length; t++) {
    let inside = 0;
    for (let r = 0; r < H - TOP; r++) inside += sums[r * (W + 1) + spans[t][2 * r + 1]] - sums[r * (W + 1) + spans[t][2 * r]];
    match[t] = 2 * inside - total - areas[t];
    if (t === 0 || match[t] > match[best]) { best = t; inBest = inside; }
  }
  const out = [0, 0, 0];
  let sum = 0;
  for (let t = 0; t < roads.length; t++) {
    const w = Math.exp((match[t] - match[best]) * SHARP);
    sum += w; for (let i = 0; i < 3; i++) out[i] += w * roads[t][i];
  }
  const [offset, heading, bend] = out.map((x) => x / sum), k = areas[best];
  return { offset, heading, bend, road: inBest / k - (total - inBest) / Math.max(P - k, 1) };
}

export function autopilot(seen, speed) {
  return Math.max(-1, Math.min(1, (seen.bend * speed - 0.9 * seen.offset - 2.2 * seen.heading) / (0.12 * speed)));
}
