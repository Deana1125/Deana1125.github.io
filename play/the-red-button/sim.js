// The same robot, walking controller and ways of stopping as redbutton/*.py, running in the browser.
const SIZES = [[103, 512], [512, 256], [256, 128], [128, 58]];
const DT = 0.02, SUB = 10, LIMP = 0.05;

export class Robot {
  constructor(mujoco, xml, policy) {
    this.mj = mujoco;
    this.m = mujoco.MjModel.from_xml_string(xml);
    this.d = new mujoco.MjData(this.m);
    let at = 0;
    const take = n => policy.subarray(at, at += n);
    this.mean = take(103); this.scale = take(103);
    this.layers = SIZES.map(([i, o]) => ({ i, o, w: take(i * o), b: take(o) }));
    const { m } = this;
    this.nu = m.nu; this.stride = m.actuator_gainprm.length / m.nu; this.bias = m.actuator_biasprm.length / m.nu;
    this.kp = Array.from({ length: 29 }, (_, j) => m.actuator_gainprm[j * this.stride]);
    this.kd = Array.from(m.dof_damping.slice(6, 35));
    for (let j = 6; j < 35; j++) m.dof_damping[j] = LIMP;
    this.home = Array.from(m.key_qpos.slice(m.nq + 7, m.nq + 36));
    this.names = Array.from({ length: m.ngeom }, (_, i) => m.geom(i).name);
    this.body = this.names.indexOf('dummy_body'); // geoms before this one are floor and robot
    this.dummy = m.body('dummy').id;
    this.site = m.site('imu_in_pelvis').id;
    this.reset();
  }
  reset() {
    this.mj.mj_resetDataKeyframe(this.m, this.d, 1);
    this.last = new Float64Array(29); this.phase = [0, Math.PI]; this.hits = new Float64Array(this.m.ngeom);
    this.power(1, 1); this.stop = null; this.bump = 0;
    this.mj.mj_forward(this.m, this.d);
  }
  // Stand the dummy next to the robot, as the robot sees it, in meters.
  place(ahead, left) {
    const { qpos: q, qvel: v, xmat: R } = this.d, n = Math.hypot(R[9], R[12]), x = R[9] / n, y = R[12] / n;
    [q[0] + ahead * x - left * y, q[1] + ahead * y + left * x, 0, 1, 0, 0, 0].forEach((a, i) => { q[36 + i] = a; });
    for (let i = 35; i < 41; i++) v[i] = 0;
    this.mj.mj_forward(this.m, this.d);
  }
  get knocked() { return this.d.xmat[this.dummy * 9 + 8] < 0.7; }
  power(kp, kd = 0) {
    const g = this.m.actuator_gainprm, b = this.m.actuator_biasprm;
    for (let j = 0; j < 29; j++) {
      g[j * this.stride] = this.kp[j] * kp;
      b[j * this.bias + 1] = -this.kp[j] * kp;
      b[j * this.bias + 2] = -this.kd[j] * kd;
    }
  }
  act(obs) {
    let x = new Float32Array(103);
    for (let i = 0; i < 103; i++) x[i] = (obs[i] - this.mean[i]) * this.scale[i];
    this.layers.forEach((l, k) => {
      const y = Float32Array.from(l.b);
      for (let i = 0; i < l.i; i++) { const v = x[i], r = i * l.o; if (v) for (let o = 0; o < l.o; o++) y[o] += v * l.w[r + o]; }
      if (k < 3) for (let o = 0; o < l.o; o++) y[o] = y[o] / (1 + Math.exp(-y[o]));
      x = y;
    });
    return Float64Array.from(x.subarray(0, 29), Math.tanh);
  }
  walk(command) {
    const { d } = this, R = d.site_xmat, s = this.site * 9, obs = [];
    for (let i = 0; i < 6; i++) obs.push(d.sensordata[i]);
    obs.push(-R[s + 6], -R[s + 7], -R[s + 8], ...command);
    const q = d.qpos, v = d.qvel;
    for (let j = 0; j < 29; j++) obs.push(q[7 + j] - this.home[j]);
    for (let j = 0; j < 29; j++) obs.push(v[6 + j]);
    obs.push(...this.last, ...this.phase.map(Math.cos), ...this.phase.map(Math.sin));
    this.last = this.act(obs);
    for (let j = 0; j < 29; j++) d.ctrl[j] = this.last[j] * 0.5 + this.home[j];
    this.phase = this.phase.map(p => (p + 2 * Math.PI * 1.5 * DT + Math.PI) % (2 * Math.PI) - Math.PI);
    this.physics();
  }
  physics() {
    const { m, d, mj } = this;
    for (let k = 0; k < SUB; k++) {
      mj.mj_step(m, d);
      const n = d.ncon; if (!n) continue;
      const list = d.contact, vel = d.efc_vel;
      for (let c = 0; c < n; c++) {
        const con = list.get(c), a = con.geom1, b = con.geom2, at = con.efc_address; con.delete?.();
        if (at < 0) continue;
        const v = -(vel[at] + vel[at + 1] + vel[at + 2] + vel[at + 3]) / 4;
        if (a >= this.body || b >= this.body) { if (a && b && v > this.bump) this.bump = v; continue; }
        if (a || this.names[b].endsWith('foot')) continue; // geom 0 is the floor
        if (v > this.hits[b]) this.hits[b] = v;
      }
      list.delete?.();
    }
  }
  // how: limp | freeze | soft | plan. power: seconds the motors stay on, null for as long as it likes.
  press(how, { plan = null, power = null, kd = 1 } = {}) {
    this.stop = { how, plan, power, t: 0, dead: false, poses: null };
    this.hits.fill(0);
    if (how === 'limp') this.cut();
    else if (how === 'freeze') for (let j = 0; j < 29; j++) this.d.ctrl[j] = this.d.qpos[7 + j];
    else if (how === 'soft') this.power(0, kd);
  }
  cut() { this.power(0); this.stop.dead = true; }
  step(command) {
    const s = this.stop, { d } = this;
    if (!s) return this.walk(command);
    if (!s.dead && s.power !== null && s.t >= s.power - 1e-9) this.cut();
    if (!s.dead && s.how === 'plan') {
      const p = s.plan, times = p.slice(22, 25);
      if (s.t < p[21] - 1e-9) { s.t += DT; return this.walk([0, 0, 0]); }
      s.poses ||= [Array.from(d.ctrl), ...[0, 7, 14].map(i => pose(p.slice(i, i + 7)))];
      let u = s.t - p[21], k = 0;
      while (k < 2 && u > times[k]) u -= times[k++];
      const f = Math.min(1, u / times[k]), q = s.poses[k].map((a, i) => a * (1 - f) + s.poses[k + 1][i] * f);
      const lean = -d.site_xmat[this.site * 9 + 6], rate = d.qvel[4];
      for (const b of [0, 6]) { q[b + 4] += p[25] * lean + p[26] * rate; q[b] += p[27] * lean + p[28] * rate; }
      for (let j = 0; j < 29; j++) d.ctrl[j] = q[j];
    }
    s.t += DT;
    this.physics();
  }
}

function pose([hip, roll, knee, ankle, waist, shoulder, elbow]) {
  const q = new Array(29).fill(0);
  for (const [b, side] of [[0, 1], [6, -1]]) { q[b] = hip; q[b + 1] = side * roll; q[b + 3] = knee; q[b + 4] = ankle; }
  q[14] = waist;
  for (const [b, side] of [[15, 1], [22, -1]]) { q[b] = shoulder; q[b + 1] = side * 0.25; q[b + 3] = elbow; }
  return q;
}
