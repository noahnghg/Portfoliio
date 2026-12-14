"use client";

import { useEffect, useRef } from "react";

/**
 * The page's one drawn line. It starts at the full stop after "Nguyen", sweeps down
 * to the left rail, and threads through every [data-node] on the page. As you scroll,
 * the pen draws ahead of the reading line; each node lights when the ink reaches it,
 * and its nearest [data-lights] ancestor gets .in so that row's content can arrive
 * with it. Over dark sections the ink is light navy, over paper it is dark navy.
 */
export default function Thread() {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const paths = Array.from(svg.querySelectorAll<SVGPathElement>("[data-ink]"));
    const heads = Array.from(svg.querySelectorAll<SVGCircleElement>("[data-head]"));
    const darkClip = svg.querySelector<SVGClipPathElement>("#thread-dark")!;
    const lightClip = svg.querySelector<SVGClipPathElement>("#thread-light")!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const NS = "http://www.w3.org/2000/svg";

    let nodes: { el: HTMLElement; len: number }[] = [];
    let ys: number[] = [], ls: number[] = [];
    let total = 0, drawn = 0, target = 0, raf = 0, armed = reduced;

    const lenAtY = (y: number) => {
      if (!ys.length || y <= ys[0]) return 0;
      if (y >= ys[ys.length - 1]) return total;
      let lo = 0, hi = ys.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ys[m] <= y) lo = m; else hi = m; }
      const k = (y - ys[lo]) / (ys[hi] - ys[lo] || 1);
      return ls[lo] + (ls[hi] - ls[lo]) * k;
    };

    const bands = (clip: SVGClipPathElement, tone: "dark" | "light") => {
      clip.replaceChildren();
      document.querySelectorAll<HTMLElement>(`[data-tone="${tone}"]`).forEach((s) => {
        const r = s.getBoundingClientRect();
        const rect = document.createElementNS(NS, "rect");
        rect.setAttribute("x", "0");
        rect.setAttribute("y", String(r.top + window.scrollY));
        rect.setAttribute("width", "100%");
        rect.setAttribute("height", String(r.height));
        clip.appendChild(rect);
      });
    };

    const paint = () => {
      const off = String(total - drawn);
      for (const p of paths) p.style.strokeDashoffset = off;
      if (total) {
        const pt = paths[0].getPointAtLength(drawn);
        for (const h of heads) { h.setAttribute("cx", String(pt.x)); h.setAttribute("cy", String(pt.y)); h.style.opacity = drawn > 2 && drawn < total - 2 ? "1" : "0"; }
      }
      for (const n of nodes) {
        const on = drawn >= n.len - 1;
        n.el.classList.toggle("lit", on);
        if (on) n.el.closest("[data-lights]")?.classList.add("in");
      }
    };

    const layout = () => {
      const doc = document.documentElement;
      const w = doc.scrollWidth, h = doc.scrollHeight;
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      svg.style.width = `${w}px`;
      svg.style.height = `${h}px`;

      const pts = Array.from(document.querySelectorAll<HTMLElement>("[data-node]"))
        .filter((el) => el.offsetParent !== null)
        .map((el) => {
          const r = el.getBoundingClientRect();
          return { el, x: r.left + r.width / 2 + window.scrollX, y: r.top + r.height / 2 + window.scrollY };
        })
        .sort((a, b) => a.y - b.y);
      if (pts.length < 2) return;

      let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let n = 1; n < pts.length; n++) {
        const a = pts[n - 1], b = pts[n], dy = b.y - a.y;
        d += ` C${a.x.toFixed(1)} ${(a.y + dy * 0.55).toFixed(1)} ${b.x.toFixed(1)} ${(b.y - dy * 0.55).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
      }
      for (const p of paths) p.setAttribute("d", d);
      total = paths[0].getTotalLength();
      for (const p of paths) p.style.strokeDasharray = `${total} ${total}`;

      ys = []; ls = [];
      for (let l = 0; l <= total; l += 6) { const pt = paths[0].getPointAtLength(l); ys.push(pt.y); ls.push(l); }
      ys.push(pts[pts.length - 1].y); ls.push(total);
      nodes = pts.map((p) => ({ el: p.el, len: lenAtY(p.y) }));

      bands(darkClip, "dark");
      bands(lightClip, "light");
      measure();
      if (reduced) { drawn = total; paint(); }
      else { drawn = Math.min(drawn, target); paint(); }
    };

    const measure = () => {
      const vh = window.innerHeight;
      const atEnd = window.scrollY + vh >= document.documentElement.scrollHeight - 4;
      target = atEnd ? total : lenAtY(window.scrollY + vh * 0.8);
    };

    const loop = () => {
      const diff = target - drawn;
      // The pen trails the scroll a little, so the line feels drawn rather than revealed.
      const k = Math.min(0.3, (diff > 0 ? 0.085 : 0.16) + Math.abs(diff) / 20000);
      drawn += Math.abs(diff) < 0.6 ? diff : diff * k;
      paint();
      raf = Math.abs(target - drawn) > 0.1 ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => { if (armed && !raf && !reduced) raf = requestAnimationFrame(loop); };
    const onScroll = () => { measure(); kick(); };

    // Content never waits on the pen: after a jump (a link, back to top) it shows as soon as it is in view.
    const io = new IntersectionObserver(
      (entries) => { for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } },
      { rootMargin: "0px 0px -12% 0px" }
    );
    document.querySelectorAll("[data-lights]").forEach((el) => io.observe(el));

    layout();
    // Let the name arrive before the pen sets off.
    const startId = window.setTimeout(() => { armed = true; measure(); kick(); }, reduced ? 0 : 1050);

    const ro = new ResizeObserver(() => { layout(); kick(); });
    ro.observe(document.body);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.fonts?.ready.then(() => { layout(); kick(); });

    return () => {
      window.clearTimeout(startId);
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <svg ref={svgRef} className="thread" aria-hidden="true">
      <defs>
        <clipPath id="thread-dark" clipPathUnits="userSpaceOnUse" />
        <clipPath id="thread-light" clipPathUnits="userSpaceOnUse" />
      </defs>
      <g clipPath="url(#thread-dark)" className="ink-dark">
        <path data-ink />
        <circle data-head r="4.5" />
      </g>
      <g clipPath="url(#thread-light)" className="ink-light">
        <path data-ink />
        <circle data-head r="4.5" />
      </g>
    </svg>
  );
}
