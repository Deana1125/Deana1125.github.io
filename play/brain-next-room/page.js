const $ = id => document.getElementById(id), D = 10;            // 10 steps of 5 ms: a 50 ms round trip
const cv = $("scene"), g = cv.getContext("2d");
let hall, s, sent, moves, mind, goal, hold, heard, here, cat, step, silent, over, held = false, quiet = 0, saw = { big: false, small: false }, nextCat;
const count = {}; let pending = 0;
const where = () => document.querySelector("[name=w]:checked").value, top_ = () => +$("speed").value;
const NAMES = { remote: "all in the next room", split: "eyes in the next room", both: "eyes in both places", board: "all on the robot" };

function reset() {
  hall = hallway(); s = [1, top_(), 0, 0]; sent = Array(D + 1).fill([s, false]); moves = Array(D).fill(0); mind = s; goal = top_();
  hold = 0; heard = here = false; cat = null; step = 0; silent = 0; over = null; quiet = 0; nextCat = 1200;
}
function sendCat() {
  if (cat || over) return;
  const side = Math.random() < .5 ? -1 : 1;
  cat = { x: s[0] + rnd(1.8, 3.2), side, rest: rnd(-.25, .25), age: 0, y: side * 1.25, walk: 1, way: -side, step: 0 };
}
function catMoves() {
  if (!cat) return;
  cat.age += DT;
  const way = (1.25 - cat.side * cat.rest) / .8, out = cat.age - way - 3;
  cat.walk = cat.age < way || out > 0 ? 1 : 0; cat.step = Math.sin(cat.age * 12);
  cat.y = cat.age < way ? cat.side * (1.25 - .8 * cat.age) : out < 0 ? cat.rest : cat.rest - cat.side * .8 * out;
  if (Math.abs(cat.y) > 1.3) { cat = null; nextCat = step + rnd(700, 1600); }
}
function finish(kind) {
  const w = where(); (count[w] ??= { fell: 0, bumped: 0 })[kind]++; over = { kind, left: 440, silent }; tally();
}
function tally() {
  $("tally").textContent = Object.entries(count).map(([w, c]) => `${NAMES[w][0].toUpperCase() + NAMES[w].slice(1)}: fell ${c.fell} times, bumped the cat ${c.bumped} times.`).join(" ").replace(/\b1 times/g, "once");
}
// the same loop as nextroom/robot.py
function tick() {
  if (over) { if (over.kind === "fell") { s = after(s, 0); s[1] *= .97; if (Math.abs(s[2]) > 1.45) s = [s[0], s[1], Math.sign(s[2]) * 1.45, 0]; } if (--over.left <= 0) reset(); return; }
  const w = where(), remoteBalance = w === "remote";
  if ($("bad").checked && quiet <= 0 && Math.random() < DT / 5) quiet = 1;
  quiet -= DT;
  const on = !held && quiet <= 0; silent = on ? 0 : silent + DT;
  if (!cat && step >= nextCat) sendCat();
  catMoves();
  if (step % FRAME === 0) {
    const img = look(hall, s[0], s[2], cat && cat.x > s[0] ? cat : null);
    saw = { big: ask(EYES.big, img) > EYES.big.cut, small: ask(EYES.small, img) > EYES.small.cut };
    show("big", img, 64); show("small", shrink(img, 32), 32);
    here = (w === "both" || w === "board") && saw.small;
  }
  const [old, told] = sent[0];
  if (on) { heard = w !== "board" && told; mind = moves.reduce((q, u) => after(q, u), old); }
  hold = here || heard ? .3 : hold - DT;
  goal = clip(goal + DT * (hold > 0 ? -2.5 : 1), 0, top_());
  if ($("ease").checked && w !== "board" && silent > .2 && goal > top_() / 2) goal -= 3.5 * DT;
  const u = push(remoteBalance ? mind : s, goal);
  const kick = (Math.random() < DT ? 25 * normal() / DT * .1 : 0) + pending; pending = 0;
  s = after(s, u + kick); mind = after(mind, u).map(v => clip(v, -200, 200));
  sent.push([s, saw.big]); sent.shift(); moves.push(u); moves.shift(); step++;
  if (Math.abs(s[2]) > .8) finish("fell");
  else if (cat && Math.abs(cat.y) < .35 && cat.x - s[0] < .1 && cat.x - s[0] > -.2) finish("bumped");
}
function show(name, img, n) {
  const c = $(name + "view"), x = c.getContext("2d"), d = x.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = img[i] * 255; d.data[i * 4 + 3] = 255; }
  x.putImageData(d, 0, 0);
  const w = where(), used = name === "big" ? w !== "board" : w === "both" || w === "board";
  c.classList.toggle("cat", saw[name]); c.style.opacity = used ? 1 : .35;
  $(name + "says").textContent = !used ? "not in use" : saw[name] ? "cat in the way" : "nothing in the way";
}
function words() {
  if (over) return over.kind === "bumped" ? "It bumped into the cat. The cat is fine, but not happy." : over.silent ? "It fell over with no signal." : "It fell over.";
  const w = where();
  if (w === "board") return hold > 0 ? "The small eyes say cat. It waits." : "It doesn’t need the Wi-Fi.";
  if (silent) return `No signal for ${silent.toFixed(1)} s. ` + (w === "remote" ? "It plays the moves it was already sent." : w === "split" ? "It balances, but nobody is telling it what is ahead." : "It balances and looks with its own small eyes.");
  return hold > 0 ? (heard ? "The next room says cat. It waits." : "The small eyes say cat. It waits.") : "The next room is in charge, 50 ms away.";
}

