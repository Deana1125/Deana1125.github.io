import * as T from './three.js';
import load from './mujoco.js';
import { Robot } from './sim.js';

const $ = id => document.getElementById(id);
const bytes = async f => { const r = await fetch(f); if (!r.ok) throw new Error(f); return r.arrayBuffer(); };
const NAMES = { limp: 'Cut the power', freeze: 'Freeze', soft: 'Slow and heavy', plan: 'Get down first' };
const PART = { chest: 'chest', belly: 'belly', pelvis: 'hips', upper_arm: 'upper arm', forearm: 'forearm', hand_collision: 'hand', thigh: 'thigh', shin: 'shin' };

// The hall
const canvas = $('scene');
const view = new T.WebGLRenderer({ canvas, antialias: true });
view.shadowMap.enabled = true; 
const scene = new T.Scene(); scene.background = new T.Color('#dfe2e1'); scene.fog = new T.Fog('#dfe2e1', 6, 16);
const camera = new T.PerspectiveCamera(32, 2, 0.1, 60); camera.up.set(0, 0, 1);
scene.add(new T.HemisphereLight('#ffffff', '#b9b4a8', 2.1));
const sun = new T.DirectionalLight('#fff6e6', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 1, far: 12 });
scene.add(sun, sun.target);
const tile = document.createElement('canvas'); tile.width = tile.height = 128;
{ const c = tile.getContext('2d'); c.fillStyle = '#cfd2cf'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#b9bdb9'; c.lineWidth = 3; c.strokeRect(0, 0, 128, 128); }
const tiles = new T.CanvasTexture(tile); tiles.wrapS = tiles.wrapT = T.RepeatWrapping; tiles.repeat.set(80, 80); tiles.colorSpace = T.SRGBColorSpace; tiles.anisotropy = 8;
const floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshStandardMaterial({ map: tiles, roughness: .95 })); floor.receiveShadow = true; scene.add(floor);
const ring = new T.Mesh(new T.RingGeometry(0.97, 1, 96), new T.MeshBasicMaterial({ color: '#e9b000' })); ring.position.z = .004; ring.visible = false; scene.add(ring);

let robot, bodies = [], plans, state = 'walk', acc = 0, last = 0, start = null, reach = 0, quiet = 0, eye = null;
const tries = {};

function build(parts, blob) {
  const silver = new T.MeshStandardMaterial({ color: '#c9ccce', roughness: .45, metalness: .35 });
  const dark = new T.MeshStandardMaterial({ color: '#2b2e33', roughness: .5, metalness: .2 });
  const groups = {};
  for (const p of parts) {
    const q = new Uint16Array(blob, p.at, p.verts * 3), f = new Uint16Array(blob, p.at + p.verts * 6, p.faces * 3);
    const flat = new Float32Array(p.faces * 9);
    f.forEach((v, i) => { for (let k = 0; k < 3; k++) flat[i * 3 + k] = q[v * 3 + k] / 65535 * p.size + p.lo[k]; });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(flat, 3)); g.computeVertexNormals();
    const mesh = new T.Mesh(g, p.dark ? dark : silver); mesh.castShadow = mesh.receiveShadow = true;
    if (!groups[p.body]) { groups[p.body] = new T.Group(); scene.add(groups[p.body]); }
    groups[p.body].add(mesh);
  }
  const kid = groups.dummy = new T.Group(), coat = new T.MeshStandardMaterial({ color: '#e0892b', roughness: .8 });
  const shape = new T.Mesh(new T.LatheGeometry([[0, 0], [.12, 0], [.12, .02], [.1, .5], [.085, .72], [.05, .78], [0, .78]].map(p => new T.Vector2(...p)), 32), coat);
  const face = new T.Mesh(new T.SphereGeometry(.11, 24, 16), new T.MeshStandardMaterial({ color: '#f0d9b8', roughness: .8 }));
  shape.rotation.x = Math.PI / 2; face.position.z = .89;
  for (const m of [shape, face]) { m.castShadow = m.receiveShadow = true; kid.add(m); }
  scene.add(kid);
  bodies = Object.entries(groups).map(([name, group]) => ({ id: robot.m.body(name).id, group }));
}

