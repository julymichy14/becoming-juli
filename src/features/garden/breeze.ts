import { isStill } from './stillness';

/** One moment in the life of a stem. It works like a spring: it bends, swings back and comes to rest. */
export function swing({ bend, speed }: { bend: number; speed: number }, wind: number, stiffness: number, ms: number) {
  const t = Math.min(ms, 32) / 16; // after a pause in the computer, never one giant step
  const next = (speed + (wind - bend * stiffness) * t) * 0.93 ** t;
  return { bend: Math.max(-14, Math.min(14, bend + next * t)), speed: next };
}

/** How much of the wind arrives: all of it at the cursor, almost nothing 400 pixels away. */
export const reach = (distance: number) => Math.exp(-((distance / 190) ** 2));

/**
 * Moving the mouse makes a little wind, and every drawing marked with data-sway bends in it.
 * The number in data-sway is the height of its roots: that point stays where it is.
 */
export function startBreeze() {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const stems = new WeakMap<Element, { bend: number; speed: number }>();
  let mouse = { x: 0, y: 0, at: 0 };
  let wind = 0;
  let last = 0;
  let running = false;

  const draw = (now: number) => {
    const ms = now - last;
    last = now;
    wind *= 0.9 ** (ms / 16);
    let moving = Math.abs(wind) > 0.01;
    // Read every position first and write afterwards, so the browser measures the page only once.
    const all = [...document.querySelectorAll<SVGElement>('[data-sway]')].map((plant, i) => {
      const box = plant.getBoundingClientRect();
      const far = Math.hypot(mouse.x - (box.left + box.width / 2), mouse.y - (box.top + box.height / 2));
      return { plant, arrives: wind * reach(far), stiffness: 0.045 + (i % 4) * 0.008 }; // no two swing alike
    });
    for (const { plant, arrives, stiffness } of all) {
      const before = stems.get(plant) ?? { bend: 0, speed: 0 };
      if (Math.abs(arrives) < 0.001 && before.bend === 0) continue;
      let after = swing(before, arrives, stiffness, ms);
      if (Math.abs(after.bend) + Math.abs(after.speed) + Math.abs(arrives) < 0.03) after = { bend: 0, speed: 0 };
      else moving = true;
      stems.set(plant, after);
      const roots = Number(plant.dataset.sway);
      plant.setAttribute(
        'transform',
        `translate(0 ${roots}) skewX(${(-after.bend).toFixed(2)}) translate(0 ${-roots})`,
      );
    }
    running = moving;
    if (moving) requestAnimationFrame(draw);
  };

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || calm.matches || isStill()) return;
    const ms = event.timeStamp - mouse.at;
    // Coming back after a while is not a gust
    if (ms > 0 && ms < 100) wind += Math.max(-1, Math.min(1, ((event.clientX - mouse.x) / ms) * 0.22));
    wind = Math.max(-1.4, Math.min(1.4, wind));
    mouse = { x: event.clientX, y: event.clientY, at: event.timeStamp };
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(draw);
  });
}
