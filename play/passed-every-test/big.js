// Two finished chips for numbers up to 65,535, and the check they both passed: 65,536 new random questions.
const BIG = { bits: 16, zero: 32, one: 33, in: 34, ask: 65536 };
function questions(rand = Math.random) {                          // the same mix as search/prove.c: half of them pick how many digits first
  const pick = few => Math.floor(rand() * 2 ** (few ? 1 + Math.floor(rand() * 16) : 16)), a = new Uint16Array(BIG.ask), b = new Uint16Array(BIG.ask);
  for (let k = 0; k < BIG.ask; k++) { const few = rand() < .5; a[k] = pick(few); do b[k] = pick(few); while (!b[k]); }
  return { a, b };
}
function askBig({ chip, out }, { a, b }) {                        // the chip's answers, 32 questions at once
  const n = a.length, words = Math.ceil(n / 32), v = Array.from({ length: BIG.in }, () => new Int32Array(words)); v[BIG.one].fill(-1);
  for (let k = 0; k < n; k++) for (let i = 0; i < 16; i++) { v[i][k >> 5] |= (a[k] >> i & 1) << (k & 31); v[16 + i][k >> 5] |= (b[k] >> i & 1) << (k & 31); }
  for (const [op, x, y] of chip) {
    const p = v[x], q = v[y], o = new Int32Array(words); v.push(o);
    switch (op) {
      case "and": for (let w = 0; w < words; w++) o[w] = p[w] & q[w]; break;
      case "or": for (let w = 0; w < words; w++) o[w] = p[w] | q[w]; break;
      case "xor": for (let w = 0; w < words; w++) o[w] = p[w] ^ q[w]; break;
      case "nand": for (let w = 0; w < words; w++) o[w] = ~(p[w] & q[w]); break;
      case "nor": for (let w = 0; w < words; w++) o[w] = ~(p[w] | q[w]); break;
      default: for (let w = 0; w < words; w++) o[w] = ~(p[w] ^ q[w]);
    }
  }
  const got = new Uint16Array(n); out.forEach((s, i) => { for (let k = 0; k < n; k++) got[k] |= (v[s][k >> 5] >>> (k & 31) & 1) << i; });
  return got;
}
if (typeof module !== "undefined") module.exports = { questions, askBig };
if (typeof document !== "undefined") {
  const el = id => document.getElementById(id), say = n => n.toLocaleString("en-US"), chips = ["lucky", "proved"].map(id => ({ id, runs: 0, passed: 0 }));
  const ask = times => {
    for (let t = 0; t < times; t++) {
      const q = questions();
      for (const c of chips) {
        const got = askBig(PAIR[c.id], q), bad = []; for (let k = 0; k < got.length; k++) if (got[k] !== Math.floor(q.a[k] / q.b[k])) bad.push(k);
        c.runs++; if (!bad.length) c.passed++;
        const dot = document.createElement("i"); if (bad.length) dot.className = "no"; el(c.id + "-runs").append(dot);
        const k = bad[0]; if (bad.length) c.last = `${say(q.a[k])} ÷ ${say(q.b[k])} = ${say(got[k])}. It’s ${say(Math.floor(q.a[k] / q.b[k]))}.`;
        el(c.id + "-says").textContent = `Passed ${c.passed} of ${c.runs}.${c.last ? ` One mistake: ${c.last}` : ""}`;
      }
    }
  };
  el("ask1").onclick = () => ask(1); el("ask20").onclick = () => ask(20);
}
