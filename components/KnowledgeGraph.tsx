'use client';

import React, { useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';

// The five surfaces map 1:1 to the OS windows already defined in page.tsx
export type WindowKey = 'about' | 'experience' | 'education' | 'projects';

interface Cat {
  key: WindowKey;
  label: string;
  color: string;
  angle: number; // seed angle around the root (SVG space, y grows downward)
  leaves: string[];
}

// --- ViewBox space (1000 x 720) ---
const CX = 500;
const CY = 360;
const HUB_R = 210; // seed root -> hub distance
const LEAF_R = 120; // seed hub -> leaf distance
const LEAF_SPREAD = 26; // degrees between sibling leaves

// Rest lengths for the link springs
const REST_HUB = 205;
const REST_LEAF = 118;

// Force-sim constants (tuned to stay stable when seeded from the radial layout)
const CENTER = 0.0045;
const REPEL = 5200;
const SPRING = 0.022;
const DAMP = 0.82;
const ALPHA_DECAY = 0.99;
const ALPHA_MIN = 0.02;

const CATS: Cat[] = [
  { key: 'about', label: 'About', color: '#268bd2', angle: 312, leaves: ['AI / LLMs', 'Cloud', 'Full-Stack'] },
  { key: 'experience', label: 'Experience', color: '#6c71c4', angle: 228, leaves: ['OLG', 'FPT Software'] },
  { key: 'education', label: 'Education', color: '#859900', angle: 132, leaves: ['U of Calgary', 'Garibaldi SS', 'Lê Hồng Phong'] },
  { key: 'projects', label: 'Projects', color: '#b58900', angle: 48, leaves: ['Deep Notes', 'WiseXpense', 'CoFocus', 'CampusPlug'] },
];

const rad = (d: number) => (d * Math.PI) / 180;

interface SimNode {
  id: string;
  label: string;
  color: string;
  window: WindowKey;
  kind: 'root' | 'hub' | 'leaf';
  r: number;
  phase: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
  fx: number | null;
  fy: number | null;
}
interface SimEdge {
  a: string;
  b: string;
  color: string;
  rest: number;
}

function buildGraph(): { nodes: SimNode[]; edges: SimEdge[]; degree: Record<string, number> } {
  const nodes: SimNode[] = [];
  const edges: SimEdge[] = [];
  const degree: Record<string, number> = {};
  const bump = (id: string) => (degree[id] = (degree[id] || 0) + 1);

  const push = (n: Omit<SimNode, 'vx' | 'vy' | 'ax' | 'ay' | 'fx' | 'fy'>) =>
    nodes.push({ ...n, vx: 0, vy: 0, ax: 0, ay: 0, fx: null, fy: null });

  push({ id: 'root', label: 'Noah Nguyen', color: '#2aa198', window: 'about', kind: 'root', r: 46, phase: 0, x: CX, y: CY });

  CATS.forEach((cat, ci) => {
    const hx = CX + HUB_R * Math.cos(rad(cat.angle));
    const hy = CY + HUB_R * Math.sin(rad(cat.angle));
    const deg = cat.leaves.length + 1;
    push({ id: cat.key, label: cat.label, color: cat.color, window: cat.key, kind: 'hub', r: 20 + deg * 1.8, phase: ci * 1.3 + 0.5, x: hx, y: hy });
    edges.push({ a: 'root', b: cat.key, color: cat.color, rest: REST_HUB });
    bump('root');
    bump(cat.key);

    const n = cat.leaves.length;
    const span = (n - 1) * LEAF_SPREAD;
    const start = cat.angle - span / 2;
    cat.leaves.forEach((lf, i) => {
      const la = rad(start + i * LEAF_SPREAD);
      const lx = hx + LEAF_R * Math.cos(la);
      const ly = hy + LEAF_R * Math.sin(la);
      const id = `${cat.key}-${i}`;
      push({ id, label: lf, color: cat.color, window: cat.key, kind: 'leaf', r: 15, phase: ci * 2 + i * 0.8, x: lx, y: ly });
      edges.push({ a: cat.key, b: id, color: cat.color, rest: REST_LEAF });
      bump(cat.key);
      bump(id);
    });
  });

  return { nodes, edges, degree };
}

interface Star {
  x: number;
  y: number;
  r: number;
  tw: number;
  phase: number;
  drift: number;
}

interface Props {
  mode: string;
  onOpen: (name: WindowKey) => void;
}

export default function KnowledgeGraph({ mode, onOpen }: Props) {
  const dark = mode === 'dark';

  const svgRef = useRef<SVGSVGElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const graphRef = useRef<ReturnType<typeof buildGraph> | null>(null);
  if (!graphRef.current) graphRef.current = buildGraph();
  const { nodes, edges, degree } = graphRef.current;
  const nodeMap = useRef<Record<string, SimNode>>({});
  if (Object.keys(nodeMap.current).length === 0) nodes.forEach((n) => (nodeMap.current[n.id] = n));

  const alphaRef = useRef(1);
  const tRef = useRef(0);
  const dragRef = useRef<{ id: string; moved: boolean; sx: number; sy: number } | null>(null);
  const starsRef = useRef<Star[]>([]);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  const [, setFrame] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const hoveredRef = useRef<string | null>(null);
  hoveredRef.current = hovered;

  const textColor = dark ? '#eee8d5' : '#073642';
  const subColor = dark ? '#93a1a1' : '#586e75';
  const halo = dark ? '#001f27' : '#fdf6e3';
  const edgeBase = dark ? 'rgba(147,161,161,0.22)' : 'rgba(88,110,117,0.28)';

  // Convert client coords -> viewBox coords (handles letterboxing/scale)
  const toSvg = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const p = pt.matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  };

  // Seed starfield once
  if (starsRef.current.length === 0) {
    const stars: Star[] = [];
    for (let i = 0; i < 110; i++) {
      stars.push({
        x: Math.random(),
        y: Math.random(),
        r: Math.random() * 1.4 + 0.3,
        tw: Math.random() * 1.6 + 0.4,
        phase: Math.random() * Math.PI * 2,
        drift: Math.random() * 0.00003 + 0.000008,
      });
    }
    starsRef.current = stars;
  }

  // Client-only: the graph geometry comes from Math.sin/cos, which can differ in
  // the last ULP between the SSR engine and the browser. Render only after mount.
  useEffect(() => {
    setMounted(true);
  }, []);

  // Physics + starfield animation loop
  useEffect(() => {
    if (!mounted) return;
    let raf = 0;
    let last = performance.now();

    const step = (alpha: number) => {
      for (const n of nodes) {
        n.ax = (CX - n.x) * CENTER;
        n.ay = (CY - n.y) * CENTER;
      }
      // Repulsion (n^2, tiny n)
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          let dx = a.x - b.x;
          let dy = a.y - b.y;
          let d2 = dx * dx + dy * dy;
          if (d2 < 0.01) {
            d2 = 0.01;
            dx = Math.random() - 0.5;
            dy = Math.random() - 0.5;
          }
          const d = Math.sqrt(d2);
          let f = REPEL / d2;
          if (f > 2.5) f = 2.5;
          const fx = (dx / d) * f;
          const fy = (dy / d) * f;
          a.ax += fx;
          a.ay += fy;
          b.ax -= fx;
          b.ay -= fy;
        }
      }
      // Link springs
      for (const e of edges) {
        const a = nodeMap.current[e.a];
        const b = nodeMap.current[e.b];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const f = (d - e.rest) * SPRING;
        const fx = (dx / d) * f;
        const fy = (dy / d) * f;
        a.ax += fx;
        a.ay += fy;
        b.ax -= fx;
        b.ay -= fy;
      }
      // Integrate
      for (const n of nodes) {
        if (n.fx != null) {
          n.x = n.fx;
          n.y = n.fy as number;
          n.vx = 0;
          n.vy = 0;
          continue;
        }
        n.vx = (n.vx + n.ax * alpha) * DAMP;
        n.vy = (n.vy + n.ay * alpha) * DAMP;
        n.vx = Math.max(-10, Math.min(10, n.vx));
        n.vy = Math.max(-10, Math.min(10, n.vy));
        n.x += n.vx;
        n.y += n.vy;
        n.x = Math.max(55, Math.min(945, n.x));
        n.y = Math.max(70, Math.min(688, n.y));
      }
    };

    const drawStars = (t: number) => {
      const canvas = canvasRef.current;
      const wrap = wrapRef.current;
      if (!canvas || !wrap) return;
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      for (const s of starsRef.current) {
        s.y -= s.drift * 1000;
        if (s.y < 0) s.y += 1;
        const a = 0.5 + 0.5 * Math.sin(t * 0.001 * s.tw + s.phase);
        const alpha = dark ? 0.15 + a * 0.55 : 0.06 + a * 0.22;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fillStyle = dark ? `rgba(238,246,240,${alpha})` : `rgba(88,110,117,${alpha})`;
        ctx.fill();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(now - last, 40);
      last = now;
      tRef.current += dt;
      let alpha = alphaRef.current;
      alpha = Math.max(ALPHA_MIN, alpha * ALPHA_DECAY);
      alphaRef.current = alpha;
      // A few sub-steps keep it smooth without a big timestep
      step(alpha);
      drawStars(tRef.current);
      setFrame((f) => (f + 1) % 1000000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dark, mounted]);

  // Global pointer handlers for dragging
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const p = toSvg(e.clientX, e.clientY);
      if (!p) return;
      const n = nodeMap.current[drag.id];
      n.fx = p.x;
      n.fy = p.y;
      if (Math.hypot(p.x - drag.sx, p.y - drag.sy) > 6) drag.moved = true;
      alphaRef.current = Math.max(alphaRef.current, 0.4);
    };
    const up = () => {
      const drag = dragRef.current;
      if (!drag) return;
      const n = nodeMap.current[drag.id];
      if (!drag.moved) onOpenRef.current(n.window);
      n.fx = null;
      n.fy = null;
      dragRef.current = null;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onNodeDown = (n: SimNode, e: React.PointerEvent) => {
    e.stopPropagation();
    const p = toSvg(e.clientX, e.clientY);
    n.fx = n.x;
    n.fy = n.y;
    dragRef.current = { id: n.id, moved: false, sx: p ? p.x : n.x, sy: p ? p.y : n.y };
    alphaRef.current = Math.max(alphaRef.current, 0.5);
  };

  // Active set for hover highlighting
  const active = new Set<string>();
  if (hovered) {
    active.add(hovered);
    edges.forEach((e) => {
      if (e.a === hovered) active.add(e.b);
      if (e.b === hovered) active.add(e.a);
    });
  }

  // Display positions add a tiny idle wobble so it always feels alive
  const t = tRef.current;
  const disp: Record<string, { x: number; y: number }> = {};
  for (const n of nodes) {
    const w = n.fx != null ? 0 : 1;
    disp[n.id] = {
      x: n.x + Math.sin(t * 0.0016 + n.phase) * 1.7 * w,
      y: n.y + Math.cos(t * 0.0013 + n.phase) * 1.7 * w,
    };
  }

  const curve = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const off = len * 0.09;
    return `M ${a.x} ${a.y} Q ${mx + nx * off} ${my + ny * off} ${b.x} ${b.y}`;
  };

  // Server + first client paint render an empty shell (identical markup → no
  // hydration mismatch); the animated graph mounts on the next tick.
  if (!mounted) {
    return <Box ref={wrapRef} sx={{ position: 'absolute', inset: 0, zIndex: 1 }} />;
  }

  return (
    <Box ref={wrapRef} sx={{ position: 'absolute', inset: 0, zIndex: 1 }}>
      {/* Starfield */}
      <canvas
        ref={canvasRef}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
      />

      <svg
        ref={svgRef}
        viewBox="0 0 1000 720"
        preserveAspectRatio="xMidYMid meet"
        width="100%"
        height="100%"
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none', display: 'block', touchAction: 'none' }}
      >
        <defs>
          <clipPath id="kg-root-clip">
            <circle cx={0} cy={0} r={42} />
          </clipPath>
          <filter id="kg-glow" x="-120%" y="-120%" width="340%" height="340%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
          <radialGradient id="kg-neb-a" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#2aa198" stopOpacity={dark ? 0.16 : 0.08} />
            <stop offset="100%" stopColor="#2aa198" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="kg-neb-b" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#6c71c4" stopOpacity={dark ? 0.14 : 0.07} />
            <stop offset="100%" stopColor="#6c71c4" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Nebula clouds */}
        <ellipse cx={340} cy={300} rx={360} ry={280} fill="url(#kg-neb-b)" style={{ pointerEvents: 'none' }} />
        <ellipse cx={660} cy={420} rx={380} ry={300} fill="url(#kg-neb-a)" style={{ pointerEvents: 'none' }} />

        {/* Hint */}
        <text
          x={30}
          y={44}
          fill={subColor}
          fontSize={13}
          fontFamily="var(--font-mono), monospace"
          style={{ letterSpacing: '0.03em', opacity: 0.7, pointerEvents: 'none' }}
        >
          // knowledge graph · click to open · drag to explore
        </text>

        {/* Edges */}
        <g fill="none">
          {edges.map((e) => {
            const a = disp[e.a];
            const b = disp[e.b];
            const on = hovered != null && (e.a === hovered || e.b === hovered);
            return (
              <path
                key={`${e.a}-${e.b}`}
                className={on ? 'kg-edge kg-edge-on' : 'kg-edge'}
                d={curve(a, b)}
                stroke={on ? e.color : edgeBase}
                strokeWidth={on ? 2.4 : 1.3}
                strokeOpacity={on ? 0.95 : hovered ? 0.3 : 1}
                strokeLinecap="round"
                style={{ pointerEvents: 'none' }}
              />
            );
          })}
        </g>

        {/* Nodes */}
        {nodes.map((n) => {
          const p = disp[n.id];
          const isHover = hovered === n.id;
          const dimmed = hovered != null && !active.has(n.id);
          const deg = degree[n.id] || 1;
          const r = isHover ? n.r * 1.14 : n.r;

          return (
            <g
              key={n.id}
              style={{
                pointerEvents: 'auto',
                cursor: 'pointer',
                opacity: dimmed ? 0.32 : 1,
                transition: 'opacity 0.25s ease',
              }}
              onPointerDown={(e) => onNodeDown(n, e)}
              onPointerEnter={() => {
                if (!dragRef.current) setHovered(n.id);
              }}
              onPointerLeave={() => {
                if (!dragRef.current) setHovered(null);
              }}
            >
              {/* Glow halo */}
              <circle
                cx={p.x}
                cy={p.y}
                r={r * (isHover ? 2.4 : 1.9)}
                fill={n.kind === 'root' ? '#2aa198' : n.color}
                opacity={isHover ? 0.5 : 0.28}
                filter="url(#kg-glow)"
                className="kg-pulse"
                style={{ animationDelay: `${(n.phase % 4) * 0.5}s`, pointerEvents: 'none' }}
              />

              {n.kind === 'root' ? (
                <g transform={`translate(${p.x} ${p.y})`}>
                  <circle cx={0} cy={0} r={r + 3} fill={halo} />
                  <image
                    href="/lofi_pic.png"
                    x={-42}
                    y={-42}
                    width={84}
                    height={84}
                    clipPath="url(#kg-root-clip)"
                    preserveAspectRatio="xMidYMid slice"
                  />
                  <circle cx={0} cy={0} r={r} fill="none" stroke="#2aa198" strokeWidth={2.5} />
                </g>
              ) : (
                <>
                  <circle cx={p.x} cy={p.y} r={r} fill={n.color} fillOpacity={n.kind === 'leaf' ? 0.92 : 1} stroke={halo} strokeWidth={2} />
                  {/* Hot core sheen */}
                  <circle cx={p.x - r * 0.28} cy={p.y - r * 0.28} r={r * 0.42} fill="#ffffff" opacity={0.35} style={{ pointerEvents: 'none' }} />
                  {n.kind === 'hub' && deg > 1 && (
                    <text
                      x={p.x}
                      y={p.y + 4}
                      textAnchor="middle"
                      fontSize={11}
                      fontWeight={800}
                      fill="#ffffff"
                      fontFamily="var(--font-mono), monospace"
                      style={{ pointerEvents: 'none', opacity: 0.85 }}
                    >
                      {deg}
                    </text>
                  )}
                </>
              )}

              {/* Label */}
              <text
                x={p.x}
                y={p.y + r + (n.kind === 'leaf' ? 14 : 17)}
                textAnchor="middle"
                fill={n.kind === 'leaf' ? subColor : textColor}
                fontSize={n.kind === 'root' ? 17 : n.kind === 'hub' ? 14 : 11.5}
                fontWeight={n.kind === 'leaf' ? 600 : 800}
                fontFamily="var(--font-outfit), sans-serif"
                stroke={halo}
                strokeWidth={3.2}
                strokeLinejoin="round"
                paintOrder="stroke"
                style={{ pointerEvents: 'none' }}
              >
                {n.label}
              </text>

              {n.kind === 'root' && (
                <text
                  x={p.x}
                  y={p.y + r + 35}
                  textAnchor="middle"
                  fill={subColor}
                  fontSize={11}
                  fontWeight={600}
                  fontFamily="var(--font-mono), monospace"
                  stroke={halo}
                  strokeWidth={2.6}
                  strokeLinejoin="round"
                  paintOrder="stroke"
                  style={{ pointerEvents: 'none' }}
                >
                  Applied AI Engineer
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </Box>
  );
}
