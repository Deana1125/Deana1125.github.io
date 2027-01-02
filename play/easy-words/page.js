const $ = id => document.getElementById(id), { answers, table } = DATA;
const NAMES = { rename: "Rename a variable", fix: "Fix the typos", code: "Write code", math: "Solve a problem", explain: "Explain something", chinese: "Explain it in Chinese", story: "Start a story", poem: "Write a poem", all: "All of them" };
const isCode = k => k === "rename" || k === "code", el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const show = w => w.trim() ? `“${w.trim()}”` : w.includes("\n") ? "a new line" : "a space";

// 1. Faded and dark words
let kind = "story", at = 0;
const of = k => answers.filter(a => a.kind === k);
function sheet() {
  const a = of(kind)[at]; $("ask").textContent = a.ask; $("note").textContent = "Tap a dark word to see what the small model wanted there."; $("sheet").className = isCode(kind) ? "code" : "";
  $("text").replaceChildren(...a.t.map((w, i) => {
    if (a.s[i] === "1" || !w) return document.createTextNode(w);
    const core = w.trim(), b = el("button", core || (w.includes("\n") ? "↵" : "␣"));
    b.onclick = () => { document.querySelectorAll("#text .on").forEach(x => x.classList.remove("on")); b.classList.add("on"); $("note").textContent = `The big model wrote ${show(w)}. The small one wanted ${a.sw[i] === "(stop)" ? "to stop here" : show(a.sw[i])}.`; };
    return core ? [w.slice(0, w.indexOf(core)), b, w.slice(w.indexOf(core) + core.length)] : w.includes("\n") ? [b, w] : [b];
  }).flat());
  const n = [...a.s].filter(x => x === "1").length; $("count").innerHTML = `<b>${Math.round(100 * n / a.s.length)}%</b> of this one is faded, ${n} of ${a.s.length} pieces. A piece is a word or a part of one.`;
  document.querySelectorAll("#kinds button").forEach(b => b.setAttribute("aria-pressed", b.dataset.k === kind));
}
for (const k of ["story", "poem", "explain", "chinese", "math", "code", "fix", "rename"]) { const b = el("button", NAMES[k]); b.dataset.k = k; b.onclick = () => { kind = k; at = 0; sheet(); }; $("kinds").append(b); }
$("other").onclick = () => { at = (at + 1) % of(kind).length; sheet(); };
sheet();

// 2. The race, played back from measured seconds. Every check by the big model gets the same share of the time.
const racers = answers.filter(a => a.race); let frame;
racers.forEach((a, i) => $("which").append(new Option(`${NAMES[a.kind]} ${racers.slice(0, i + 1).filter(b => b.kind === a.kind).length}`, i)));
$("which").value = Math.max(0, racers.findIndex(a => a.kind === "fix"));
function steps(a) { const s = [1]; while (s.at(-1) < a.t.length) { let j = s.at(-1); const end = Math.min(j + 8, a.t.length - 1); while (j < end && a.s[j] === "1") j++; s.push(j + 1); } return s; }
function ready() { cancelAnimationFrame(frame); $("go").textContent = "Start the race"; const a = racers[$("which").value]; $("race").className = isCode(a.kind) ? "code" : ""; for (const x of ["la", "lb", "ta", "tb"]) { $(x).textContent = ""; $(x).className = x[0] === "l" ? "lane" : ""; } }
$("which").onchange = ready; ready();
$("go").onclick = () => {
  ready(); $("go").textContent = "Start again"; const a = racers[$("which").value], s = steps(a), t0 = performance.now(), had = [0, 0];
  const lanes = [["la", "ta", a.race[0], f => Math.min(a.t.length, 1 + Math.floor(f * (a.t.length - 1)))], ["lb", "tb", a.race[1], f => s[Math.min(s.length - 1, Math.floor(f * (s.length - 1)))]]];
  const tick = now => {
    const t = (now - t0) / 1000;
    lanes.forEach(([l, c, secs, upto], i) => { const f = Math.min(1, t / secs), n = upto(f); while (had[i] < n) { const w = a.t[had[i]], guessed = i && a.s[had[i]] === "1" && !s.includes(had[i] + 1); $(l).append(guessed ? el("i", w) : document.createTextNode(w)); had[i]++; $(l).scrollTop = 1e6; } $(c).textContent = Math.min(t, secs).toFixed(1) + " s"; if (f === 1) $(c).className = "done"; });
    if (t < Math.max(...a.race)) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
};

// 3. You against the small model
const spots = answers.flatMap(a => (a.game || []).map(g => ({ a, g }))); let round = 0, you = 0, it = 0, bag = [];
const mix = l => { l = [...l]; for (let i = l.length; i > 1;) { const j = Math.floor(Math.random() * i--); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const score = () => $("score").textContent = `You ${you}, small model ${it}, after ${round} of 10`;
function play() {
  if (round === 10 || !bag.length) { bag = mix(spots).slice(0, 10); round = you = it = 0; }
  const { a, g: [j, four, miss] } = bag[round]; $("next").hidden = true; score(); $("told").textContent = a.ask;
  let from = Math.max(0, j - 45); $("so").replaceChildren((from ? "… " : "") + a.t.slice(from, j).join("").trimStart() + " ", el("b", "?"));
  const first = four[0], small = four[miss];
  $("four").replaceChildren(...mix(four).map(w => { const b = el("button", w); b.onclick = () => {
    round++; if (w === first) you++; if (!miss) it++; $("so").lastChild.textContent = first;
    for (const x of $("four").children) { x.disabled = true; if (x.textContent === first) x.className = "right"; else if (x === b) x.className = "wrong"; }
    $("told").textContent = `${w === first ? "Right." : `It wrote “${first}”.`} The small model ${miss ? `went for “${small}”.` : "got it."}` + (round === 10 ? ` ${you > it ? "You win." : you < it ? "The small model wins." : "A draw."}` : "");
    score(); $("next").textContent = round === 10 ? "Play again" : "Next word"; $("next").hidden = false; $("next").focus({ preventScroll: true });
  }; return b; }));
}
$("next").onclick = play; play();

// 4. The table
for (const [k, s, m, ...x] of table) { const tr = el("tr"); tr.append(el("td", NAMES[k]), el("td", s + "%"), el("td", m + "%"), ...x.map(v => el("td", v.toFixed(1) + "×", v < 1 ? "slow" : ""))); document.querySelector("#table tbody").append(tr); }
