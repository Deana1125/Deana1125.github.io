// One note with a number in it. Erase half of the number, all of it or the whole note, and ask both models.
import { cases } from "./half.js";

const $ = (s) => document.querySelector(s);
const WAYS = { "nothing erased": "Nothing", "half the number": "Half the number", "the number": "The number", "the note": "The whole note" };
const GRADE = ["Right", "Wrong, that’s from another note", "Wrong", "Doesn’t know"];
const MODELS = ["1B", "4B"];
let at = Math.max(0, cases.findIndex((c) => c.a === "4959")), way = "half the number";

function draw() {
  const c = cases[at];
  $("#torn").replaceChildren(...c.t.filter((t) => t !== "\n").map((t, i) =>
    Object.assign(document.createElement("span"), { textContent: t, className: c.gone[way].includes(i) ? "hole" : "" })));
  $("#torn-q").textContent = c.q;
  for (const m of MODELS) {
    const [reply, grade] = c[m][way];
    $(`#torn-${m}`).replaceChildren(reply || "(no answer)", Object.assign(document.createElement("small"), { textContent: `${GRADE[grade]} · Gemma 3 ${m}` }));
  }
  for (const b of $("#erase").children) b.setAttribute("aria-pressed", b.dataset.way === way);
}

$("#erase").replaceChildren(...Object.entries(WAYS).map(([w, label]) => {
  const b = Object.assign(document.createElement("button"), { textContent: label, onclick: () => { way = w; draw(); } });
  b.dataset.way = w;
  return b;
}));
$("#torn-next").onclick = () => { at = (at + 1) % cases.length; draw(); };
draw();

const tr = (tag, cells) => { const r = document.createElement("tr"); r.append(...cells.map((t) => Object.assign(document.createElement(tag), { textContent: t }))); return r; };
const share = (m, w, grades) => `${Math.round(cases.filter((c) => grades.includes(c[m][w][1])).length / cases.length * 100)}%`;
$("#torn-table").replaceChildren(
  tr("th", ["Erased", ...MODELS.flatMap((m) => [`${m} wrong`, `${m} doesn’t know`])]),
  ...Object.entries(WAYS).map(([w, label]) => tr("td", [label, ...MODELS.flatMap((m) => [share(m, w, [1, 2]), share(m, w, [3])])])));
