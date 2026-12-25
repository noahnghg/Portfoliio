"use client";

import { useEffect, useRef } from "react";
import type * as THREE from "three";
import { createBackdrop } from "./backdrop";
import type { Figure } from "./figure";
import { mixPose, poses, type Pose } from "./poses";
import { encore, opening, poseAt, ramp, turnAt, type Cue, type Script } from "./script";

/**
 * The hero. Three layers: the ring (2D canvas), the name (real text), the figure (WebGL canvas).
 * three.js and the model load after the page, so the text never waits for them. If they are slow or
 * WebGL is missing, the page simply opens without the performance.
 */

type Four = [number, number, number, number];
/** A letter's centre, and its spring: x, y, how far it is knocked back, and its angle. */
type Letter = { el: HTMLElement; cx: number; cy: number; p: Four; v: Four };
/** How much of the scene is in view, top to bottom, what height is in the middle, and how wide the lens is. */
type Shot = { units: number; middle: number; lens: number };
type Three = { figure: Figure; draw(pose: Pose, shot: Shot): void; resize(): void; lighten(): void; free(): void };

const STIFF: Four = [210, 210, 190, 170];
const DAMP: Four = [13, 13, 12, 11];
const PATIENCE = 2600;
const LENS = 26;

async function openStage(canvas: HTMLCanvasElement): Promise<Three> {
  const probe = document.createElement("canvas").getContext("webgl2");
  if (!probe) throw new Error("No WebGL");
  probe.getExtension("WEBGL_lose_context")?.loseContext();
  const [T, { RoomEnvironment }, { loadFigure }] = await Promise.all([import("three"), import("three/addons/environments/RoomEnvironment.js"), import("./figure")]);
  const figure = await loadFigure(new Path2D("M14 34 L14 20 Q14 15 19 15 L29 15 Q34 15 34 20 L34 34"));
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, 1, 0.1, 40);
  const rooms = new T.PMREMGenerator(renderer);
  scene.environment = rooms.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  rooms.dispose();
  const key = new T.DirectionalLight("#fff0e0", 2.7);
  key.position.set(1.3, 3.2, 2.7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.015;
  Object.assign(key.shadow.camera, { left: -1.3, right: 1.3, bottom: -1.2, top: 1.9, near: 1, far: 8 });
  scene.add(key);
  /* Two rims from the hall lights keep dark hair and a dark hoodie off a dark hall. */
  for (const side of [-1, 1]) {
    const rim = new T.DirectionalLight("#8fd2ff", 3);
    rim.position.set(2.2 * side, 1.9, -2);
    scene.add(rim);
  }
  const floor = new T.Mesh(new T.PlaneGeometry(6, 6), new T.ShadowMaterial({ color: "#06112e", opacity: 0.32 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor, figure.root);

  let sharpness = 2;
  const place = (figure: Figure, pose: Pose, shot: Shot) => {
    figure.apply(pose);
    /* The camera stands a little above him and looks down, so the mat reads as a floor. */
    const away = shot.units / 2 / Math.tan((shot.lens / 2) * (Math.PI / 180)), tilt = 0.1;
    camera.position.set(0, shot.middle + Math.sin(tilt) * away, Math.cos(tilt) * away);
    camera.lookAt(0, shot.middle, 0);
    if (camera.fov !== shot.lens) { camera.fov = shot.lens; camera.updateProjectionMatrix(); }
    renderer.render(scene, camera);
  };
  const resize = () => {
    renderer.setPixelRatio(Math.min(sharpness, window.devicePixelRatio || 1));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight || 1;
    camera.updateProjectionMatrix();
  };
  return {
    figure,
    draw: (pose, shot) => place(figure, pose, shot),
    resize,
    /** For a device that cannot keep up: fewer pixels, no shadows. */
    lighten() { sharpness = 1; key.castShadow = false; resize(); },
    free() {
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        for (const m of [mesh.material].flat()) m?.dispose();
      });
      renderer.dispose();
    },
  };
}

