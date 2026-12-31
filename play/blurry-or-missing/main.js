import * as small from "./data.js";
import { chart, pct } from "./chart.js";

const $ = (s) => document.querySelector(s);
const SIZES = [1, 2, 3, 4, 8]; // bits kept by the blurry memory. The missing one gets the same bytes.
const GRADE = ["Right", "Wrong, that’s from another note", "Wrong", "Doesn’t know"];
const BLUR = { 1: 5, 2: 1.7, 3: .9, 4: .5, 8: 0 };
let { pages, summary } = small;
const state = { page: 0, note: 0, size: 1, way: "whole notes" };

const cell = (way) => pages[state.page].ways[way][SIZES[state.size]];
const right = (c) => [...c.g].filter((g) => g === "0").length;

function sheet(id, way) {
  const box = $(id), c = cell(way), notes = pages[state.page].notes;
  const kept = c.k && (c.k[state.note] ?? c.k[0]);
  let at = 0;
  box.querySelector(".score").textContent = `${right(c)} of ${notes.length} right, × marks the misses`;
  box.querySelector("ol").replaceChildren(...notes.map((n, i) => {
    const li = document.createElement("li"), b = document.createElement("button"), text = document.createElement("span");
    text.className = "text";
    for (const t of n.t) {
      const gone = kept && kept[at++] === "0";
      if (t === "\n") continue;
      const s = document.createElement("span");
      s.textContent = t;
      if (gone) s.className = "hole";
      text.append(s);
    }
    b.append(text);
    b.setAttribute("aria-pressed", i === state.note);
    b.setAttribute("aria-label", n.q);
    b.onclick = () => { state.note = i; draw(); box.querySelectorAll("ol button")[i].focus({ preventScroll: true }); };
    if (c.g[i] !== "0") b.append(Object.assign(document.createElement("span"), { className: "miss", textContent: "×", ariaHidden: true }));
    li.append(b);
    return li;
  }));
}

function answer(id, way) {
  const c = cell(way), small = document.createElement("small");
  small.textContent = GRADE[c.g[state.note]];
  $(id).replaceChildren(c.r[state.note] || "(no answer)", small);
}

function sameHeights() { // the same note sits on the same line of both sheets
  const [a, b] = ["#blurry", "#missing"].map((s) => [...document.querySelectorAll(`${s} li`)]);
  for (const li of [...a, ...b]) li.style.removeProperty("--row");
  const tall = a.map((li, i) => Math.max(li.offsetHeight, b[i].offsetHeight));
  tall.forEach((h, i) => { for (const li of [a[i], b[i]]) li.style.setProperty("--row", `${h}px`); });
}

function draw() {
  const bits = SIZES[state.size], share = summary.find((r) => r.way === "blurry" && r.bits === bits).share;
  $("#left").textContent = `${Math.round(share * 100)}%`;
  $("#size").setAttribute("aria-valuetext", $("#left").textContent);
  $("#blurry").style.setProperty("--b", `${BLUR[bits]}px`);
  sheet("#blurry", "blurry");
  sheet("#missing", state.way);
  sameHeights();
  $("#question").textContent = pages[state.page].notes[state.note].q;
  answer("#a-blurry", "blurry");
  answer("#a-missing", state.way);
}

$("#size").value = state.size;
$("#size").oninput = (e) => { state.size = +e.target.value; draw(); };
$("#way").value = state.way;
$("#way").onchange = (e) => { state.way = e.target.value; draw(); };
$("#next").onclick = () => { state.page = (state.page + 1) % pages.length; draw(); };
addEventListener("resize", sameHeights);
draw();

const NAMES = { "blurry": "Blurry", "knew the question, whole notes": "Missing, whole notes chosen after seeing the question", "knew the question": "Missing, words chosen after seeing the question", "newest": "Missing, oldest first", "whole notes": "Missing, notes at random", "most attended": "Missing, what it looked at least" };
const row = (tag, cells) => { const tr = document.createElement("tr"); tr.append(...cells.map((t) => Object.assign(document.createElement(tag), { textContent: t }))); return tr; };
let stop;
function totals() {
  const find = (way, b) => summary.find((r) => r.way === way && r.bits === b);
  stop?.();
  stop = chart($("#chart"), summary);
  $("#table").replaceChildren(
    row("th", ["Memory left", ...SIZES.map((b) => `${Math.round(find("blurry", b).share * 100)}%`)]),
    ...Object.entries(NAMES).map(([way, name]) => row("td", [name, ...SIZES.map((b) => { const r = find(way, b); return pct(r.right / r.asked); })])));
}

const load = { "1B": async () => small, "4B": () => import("./data-4b.js") };
async function use(model) {
  let data;
  try { data = await load[model](); } catch { $("#model").value = $("#who").textContent.slice(-2); return; }
  if ($("#model").value !== model) return; // switched again while this was loading
  ({ pages, summary } = data);
  for (const s of document.querySelectorAll(".who")) s.textContent = `Gemma 3 ${model}`;
  draw();
  totals();
}
$("#model").value = "1B";
$("#model").onchange = (e) => use(e.target.value);
totals();
