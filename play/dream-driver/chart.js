// Crash rate by second, on the real road and inside each dream.
const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs = {}, text) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text;
  return e;
};
const pct = (x) => `${Math.round(x * 100)}%`;

export function chart(box, series) { // series: [{ name, color, values, low, high }], one value a second, starting at zero seconds. low and high are optional
  const n = series[0].values.length - 1, max = Math.ceil(Math.max(...series.flatMap((s) => [...s.values, ...s.high ?? []])) * 5) / 5;
  const readout = Object.assign(document.createElement("p"), { className: "readout" });
  const svgBox = document.createElement("div");
  box.replaceChildren(readout, svgBox);
  let at = n;

  const legend = () => readout.replaceChildren(
    Object.assign(document.createElement("span"), { textContent: `After ${at} s`, className: "when" }),
    ...series.map((s) => {
      const item = document.createElement("span"), key = document.createElement("i"), b = document.createElement("b");
      key.style.background = s.color; b.textContent = pct(s.values[at]);
      item.append(key, b, ` ${s.name}`);
      return item;
    }));

  function draw() {
    const w = svgBox.clientWidth, h = 300, L = 44, R = 14, T = 12, B = 34;
    const x = (i) => L + (w - L - R) * i / n, y = (v) => T + (h - T - B) * (1 - v / max);
    const svg = el("svg", { width: w, height: h, role: "img", tabindex: 0, "aria-label": "Share of cars off the road by second. The same numbers are in the table below." });
    for (let v = 0; v <= max + 1e-9; v += 0.2) svg.append(el("line", { x1: L, x2: w - R, y1: y(v), y2: y(v), class: "grid" }), el("text", { x: L - 8, y: y(v) + 5, "text-anchor": "end" }, pct(v)));
    for (let i = 0; i <= n; i++) svg.append(el("text", { x: x(i), y: h - 10, "text-anchor": "middle" }, i === n ? `${i} s` : i));
    const hair = el("line", { y1: T, y2: h - B, class: "hair" });
    svg.append(hair);
    for (const s of series) if (s.low) svg.append(el("path", {
      d: s.high.map((v, i) => `${i ? "L" : "M"}${x(i)} ${y(v)}`).join("") + s.low.map((v, i) => `L${x(i)} ${y(v)}`).reverse().join("") + "Z", fill: s.color, class: "band" }));
    const dots = series.map((s) => {
      svg.append(el("path", { d: s.values.map((v, i) => `${i ? "L" : "M"}${x(i)} ${y(v)}`).join(""), stroke: s.color, class: "line" }));
      return el("circle", { r: 5, fill: s.color, class: "dot" });
    });
    svg.append(...dots);
    const move = () => {
      hair.setAttribute("x1", x(at)); hair.setAttribute("x2", x(at));
      dots.forEach((d, i) => { d.setAttribute("cx", x(at)); d.setAttribute("cy", y(series[i].values[at])); });
      legend();
    };
    svg.addEventListener("pointermove", (e) => {
      const i = Math.round((e.clientX - svg.getBoundingClientRect().left - L) / (w - L - R) * n);
      at = Math.min(n, Math.max(0, i)); move();
    });
    svg.addEventListener("pointerleave", () => { at = n; move(); });
    svg.addEventListener("keydown", (e) => {
      const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!by) return;
      e.preventDefault(); e.stopPropagation(); at = Math.min(n, Math.max(0, at + by)); move();
    });
    svgBox.replaceChildren(svg); move();
  }
  new ResizeObserver(draw).observe(svgBox);

  const table = document.createElement("table"), details = document.createElement("details");
  const row = (cells, tag) => { const tr = document.createElement("tr"); cells.forEach((c) => { const d = document.createElement(tag); d.textContent = c; tr.append(d); }); return tr; };
  table.append(row(["Seconds", ...series.map((s) => s.name)], "th"), ...series[0].values.map((_, i) => row([i, ...series.map((s) => pct(s.values[i]))], "td")));
  details.append(Object.assign(document.createElement("summary"), { textContent: "The numbers" }), table);
  box.append(details);
}
