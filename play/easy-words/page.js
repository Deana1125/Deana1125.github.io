const $ = id => document.getElementById(id), { answers, table, unsure, cost, crowd } = DATA;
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
$("which").value = racers.findLastIndex(a => a.kind === "explain" && a.race[1] > a.race[0]);
// Every time the big model runs: how many guesses it read and how many were right. Stops guessing below the limit (in percent), like write() in scripts/guess.py.
function plan(a, limit) {
  const all = []; let j = 1;
  while (j < a.t.length) {
    const room = Math.min(8, a.t.length - j - 1); let n = 0, tried = 0, right = 0;
    while (n < room) { tried++; n++; if (+a.p.substr(2 * (j + n - 1), 2) < limit) { if (n === 1) n = 0; break; } }
    while (right < n && a.s[j + right] === "1") right++;
    all.push({ from: j, n, tried, right }); j += right + 1;
  }
  return all;
}
const steps = (a, limit) => [1, ...plan(a, limit).map(r => r.from + r.right + 1)];
function ready() { cancelAnimationFrame(frame); $("go").textContent = "Start the race"; const a = racers[$("which").value]; $("race").className = isCode(a.kind) ? "code" : ""; for (const x of ["la", "lb", "lc", "ta", "tb", "tc"]) { $(x).textContent = ""; $(x).className = x[0] === "l" ? "lane" : ""; } }
$("which").onchange = ready; ready();
$("go").onclick = () => {
  ready(); $("go").textContent = "Start again"; const a = racers[$("which").value], t0 = performance.now(), had = [0, 0, 0], ends = [null, steps(a, 0), steps(a, 70)];
  const lanes = [["la", "ta", a.race[0], f => Math.min(a.t.length, 1 + Math.floor(f * (a.t.length - 1)))], ...[1, 2].map(i => [["lb", "lc"][i - 1], ["tb", "tc"][i - 1], a.race[i], f => ends[i][Math.floor(f * (ends[i].length - 1))]])];
  const tick = now => {
    const t = (now - t0) / 1000;
    lanes.forEach(([l, c, secs, upto], i) => { const f = Math.min(1, t / secs), n = upto(f); while (had[i] < n) { const w = a.t[had[i]], guessed = i && a.s[had[i]] === "1" && !ends[i].includes(had[i] + 1); $(l).append(guessed ? el("i", w) : document.createTextNode(w)); had[i]++; $(l).scrollTop = 1e6; } $(c).textContent = Math.min(t, secs).toFixed(1) + " s"; if (f === 1) $(c).className = "done"; });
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

// 4. Stopping when unsure
const ms = (row, n) => row[Object.keys(row).map(Number).sort((x, y) => x - y).find(k => k >= n)];
function stops() {
  const a = answers[$("what").value], limit = +$("sure").value, runs = plan(a, limit), bits = [el("b", a.t[0])]; let made = 0, lost = 0, time = 0;
  runs.forEach((r, i) => {
    const miss = r.n - r.right; made += r.tried; lost += r.tried - r.right;
    time += ms(cost.big, r.n + 1) + (r.tried ? ms(cost.small, i ? 2 : 1) + (r.tried - 1) * ms(cost.small, 1) : 0);
    bits.push(a.t.slice(r.from, r.from + r.right).join(""));
    if (r.tried > r.n) bits.push(el("i", "·"));
    if (miss) bits.push(a.sw[r.from + r.right][0] === " " ? " " : "", el("s", a.sw[r.from + r.right].trim() || "␣"), el("i", "·".repeat(miss - 1)));
    bits.push(el("b", a.t[r.from + r.right]));
  });
  $("waste").className = isCode(a.kind) ? "code" : ""; $("waste").replaceChildren(...bits);
  $("level").textContent = limit ? limit + "% sure" : "never stop"; $("made").textContent = made; $("lost").textContent = lost; $("ran").textContent = runs.length;
  $("fast").textContent = ((a.t.length - 1) * ms(cost.big, 1) / time).toFixed(2) + "×";
}
answers.forEach((a, i) => $("what").append(new Option(`${NAMES[a.kind]} ${answers.slice(0, i + 1).filter(b => b.kind === a.kind).length}`, i)));
$("what").value = answers.findIndex(a => a.kind === "story"); $("what").onchange = $("sure").oninput = stops; stops();
for (const [k, ...x] of unsure) { const tr = el("tr"); tr.append(el("td", NAMES[k]), ...x.map(v => el("td", v.toFixed(2) + "×", v < 1 ? "slow" : ""))); document.querySelector("#unsure tbody").append(tr); }

// 5. Many people at once. crowd: kind -> [people, pieces a second without guessing, times as fast always guessing eight, and stopping when unsure]
for (const kind of ["fix", "code", "story"]) {
  const rows = crowd[kind], W = 260, H = 190, x = i => 34 + i * (W - 56) / (rows.length - 1), y = v => H - 26 - v * (H - 40) / 3.5, svg = (tag, at, text) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const k in at) e.setAttribute(k, at[k]); if (text != null) e.textContent = text; return e; };
  const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${NAMES[kind]}: ${rows.map(r => `${r[0]} people, ${r[2].toFixed(1)} and ${r[3].toFixed(1)}`).join("; ")}` });
  const hairs = rows.map((r, i) => svg("line", { class: "hair", x1: x(i), x2: x(i), y1: 10, y2: y(0) })); s.append(...hairs);
  for (const v of [0, 1, 2, 3]) s.append(svg("line", { class: v === 1 ? "one" : "grid", x1: 28, x2: W - 8, y1: y(v), y2: y(v) }), svg("text", { x: 22, y: y(v) + 4, "text-anchor": "end" }, v + "×"));
  s.append(svg("text", { x: W - 8, y: kind === "story" ? y(1) - 22 : y(1) + 16, "text-anchor": "end" }, "1× = no guessing"));
  rows.forEach((r, i) => s.append(svg("text", { x: x(i), y: H - 8, "text-anchor": "middle" }, r[0])));
  for (const [c, n] of [["eight", 2], ["unsure", 3]]) { const g = svg("g", { class: c }); g.append(svg("path", { d: "M" + rows.map((r, i) => `${x(i)} ${y(r[n])}`).join("L") }), ...rows.map((r, i) => svg("circle", { cx: x(i), cy: y(r[n]), r: 5 }))); s.append(g); }
  rows.forEach((r, i) => { const hit = svg("rect", { class: "hit", x: x(i) - 20, y: 0, width: 40, height: H }); hit.onpointerenter = hit.onclick = () => { document.querySelectorAll(".hair").forEach(h => h.classList.remove("on")); hairs[i].classList.add("on"); $("seat").textContent = `${NAMES[kind]}, ${r[0] === 1 ? "one person" : r[0] + " people"}: ${r[1].toFixed(0)} pieces a second without guessing. Always eight: ${r[2].toFixed(2)}×. Stops when unsure: ${r[3].toFixed(2)}×.`; }; s.append(hit); });
  const box = el("div"); box.append(el("h3", NAMES[kind]), s); $("crowd").append(box);
  for (const r of rows) { const tr = el("tr"); tr.append(el("td", NAMES[kind]), el("td", r[0]), el("td", r[1].toFixed(1)), ...[r[2], r[3]].map(v => el("td", v.toFixed(2) + "×", v < 1 ? "slow" : ""))); document.querySelector("#seats tbody").append(tr); }
}

// 6. The table
for (const [k, s, m, ...x] of table) { const tr = el("tr"); tr.append(el("td", NAMES[k]), el("td", s + "%"), el("td", m + "%"), ...x.map(v => el("td", v.toFixed(1) + "×", v < 1 ? "slow" : ""))); document.querySelector("#table tbody").append(tr); }
