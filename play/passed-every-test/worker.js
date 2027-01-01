importScripts("chip.js");
// Builds one chip and reports about ten times a second.
onmessage = ({ data: { tests, count, steps, check } }) => {
  if (check) { for (const r of checked(count, steps)) postMessage(r); return; }
  const s = search(tests), tell = done => { const got = everything(s.chip); postMessage({ done, got, size: s.size, part: s.steps / steps }); };
  tell(false); let last = performance.now();
  while (s.steps < steps) { s.go(500); if (performance.now() - last > 100) { tell(false); last = performance.now(); } }
  tell(true);
};
