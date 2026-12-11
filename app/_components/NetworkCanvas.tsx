"use client";

import { useEffect, useRef } from "react";

type Node = { x: number; y: number; vx: number; vy: number; r: number; hub: boolean };
type Packet = { a: number; b: number; t: number; speed: number };

/**
 * The hero's live network: drifting nodes, links between near neighbours, and packets
 * travelling along the links. The pointer pulls nearby nodes and wires itself in.
 */
export default function NetworkCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const css = getComputedStyle(canvas);
    const colLine = css.getPropertyValue("--net-line").trim() || "#8aa0b4";
    const colNode = css.getPropertyValue("--net-node").trim() || "#fdf6e3";
    const colHot = css.getPropertyValue("--net-hot").trim() || "#e8865a";

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0, raf = 0, running = false, visible = true;
    let nodes: Node[] = [];
    let packets: Packet[] = [];
    const mouse = { x: -9999, y: -9999, active: false };
    const LINK = 150;

    const seed = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width; h = rect.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.max(28, Math.min(110, Math.round((w * h) / 13000)));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        r: Math.random() * 1.4 + 1,
        hub: Math.random() < 0.08,
      }));
      packets = [];
    };

    const step = () => {
      ctx.clearRect(0, 0, w, h);

      for (const n of nodes) {
        if (mouse.active) {
          const dx = mouse.x - n.x, dy = mouse.y - n.y;
          const d = Math.hypot(dx, dy);
          if (d < 200 && d > 1) { n.vx += (dx / d) * 0.012; n.vy += (dy / d) * 0.012; }
        }
        n.vx *= 0.992; n.vy *= 0.992;
        const sp = Math.hypot(n.vx, n.vy);
        if (sp < 0.08) { n.vx += (Math.random() - 0.5) * 0.04; n.vy += (Math.random() - 0.5) * 0.04; }
        if (sp > 1.2) { n.vx *= 1.2 / sp; n.vy *= 1.2 / sp; }
        n.x += n.vx; n.y += n.vy;
        if (n.x < -20) n.x = w + 20; else if (n.x > w + 20) n.x = -20;
        if (n.y < -20) n.y = h + 20; else if (n.y > h + 20) n.y = -20;
      }

      // Links between near neighbours.
      ctx.lineWidth = 1;
      ctx.strokeStyle = colLine;
      const links: [number, number][] = [];
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i], b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < LINK) {
            links.push([i, j]);
            ctx.globalAlpha = (1 - d / LINK) * 0.35;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
      }

      // The pointer joins the network.
      if (mouse.active) {
        ctx.strokeStyle = colHot;
        for (const n of nodes) {
          const d = Math.hypot(mouse.x - n.x, mouse.y - n.y);
          if (d < 200) {
            ctx.globalAlpha = (1 - d / 200) * 0.6;
            ctx.beginPath(); ctx.moveTo(mouse.x, mouse.y); ctx.lineTo(n.x, n.y); ctx.stroke();
          }
        }
      }

      // Packets travel along live links.
      if (links.length && packets.length < 14 && Math.random() < 0.08) {
        const [a, b] = links[(Math.random() * links.length) | 0];
        packets.push(Math.random() < 0.5 ? { a, b, t: 0, speed: 0.012 + Math.random() * 0.02 } : { a: b, b: a, t: 0, speed: 0.012 + Math.random() * 0.02 });
      }
      ctx.fillStyle = colHot;
      packets = packets.filter((p) => {
        p.t += p.speed;
        const a = nodes[p.a], b = nodes[p.b];
        if (p.t >= 1 || Math.hypot(a.x - b.x, a.y - b.y) > LINK * 1.2) return false;
        const x = a.x + (b.x - a.x) * p.t, y = a.y + (b.y - a.y) * p.t;
        ctx.globalAlpha = 0.18; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
        return true;
      });

      // Nodes on top.
      for (const n of nodes) {
        ctx.globalAlpha = n.hub ? 1 : 0.75;
        ctx.fillStyle = n.hub ? colHot : colNode;
        ctx.beginPath(); ctx.arc(n.x, n.y, n.hub ? n.r + 1.6 : n.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const loop = () => { step(); raf = requestAnimationFrame(loop); };
    const start = () => { if (!running && visible && !reduced && !document.hidden) { running = true; raf = requestAnimationFrame(loop); } };
    const stop = () => { running = false; cancelAnimationFrame(raf); };

    seed();
    if (reduced) step(); else start();

    const ro = new ResizeObserver(() => { seed(); if (reduced) step(); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); else stop(); });
    io.observe(canvas);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);

    const host = canvas.parentElement ?? canvas;
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left; mouse.y = e.clientY - rect.top; mouse.active = true;
    };
    const onLeave = () => { mouse.active = false; };
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);

    return () => {
      stop(); ro.disconnect(); io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return <canvas ref={ref} className="net" aria-hidden="true" />;
}
