"use client";

import { useEffect, useRef } from "react";
import plan from "./plan.json";
import { along, onto, place, swing, type Camera, type Layer, type Point } from "./camera";
import { createReels } from "./reels";
import { COMMITS, SCREENS, usePageFont as setPageFont, type ScreenName } from "./screens";

/**
 * The hero and its opening: a desk at night with everything running. The camera starts close to the agents,
 * passes the code and the market, and pulls back until the whole room is in view. Then the room goes out of focus,
 * still running, and the name, the sentence and the buttons come in over it. "Look around" brings the room back
 * into focus, where a click on a screen leans in to it.
 */
const TALL = "(max-aspect-ratio: 1/1)";
const NAMES = Object.keys(SCREENS) as ScreenName[];
const SIGNS = Object.keys(plan.wide.signs) as (keyof typeof plan.wide.signs)[];
/** Seconds: a look at the agents, the way past the other screens, and a moment with the whole room in focus. */
const LOOK = 1.9, TRAVEL = 4.3, STAY = 0.5;
/** Seconds after the room starts to blur: when the name starts to turn, how long a letter takes, and when the rest comes in. */
const NAME = 0.5, SPELL = 1.2, REST_IN = 1.3;
/** Screens repaint this often, in milliseconds. Text and prices don't need more. */
const PAINT = 66;
/** Out of focus, the room is drawn at most this often, in milliseconds. Blurring it is the most work on the page. */
const SOFT = 40;
const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const out = (t: number) => 1 - (1 - t) ** 4;
const REST: Camera = { x: 0, y: 0, forward: 0 };

