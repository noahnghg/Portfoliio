/** The boxing ring behind the figure, on a 2D canvas: hall lights, posts, four ropes that shake, and the mat. */

type Shake = { x: number; start: number; force: number };
type Burst = { x: number; y: number; start: number; size: number; spin: number; fill: string };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export type Backdrop = {
  /** `lights` is how bright the hall is. `open` is how far the ring has spread from the laptop, 0 to 1. */
  state: { lights: number; open: number };
  measure(nameBottom: number): void;
  draw(now: number): void;
  hit(x: number, y: number, force: number, now: number): void;
  still(): boolean;
};

export function createBackdrop(canvas: HTMLCanvasElement): Backdrop | null {
  const ctx = canvas.getContext("2d");
  const hall = document.createElement("canvas"), light = hall.getContext("2d");
  if (!ctx || !light) return null;
  const css = getComputedStyle(document.documentElement);
  const token = (name: string) => css.getPropertyValue(name).trim();
  const colour = {
    hall: token("--color-ink"), dots: token("--ring-dots"), mat: token("--color-sky"), blue: token("--color-blue"),
    line: token("--color-line"), red: token("--color-glove"), post: token("--color-ink-2"),
  };
  const state = { lights: 1, open: 1 };
  let w = 0, h = 0, horizon = 0, far = 0, tall = 0, step = 14, hallAge = 0, last = 0;
  let shakes: Shake[] = [], bursts: Burst[] = [], flashes: { x: number; y: number; start: number }[] = [];

  const ropeShift = (x: number, now: number) => {
    let y = 0;
    for (const q of shakes) {
      const t = (now - q.start) / 1000, near = 1 - Math.abs(x - q.x) / (x < q.x ? q.x + 0.15 : 1.15 - q.x);
      y += q.force * 26 * Math.max(0, near) * Math.exp(-3.4 * t) * Math.cos(t * 34);
    }
    return y;
  };
  const paintLight = (on: CanvasRenderingContext2D, now: number) => {
    on.clearRect(0, 0, w, horizon + step);
    /* The hall is a halftone: every dot is as large as the light that falls on it. */
    const sway = Math.sin(now / 3800) * 0.05, lamps = [[0.2, 0.52 + sway], [0.8, 0.48 - sway], [0.5, 0.5 + sway * 0.6]];
    on.fillStyle = colour.dots;
    on.beginPath();
    for (let row = 0, y = step / 2; y < horizon + 6; y += step, row++) for (let x = (row % 2) * (step / 2); x < w + step; x += step) {
      const fall = y / horizon;
      let light = 0.13 + 0.1 * Math.sin(x * 0.011 + row * 0.35) * fall;
      for (const [from, to] of lamps) light += Math.max(0, 1 - Math.abs(x / w - lerp(from, to, fall * 1.3)) / (0.035 + fall * 0.13)) * 0.62 * (1 - fall * 0.25);
      const r = step * 0.56 * Math.sqrt(Math.min(1, Math.max(0, light)) * state.lights);
      if (r > 0.6) { on.moveTo(x + r, y); on.arc(x, y, r, 0, 7); }
    }
    on.fill();
  };
  const drawHall = (now: number) => {
    ctx.fillStyle = colour.hall;
    ctx.fillRect(0, 0, w, h);
    /* The light only drifts, so its few thousand dots are drawn again every fourth time. */
    if (hallAge++ % 4 === 0) paintLight(light, now);
    ctx.drawImage(hall, 0, 0, w, horizon + step);
    /* Cameras go off in the crowd. */
    ctx.fillStyle = colour.line;
    flashes = flashes.filter((f) => {
      const k = 1 - (now - f.start) / 170;
      if (k <= 0) return false;
      ctx.beginPath(); ctx.arc(f.x, f.y, step * 1.1 * k, 0, 7); ctx.fill();
      return true;
    });
  };
  const drawRing = (now: number) => {
    const floor = horizon + 6, edge = w * 0.34;
    /* The mat runs from the far posts to beyond both sides of the screen. */
    const slab = (fill: string, inset: number, top: number, spread: number) => {
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.moveTo(far + inset, floor + top); ctx.lineTo(w - far - inset, floor + top); ctx.lineTo(w + edge + spread, h); ctx.lineTo(-edge - spread, h); ctx.fill();
    };
    slab(colour.blue, -26, -8, 60);
    slab(colour.mat, 8, 6, 0);

    /* Four ropes: across the back, and past the posts towards the viewer. */
    const thick = Math.max(5, Math.min(11, w * 0.0075));
    ctx.lineCap = ctx.lineJoin = "round";
    [colour.red, colour.line, colour.mat, colour.line].forEach((stroke, n) => {
      const y = horizon - tall * (0.94 - n * 0.24), near = lerp(y, h * 0.5 + (y - h * 0.5) * 2.5, 1.02);
      const path = new Path2D();
      path.moveTo(-w * 0.02, near);
      path.lineTo(far, y);
      for (let k = 1; k <= 36; k++) { const x = lerp(far, w - far, k / 36); path.lineTo(x, y + ropeShift(x / w, now) * Math.sin((k / 36) * Math.PI) ** 0.6 || y); }
      path.lineTo(w - far, y);
      path.lineTo(w * 1.02, near);
      ctx.strokeStyle = colour.hall; ctx.lineWidth = thick + 7; ctx.stroke(path);
      ctx.strokeStyle = stroke; ctx.lineWidth = thick; ctx.stroke(path);
    });

    /* A red corner and a blue one. */
    const pad = Math.max(16, w * 0.02), top = horizon - tall * 1.04;
    for (const [x, fill] of [[far, colour.red], [w - far, colour.blue]] as const) {
      ctx.fillStyle = colour.post; ctx.fillRect(x - pad * 0.28, top - 10, pad * 0.56, tall * 1.04 + 22);
      ctx.fillStyle = colour.hall; ctx.beginPath(); ctx.roundRect(x - pad * 0.62 - 3, top - 3, pad * 1.24 + 6, tall * 0.86 + 6, 9); ctx.fill();
      ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x - pad * 0.62, top, pad * 1.24, tall * 0.86, 6); ctx.fill();
    }
  };
  const drawBursts = (now: number) => {
    bursts = bursts.filter((b) => {
      ctx.fillStyle = b.fill;
      const t = Math.max(0, now - b.start) / 260;
      if (t >= 1) return false;
      const r = b.size * (0.35 + 0.85 * (1 - (1 - t) ** 3)), inner = r * lerp(0.42, 0.98, t);
      const point = (n: number, d: number) => { const a = b.spin + (n / 26) * Math.PI * 2; ctx.lineTo(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d); };
      ctx.beginPath();
      for (let n = 0; n <= 26; n++) point(n, n % 2 ? inner * 0.62 : r * (0.78 + 0.22 * Math.sin((n % 26) * 5.1 + b.spin)));
      for (let n = 26; n >= 0; n--) point(n, inner * 0.6 * t);
      ctx.fill("evenodd");
      return true;
    });
  };


  return {
    state,
    measure(nameBottom) {
      w = canvas.clientWidth; h = canvas.clientHeight;
      const upright = w < h * 0.9, dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      horizon = h * (upright ? 0.56 : 0.6); far = w * (upright ? 0.07 : 0.13); step = w > 700 ? 14 : 11;
      /* On an upright screen the ropes start below the name, on a wide one they run behind it. */
      tall = Math.max(60, Math.min(h * 0.4, w * 0.5, upright ? (horizon - nameBottom - 14) / 1.04 : Infinity));
      hall.width = canvas.width; hall.height = Math.round((horizon + step) * dpr);
      light.setTransform(dpr, 0, 0, dpr, 0, 0);
      hallAge = 0;
    },
    draw(now) {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      shakes = shakes.filter((q) => now - q.start < 1500);
      if (state.lights === 1 && Math.random() < dt * 5) flashes.push({ x: Math.random() * w, y: Math.random() * horizon * 0.95, start: now });
      drawHall(now);
      if (state.open >= 1) drawRing(now);
      else if (state.open > 0) {
        /* The site starts from the laptop and spreads over the screen. */
        const x = w / 2, y = h * 0.78, r = state.open * Math.hypot(w / 2, y);
        ctx.save();
        ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
        drawRing(now);
        ctx.restore();
        ctx.strokeStyle = colour.line; ctx.lineWidth = 10 * (1 - state.open);
        ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
      }
      drawBursts(now);
    },
    hit(x, y, force, now) {
      shakes.push({ x: x / w, start: now, force });
      bursts.push({ x, y, start: now, size: Math.max(110, Math.min(w, h) * 0.2) * force, spin: x * 0.01, fill: force < 0.6 ? colour.mat : colour.line });
    },
    still: () => !shakes.length && !bursts.length,
  };
}
