import { Road, W, H } from "./road.js";
import { Dream, unpack } from "./dream.js";
import { read, autopilot } from "./eyes.js";
import { chart } from "./chart.js";
import { wheel } from "./wheel.js";

const $ = (id) => document.getElementById(id), P = W * H;
const paint = (canvas, img) => {
  const ctx = canvas.getContext("2d"), out = ctx.createImageData(W, H);
  for (let p = 0; p < P; p++) { for (let c = 0; c < 3; c++) out.data[4 * p + c] = img[c * P + p]; out.data[4 * p + 3] = 255; }
  ctx.putImageData(out, 0, 0);
};
const [realView, dreamView] = ["real", "dream"].map((id) => $(id).querySelector("canvas"));
const held = { left: false, right: false };
let road, dream, frame, imagined, steer, watched, blind, over, ticks;

function reset() {
  road = new Road(); dream.wake();
  frame = road.render(); imagined = frame; steer = 0; watched = 0; ticks = 0; blind = over = false;
  document.body.classList.remove("blind");
  $("go").textContent = "Cover the road";
  $("clock").firstChild.textContent = "0.0";
}

const auto = () => $("auto").checked;
function tick() {
  if (over || document.hidden) return;
  if (auto()) steer = autopilot(read(blind ? imagined : frame), road.v);
  else {
    const want = (held.right - held.left) * 0.8;
    steer += (want - steer) * 0.5;
  }
  dream.step(steer, 0, blind ? null : frame);
  road.step(steer, 0);
  frame = road.render(); imagined = dream.draw(); watched++;
  paint(realView, frame); paint(dreamView, imagined);
  if (blind) { ticks++; $("clock").firstChild.textContent = (ticks / 10).toFixed(1); }
  if (Math.abs(road.d) > 1) end();
}

function end() {
  if (!blind) { // drove off with the road in plain sight
    $("say").textContent = "Off the road. Starting again.";
    return reset();
  }
  over = true;
  document.body.classList.remove("blind");
  const seen = read(imagined), s = (ticks / 10).toFixed(1), who = auto() ? "The autopilot" : "You";
  $("say").textContent = seen.road < 0.3 ? `${who} lasted ${s} seconds. By then the network had lost the road too.`
    : Math.abs(seen.offset) < 1 ? `${who} lasted ${s} seconds. The real car is on the grass. In the dream it’s still on the road.`
    : `${who} lasted ${s} seconds. The dream saw this crash coming.`;
  $("go").textContent = "Try again";
}

$("go").onclick = () => {
  if (over) { reset(); $("say").textContent = ""; return; }
  if (blind) return end();
  if (watched < 8) return;
  blind = true; ticks = 0;
  document.body.classList.add("blind");
  $("go").textContent = "Uncover";
  $("say").textContent = auto() ? "The autopilot sees only the dream now." : "Steer by the dream.";
};
const hold = (side, on) => { held[side] = on; if (on) $("auto").checked = false; };
for (const side of ["left", "right"]) {
  $(side).onpointerdown = (e) => { $(side).setPointerCapture(e.pointerId); hold(side, true); };
  $(side).onpointerup = $(side).onpointercancel = () => hold(side, false);
}
const keys = { ArrowLeft: "left", ArrowRight: "right", a: "left", d: "right" };
addEventListener("keydown", (e) => { if (keys[e.key] && !e.defaultPrevented && !e.target.matches("[type=radio]")) { e.preventDefault(); hold(keys[e.key], true); } });
addEventListener("keyup", (e) => { if (keys[e.key]) hold(keys[e.key], false); });
addEventListener("blur", () => { held.left = held.right = false; });

const files = {}, learned = {};
const weights = (from) => files[from] ??= fetch(`${from}.bin`).then((r) => r.arrayBuffer()).then(unpack);
async function learn(from) {
  learned[from] ??= new Dream(await weights(from));
  if (document.querySelector("#teachers :checked").value !== from) return; // another one was picked meanwhile
  dream = learned[from];
  reset();
  $("say").textContent = "Arrow keys steer. Cover the road when you’re ready.";
}
$("teachers").onchange = (e) => learn(e.target.value);
await learn(document.querySelector("#teachers :checked").value);
setInterval(tick, 100);

const exam = await (await fetch("exam.json")).json();
const mean = (rows) => [0, ...rows[0].map((_, i) => rows.reduce((a, r) => a + r[i], 0) / rows.length)];
const kind = (name, color, from) => { // the average of every training run of this kind, and the range between them
  const runs = Object.keys(exam.tests).filter((k) => k.split("-")[0] === from).map((k) => mean(exam.tests[k].each));
  const at = (f) => runs[0].map((_, i) => f(runs.map((r) => r[i])));
  return { name, color, values: at((v) => v.reduce((a, b) => a + b) / v.length), low: at((v) => Math.min(...v)), high: at((v) => Math.max(...v)) };
};
chart($("chart"), [
  { name: "real road", color: "#f0f0eb", values: mean(exam.real) },
  kind("dream from careful drivers", "#338ced", "careful"),
  kind("dream from all kinds", "#e76624", "mixed"),
  kind("dream from drivers who often crash", "#00a888", "wild"),
]);

new IntersectionObserver(async (seen, me) => { // the other networks load when the reader gets here
  if (!seen.some((e) => e.isIntersecting)) return;
  me.disconnect();
  const boxes = [...document.querySelectorAll("#wheel figure")];
  const worlds = await Promise.all(boxes.map(async (box) => ({ box, dream: box.dataset.dream && new Dream(await weights(box.dataset.dream)) })));
  wheel($("hold"), worlds, paint, 14);
}, { rootMargin: "400px" }).observe($("wheel"));
