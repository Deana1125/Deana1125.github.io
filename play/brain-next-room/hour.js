// Rolls for an hour in a few seconds, once with balance in the next room and once on the robot.
(() => {
  const sv = $("hours"), ROW = { far: 28, near: 116 }, X = t => t / 3600 * W; let W = 920;
  const NS = "http://www.w3.org/2000/svg", pick = id => +$(id).value, clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  const add = (to, tag, at, text) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text) e.textContent = text; to.append(e); return e; };
  let run = 0;
  function blank() {
    W = Math.max(300, Math.round(sv.clientWidth)) || 920; sv.setAttribute("viewBox", `0 0 ${W} 196`); sv.replaceChildren();
    for (const [k, name] of [["far", "Balance in the next room"], ["near", "Balance on the robot"]]) {
      add(sv, "text", { x: 0, y: ROW[k] - 9 }, name);
      add(sv, "rect", { x: 0, y: ROW[k], width: W, height: 34, class: "road" });
    }
    for (let m = 0; m <= 60; m += 10) add(sv, "text", { x: X(m * 60), y: 190, class: "tick", "text-anchor": m === 60 ? "end" : m ? "middle" : "start" }, m === 60 ? "1 hour" : String(m));
    return { far: add(sv, "g", {}), near: add(sv, "g", {}) };
  }
  const times = n => n === 0 ? "didn’t fall" : n === 1 ? "fell once" : `fell ${n} times`;
  function start() {
    const me = ++run, set = { gap: pick("len"), every: pick("often"), shove: pick("floor") }, layer = blank(), shown = { far: [0, 0], near: [0, 0] };
    const roll = { far: longDrive({ ...set, remote: true }), near: longDrive({ ...set, remote: false }) }, got = {};
    const now = add(sv, "line", { y1: 28, y2: 150, class: "now" });
    $("hourgo").textContent = "Start again"; $("hoursay").textContent = "Rolling…";
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    (function part() {
      if (me !== run) return;
      const until = performance.now() + 14; let t;
      do { for (const k of ["far", "near"]) got[k] = roll[k](15); t = got.far.time; } while (t < 3599 && performance.now() < until);
      if (!still || t >= 3599) for (const k of ["far", "near"]) {
        const { falls, silences } = got[k], y = ROW[k];
        for (; shown[k][0] < silences.length; shown[k][0]++) add(layer[k], "rect", { x: X(silences[shown[k][0]]) - .5, y: y + 36, width: 1, height: 8, class: "quiet" });
        for (; shown[k][1] < falls.length; shown[k][1]++) { const f = falls[shown[k][1]]; add(add(layer[k], "rect", { x: X(f) - 1, y, width: 2, height: 34, class: "fall" }), "title", {}, `Fell at ${clock(f)}`); }
      }
      now.setAttribute("x1", X(t)); now.setAttribute("x2", X(t));
      if (t < 3599) return requestAnimationFrame(part);
      now.remove();
      $("hoursay").textContent = `With balance in the next room it ${times(got.far.falls.length)}. With balance on the robot it ${times(got.near.falls.length)}.`;
      $("hourgo").textContent = "Roll for another hour";
    })();
  }
  $("hourgo").onclick = start;
  for (const id of ["len", "often", "floor"]) $(id).onchange = start;
  blank();
})();
