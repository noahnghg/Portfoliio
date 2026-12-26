"use client";

import { useEffect, useRef } from "react";
import { LAST, TOTAL, createChart, dayLabel, settled, stamp, totalAt, type View } from "./chart";
import { createReels } from "./reels";

/**
 * The hero and its opening. The chart draws the work from the first public commit to today while the big
 * figures count along, and then the figures turn into the name. Afterwards the chart answers to the pointer.
 */
/** Seconds: drawing the chart, a breath, turning into letters, and when in that turn the rest of the page comes in. */
const DRAW = 3, HOLD = 0.15, SPELL = 1.15, SHOW = 0.55;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const inOut = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;
const out = (t: number) => 1 - (1 - t) ** 4;

export default function Market() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current, tip = tipRef.current, hero = canvas?.closest<HTMLElement>(".hero");
    const chart = canvas && createChart(canvas);
    if (!canvas || !tip || !hero || !chart) { document.documentElement.classList.replace("intro", "ready"); return; }
    const root = document.documentElement, off = new AbortController(), { signal } = off;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const [figure, caption] = [...tip.querySelectorAll<HTMLElement>("[data-tip]")];
    const again = hero.querySelector<HTMLButtonElement>("[data-encore]");
    const reels = createReels([...hero.querySelectorAll<HTMLElement>(".name-line")]);
    let raf = 0, began = 0, running = false, cross: number | null = null, view: View = settled;

    const size = () => {
      const base = hero.getBoundingClientRect(), plot = canvas.getBoundingClientRect(), name = hero.querySelector(".hero-name")!.getBoundingClientRect();
      const gutter = parseFloat(getComputedStyle(hero.querySelector(".hero-note")!).paddingLeft);
      const h = plot.height, upright = base.width < base.height * 0.9, floor = h - 34, pane = floor - h * (upright ? 0.13 : 0.12);
      /* On an upright screen the name takes the full width, so the chart starts under it. */
      const top = upright ? name.bottom - plot.top + name.height * 0.12 + 48 : h * 0.17;
      chart.size({ left: gutter, right: plot.width - gutter - 44, top, bottom: pane - 14, pane, floor });
    };
    const label = (week: number, total: number, text: string) => {
      const [x, y] = chart.point(week, view), w = canvas.clientWidth;
      /* The text sits up and to the left of the point, or to the right near the left edge. */
      const flip = x < (tip.lastElementChild as HTMLElement).offsetWidth + 28;
      tip.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      tip.dataset.side = flip && x < w / 2 ? "right" : "left";
      figure.textContent = String(total); caption.textContent = text;
    };
    const rest = () => {
      view = settled;
      chart.draw(view, cross);
      if (cross === null) label(LAST, TOTAL, "public commits since March 2025");
      else label(cross, Math.round(totalAt(cross)), `commits by ${dayLabel(cross)}`);
    };
    const settle = () => {
      running = false;
      cancelAnimationFrame(raf);
      reels.spell(0, () => 1); reels.spell(1, () => 1);
      root.classList.replace("intro", "ready");
      if (again && !reduced) again.disabled = false;
      rest();
    };
    const frame = (now: number) => {
      began ||= now;
      const t = (now - began) / 1000, p = inOut(clamp((t - 0.25) / DRAW)), week = p * LAST;
      const total = Math.min(TOTAL, totalAt(week));
      /* Both scales start close in and open up with the numbers. */
      view = { span: Math.max(LAST * 0.1, week), peak: Math.max(20, total) * 1.1, upTo: week, rules: out(clamp(t / 0.9)) };
      chart.draw(view, null);
      label(week, Math.round(total), dayLabel(week));
      const spelled = (t - 0.25 - DRAW - HOLD) / SPELL;
      if (spelled < 0) {
        const whole = Math.floor(total + 1e-6), month = stamp(week), ahead = Math.min(LAST, week + 0.7);
        const turn = total - whole;
        reels.count(0, whole, Math.min(TOTAL, whole + 1), turn);
        /* The month starts to turn just before it changes. */
        let left = 0;
        if (stamp(ahead) !== month) { let a = week, b = ahead; for (let k = 0; k < 8; k++) { const m = (a + b) / 2; if (stamp(m) === month) a = m; else b = m; } left = 1 - (b - week) / 0.7; }
        reels.count(1, month, stamp(ahead), left);
      } else {
        for (const line of [0, 1]) reels.spell(line, (n) => out(clamp((spelled * SPELL - n * 0.045 - line * 0.1) / 0.75)));
        if (spelled * SPELL > SHOW) root.classList.replace("intro", "ready");
      }
      if (spelled >= 1) return settle();
      raf = requestAnimationFrame(frame);
    };
    const open = () => { running = true; began = 0; cross = null; hero.classList.add("live"); if (again) again.disabled = true; raf = requestAnimationFrame(frame); };

    size();
    const ro = new ResizeObserver(() => { size(); if (!running) rest(); });
    ro.observe(canvas);

    if (root.classList.contains("intro") && !reduced && window.scrollY < 40) {
      const skip = () => { if (root.classList.contains("intro")) { hero.classList.add("live"); settle(); } };
      const once = { signal, passive: true };
      for (const event of ["wheel", "touchmove", "keydown"]) window.addEventListener(event, skip, once);
      skipRef.current?.addEventListener("click", skip, once);
      /* The figures wait for their typeface, but not for long. */
      let started = false;
      const go = () => { if (!started && !signal.aborted && root.classList.contains("intro")) { started = true; size(); open(); } };
      document.fonts?.ready.then(go);
      window.setTimeout(go, 900);
    } else { hero.classList.add("live"); settle(); document.fonts?.ready.then(() => { if (!signal.aborted && !running) { size(); rest(); } }); }

    again?.addEventListener("click", () => { if (!running) open(); }, { signal });
    const read = (e: PointerEvent) => {
      if (running) return;
      const r = canvas.getBoundingClientRect(), inside = e.clientY > r.top && e.clientY < r.bottom, week = inside ? chart.weekAt(e.clientX - r.left) : null;
      if (week !== cross) { cross = week === LAST ? null : week; rest(); }
    };
    canvas.addEventListener("pointermove", read, { signal });
    canvas.addEventListener("pointerdown", read, { signal });
    canvas.addEventListener("pointerleave", () => { if (!running && cross !== null) { cross = null; rest(); } }, { signal });

    return () => { off.abort(); ro.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="chart" role="img" aria-label={`A line chart of Noah's public commits on GitHub, from none in March 2025 to ${TOTAL} today, with bars for each week.`} />
      <div ref={tipRef} className="tip" aria-hidden="true">
        <i className="tip-dot" />
        <p><strong data-tip /><span data-tip /></p>
      </div>
      <button ref={skipRef} type="button" className="skip-intro">Skip intro</button>
    </>
  );
}