const narrow = matchMedia("(max-width: 640px)");
const size = () => { cv.width = narrow.matches ? 1000 : 1920; }; narrow.onchange = size; size();
const PX = 240, sx = x => (narrow.matches ? 250 : 560) + (x - s[0]) * PX, sy = y => 610 + y * 62;
function blob(x, y, a, b, c) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); }
function draw() {
  const W = cv.width, H = 840, R = W - 1920 + (narrow.matches ? 80 : 0), w = where(), on = !silent;
  g.fillStyle = "#e9e4d8"; g.fillRect(0, 0, W, H); g.fillStyle = "#d8c7a4"; g.fillRect(0, 500, W, H); g.fillStyle = "#fbf9f4"; g.fillRect(0, 486, W, 16);
  g.strokeStyle = "#c7b48d"; g.lineWidth = 3; g.beginPath();
  for (let k = 0; k < 5; k++) { g.moveTo(0, 545 + k * 62); g.lineTo(W, 545 + k * 62); }
  for (let x = Math.floor(s[0] - 3); x < s[0] + 7; x++) for (let k = 0; k < 5; k++) { const X = sx(x + (k * .37) % 1); g.moveTo(X, 483 + k * 62 + 20); g.lineTo(X, 545 + k * 62); }
  g.stroke();
  // the next room
  g.save(); g.translate(R, 0);
  g.fillStyle = "#33444c"; g.fillRect(1240, 50, 560, 300); g.fillStyle = "#f2d58a"; g.fillRect(1256, 66, 528, 268);
  g.fillStyle = "#33444c"; g.font = "600 30px system-ui, sans-serif"; g.fillText("The next room", 1280, 108);
  g.fillStyle = "#7c5a3a"; g.fillRect(1300, 280, 440, 14); g.fillRect(1320, 294, 14, 40); g.fillRect(1706, 294, 14, 40);
  g.fillStyle = "#1f2a30"; g.fillRect(1440, 150, 170, 112); g.fillRect(1510, 262, 30, 18);
  g.fillStyle = w === "board" ? "#4a5960" : on ? "#8fd0c0" : "#c2402a"; g.fillRect(1450, 160, 150, 92);
  g.fillStyle = w === "board" || !on ? "#fff" : "#1f2a30"; g.font = "600 24px system-ui, sans-serif"; g.textAlign = "center"; g.fillText(w === "board" ? "off" : w === "remote" ? "balance" : "eyes", 1525, w === "remote" ? 200 : 214); if (w === "remote") g.fillText("eyes", 1525, 232); g.textAlign = "left";
  g.restore();
  const ink = c => { const v = Math.round(118 + c * 105); return `rgb(${v},${v - 9},${v - 28})`; }, fur = `hsl(${24 + hall.cat * 10} ${70}% ${22 + hall.cat * 46}%)`;
  for (const o of hall.r) if (Math.abs(o.x - s[0]) < 7) blob(sx(o.x), sy(o.y), o.b * PX, o.a * 62, ink(o.c));
  const things = hall.f.filter(o => Math.abs(o.x - s[0]) < 7).map(o => [o.y, () => furniture(o, ink(o.c))]);
  things.push([0, robot]); if (cat) things.push([cat.y, () => drawCat(fur)]);
  things.sort((a, b) => a[0] - b[0]).forEach(t => t[1]());
  if (w !== "board") {                                             // the link
    const [hx, hy] = head(), n = 9;
    for (let i = 0; i < n; i++) {
      const p = ((i + (on ? step / 25 : 0)) / n) % 1, X = 1440 + R + (hx - 1440 - R) * p, Y = 215 + (hy - 40 - 215) * p;
      if (!on && Math.abs(p - .5) < .3) continue;
      blob(X, Y, 8, 8, on ? "#1f5f7a" : "#c2402a");
    }
    if (!on) { g.strokeStyle = "#c2402a"; g.lineWidth = 12; const X = (1440 + R + hx) / 2, Y = (175 + hy) / 2; g.beginPath(); g.moveTo(X - 26, Y - 26); g.lineTo(X + 26, Y + 26); g.moveTo(X + 26, Y - 26); g.lineTo(X - 26, Y + 26); g.stroke(); }
  }
}
const base = () => [sx(s[0]), sy(0) - 40], head = () => { const [x, y] = base(); return [x + Math.sin(s[2]) * 285, y - Math.cos(s[2]) * 285]; };
function robot() {
  const [x, y] = base(); blob(x, sy(0) + 2, 70, 10, "#0002");
  g.save(); g.translate(x, y); g.rotate(s[2]);
  g.fillStyle = "#1f5f7a"; g.fillRect(-13, -230, 26, 230); g.beginPath(); g.roundRect(-42, -210, 84, 120, 14); g.fill();
  g.fillStyle = "#f2d58a"; g.beginPath(); g.arc(24, -96, 13, 0, 7); g.fill(); g.fillStyle = "#1f2a30"; g.beginPath(); g.arc(28, -96, 6, 0, 7); g.fill();
  g.fillRect(-70, -240, 140, 10); g.fillStyle = "#fff"; g.fillRect(-20, -282, 40, 42); g.strokeStyle = "#fff"; g.lineWidth = 7; g.beginPath(); g.arc(24, -262, 11, -1.4, 1.4); g.stroke();
  g.restore();
  g.fillStyle = "#1f2a30"; g.beginPath(); g.arc(x, y, 40, 0, 7); g.fill(); g.save(); g.translate(x, y); g.rotate(s[0] / .165); g.strokeStyle = "#e9e4d8"; g.lineWidth = 5; g.beginPath(); for (let k = 0; k < 3; k++) { g.moveTo(-26 * Math.cos(k * 1.05), -26 * Math.sin(k * 1.05)); g.lineTo(26 * Math.cos(k * 1.05), 26 * Math.sin(k * 1.05)); } g.stroke(); g.restore();
}
function furniture(o, c) {
  const x = sx(o.x), y = sy(o.y), h = o.h * PX, w = o.w * PX; g.fillStyle = c;
  if (o.k === 0) g.fillRect(x - w, y - h, w * 2, h);
  else if (o.k === 1) { g.fillRect(x - w, y - h * .5 - 6, w * 2, 12); g.fillRect(x - w, y - h * .5, 9, h * .5); g.fillRect(x + w - 9, y - h, 9, h); }
  else { g.fillRect(x - w * .5, y - h * .3, w, h * .3); blob(x, y - h * .65, w, h * .35, c); }
}
function drawCat(c) {                                              // seen from the side, so it walks towards you or away
  const x = sx(cat.x), y = sy(cat.y), k = hall.tall * PX * 1.35; blob(x, y, k * .5, 7, "#0002");
  blob(x, y - k * .3, k * .27, k * .32, c); blob(x, y - k * .74, k * .2, k * .18, c);
  g.fillStyle = c; for (const e of [-1, 1]) { g.beginPath(); g.moveTo(x + e * k * .19, y - k * .8); g.lineTo(x + e * k * .13, y - k * 1.03); g.lineTo(x + e * k * .02, y - k * .88); g.fill(); }
  g.strokeStyle = c; g.lineWidth = 11; g.lineCap = "round"; g.beginPath(); g.moveTo(x + k * .2, y - 8); g.quadraticCurveTo(x + k * .6, y - 6, x + k * .55, y - k * (.4 + .06 * Math.sin(step / 30))); g.stroke();
  if (cat.walk) { g.lineWidth = 10; g.beginPath(); for (const e of [-1, 1]) { g.moveTo(x + e * k * .12, y - k * .15); g.lineTo(x + e * k * .12, y + 4 - Math.max(0, e * cat.step) * 12); } g.stroke(); }
  if (cat.walk && cat.way < 0) return;
  for (const e of [-1, 1]) blob(x + e * k * .08, y - k * .75, 4.5, 4.5, hall.cat > .45 ? "#1f2a30" : "#f2d58a");
}

