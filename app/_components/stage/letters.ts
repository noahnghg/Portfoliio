/**
 * The letters of the name. The jab throws NOAH out of the glove, one letter after another. The cross shakes NGUYEN
 * loose from above, and every letter lands with its own weight. After that each one hangs on a spring, so it can be
 * knocked, flipped, sent hopping, or pushed aside by the pointer.
 */

/** Sideways, down, knocked back, angle, and how flat it is squashed. */
type Five = [number, number, number, number, number];
type Move = { kind: "throw" | "drop" | "flip" | "hop" | "fall"; at: number; lasts: number; from: readonly [number, number]; side: number };
type Letter = { el: HTMLElement; line: number; cx: number; cy: number; half: number; p: Five; v: Five; move: Move | null; away: boolean };

const STIFF: Five = [210, 210, 190, 170, 330];
const DAMP: Five = [14, 14, 12, 11, 13];
const out = (u: number) => 1 - (1 - u) ** 3;
const smooth = (u: number) => u * u * (3 - 2 * u);

export type Letters = ReturnType<typeof createLetters>;

/** `landed` is called with the place where a letter comes down. */
export function createLetters(hero: HTMLElement, landed: (x: number, y: number) => void) {
  let all: Letter[] = [], clock = 0, w = 0, h = 0;

  const start = (l: Letter, kind: Move["kind"], wait: number, lasts: number, from: readonly [number, number] = [0, 0], side = 1) => {
    l.move = { kind, at: clock + wait, lasts, from, side };
  };
  const land = (l: Letter) => {
    const heavy = l.move?.kind === "drop";
    l.p = [0, 0, 0, 0, 0];
    l.v = heavy ? [0, 0, 0, (l.move?.side ?? 1) * 40, 6.4] : [0, 0, 6.5, (l.move?.side ?? 1) * -170, 0];
    l.move = null;
    landed(l.cx, l.cy + (heavy ? l.half * 0.8 : 0));
  };

  return {
    measure() {
      const box = hero.getBoundingClientRect(), old = all;
      w = box.width; h = box.height;
      all = [...hero.querySelectorAll<HTMLElement>(".fighter")].flatMap((line, n) => [...line.children].map((child) => ({ el: child as HTMLElement, line: n }))).map(({ el, line }, n) => {
        el.style.transform = "";
        const r = el.getBoundingClientRect();
        /* A letter that is on its way when the window changes size carries on to its new place. */
        return { el, line, cx: r.left - box.left + r.width / 2, cy: r.top - box.top + r.height / 2, half: r.height / 2, p: [0, 0, 0, 0, 0], v: [0, 0, 0, 0, 0], move: old[n]?.move ?? null, away: old[n]?.away ?? false };
      });
    },
    /** Line 0 flies out of the glove at x, y. */
    throwFrom(x: number, y: number) {
      all.filter((l) => l.line === 0).forEach((l, n) => { l.away = true; start(l, "throw", n * 0.085, 0.66, [x - l.cx, y - l.cy], n % 2 ? -1 : 1); });
    },
    /** Line 1 comes down from above, from the middle outwards. */
    dropIn() {
      const line = all.filter((l) => l.line === 1), middle = (line.length - 1) / 2;
      line.forEach((l, n) => { l.away = true; start(l, "drop", 0.04 + Math.abs(n - middle) * 0.1 + (n > middle ? 0.05 : 0), 0.4, [0, -l.cy - l.half * 2.4], n > middle ? 1 : -1); });
    },
    /** Every letter turns over once, in a wave from x. */
    flipFrom(x: number) {
      for (const l of all) if (!l.move) start(l, "flip", (Math.abs(l.cx - x) / w) * 0.55, 0.62, [0, 0], l.cx < x ? -1 : 1);
    },
    /** A small jump that runs out from the middle. */
    hop() {
      for (const l of all) if (!l.move) start(l, "hop", (Math.abs(l.cx - w / 2) / w) * 0.5 + (1 - l.line) * 0.07, 0.42);
    },
    /** The name falls out of the picture, to be punched back in. */
    fallAway() {
      all.forEach((l, n) => start(l, "fall", ((n * 7) % 5) * 0.035, 0.55, [((n * 5) % 7 - 3) * 26, h - l.cy + l.half * 2], n % 2 ? 1 : -1));
    },
    /** A blow at x, y shoves the letters around it. */
    knock(x: number, y: number, force: number) {
      const reach = Math.max(150, w * 0.17) * Math.sqrt(force);
      for (const l of all) {
        const dx = l.cx - x, dy = l.cy - y, d = Math.hypot(dx, dy), k = Math.exp(-((d / reach) ** 2)) * force;
        l.v[0] += (dx / (d + 60)) * k * 1500;
        l.v[1] += (dy / (d + 60)) * k * 900 - k * 160;
        l.v[2] += k * 5;
        l.v[3] += (dx / (d + 60)) * k * 420;
      }
    },
    /** Puts every letter in its place at once. */
    rest() {
      for (const l of all) { l.move = null; l.away = false; l.p = [0, 0, 0, 0, 0]; l.v = [0, 0, 0, 0, 0]; l.el.style.cssText = ""; }
    },
    /** `pointer` is where the mouse is, if it should push the letters. */
    step(dt: number, pointer: { x: number; y: number } | null) {
      clock += dt;
      for (const l of all) {
        let x = 0, y = 0, size = 1, angle = 0, turn = 0, tip = 0, seen = 1, heat = 0;
        const m = l.move, u = m ? (clock - m.at) / m.lasts : 0;
        if (m && u >= 1) {
          if (m.kind === "throw" || m.kind === "drop") { l.away = false; land(l); }
          else {
            if (m.kind === "hop") l.v[4] += 3.4;
            if (m.kind === "fall") l.away = true;
            l.move = null;
          }
        } else if (m && u > 0) {
          const e = out(u), left = 1 - e;
          if (m.kind === "throw") {
            x = m.from[0] * left; y = m.from[1] * left - Math.sin(u * Math.PI) * h * 0.09;
            /* It swells as it passes the viewer, then slaps back onto its line. */
            size = 0.12 + 0.88 * e + Math.sin(u * Math.PI) ** 1.4 * 0.6;
            angle = left * 200 * m.side; turn = (1 - smooth(u)) * 360 * m.side; tip = (1 - smooth(u)) * -70;
            heat = 1 - u ** 3; seen = Math.min(1, u * 9);
          } else if (m.kind === "drop") {
            y = m.from[1] * (1 - u * u); angle = (1 - u) * 34 * m.side; tip = (1 - u) * 50; heat = 1 - u ** 3;
          } else if (m.kind === "flip") {
            turn = smooth(u) * 360 * m.side; y = -Math.sin(u * Math.PI) * l.half * 0.4; size = 1 + Math.sin(u * Math.PI) * 0.08;
          } else if (m.kind === "hop") {
            y = -Math.sin(u * Math.PI) * l.half * 0.34;
          } else {
            x = m.from[0] * u; y = m.from[1] * u * u - Math.sin(Math.min(1, u * 2.4) * Math.PI) * l.half * 0.3; angle = u * u * 75 * m.side; seen = 1 - Math.max(0, u - 0.6) / 0.4;
          }
        }
        if (l.away && (!l.move || u <= 0) && l.move?.kind !== "fall") seen = 0;

        const to: Five = [0, 0, 0, 0, 0];
        if (pointer && !l.move) {
          const dx = l.cx - pointer.x, dy = l.cy - pointer.y, d = Math.hypot(dx, dy) + 1, k = Math.exp(-((d / (l.half * 1.9)) ** 2));
          to[0] = (dx / d) * k * l.half * 0.22; to[1] = (dy / d) * k * l.half * 0.22; to[2] = k * 0.09; to[3] = (dx / d) * k * 7;
        }
        for (let n = 0; n < 5; n++) { l.v[n] += (STIFF[n] * (to[n] - l.p[n]) - DAMP[n] * l.v[n]) * dt; l.p[n] += l.v[n] * dt; }

        const calm = !l.move && l.v.every((v) => Math.abs(v) < 0.05) && l.p.every((p) => Math.abs(p) < 0.004);
        const s = l.el.style, flat = Math.max(-0.35, Math.min(0.5, l.p[4])), scale = size * Math.max(0.3, 1 - l.p[2]);
        s.transform = calm ? "" : `perspective(${(l.half * 9).toFixed(0)}px) translate(${(x + l.p[0]).toFixed(1)}px, ${(y + l.p[1] + flat * l.half).toFixed(1)}px) rotate(${(angle + l.p[3]).toFixed(2)}deg) rotateX(${tip.toFixed(1)}deg) rotateY(${turn.toFixed(1)}deg) scale(${(scale * (1 + flat * 0.55)).toFixed(3)}, ${(scale * (1 - flat)).toFixed(3)})`;
        s.opacity = seen === 1 ? "" : seen.toFixed(2);
        /* Red from the glove, and white once it has landed. */
        s.color = heat > 0.02 ? `color-mix(in srgb, var(--color-glove) ${Math.round(heat * 100)}%, var(--color-line))` : "";
      }
    },
  };
}