export default function Room() {
  const roomRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const room = roomRef.current, hero = room?.closest<HTMLElement>(".hero"), root = document.documentElement;
    if (!room || !hero) return;
    const off = new AbortController(), { signal } = off;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches, tall = window.matchMedia(TALL);
    const find = <T extends HTMLElement = HTMLElement>(q: string) => room.querySelector<T>(q)!;
    const again = hero.querySelector<HTMLButtonElement>("[data-encore]"), around = hero.querySelector<HTMLButtonElement>("[data-look]"), back = backRef.current!, gloves = find("[data-gloves]"), sway = find("[data-sway]");
    const reels = createReels([...hero.querySelectorAll<HTMLElement>(".name-line")]);
    const screens = NAMES.map((name) => {
      const canvas = find<HTMLCanvasElement>(`canvas[data-screen="${name}"]`);
      return { ...SCREENS[name], canvas, ctx: canvas.getContext("2d", { alpha: false }), button: find<HTMLButtonElement>(`button[data-screen="${name}"]`), shown: false, sharp: 0, painted: -1e9 };
    });
    setPageFont(getComputedStyle(room).fontFamily);

    let view = plan.wide, w = 0, h = 0, picture = 0, focal = 1, layers: Layer[] = [];
    let camera: Camera = REST, from: Camera = REST, stops: Camera[] = [], leaning: ScreenName | null = null, moved = 1;
    let raf = 0, last = 0, clock = 0, opening = -1, visible = true, replayed = false;
    let angle = 0, speed = 0, push = 0, before: Camera = REST;
    const pointer = { x: 0, y: 0, atX: 0, atY: 0 };

    const corners = (name: ScreenName) => (view.screens as unknown as Record<string, Point[]>)[name];
    /** Where the camera stands to fill this much of the hero with a screen, below a bar and above a foot. */
    const closeTo = (name: ScreenName, fill: number, bar = 0, foot = 0): Camera => {
      const q = corners(name), xs = q.map((p) => p[0] * picture), ys = q.map((p) => (p[1] - view.horizon) * picture);
      const wide = Math.max(...xs) - Math.min(...xs), high = Math.max(...ys) - Math.min(...ys), scale = fill * Math.min(w / wide, (h - bar - foot) / high);
      const near = view.far / scale, metre = view.far / focal, middle = (view.horizon * picture - (h + bar - foot) / 2);
      return { x: ((Math.max(...xs) + Math.min(...xs)) / 2) * metre, y: -((Math.max(...ys) + Math.min(...ys)) / 2) * metre - (middle * near) / focal, forward: view.far - near };
    };
    const upTo = (name: ScreenName) => closeTo(name, 0.94, 72, 136);
    const see = (c: Camera) => {
      const drift = reduced ? 0 : 1 - Math.min(1, c.forward / 0.8);
      camera = { x: c.x + pointer.x * 0.07 * drift, y: c.y - pointer.y * 0.03 * drift, forward: c.forward };
      for (const layer of layers) place(layer, camera, focal);
    };
    /** Each screen gets as many pixels as it takes up right now. */
    const sharpen = (close: boolean) => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      for (const s of screens) {
        const q = corners(s.name); s.shown = !!q; s.canvas.hidden = s.button.hidden = !q;
        if (!q) continue;
        const rest = ((Math.max(...q.map((p) => p[0])) - Math.min(...q.map((p) => p[0]))) * picture) / s.w;
        const need = clamp(rest * ratio * (close ? 2.7 : 1.15), 0.5, close && !tall.matches ? 2 : 1.6), sharp = Math.ceil(need * 4) / 4;
        if (sharp !== s.sharp) { s.sharp = sharp; s.canvas.width = Math.round(s.w * sharp); s.canvas.height = Math.round(s.h * sharp); s.painted = -1e9; }
      }
    };
    type Live = (typeof screens)[number];
    const draw = (s: Live) => { if (s.shown && s.ctx) { s.ctx.setTransform(s.sharp, 0, 0, s.sharp, 0, 0); s.paint(s.ctx, clock); } };
    const paint = () => screens.forEach(draw);
    /** Whether the camera has any of this screen in view. */
    const inView = (s: Live) => {
      const near = view.far / (view.far - camera.forward), shift = (-camera.x * focal) / (view.far - camera.forward), xs = corners(s.name).map((q) => q[0] * picture * near + shift);
      return Math.max(...xs) > -w / 2 && Math.min(...xs) < w / 2;
    };
    /** Repaints the screen that has waited longest, so that no frame carries them all. */
    const refresh = (now: number) => {
      const due = screens.filter((s) => s.shown && now - s.painted >= PAINT && inView(s)).sort((a, b) => a.painted - b.painted)[0];
      if (due) { due.painted = now; draw(due); }
    };

    const size = () => {
      const r = room.getBoundingClientRect(); w = r.width; h = r.height; view = (tall.matches ? plan.tall : plan.wide) as typeof plan.wide;
      picture = Math.max(h, w / view.aspect); focal = (picture * view.far) / view.view;
      room.style.setProperty("--horizon", `${view.horizon * picture}px`);
      layers = [...room.querySelectorAll<HTMLElement>("[data-depth]")].map((el) => ({ el, depth: Number(tall.matches ? el.dataset.tall ?? el.dataset.depth : el.dataset.depth) }));
      for (const s of screens) {
        const q = corners(s.name); if (!q) continue;
        const px = q.map(([x, y]): Point => [w / 2 + x * picture, y * picture]); s.canvas.style.transform = onto(s.w, s.h, px);
        const [x0, y0, x1, y1] = [Math.min(...px.map((p) => p[0])), Math.min(...px.map((p) => p[1])), Math.max(...px.map((p) => p[0])), Math.max(...px.map((p) => p[1]))];
        Object.assign(s.button.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px`, clipPath: `polygon(${px.map(([x, y]) => `${x - x0}px ${y - y0}px`).join(",")})` });
        s.button.disabled = x0 < -40 || x1 > w + 40;
      }
      stops = [closeTo("agents", tall.matches ? 1.75 : 1.04), { ...closeTo("code", tall.matches ? 1.25 : 0.86) }, { ...closeTo("trade", tall.matches ? 1.1 : 0.72) }, REST];
      sharpen(opening >= 0 || !!leaning);
      if (opening < 0) { if (leaning) from = upTo(leaning); see(leaning ? from : REST); }
    };

    const settle = () => {
      opening = -1; hero.classList.add("live", "soft", "named"); reels.spell(0, () => 1); reels.spell(1, () => 1);
      root.classList.replace("intro", "ready");
      if (again && !reduced) again.disabled = false;
      if (around) around.disabled = false;
      leaning = null; moved = 1; from = REST; sharpen(false); see(REST);
      if (replayed) { replayed = false; again?.focus({ preventScroll: true }); }
    };
    const lean = (name: ScreenName | null) => {
      if (opening >= 0 || name === leaning) return;
      const button = screens.find((s) => s.name === leaning)?.button;
      from = { ...camera }; moved = 0; leaning = name; room.toggleAttribute("data-near", !!name);
      if (name) { sharpen(true); back.focus({ preventScroll: true }); } else if (document.activeElement === back && hero.classList.contains("looking")) button?.focus({ preventScroll: true });
      if (reduced) { moved = 1; see(name ? upTo(name) : REST); sharpen(!!name); paint(); }
    };

    /** Brings the room into focus and sets the text aside, or the other way round. */
    const look = (on: boolean) => {
      if (opening >= 0 || on === hero.classList.contains("looking")) return;
      hero.classList.toggle("looking", on); hero.classList.toggle("soft", !on);
      if (!on) lean(null);
      (on ? back : around)?.focus({ preventScroll: true });
    };
    const stepBack = () => { if (leaning) lean(null); else look(false); };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (hero.classList.contains("soft") && opening < 0 && moved === 1 && last && now - last < SOFT) return;
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; clock += dt;
      pointer.x += (pointer.atX - pointer.x) * Math.min(1, dt * 4); pointer.y += (pointer.atY - pointer.y) * Math.min(1, dt * 4);
      if (opening >= 0) {
        opening += dt;
        const p = clamp((opening - LOOK) / TRAVEL), slow = clamp(opening / LOOK);
        /* A slow push back at first, then through the stops, easing into the last one. */
        const at = 3 * (1 - (1 - p ** 1.5) ** 2);
        const c = along(stops, at); c.forward -= 0.09 * Math.sin((Math.PI / 2) * slow) * (1 - clamp(at)); see(c);
        const soft = opening - LOOK - TRAVEL - STAY, spelled = soft - NAME;
        hero.classList.toggle("soft", soft > 0);
        hero.classList.toggle("named", spelled > 0);
        for (const line of [0, 1]) reels.spell(line, (n) => out(clamp((spelled - n * 0.05 - line * 0.14) / SPELL)));
        if (soft > REST_IN) root.classList.replace("intro", "ready");
        if (spelled > SPELL + 0.6) settle();
      } else if (moved < 1) {
        moved = Math.min(1, moved + dt / 1.05);
        const to = leaning ? upTo(leaning) : REST, t = moved < 0.5 ? 4 * moved ** 3 : 1 - (-2 * moved + 2) ** 3 / 2;
        see({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, forward: from.forward + (to.forward - from.forward) * t });
        if (moved === 1 && !leaning) sharpen(false);
      } else see(leaning ? upTo(leaning) : REST);

      /* The gloves feel the camera move, and never hang quite still. */
      if (dt) push = clamp(((camera.x - before.x) / dt) * 0.9, -3, 3) * 0.5 + 0.16 * Math.sin(clock * 1.7) + 0.1 * Math.sin(clock * 0.9);
      before = { ...camera }; [angle, speed] = swing(angle, speed, push, dt);
      sway.style.transform = `perspective(900px) rotate(${angle.toFixed(4)}rad) rotateY(${(Math.sin(clock * 0.8) * 5 + angle * 60).toFixed(2)}deg)`;
      refresh(now);
    };
    const run = () => { const on = visible && !document.hidden && !reduced; if (on && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } };
    const open = () => { hero.classList.remove("soft", "named", "looking"); hero.classList.add("live"); opening = 0; for (const b of [again, around]) if (b) b.disabled = true; reels.count(0, 2026, 2026, 0); reels.count(1, COMMITS, COMMITS, 0); sharpen(true); see(stops[0]); };

    clock = 24; size();
    const ro = new ResizeObserver(() => { size(); if (reduced) paint(); }); ro.observe(room);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }); io.observe(room);
    document.addEventListener("visibilitychange", run, { signal });

    if (root.classList.contains("intro") && !reduced && window.scrollY < 40) {
      const skip = () => { if (root.classList.contains("intro")) { settle(); } }, once = { signal, passive: true };
      for (const event of ["wheel", "touchmove", "keydown"]) window.addEventListener(event, skip, once);
      skipRef.current?.addEventListener("click", skip, once);
      window.addEventListener("scroll", () => { if (window.scrollY > 40) skip(); }, once);
      /* The clock runs from the first frame, so the pictures get a moment to arrive. */
      let started = false;
      const go = () => { if (!started && !signal.aborted && root.classList.contains("intro")) { started = true; clock = 0; size(); open(); } };
      const desk = find("[data-desk]").querySelector("img")!;
      Promise.all([document.fonts?.ready, desk.decode().catch(() => {})]).then(go); window.setTimeout(go, 1600);
    } else { settle(); }
    paint(); document.fonts?.ready.then(() => { if (!signal.aborted) paint(); });

    again?.addEventListener("click", () => { if (opening < 0) { leaning = null; moved = 1; root.classList.replace("ready", "intro"); replayed = true; open(); } }, { signal });
    for (const s of screens) s.button.addEventListener("click", () => lean(s.name), { signal });
    back.addEventListener("click", stepBack, { signal });
    around?.addEventListener("click", () => look(true), { signal });
    room.addEventListener("click", (e) => { if (leaning && !(e.target as HTMLElement).closest("button")) lean(null); }, { signal });
    window.addEventListener("keydown", (e) => { if (e.key === "Escape") stepBack(); }, { signal });
    window.addEventListener("scroll", () => { if (window.scrollY > 60 && hero.classList.contains("looking")) { hero.classList.replace("looking", "soft"); lean(null); } }, { signal, passive: true });
    if (window.matchMedia("(hover: hover)").matches) hero.addEventListener("pointermove", (e) => { pointer.atX = (e.clientX / w) * 2 - 1; pointer.atY = (e.clientY / h) * 2 - 1; }, { signal });
    /* Touch them and they swing. */
    const tap = (e: PointerEvent) => { const r = gloves.getBoundingClientRect(); speed += e.clientX < r.left + r.width / 2 ? -1.1 : 1.1; };
    gloves.addEventListener("pointerdown", tap, { signal }); gloves.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") speed += clamp(e.movementX / 14, -0.9, 0.9); }, { signal });

    return () => { off.abort(); ro.disconnect(); io.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  const picture = (part: string, first = false) => (
    <picture>
      <source media={TALL} srcSet={`/room/tall-${part}.webp`} width={plan.tall.aspect * 1240} height={1240} />
      <img src={`/room/wide-${part}.webp`} width={3000} height={1200} alt="" draggable={false} decoding="async" fetchPriority={first ? "high" : undefined} />
    </picture>
  );
  return (
    <div ref={roomRef} className="room">
      <p className="visually-hidden">Noah’s desk at night, drawn in 3D: AI agents working in cmux, code being written, a trading chart and an order book, all simulated, and a chart of his {COMMITS} public commits. Outside the window is Toronto across the lake at dusk, with the CN Tower and imagined offices of Google, Microsoft, Meta, Amazon, Apple, NVIDIA and Netflix. A pair of laced boxing gloves hangs in the window with its handwraps.</p>
      <div className="scene">
        <div className="layer" data-depth="120" aria-hidden="true">
          {picture("outside")}
          {SIGNS.map((n) => {
            const [x, y, wide] = plan.wide.signs[n], up = (plan.tall.signs as Partial<Record<string, number[]>>)[n];
            const style = { "--x": x, "--y": y, "--w": wide, ...(up && { "--tx": up[0], "--ty": up[1], "--tw": up[2] }) } as React.CSSProperties;
            // eslint-disable-next-line @next/next/no-img-element
            return <img key={n} className={up ? "sign" : "sign sign-wide"} style={style} src={`/room/logos/${n}.svg`} alt="" draggable={false} />;
          })}
        </div>
        <div className="layer" data-depth={plan.wide.wall} aria-hidden="true">
          {picture("wall")}
        </div>
        <div className="layer layer-gloves" data-depth="3.3" data-tall="2.1" aria-hidden="true">
          <div className="gloves" data-gloves>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <div data-sway><img src="/room/gloves.webp" width={720} height={800} alt="" draggable={false} /></div>
          </div>
        </div>
        <div className="layer" data-desk data-depth={plan.wide.far}>
          {picture("desk", true)}
          {NAMES.map((n) => <canvas key={n} data-screen={n} className="live-screen" style={{ width: SCREENS[n].w, height: SCREENS[n].h }} aria-hidden="true" />)}
          {NAMES.map((n) => <button key={n} type="button" data-screen={n} className="lean" aria-label={`Lean in to ${SCREENS[n].label}`} />)}
        </div>
      </div>
      <button ref={backRef} type="button" className="btn btn-primary step-back">Back</button>
      <button ref={skipRef} type="button" className="skip-intro">Skip intro</button>
    </div>
  );
}
