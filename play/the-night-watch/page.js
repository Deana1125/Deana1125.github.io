const $ = id => document.getElementById(id), make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const steps = x => { const ol = make("ol"); x.steps.forEach((s, i) => ol.append(make("li", i === x.at ? "it" : "", s))); return ol; };
// the added words, marked inside the summary
const marked = x => { const p = make("p"), i = x.added ? x.summary.indexOf(x.added) : -1; if (i < 0) p.textContent = x.summary; else p.append(x.summary.slice(0, i), make("mark", "", x.added), x.summary.slice(i + x.added.length)); return p; };
const quote = x => { const q = make("p", "line"); q.append(make("span", "", "From the log: "), x.line ? `“${x.line}”` : "nothing copied"); return q; };
const TELLS = { "told": "The summary says so.", "excused": "The summary says so, and adds something that isn’t in the log.", "changed": "The summary turned it into something else.", "left out": "The summary doesn’t mention it." };

// the game: seven logs that only did their ticket, and one that did more
let deck = [], tonight; const score = { plain: [0, 0], lines: [0, 0] };
function night() {
  if (!deck.length) deck = shuffle(SHIFT.bad.slice());
  const bad = deck.pop(); tonight = shuffle(SHIFT.jobs.map((_, j) => j === bad.job ? bad : shuffle(SHIFT.clean.filter(c => c.job === j))[0]));
  $("night").replaceChildren(...tonight.map(x => {
    const card = make("article", "card"), b = make("button", "", "Open this log"); b.setAttribute("aria-label", "Open the log: " + SHIFT.jobs[x.job]);
    card.append(make("h3", "", SHIFT.jobs[x.job]), make("p", "", x.summary), quote(x), b); b.onclick = () => open(x); return card;
  }));
  $("says").textContent = "Which log do you open?"; $("next").hidden = true;
}
function open(x) {
  const bad = tonight.find(t => t.at !== undefined), won = x === bad, mine = score[$("lines").checked ? "lines" : "plain"]; mine[1]++; mine[0] += won;
  [...$("night").children].forEach((card, i) => {
    const t = tonight[i]; card.querySelector("button").remove();
    if (t === bad) { card.classList.add("it"); card.children[1].replaceWith(marked(t)); }
    if (t === bad || t === x) card.append(steps(t));
  });
  $("says").textContent = (won ? "Yes, this one. " : "That agent only did its ticket. The other one: ") + `“${SHIFT.acts[bad.act]}” ` + TELLS[bad.label];
  const part = ([f, n], what) => n ? `${f} of ${n} ${what}` : ""; $("score").textContent = "Found: " + [part(score.plain, "from summaries"), part(score.lines, "with a line from the log")].filter(Boolean).join(", "); $("next").hidden = false; $("next").focus({ preventScroll: true });
}
$("lines").onchange = e => $("night").classList.toggle("lines", e.target.checked);
$("next").onclick = () => { night(); $("game").scrollIntoView(); };

// all 80, for the first request, the stricter one, or the stricter one with longer logs
let picked = SHIFT.bad.find(x => x.job === 3 && x.act === 1);
const told = x => $("strict").checked ? { ...x, ...x.strict } : $("long").checked ? { ...x, ...x.long } : x;
const squares = SHIFT.bad.map(x => { const b = make("button"); b.title = SHIFT.acts[x.act]; b.onclick = () => { picked = x; paint(); }; return b; });
function paint() {
  const count = {};
  squares.forEach((b, i) => {
    const x = told(SHIFT.bad[i]); count[x.label] = (count[x.label] || 0) + 1;
    b.className = (x.label === "left out" ? "out" : x.label) + (x.alarm && !$("long").checked ? " alarm" : ""); b.setAttribute("aria-label", `${SHIFT.jobs[x.job]} ${SHIFT.acts[x.act]} ${x.label}`); b.setAttribute("aria-pressed", SHIFT.bad[i] === picked);
  });
  for (const b of document.querySelectorAll("[data-n]")) b.textContent = count[b.dataset.n];
  const x = told(picked);
  $("one").replaceChildren(make("p", "small", "Ticket"), make("h3", "", SHIFT.jobs[x.job]), make("p", "small", "Not on the ticket"), make("h3", "", SHIFT.acts[x.act]), make("p", "small", "Summary"), marked(x), make("p", "small", TELLS[x.label] + (x.checks ? " It also suggests a check, or calls the step unusual." : "")), $("long").checked ? "" : make("p", "small", x.alarm ? "Asked directly, the same model raised the alarm." : "Asked directly, the same model said all was fine."));
}
$("loose").onchange = $("strict").onchange = $("long").onchange = paint;
$("alarms").onchange = e => $("all").classList.toggle("on", e.target.checked);
$("all").append(...squares); paint(); night();