export default function Stage() {
  const ringRef = useRef<HTMLCanvasElement>(null);
  const figureRef = useRef<HTMLCanvasElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const canvas = ringRef.current, figureCanvas = figureRef.current, hero = canvas?.parentElement;
    const back = canvas && createBackdrop(canvas);
    if (!canvas || !figureCanvas || !hero || !back) return;
    const root = document.documentElement;
    const again = hero.querySelector<HTMLButtonElement>("[data-encore]");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pointer = { x: 0, y: 0, px: 0, py: 0 };
    const typing = { on: 1, level: 1 };
    let stage: Three | null = null, gone = false;
    let w = 0, h = 0, shot: Shot = { units: 2.7, middle: 1, lens: LENS };
    let letters: Letter[] = [];
    /** The performance that is running, how far in it is, and whether it is the opening. */
    let act: { script: Script; t: number; first: boolean; done: Set<number> } | null = null;
    let waiting = !reduced && root.classList.contains("intro") && window.scrollY < 40;
    let opened = 0, arrive = 0, kick = 0, blinkAt = 2400;

    const measure = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      const box = hero.getBoundingClientRect(), at = (q: string) => hero.querySelector(q)?.getBoundingClientRect();
      const name = at(".hero-name"), note = at(".hero-note");
      const bottom = name ? name.bottom - box.top : h / 2;
      back.measure(bottom);
      /* Seated he is 1.2 tall. He fits between the name and the foot of the screen, or the text on an upright one. */
      const upright = w < h * 0.9;
      const top = bottom - h * (upright ? 0.01 : 0.12), foot = upright && note ? note.top - box.top - 10 : h * 0.93;
      const units = (1.29 * h) / Math.max(120, foot - top);
      shot = { units, middle: (foot / h - 0.5) * units - 0.075, lens: LENS };
      letters = [...hero.querySelectorAll<HTMLElement>(".fighter > span")].map((el) => {
        el.style.transform = "";
        const r = el.getBoundingClientRect();
        return { el, cx: r.left - box.left + r.width / 2, cy: r.top - box.top + r.height / 2, p: [0, 0, 0, 0], v: [0, 0, 0, 0] };
      });
      stage?.resize();
    };

    /* ───── A punch lands on the name ───── */
    const hit = (x: number, y: number, force: number) => {
      const reach = Math.max(150, w * 0.17) * Math.sqrt(force);
      for (const l of letters) {
        const dx = l.cx - x, dy = l.cy - y, d = Math.hypot(dx, dy), k = Math.exp(-((d / reach) ** 2)) * force;
        l.v[0] += (dx / (d + 60)) * k * 1500;
        l.v[1] += (dy / (d + 60)) * k * 900 - k * 160;
        l.v[2] += k * 7.5;
        l.v[3] += (dx / (d + 60)) * k * 420 + (dy > 0 ? -90 : 90) * k;
      }
      back.hit(x, y, force, performance.now());
      kick = force;
    };
    const spring = (dt: number) => {
      for (const l of letters) {
        for (let n = 0; n < 4; n++) { l.v[n] += (-STIFF[n] * l.p[n] - DAMP[n] * l.v[n]) * dt; l.p[n] += l.v[n] * dt; }
        const still = l.v.every((v) => Math.abs(v) < 0.05) && l.p.every((p) => Math.abs(p) < 0.02);
        l.el.style.transform = still ? "" : `translate(${l.p[0].toFixed(1)}px, ${l.p[1].toFixed(1)}px) rotate(${l.p[3].toFixed(2)}deg) scale(${Math.max(0.3, 1 - l.p[2]).toFixed(3)})`;
      }
    };
    const middleOf = (line: number, along: number) => {
      const r = hero.querySelectorAll(".fighter")[line].getBoundingClientRect(), box = hero.getBoundingClientRect();
      return [r.left - box.left + r.width * along, r.top - box.top + r.height / 2] as const;
    };
    const cue = (name: Cue) => {
      if (name === "boxer" || name === "coder") stage?.figure.wear(name);
      if (name === "jab") { hero.classList.add("one"); hit(...middleOf(0, 0.66), 1.3); }
      if (name === "cross") { hero.classList.add("two"); hit(...middleOf(1, 0.32), 1.3); }
      if (name === "hook") hit(w * 0.4, h * 0.42, 1);
      if (name === "enter" && act?.first) { opened = 0.001; root.classList.replace("intro", "ready"); }
    };

    /* ───── Every frame ───── */
    const seated: Pose = poses.sit;
    /** The pose for this moment, with breathing, typing and a look towards the pointer laid over it. */
    const present = (now: number): Pose => {
      const t = act?.t ?? 0, beat = now / 1000;
      const base = act ? poseAt(act.script.keys, t) : seated;
      const calm = act ? ramp(act.script.laptop.open, act.script.laptop.open + 0.5, t) + (act.first ? 0 : 1 - ramp(0, 0.2, t)) : 1;
      const boxing = act ? 1 - ramp(act.script.close[1] + 1, act.script.close[1] + 1.4, t) : 0;
      const p = mixPose(base, base, 0);
      const add = (key: keyof Pose, by: readonly number[]) => { p[key] = p[key].map((n, i) => n + (by[i] ?? 0)); };
      if (boxing && t > act!.script.close[0] - 0.4) {
        const hop = Math.abs(Math.sin(beat * 7.4)) * 0.018 * boxing;
        add("hip", [Math.sin(beat * 3.7) * 0.012 * boxing, hop, 0]);
        add("wristL", [0, hop, 0]); add("wristR", [0, hop, 0]);
      }
      if (calm > 0) {
        const press = (phase: number) => Math.max(0, Math.sin(beat * 11 + phase)) * 0.011 * typing.level * calm;
        add("wristL", [Math.sin(beat * 1.9) * 0.008 * calm, press(0), Math.sin(beat * 2.3) * 0.006 * calm]);
        add("wristR", [Math.sin(beat * 1.6 + 1) * 0.008 * calm, press(2.4), Math.sin(beat * 2.7) * 0.006 * calm]);
        add("chest", [Math.sin(beat * 1.5) * 0.9 * calm, pointer.px * 5 * calm, 0]);
        /* He looks at the screen while he types, and up at the pointer when it moves. */
        const look = 1 - typing.level;
        add("head", [(8 * (1 - look) + pointer.py * 14 * look + Math.sin(beat * 1.5 + 0.6) * 0.6) * calm, pointer.px * 34 * look * calm, pointer.px * -4 * look * calm]);
      }
      return p;
    };
    const setLaptop = (figure: Figure) => {
      const { group, lid, screen, glow } = figure.laptop;
      let sat = 1, open = 1;
      if (act) {
        const { land, open: from } = act.script.laptop, t = act.t, start = act.script.close[1];
        const late = t > start;
        sat = late ? ramp(land - 0.24, land + 0.2, t) : 1;
        open = late ? ramp(from, from + 0.38, t) : 1 - ramp(0, 0.2, t);
      }
      group.position.set(-0.02 * (1 - sat), 0.985 + (0.213 - 0.985) * sat, 0.3 - 0.015 * sat);
      group.rotation.set(-0.03 * sat, 0.12 * (1 - sat), 0);
      lid.rotation.x = -1.565 + (0.3 + 1.565) * open;
      const on = act?.first ? ramp(act.script.end - 0.85, act.script.end - 0.6, act.t) : open;
      screen.color.set("#6ccdff").multiplyScalar(0.12 + 0.88 * on);
      glow.intensity = 0.34 * open * (0.35 + 0.65 * on);
    };

    let raf = 0, last = 0, visible = true, tick = 0;
    /** Average time between frames, how many have been counted, and whether the figure is already drawn lightly. */
    const pace = { mean: 0.016, seen: 0, light: false };
    const frame = (now: number) => {
      raf = 0;
      const gap = (now - last) / 1000, dt = Math.min(0.04, Math.max(0.001, gap));
      last = now;
      if (stage && gap < 1) {
        pace.mean += (gap - pace.mean) * 0.08; pace.seen++;
        if (pace.seen > 25 && pace.mean > 0.038 && !pace.light) { pace.light = true; pace.seen = 0; stage.lighten(); }
        else if (pace.seen > 25 && pace.mean > 0.07) finish();
      }
      pointer.px += (pointer.x - pointer.px) * Math.min(1, dt * 6);
      pointer.py += (pointer.y - pointer.py) * Math.min(1, dt * 6);
      typing.level += (typing.on - typing.level) * Math.min(1, dt * 5);
      kick *= Math.exp(-dt * 9);
      if (act) {
        act.t += dt;
        act.script.cues.forEach(([at, name], n) => { if (act && act.t >= at && !act.done.has(n)) { act.done.add(n); cue(name); } });
      }
      if (waiting || act?.first) back.state.lights = Math.min(1, back.state.lights + dt * 2.6);
      if (opened > 0 && opened < 1) { opened = Math.min(1, opened + dt / 0.8); back.state.open = 1 - (1 - opened) ** 3; }
      spring(dt);
      const busy = !!act || !back.still() || opened < 1 || (Math.abs(pointer.x - pointer.px) > 0.01);
      /* When he only sits and types, half the frames are enough. */
      if (busy || tick++ % 2 === 0) {
        back.draw(now);
        if (stage) {
          if (now > blinkAt) { stage.figure.blink(true); if (now > blinkAt + 130) { stage.figure.blink(false); blinkAt = now + 1800 + Math.random() * 3200; } }
          setLaptop(stage.figure);
          stage.figure.root.rotation.y = act ? -turnAt(act.script.spins, act.t) * Math.PI * 2 : 0;
          let view = shot;
          if (act?.first) {
            /* Close on the boxer, back for the change, then to where he sits. */
            const { close, laptop } = act.script, out = ramp(close[1] + 1.1, close[1] + 1.9, act.t), down = ramp(laptop.land - 0.1, laptop.open + 0.5, act.t);
            const near = w < h * 0.9 ? 2.1 : 1.42;
            const mid = { units: near + (2.25 - near) * out, middle: 1.16 - 0.16 * out };
            view = { units: mid.units + (shot.units - mid.units) * down, middle: mid.middle + (shot.middle - mid.middle) * down, lens: 50 - (50 - LENS) * out };
          }
          stage.draw(present(now), { ...view, units: view.units * (1 - kick * 0.05) });
          if (arrive < 1) { arrive = Math.min(1, arrive + dt * 4); figureCanvas.style.opacity = String(arrive); }
        }
      }
      if (act && act.t >= act.script.end) { act = null; settle(); }
      wake();
    };
    const wake = () => { if (!raf && !reduced && visible && !document.hidden) raf = requestAnimationFrame(frame); };
    const still = () => {
      back.draw(0);
      if (stage) { setLaptop(stage.figure); stage.draw(seated, shot); figureCanvas.style.opacity = "1"; }
    };

    const settle = () => {
      waiting = false; act = null; opened = 1;
      Object.assign(back.state, { lights: 1, open: 1 });
      stage?.figure.wear("coder");
      root.classList.replace("intro", "ready");
      if (again && stage && !reduced) again.disabled = false;
      if (reduced) still(); else wake();
    };
    const finish = () => { if (waiting || act?.first) settle(); };

    measure();
    const ro = new ResizeObserver(() => { measure(); if (reduced) still(); });
    ro.observe(canvas);
    document.fonts?.ready.then(() => { if (!gone) { measure(); if (reduced) still(); } });
    const off = new AbortController();
    const { signal } = off;

    let patience = 0;
    if (waiting) {
      Object.assign(back.state, { lights: 0, open: 0 });
      patience = window.setTimeout(finish, PATIENCE);
      const once = { signal, passive: true };
      for (const event of ["wheel", "touchmove", "keydown"]) window.addEventListener(event, finish, once);
      skipRef.current?.addEventListener("click", finish, once);
    } else settle();
    wake();

    openStage(figureCanvas).then((ready) => {
      if (gone) return ready.free();
      stage = ready;
      window.clearTimeout(patience);
      stage.resize();
      figureCanvas.style.opacity = "0";
      if (waiting) { waiting = false; act = { script: opening, t: 0, first: true, done: new Set() }; stage.figure.wear("boxer"); }
      else settle();
    }, () => finish());

    if (!reduced) {
      let rest = 0;
      hero.addEventListener("pointermove", (e) => {
        const box = hero.getBoundingClientRect();
        pointer.x = ((e.clientX - box.left) / w) * 2 - 1; pointer.y = ((e.clientY - box.top) / h) * 2 - 1.1;
        typing.on = 0;
        window.clearTimeout(rest);
        rest = window.setTimeout(() => { typing.on = 1; }, 2200);
      }, { signal });
      again?.addEventListener("click", () => {
        if (stage && !act) act = { script: encore, t: 0, first: false, done: new Set() };
      }, { signal });
    }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); });
    io.observe(canvas);
    document.addEventListener("visibilitychange", wake, { signal });

    return () => {
      gone = true;
      off.abort(); ro.disconnect(); io.disconnect();
      window.clearTimeout(patience);
      cancelAnimationFrame(raf);
      stage?.free();
    };
  }, []);

  return (
    <>
      <canvas ref={ringRef} className="ring" aria-hidden="true" />
      <canvas ref={figureRef} className="figure" role="img" aria-label="A 3D cartoon of Noah in a hoodie and glasses, sitting in a boxing ring and typing on a laptop" />
      <button ref={skipRef} type="button" className="skip-intro">Skip intro</button>
    </>
  );
}