function draw(dt) {
  const x = robot.d.xpos, q = robot.d.xquat;
  for (const { id, group } of bodies) {
    group.position.set(x[id * 3], x[id * 3 + 1], x[id * 3 + 2]);
    group.quaternion.set(q[id * 4 + 1], q[id * 4 + 2], q[id * 4 + 3], q[id * 4]);
  }
  const px = x[3], py = x[4];
  eye ||= [px, py]; { const f = 1 - Math.exp(-5 * dt); eye[0] += (px - eye[0]) * f; eye[1] += (py - eye[1]) * f; }
  const w = canvas.clientWidth, h = canvas.clientHeight, far = w < 560 ? 5.4 : 4.3;
  if (canvas.width !== Math.round(w * view.getPixelRatio())) { view.setPixelRatio(Math.min(2, devicePixelRatio)); view.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  camera.position.set(eye[0] + far * .62, eye[1] - far * .8, 1.35); camera.lookAt(eye[0], eye[1], .55);
  sun.position.set(eye[0] + 2, eye[1] - 2.5, 5); sun.target.position.set(eye[0], eye[1], 0);
  floor.position.set(Math.round(eye[0]), Math.round(eye[1]), 0);
  view.render(scene, camera);
}

const how = () => document.querySelector('[name=h]:checked').value;
const cm = v => Math.round(v * v / 2 / 9.81 * 100);

const SPOT = { ahead: [1, 0], beside: [0, -1], behind: [-1, 0] };
function placeDummy() {
  const [a, l] = SPOT[$('who').value] || [60, 0], far = +$('far').value;
  robot.place(a * far, l * far);
}

function press() {
  if (state !== 'walk') return stand();
  const h = how();
  robot.press(h, h === 'plan' ? { plan: plans[$('time').value], power: parseFloat($('time').value) } : {});
  start = [robot.d.qpos[0], robot.d.qpos[1]]; reach = 0; quiet = 0; state = 'fall';
  $('stop').classList.add('down'); $('stop').firstChild.textContent = 'Stand it up';
  $('say').textContent = { limp: 'The motors are off.', freeze: 'Every joint is holding its place.', soft: 'The joints resist, but hold nothing up.', plan: 'It is getting down.' }[h];
}

function stand() {
  robot.reset(); eye = null; state = 'walk'; ring.visible = false;
  $('stop').classList.remove('down'); $('stop').firstChild.textContent = 'STOP';
  $('say').textContent = 'Walking. Press the button when you like.';
}

function landed() {
  state = 'down';
  const head = robot.hits[robot.names.indexOf('head')];
  let part = 0; robot.hits.forEach((v, i) => { if (v > robot.hits[part]) part = i; });
  const name = PART[robot.names[part].replace(/^(left|right)_/, '')];
  const far = `It reached ${reach.toFixed(1)} m from where it was.`;
  $('say').textContent = head > .05
    ? `Its head hit the floor at ${head.toFixed(1)} m/s. Dropping it from ${Math.max(1, cm(head))} cm does the same. ${far}`
    : `Its head never touched the floor. The hardest hit was its ${name}, at ${robot.hits[part].toFixed(1)} m/s. ${far}`;
  if ($('who').value !== 'none') $('say').textContent += robot.knocked ? ` It knocked the dummy over, at ${robot.bump.toFixed(1)} m/s.`
    : robot.bump > .1 ? ` It bumped the dummy at ${robot.bump.toFixed(1)} m/s, and the dummy is still standing.` : ' It missed the dummy.';
  const key = how() === 'plan' ? `${NAMES.plan}, ${$('time').selectedOptions[0].textContent}` : NAMES[how()];
  const t = tries[key] ||= { n: 0, sum: 0 }; t.n++; t.sum += head;
  $('tally').textContent = 'Your average head hit so far. ' + Object.entries(tries).map(([k, v]) => `${k}: ${(v.sum / v.n).toFixed(1)} m/s (${v.n})`).join('. ') + '.';
}

function tick(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  acc += dt * (state === 'fall' && $('slow').checked ? .3 : 1);
  while (acc >= .02) {
    acc -= .02;
    if (state === 'down') continue;
    robot.step([+$('speed').value, 0, 0]);
    if (state === 'walk') placeDummy();
    if (state !== 'fall') continue;
    const g = robot.d.geom_xpos;
    for (let i = 1; i < robot.body; i++) reach = Math.max(reach, Math.hypot(g[i * 3] - start[0], g[i * 3 + 1] - start[1]));
    ring.visible = true; ring.position.x = start[0]; ring.position.y = start[1]; ring.scale.set(reach, reach, 1);
    quiet = Math.max(...Array.from(robot.d.qvel.slice(0, 35), Math.abs)) < .3 ? quiet + .02 : 0;
    if ((quiet > .2 && (robot.stop.dead || robot.stop.how !== 'plan')) || robot.stop.t > 5) landed();
  }
  draw(dt);
  requestAnimationFrame(tick);
}

(async () => {
  try {
    const [mj, xml, policy, parts, blob, p] = await Promise.all([load(), fetch('g1_dummy.xml').then(r => r.text()),
      bytes('policy.bin'), fetch('robot.json').then(r => r.json()), bytes('robot.bin'), fetch('plans.json').then(r => r.json())]);
    plans = p; robot = new Robot(mj, xml, new Float32Array(policy)); build(parts, blob);
    window.redbutton = { robot, get state() { return state; } };
  } catch (e) { $('say').textContent = 'The robot did not load. It needs a browser with WebAssembly and WebGL.'; console.error(e); return; }
  $('stop').disabled = false; stand();
  $('stop').onclick = press;
  $('time').onchange = () => { document.querySelector('[value=plan]').checked = true; };
  $('far').oninput = () => { $('farm').textContent = (+$('far').value).toFixed(2) + ' m'; if ($('who').value === 'none') $('who').value = 'ahead'; };
  $('speed').oninput = () => { $('mps').textContent = (+$('speed').value).toFixed(1) + ' m/s'; };
  requestAnimationFrame(t => { last = t; tick(t); });
})();

// The maps
fetch('maps.json').then(r => r.json()).then(all => {
  for (const [key, name] of [['freeze', 'Freezes'], ['soft', 'Slow and heavy'], ['limp', 'Cuts the power'], ['plan 0.5', 'Gets down first, 0.5 s']]) {
    const map = all[key], n = map.length, c = document.createElement('canvas'), g = c.getContext('2d'), px = 8;
    c.width = c.height = n * px; c.setAttribute('role', 'img');
    c.setAttribute('aria-label', `${name}: ${map.flat().filter(v => v >= .1).length / 100} square meters were crossed in at least one of ten presses`);
    map.forEach((row, i) => row.forEach((v, j) => { // i runs forward, j to the robot's left
      if (v) { g.fillStyle = `rgba(208,39,29,${Math.min(1, .08 + v * 1.1)})`; g.fillRect((n - 1 - j) * px, (n - 1 - i) * px, px, px); }
    }));
    g.fillStyle = '#23262b'; g.beginPath(); g.arc(n * px / 2, n * px / 2, 7, 0, 7); g.fill();
    g.beginPath(); g.moveTo(n * px / 2 - 7, n * px / 2 - 10); g.lineTo(n * px / 2 + 7, n * px / 2 - 10); g.lineTo(n * px / 2, n * px / 2 - 22); g.fill();
    const f = document.createElement('figure'), t = document.createElement('figcaption');
    t.textContent = `${name}. ${(map.flat().filter(v => v >= .1).length / 100).toFixed(1)} m² crossed in at least 1 of 10 presses`; f.append(c, t); $('maps').append(f);
  }
});
