const $ = id => document.getElementById(id);
const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const still = matchMedia("(prefers-reduced-motion: reduce)");
function choices(box, names, start, pick) {
  const all = names.map((name, i) => {
    const b = box.appendChild(el("button", name));
    b.type = "button";
    b.addEventListener("click", () => { mark(i); pick(i); });
    return b;
  });
  const mark = i => all.forEach((b, k) => b.setAttribute("aria-pressed", k === i));
  mark(start);
}

// The opening paragraph, written at a model's memory-bandwidth ceiling
{
  const CHIPS = [
    { name: "Phone", on: "on a phone", band: 84.8, room: 24 },
    { name: "Laptop", on: "on a top-end laptop", band: 614, room: 128 },
    { name: "Data-center GPU", on: "on a data-center GPU", band: 3350, room: 80 }
  ];
  const MODELS = [3, 8, 30, 70]; // billions of parameters, at 4 bits: half a byte each
  const CHARS = 4.5;
  const h1 = $("speech"), tail = $("tail");
  const intro = h1.firstChild.textContent.trim() + " ";
  let chip = 0, model = 1, words = [], frame = 0, t0 = 0;

  function write(fits) {
    const { on, room } = CHIPS[chip], b = MODELS[model], article = b === 8 ? "an" : "a";
    const last = fits
      ? `This text is writing itself as fast as ${article} ${b}B model could ${on}.`
      : `A ${b}B model doesn’t fit on this phone, though. It needs ${b / 2} GB and the most this chip supports is ${room}.`;
    h1.replaceChildren();
    let at = 0;
    const add = (text, always) => text.match(/\S+\s*/g).map(w => {
      const i = h1.appendChild(el("i", w));
      at += w.length;
      return { i, at, always };
    });
    words = [...add(intro, false), ...add(last, !fits)];
  }
  function step(now) {
    const speed = CHIPS[chip].band / (MODELS[model] / 2) * CHARS;
    const done = still.matches ? Infinity : Math.max(0, now - t0) / 1000 * speed;
    let writing = false;
    for (const w of words) {
      const on = done >= w.at;
      w.i.className = on ? "on" : writing ? "" : "now";
      if (!on) writing = true;
    }
    frame = writing ? requestAnimationFrame(step) : 0;
  }
  function run() {
    cancelAnimationFrame(frame);
    const { band, room } = CHIPS[chip], size = MODELS[model] / 2, fits = size <= room, rate = band / size;
    write(fits);
    $("rate").textContent = fits ? (rate < 10 ? rate.toFixed(1) : Math.round(rate)) : "0";
    $("rlabel").textContent = fits ? "tokens per second, at most" : "tokens per second (it doesn’t fit)";
    $("math").textContent = `${MODELS[model]} billion parameters at 4 bits is ${size} GB. Every token means reading all of it once, so ${band.toLocaleString("en-US")} GB/s ÷ ${size} GB = ${rate < 10 ? rate.toFixed(1) : Math.round(rate)} tokens a second` + (fits ? "." : `, if it fit. This phone chip supports up to ${room} GB.`);
    if (!fits) { words.forEach(w => { w.i.className = w.always ? "on" : ""; }); return; }
    t0 = performance.now() + 250;
    frame = requestAnimationFrame(step);
  }
  choices($("chips"), CHIPS.map(c => c.name), chip, i => { chip = i; run(); });
  choices($("models"), MODELS.map(m => m + "B"), model, i => { model = i; run(); });
  run();
}

// Opinions
{
  const x = SITE.links.find(l => l.name === "X").url;
  for (const { say, why, sources } of SITE.takes) {
    const d = $("list").appendChild(el("article", "", "take"));
    d.append(el("h3", say));
    const side = d.appendChild(el("div"));
    side.append(el("p", why));
    const more = [...sources];
    if (x) more.push(["Reply on X", "https://x.com/intent/post?text=" + encodeURIComponent(`@${x.split("/").pop()} “${say}” `)]);
    if (more.length) {
      const p = side.appendChild(el("p"));
      for (const [label, url] of more) { const a = p.appendChild(el("a", label)); a.href = url; }
    }
  }
}

