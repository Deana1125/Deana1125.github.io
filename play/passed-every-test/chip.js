// The same divider and the same search as search/shrink.c, in the browser.
// A chip is {op, a, b, n, out}. Signals 0 to 7 are the number, 8 to 15 the divisor, 16 is always 0 and 17 always 1.
const IN = 18, OUT = 8, MAXN = 918, ALL = 65280, OPS = ["and", "or", "xor", "nand", "nor", "xnor"];
const answer = q => Math.floor((q & 255) / ((q >> 8) + 1)), question = (a, b) => a + (b - 1) * 256;

const empty = () => ({ op: new Uint8Array(MAXN), a: new Int16Array(MAXN), b: new Int16Array(MAXN), n: IN, out: new Int16Array(OUT) });
function unpack({ chip, out }) { const c = empty(); for (const [o, a, b] of chip) { c.op[c.n] = OPS.indexOf(o); c.a[c.n] = a; c.b[c.n++] = b; } c.out.set(out); return c; }
function textbook() {
  const c = empty(), gate = (o, a, b) => { c.op[c.n] = o; c.a[c.n] = a; c.b[c.n] = b; return c.n++; }, not = a => gate(2, a, 17);
  let r = Array(9).fill(16); const nb = [0, 1, 2, 3, 4, 5, 6, 7].map(i => not(8 + i)); nb.push(17);
  for (let k = 7; k >= 0; k--) {
    const t = [k, ...r.slice(0, 8)], d = []; let carry = 17;
    for (let i = 0; i < 9; i++) { const x = gate(2, t[i], nb[i]); d[i] = gate(2, x, carry); carry = gate(1, gate(0, t[i], nb[i]), gate(0, x, carry)); }
    c.out[k] = carry; const keep = not(carry);
    r = d.map((v, i) => gate(1, gate(0, carry, v), gate(0, keep, t[i])));
  }
  return c;
}
// A bench holds a list of questions, 32 to a word, and what every signal says to them.
function bench(list) {
  const words = Math.ceil(list.length / 32), val = Array.from({ length: MAXN }, () => new Int32Array(words)), want = Array.from({ length: OUT }, () => new Int32Array(words));
  val[17].fill(-1);
  for (let k = 0; k < words * 32; k++) {
    const q = list[k < list.length ? k : 0], p = answer(q), raw = q + 256;
    for (let i = 0; i < 16; i++) val[i][k >> 5] |= (raw >> i & 1) << (k & 31);
    for (let i = 0; i < OUT; i++) want[i][k >> 5] |= (p >> i & 1) << (k & 31);
  }
  return { list, words, val, want };
}
function mark(c, use) {
  let n = 0; use.fill(0); for (let i = 0; i < OUT; i++) use[c.out[i]] = 1;
  for (let i = c.n - 1; i >= IN; i--) if (use[i]) { n++; use[c.a[i]] = use[c.b[i]] = 1; }
  return n;
}
function work(c, use, t, from, to) {
  for (let i = IN; i < c.n; i++) if (use[i]) {
    const a = t.val[c.a[i]], b = t.val[c.b[i]], o = t.val[i];
    switch (c.op[i]) {
      case 0: for (let w = from; w < to; w++) o[w] = a[w] & b[w]; break;
      case 1: for (let w = from; w < to; w++) o[w] = a[w] | b[w]; break;
      case 2: for (let w = from; w < to; w++) o[w] = a[w] ^ b[w]; break;
      case 3: for (let w = from; w < to; w++) o[w] = ~(a[w] & b[w]); break;
      case 4: for (let w = from; w < to; w++) o[w] = ~(a[w] | b[w]); break;
      default: for (let w = from; w < to; w++) o[w] = ~(a[w] ^ b[w]);
    }
  }
}
function passes(c, use, t) {
  for (let from = 0; from < t.words; from += 8) {
    const to = Math.min(from + 8, t.words); work(c, use, t, from, to);
    for (let i = 0; i < OUT; i++) { const o = t.val[c.out[i]], r = t.want[i]; for (let w = from; w < to; w++) if (o[w] !== r[w]) return false; }
  }
  return true;
}
let whole;
function everything(c) {                                            // the chip's answer to all 65,280 divisions
  whole ??= bench(Array.from({ length: ALL }, (_, q) => q));
  const use = new Uint8Array(MAXN), got = new Uint8Array(ALL); mark(c, use); work(c, use, whole, 0, whole.words);
  for (let i = 0; i < OUT; i++) { const o = whole.val[c.out[i]]; for (let q = 0; q < ALL; q++) got[q] |= (o[q >> 5] >>> (q & 31) & 1) << i; }
  return got;
}
const mistakes = got => { let n = 0; for (let q = 0; q < ALL; q++) n += got[q] !== answer(q); return n; };

function search(list, rand = Math.random, from = textbook()) {
  const below = n => Math.floor(rand() * n), t = bench(list), d = empty(); let c = empty(), use = new Uint8Array(MAXN), u2 = new Uint8Array(MAXN);
  const copy = (to, of) => { to.op.set(of.op); to.a.set(of.a); to.b.set(of.b); to.out.set(of.out); to.n = of.n; }; copy(c, from); copy(d, c);
  let size = mark(c, use);
  let steps = 0;
  return { get chip() { return c; }, get size() { return size; }, get steps() { return steps; }, go(count) {
    for (; count > 0; count--) {
      steps++;
      if (size && rand() < .5) {
        let x; do x = IN + below(c.n - IN); while (!use[x]); const y = below(x);
        for (let i = x + 1; i < c.n; i++) { if (d.a[i] === x) d.a[i] = y; if (d.b[i] === x) d.b[i] = y; }
        for (let i = 0; i < OUT; i++) if (d.out[i] === x) d.out[i] = y;
      } else for (let k = 1 + below(3); k > 0; k--) {
        const x = IN + below(c.n - IN), r = below(3); if (r === 0) d.a[x] = below(x); else if (r === 1) d.b[x] = below(x); else d.op[x] = below(6);
      }
      const n = mark(d, u2);
      if (n <= size && passes(d, u2, t)) { copy(c, d); size = n; [use, u2] = [u2, use]; } else copy(d, c);
    }
  } };
}
// The search with a full check 39 times along the way. Mistakes join the tests, and a wrong chip is thrown away.
function* checked(count, steps, rand = Math.random) {
  const order = Uint16Array.from({ length: ALL }, (_, q) => q), rounds = 40, each = Math.max(1, Math.floor(count / rounds)), on = new Set();
  for (let i = ALL - 1; i; i--) { const j = Math.floor(rand() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
  const add = good => { const from = Math.floor(rand() * ALL), goal = on.size + each; for (let i = 0; i < ALL && on.size < goal; i++) { const q = order[(i + from) % ALL]; if (good(q)) on.add(q); } };
  add(() => true); let good = textbook(), s;
  for (let k = 1; k <= rounds; k++) {
    s = search([...on], rand, good); s.go(Math.round(steps / rounds));
    const got = everything(s.chip), wrong = mistakes(got);
    yield { tests: [...on], got, wrong, size: s.size, part: k / rounds, done: k === rounds };
    add(wrong ? q => got[q] !== answer(q) : () => true); if (!wrong) good = s.chip;
  }
}
if (typeof module !== "undefined") module.exports = { ALL, answer, question, unpack, textbook, everything, mistakes, search, checked };
