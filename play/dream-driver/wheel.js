// One moment, several worlds. Hold the wheel for a second and see where each world puts the car.
import { Road } from "./road.js";
import { read, autopilot } from "./eyes.js";

const WATCH = 8, STEPS = 10;
const seeded = (a) => () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 2 ** 32; };

export function moment(seed) { // the road after a short shared drive, with the frames and steering so far
  const road = new Road(seeded(seed)), frames = [road.render()], steers = [];
  for (let t = 0; t < WATCH - 1; t++) {
    steers.push(autopilot(read(frames[t]), road.v));
    road.step(steers[t], 0);
    frames.push(road.render());
  }
  return { road, frames, steers };
}

export function onRoad({ road }, steer) {
  const car = Object.assign(new Road(), road);
  for (let t = 0; t < STEPS; t++) car.step(steer, 0);
  return car.render();
}

export function inDream(dream, start) { // returns a function from steering to the picture a second later
  dream.wake();
  start.steers.forEach((s, t) => dream.step(s, 0, start.frames[t]));
  const memory = dream.h.slice(), code = dream.see(start.frames.at(-1));
  return (steer) => {
    dream.h = memory.slice(); dream.code = code;
    for (let t = 0; t < STEPS; t++) dream.step(steer, 0, null);
    return dream.draw();
  };
}

// worlds: [{ box, dream }], where a world without a dream is the real road.
export function wheel(slider, worlds, paint, seed) {
  const start = moment(seed);
  const views = worlds.map(({ box, dream }) => {
    const look = dream ? inDream(dream, start) : (s) => onRoad(start, s);
    return { look, straight: read(look(0)).offset, canvas: box.querySelector("canvas"), note: box.querySelector("p") };
  });
  let waiting = false;
  const show = () => {
    waiting = false;
    const steer = slider.value / 100;
    for (const { look, straight, canvas, note } of views) {
      const frame = look(steer), seen = read(frame), moved = seen.offset - straight;
      paint(canvas, frame);
      note.textContent = seen.road < 0.3 ? "no road left to see"
        : Math.abs(moved) < 0.05 ? "hardly moved" : `${Math.abs(moved / 2).toFixed(2)} road widths ${moved < 0 ? "left" : "right"}`;
    }
  };
  slider.oninput = () => { if (!waiting) { waiting = true; requestAnimationFrame(show); } };
  show();
}