// Speed exhibit
{
  const LENGTH = 50;
  const SPEEDS = [
    { name: "Walking", v: 1.4, rgb: [255, 206, 140], note: "35.7 seconds, so this one takes a while." },
    { name: "Elite sprinter", v: 12, rgb: [255, 140, 90], note: "4.2 seconds, at a sprinter’s top speed of about 12 m/s." },
    { name: "Highway car", v: 29, rgb: [255, 110, 150], note: "1.7 seconds at 65 mph." },
    { name: "Bullet train", v: 83, rgb: [230, 130, 255], note: "0.6 seconds at 300 km/h." },
    { name: "Sound", v: 343, rgb: [120, 225, 255], note: "0.15 seconds." },
    { name: "Light", v: 299792458, rgb: [255, 255, 255], note: "167 nanoseconds. An LED strip can’t update that fast, so all the lights just turn on." }
  ];
  const canvas = $("strip"), ctx = canvas.getContext("2d");
  let s = SPEEDS[1], start = performance.now(), W = 0, H = 0, count = 0, visible = true, frame = 0;
  function draw(now) {
    frame = 0;
    const cell = W / count, pitch = LENGTH / count, travel = LENGTH / s.v;
    const tau = Math.max(0.16, 1.5 * pitch / s.v);
    const t = still.matches ? travel * 0.6 : Math.max(0, now - start) / 1000 % (travel + 1.2);
    ctx.clearRect(0, 0, W, H);
    const size = Math.min(cell * 0.6, 14), y = H / 2;
    ctx.fillStyle = "#38241d";
    ctx.fillRect(0, y - size, W, size * 2);
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) * cell, age = t - (i + 0.5) * pitch / s.v;
      const glow = age < 0 ? 0 : Math.exp(-age / tau);
      ctx.fillStyle = "#8b7a73";
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
      if (glow < 0.02) continue;
      const r = H / 2, g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${s.rgb},${glow * 0.8})`);
      g.addColorStop(0.3, `rgba(${s.rgb},${glow * 0.3})`);
      g.addColorStop(1, `rgba(${s.rgb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, 0, r * 2, H);
      ctx.fillStyle = `rgba(255,255,255,${glow})`;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    }
    if (visible && !still.matches) queue();
  }
  const queue = () => { if (!frame) frame = requestAnimationFrame(draw); };
  const set = i => { s = SPEEDS[i]; $("snote").textContent = s.note; start = performance.now(); queue(); };
  choices($("speeds"), SPEEDS.map(p => p.name), 1, set);
  set(1);
  const sizer = new ResizeObserver(() => {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * d; canvas.height = H * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    count = Math.max(24, Math.min(80, Math.round(W / 18)));
    queue();
  });
  sizer.observe(canvas);
  const watcher = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) queue(); });
  watcher.observe(canvas);
}

// SRAM array
{
  const words = [..."DEANA :)"].map(c => c.charCodeAt(0));
  let row = 0;
  const rows = words.map((_, r) => {
    const b = $("addr").appendChild(el("button", r.toString(2).padStart(3, "0")));
    b.setAttribute("aria-label", `Read row ${r}`);
    b.addEventListener("click", () => { row = r; show(); });
    return b;
  });
  const cells = words.flatMap((_, r) => Array.from({ length: 8 }, (_, c) => {
    const b = $("cells").appendChild(el("button"));
    b.addEventListener("click", () => { words[r] ^= 128 >> c; row = r; show(); });
    return b;
  }));
  function show() {
    rows.forEach((b, r) => { b.className = r === row ? "on" : ""; b.setAttribute("aria-pressed", r === row); });
    cells.forEach((b, i) => {
      const r = i >> 3, c = i & 7, bit = words[r] >> (7 - c) & 1;
      b.textContent = bit;
      b.className = (bit ? "one " : "") + (r === row ? "on" : "");
      b.setAttribute("aria-label", `Row ${r}, bit ${7 - c}: ${bit}`);
    });
    const text = words.map(w => w > 31 && w < 127 ? String.fromCharCode(w) : "?").join("");
    $("read").textContent = `Row ${row} says “${text[row]}”. All eight say “${text}”`;
  }
  show();
}

// Projects and links
{
  const link = (text, url) => {
    const a = el("a", text);
    a.href = url;
    if (/^https:/.test(url)) a.rel = "me noopener";
    return a;
  };
  if (!SITE.projects.length) $("repos").append(el("p", "I’m working on the first one now. I’ll link it here once you can run it."));
  for (const { name, summary, stack, image, alt, demo, code } of SITE.projects) {
    const card = $("repos").appendChild(el("div", "", image ? "repo pic" : "repo"));
    const text = card.appendChild(el("div"));
    text.append(el("h3", name), el("p", summary));
    if (stack) text.append(el("p", stack, "fine"));
    const go = text.appendChild(el("p", "", "go"));
    if (demo) go.append(link("Try it", demo));
    if (code) go.append(link("See the code", code));
    if (image) {
      const img = new Image();
      img.src = image;
      img.alt = alt;
      img.loading = "lazy";
      if (demo || code) { const a = link("", demo || code); a.append(img); card.append(a); }
      else card.append(img);
    }
  }
  for (const { name, url } of SITE.links.filter(l => l.url)) {
    const li = $("links").appendChild(el("li"));
    li.append(link(name, url));
  }
}