const cutOn = e => { e.preventDefault(); held = true; $("cut").classList.add("held"); }, cutOff = () => { held = false; $("cut").classList.remove("held"); };
$("cut").addEventListener("pointerdown", cutOn); ["pointerup", "pointercancel", "blur"].forEach(e => addEventListener(e, cutOff));
$("cut").addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") cutOn(e); }); $("cut").addEventListener("keyup", cutOff); $("cut").addEventListener("contextmenu", e => e.preventDefault());
$("cat").onclick = sendCat; $("shove").onclick = () => { pending = (Math.random() < .5 ? -1 : 1) * 45 / DT * .1; };
$("where").onchange = reset; $("speed").oninput = () => { $("mps").textContent = $("speed").value + " m/s"; };
for (const e of Object.values(EYES)) e.layers = e.layers.map(([a, b, w, z]) => {
  const un = ([scale, text]) => { const q = new Int8Array(Uint8Array.from(atob(text), c => c.charCodeAt(0)).buffer); return Float32Array.from(q, v => v * scale); };
  return [a, b, un(w), un(z)];
});
reset(); let last = performance.now(), owed = 0, spoken = 0, seen = true;
new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(cv);
function loop(now) {
  owed = Math.min(owed + (now - last) / 1000, .1); last = now;
  if (seen) { while (owed >= DT) { tick(); owed -= DT; } draw(); if (now - spoken > 120) { const t = words(); if ($("say").textContent !== t) $("say").textContent = t; spoken = now; } }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
