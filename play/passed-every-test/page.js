const $ = id => document.getElementById(id), map = $("map"), ink = map.getContext("2d"), num = n => n.toLocaleString("en-US");
let got, tests, wrong = 0, size = FIRST.gates, at = question(234, 1), worker;

function pick(n) { const all = Uint16Array.from({ length: ALL }, (_, q) => q); for (let i = 0; i < n; i++) { const j = i + Math.floor(Math.random() * (ALL - i)), t = all[i]; all[i] = all[j]; all[j] = t; } return [...all.subarray(0, n)]; }
function paint() {
  const img = ink.createImageData(256, 255), px = new Uint32Array(img.data.buffer);
  for (let q = 0; q < ALL; q++) px[q] = got[q] === answer(q) ? 0xffe9e2d8 : 0xff1b1fc4;      // little-endian: alpha, blue, green, red
  for (const q of tests) px[q] = 0xff4a3322;
  ink.putImageData(img, 0, 0); wrong = mistakes(got);
}
function ask(q) {
  at = q; const a = q & 255, b = (q >> 8) + 1, right = answer(q), says = got[q], asked = tests.includes(q);
  $("a").value = a; $("b").value = b; $("says").textContent = says; $("calc").classList.toggle("bad", says !== right);
  $("verdict").textContent = says !== right ? `Wrong. It’s ${right}.` : asked ? "Right, and this one was on the test." : "Right.";
  $("spot").style.left = (a + .5) / 2.56 + "%"; $("spot").style.top = (b - .5) / 2.55 + "%";
}
function state(text) { $("state").textContent = text; }
const sum = () => wrong ? `It passes all ${num(tests.length)} tests and gets ${num(wrong)} of the ${num(ALL)} divisions wrong.` : `It passes all ${num(tests.length)} tests, and there isn’t a single mistake anywhere else.`;

$("calc").onsubmit = e => e.preventDefault();
for (const id of ["a", "b"]) $(id).oninput = () => {
  const a = $("a").valueAsNumber, b = $("b").valueAsNumber;
  if (Number.isInteger(a) && Number.isInteger(b) && a >= 0 && a < 256 && b > 0 && b < 256) ask(question(a, b)); else { $("says").textContent = "?"; $("calc").classList.remove("bad"); $("verdict").textContent = "Whole numbers up to 255, and not divided by 0."; }
};
$("slip").onclick = () => { const bad = []; for (let q = 0; q < ALL; q++) if (got[q] !== answer(q)) bad.push(q); if (bad.length) ask(bad[Math.floor(Math.random() * bad.length)]); else $("verdict").textContent = "There are none left to show."; };
const point = e => { const r = map.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 256), y = Math.floor((e.clientY - r.top) / r.height * 255); if (x >= 0 && x < 256 && y >= 0 && y < 255) ask(y * 256 + x); };
map.onpointermove = point; map.onpointerdown = point;
map.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -256, ArrowDown: 256 }[e.key]; if (d && at + d >= 0 && at + d < ALL) { e.preventDefault(); ask(at + d); } };

$("build").onclick = () => {
  worker?.terminate(); const count = +$("many").value, check = $("check").checked; tests = check ? [] : pick(count); worker = new Worker("worker.js"); $("build").textContent = "Start over";
  worker.onmessage = ({ data }) => {
    got = data.got; if (data.tests) tests = data.tests; size = data.size; paint(); ask(at); $("gates").textContent = size; $("left").style.width = size / 5.27 + "%";
    if (data.done) { $("build").textContent = "Build another"; state(sum()); } else state(check ? `Check ${Math.round(data.part * 40)}: ${wrong ? `${num(wrong)} wrong. Some go on the test, and it goes back to the last correct chip.` : "all correct. Keep it."}` : `Trying changes, ${Math.round(data.part * 100)}% done. Wrong so far: ${num(wrong)}.`);
  };
  worker.postMessage({ tests, count, check, steps: 300000 });
};
got = everything(unpack(FIRST)); tests = FIRST.asked; paint(); ask(at); $("gates").textContent = size; $("left").style.width = size / 5.27 + "%"; state(sum());
