import activity from "../../activity.json";

/**
 * The chart in the hero: public commits since the first one, running total above and each week below.
 * It is drawn on a 2D canvas. While it opens, today's edge stays on the right and both scales
 * grow with the numbers, the way a live price chart does.
 */
const DAY = 864e5, WEEK = 7 * DAY;
const START = Date.parse(activity.start), WEEKS = activity.weeks;
/** The running total at the end of every week. The first point is zero. */
const TOTALS = WEEKS.reduce<number[]>((sums, n) => [...sums, sums[sums.length - 1] + n], [0]);
const BUSIEST = Math.max(...WEEKS), LAST = WEEKS.length;
export const TOTAL = TOTALS[LAST];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dateAt = (week: number) => new Date(Math.min(START + week * WEEK, Date.parse(activity.until)));
export const dayLabel = (week: number) => { const d = dateAt(week); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
/** Year and month as six figures. */
export const stamp = (week: number) => { const d = dateAt(week); return d.getUTCFullYear() * 100 + d.getUTCMonth() + 1; };

/* A curve through the points that never dips below the point before it (Fritsch and Carlson). */
const slope = TOTALS.map((_, i) => {
  const before = TOTALS[i] - (TOTALS[i - 1] ?? TOTALS[i]), after = (TOTALS[i + 1] ?? TOTALS[i]) - TOTALS[i];
  return before * after > 0 ? (2 * before * after) / (before + after) : 0;
});
/** The running total at any moment, in weeks from the start. */
export function totalAt(week: number) {
  const i = Math.min(LAST - 1, Math.max(0, Math.floor(week))), t = Math.min(1, Math.max(0, week - i)), u = t * t * (3 - 2 * t);
  return TOTALS[i] + (TOTALS[i + 1] - TOTALS[i]) * u + slope[i] * t * (1 - t) ** 2 - slope[i + 1] * t * t * (1 - t);
}

const firstOfMonths = (() => {
  const out: { week: number; month: number; year: number }[] = [], d = new Date(START);
  for (let y = d.getUTCFullYear(), m = d.getUTCMonth(); ; m++) {
    if (m > 11) { m = 0; y++; }
    const week = (Date.UTC(y, m, 1) - START) / WEEK;
    if (week > LAST) return out;
    if (week >= 0) out.push({ week, month: m, year: y });
  }
})();
const STEPS = [2, 10, 50, 100];
const clamp = (n: number) => Math.min(1, Math.max(0, n));

export type Box = { left: number; right: number; top: number; bottom: number; pane: number; floor: number };
/** What is on screen: how much time and height is in view, how far the line is drawn, and how much of the rules. */
export type View = { span: number; peak: number; upTo: number; rules: number };
export const settled: View = { span: LAST, peak: TOTAL * 1.1, upTo: LAST, rules: 1 };
export { LAST };

export function createChart(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const css = getComputedStyle(document.documentElement), token = (name: string) => css.getPropertyValue(name).trim();
  const ink = { line: token("--color-sky"), rule: token("--color-rule"), label: token("--color-on-dark-2"), bar: token("--color-blue"), ground: token("--color-ink") };
  const font = `500 13px ${getComputedStyle(canvas).fontFamily}`;
  let w = 0, h = 0, box: Box = { left: 0, right: 0, top: 0, bottom: 0, pane: 0, floor: 0 }, fade: CanvasGradient | string = "";

  const X = (week: number, v: View) => box.left + (week / v.span) * (box.right - box.left);
  const Y = (n: number, v: View) => box.bottom - (n / v.peak) * (box.bottom - box.top);

  return {
    size(next: Box) {
      box = next; w = canvas.clientWidth; h = canvas.clientHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const g = ctx.createLinearGradient(0, box.top, 0, box.bottom);
      g.addColorStop(0, `color-mix(in oklab, ${ink.line} 26%, transparent)`);
      g.addColorStop(1, `color-mix(in oklab, ${ink.line} 0%, transparent)`);
      fade = g;
    },
    point: (week: number, v: View) => [X(week, v), Y(totalAt(week), v)] as const,
    weekAt: (x: number) => Math.min(LAST, Math.max(0, Math.round(((x - box.left) / (box.right - box.left)) * LAST))),
    draw(v: View, cross: number | null) {
      ctx.clearRect(0, 0, w, h);
      ctx.font = font;
      ctx.lineWidth = 1;

      /* Rules and their figures. A finer scale fades out as the chart outgrows it. */
      const reach = box.left + (w - box.left) * v.rules;
      const rule = (y: number, alpha: number) => { ctx.globalAlpha = alpha; ctx.strokeStyle = ink.rule; ctx.beginPath(); ctx.moveTo(box.left, Math.round(y) + 0.5); ctx.lineTo(Math.min(reach, w), Math.round(y) + 0.5); ctx.stroke(); };
      ctx.fillStyle = ink.label;
      ctx.textBaseline = "alphabetic";
      const gap = (step: number) => clamp(((step / v.peak) * (box.bottom - box.top) - 30) / 24);
      for (let n = STEPS[0]; n < v.peak * 1.02; n += STEPS[0]) {
        const alpha = Math.max(...STEPS.map((s) => (n % s === 0 ? gap(s) : 0))) * v.rules;
        if (alpha < 0.02) continue;
        rule(Y(n, v), alpha);
        ctx.textAlign = "right"; ctx.fillText(String(n), w - box.left, Y(n, v) - 7);
      }
      rule(box.bottom, v.rules); rule(box.floor, v.rules);
      const month = (box.right - box.left) / (v.span / 4.35);
      ctx.textAlign = "left";
      for (const m of firstOfMonths) {
        const every = m.month % 6 === 0 ? 6 : m.month % 3 === 0 ? 3 : 1, alpha = clamp((month * every - 62) / 30) * v.rules, x = X(m.week, v);
        if (alpha < 0.02 || x > box.right - 28) continue;
        ctx.globalAlpha = alpha; ctx.fillText(m.month === 0 || m.week < 5 ? `${MONTHS[m.month]} ${m.year}` : MONTHS[m.month], x, box.floor + 20);
      }

      /* Each week, in a pane of its own. */
      ctx.globalAlpha = v.rules; ctx.textAlign = "right"; ctx.fillText("weekly", w - box.left, box.floor - 8);
      ctx.fillStyle = ink.bar;
      const wide = Math.max(1.5, ((box.right - box.left) / v.span) * 0.62);
      for (let i = 0; i < v.upTo; i++) {
        if (!WEEKS[i]) continue;
        const grown = clamp(v.upTo - i), tall = Math.max(2, (WEEKS[i] / BUSIEST) * (box.floor - box.pane)) * grown;
        ctx.globalAlpha = cross === null || cross === i + 1 ? 1 : 0.55;
        ctx.beginPath(); ctx.roundRect(X(i + 0.5, v) - wide / 2, box.floor - tall, wide, tall, [Math.min(3, wide / 2), Math.min(3, wide / 2), 0, 0]); ctx.fill();
      }

      /* The running total. */
      ctx.globalAlpha = 1;
      const path = new Path2D(), step = Math.max(0.05, v.span / Math.max(300, (box.right - box.left) / 2));
      path.moveTo(X(0, v), Y(0, v));
      for (let t = step; t < v.upTo; t += step) path.lineTo(X(t, v), Y(totalAt(t), v));
      path.lineTo(X(v.upTo, v), Y(totalAt(v.upTo), v));
      const area = new Path2D(path);
      area.lineTo(X(v.upTo, v), box.bottom); area.lineTo(X(0, v), box.bottom);
      ctx.fillStyle = fade; ctx.fill(area);
      ctx.strokeStyle = ink.line; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.stroke(path);

      if (cross !== null) {
        const x = Math.round(X(cross, v)) + 0.5;
        ctx.lineWidth = 1; ctx.strokeStyle = ink.label; ctx.globalAlpha = 0.7;
        ctx.beginPath(); ctx.moveTo(x, box.top - 20); ctx.lineTo(x, box.floor); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    },
  };
}
export type Chart = NonNullable<ReturnType<typeof createChart>>;
