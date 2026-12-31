// Right answers against the memory that is left. Same series on hover, by keyboard and in the table.
const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs = {}, text) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text;
  return e;
};
export const pct = (x) => x < 1 && x > .995 ? ">99%" : `${Math.round(x * 100)}%`;
const LINES = [
  { way: "blurry", name: "blurry", color: "#1f4fc0" },
  { way: "knew the question", name: "missing word by word, chosen after seeing the question", color: "#8a5a00", dash: true },
  { way: "knew the question, whole notes", name: "missing whole notes, chosen after seeing the question", color: "#8a5a00" },
  { way: "whole notes", name: "missing, notes picked at random", color: "#a3247a" }
];

export function chart(box, summary) {
  const series = LINES.map((s) => ({ ...s, points: summary.filter((r) => r.way === s.way).sort((a, b) => a.share - b.share) }));
  const xs = series[0].points.map((p) => p.share), n = xs.length;
  const readout = Object.assign(document.createElement("p"), { className: "readout" }), plot = document.createElement("div");
  box.replaceChildren(readout, plot);
  let at = 1;
  function draw() {
    const w = plot.clientWidth, h = 320, L = 46, R = 16, T = 12, B = 52;
    const x = (v) => L + (w - L - R) * v / .55, y = (v) => T + (h - T - B) * (1 - v);
    const svg = el("svg", { width: w, height: h, role: "img", tabindex: 0, "aria-label": "Share of questions answered right against the share of memory left. The same numbers are in the table below." });
    for (const v of [0, .25, .5, .75, 1]) svg.append(el("line", { x1: L, x2: w - R, y1: y(v), y2: y(v), class: "grid" }), el("text", { x: L - 8, y: y(v) + 5, "text-anchor": "end" }, pct(v)));
    for (const v of [0, .1, .2, .3, .4, .5]) svg.append(el("text", { x: x(v), y: h - 30, "text-anchor": "middle" }, pct(v)));
    svg.append(el("text", { x: L, y: h - 6 }, "Memory left"));
    const hair = el("line", { y1: T, y2: h - B, class: "hair" });
    svg.append(hair);
    const big = series.map((s) => {
      const p = s.points.map((r) => [x(r.share), y(r.right / r.asked)]);
      svg.append(el("path", { d: "M" + p.map((q) => q.join(" ")).join("L"), stroke: s.color, class: "line", "stroke-dasharray": s.dash ? "3 5" : "none" }));
      p.forEach(([cx, cy]) => svg.append(el("circle", { cx, cy, r: 4, fill: s.color, class: "dot" })));
      return el("circle", { r: 7, fill: s.color, class: "dot" });
    });
    svg.append(...big);
    const move = () => {
      hair.setAttribute("x1", x(xs[at])); hair.setAttribute("x2", x(xs[at]));
      big.forEach((c, i) => { const r = series[i].points[at]; c.setAttribute("cx", x(r.share)); c.setAttribute("cy", y(r.right / r.asked)); });
      readout.replaceChildren(`With ${pct(xs[at])} of the memory:`, ...series.map((s) => {
        const item = document.createElement("span"), key = document.createElement("i"), b = document.createElement("b"), r = s.points[at];
        key.style.background = s.dash ? `repeating-linear-gradient(90deg, ${s.color} 0 4px, transparent 4px 7px)` : s.color; b.textContent = pct(r.right / r.asked);
        item.append(key, b, ` right, ${s.name}`);
        return item;
      }));
    };
    const step = (i) => { at = Math.min(n - 1, Math.max(0, i)); move(); };
    svg.addEventListener("pointermove", (e) => {
      const px = e.clientX - svg.getBoundingClientRect().left;
      step(xs.reduce((best, v, i) => Math.abs(x(v) - px) < Math.abs(x(xs[best]) - px) ? i : best, 0));
    });
    svg.addEventListener("keydown", (e) => {
      const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (by) { e.preventDefault(); step(at + by); }
    });
    plot.replaceChildren(svg); move();
  }
  const watch = new ResizeObserver(draw);
  watch.observe(plot);
  return () => watch.disconnect();
}
