"use client";

import { useEffect } from "react";
import Lenis from "lenis";

/**
 * Page-wide motion, wired by data attributes so the markup stays server-rendered:
 *  .reveal            gains .in once it scrolls into view
 *  [data-progress]    gets --p (0 to 1) as it travels through the viewport
 *  [data-count]       counts from data-from to data-to when first seen
 *  [data-hscroll]     a tall section whose sticky track slides sideways with scroll
 *  [data-magnetic]    leans toward the pointer
 *  [data-spotlight]   gets --mx / --my for a pointer-following light
 *  [data-clock]       shows the time in Toronto
 *  [data-copy]        copies its value to the clipboard
 */
export default function Effects() {
  useEffect(() => {
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;
    const cleanups: (() => void)[] = [];

    /* Smooth scrolling */
    let lenis: Lenis | null = null;
    if (!reduced) {
      lenis = new Lenis({ autoRaf: true, anchors: { offset: 0 }, lerp: 0.11 });
      cleanups.push(() => lenis?.destroy());
    }

    /* Reveal on first sight */
    const reveals = document.querySelectorAll(".reveal");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      },
      { threshold: 0.15, rootMargin: "0px 0px -6% 0px" }
    );
    reveals.forEach((el) => io.observe(el));
    cleanups.push(() => io.disconnect());

    /* Counters */
    const fmt = (v: number, d: number) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
    const counters = document.querySelectorAll<HTMLElement>("[data-count]");
    const cio = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          cio.unobserve(e.target);
          const el = e.target as HTMLElement;
          const from = Number(el.dataset.from ?? 0), to = Number(el.dataset.to ?? 0), d = Number(el.dataset.decimals ?? 0);
          const pre = el.dataset.prefix ?? "", suf = el.dataset.suffix ?? "";
          const t0 = performance.now(), dur = 1600;
          const tick = (now: number) => {
            const k = Math.min(1, (now - t0) / dur);
            const eased = 1 - Math.pow(1 - k, 4);
            el.textContent = pre + fmt(from + (to - from) * eased, d) + suf;
            if (k < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }
      },
      { threshold: 0.6 }
    );
    if (!reduced) counters.forEach((el) => cio.observe(el));
    cleanups.push(() => cio.disconnect());

    /* Scroll-linked: progress, horizontal track, nav state */
    const progressEls = Array.from(document.querySelectorAll<HTMLElement>("[data-progress]"));
    const hscrolls = Array.from(document.querySelectorAll<HTMLElement>("[data-hscroll]"));
    const nav = document.querySelector<HTMLElement>(".nav");
    const wide = window.matchMedia("(min-width: 60rem)");
    let lastY = window.scrollY;

    const layoutH = () => {
      root.classList.toggle("hs-on", wide.matches && !reduced);
      for (const sec of hscrolls) {
        const track = sec.querySelector<HTMLElement>("[data-track]");
        if (!track) continue;
        if (!wide.matches || reduced) { sec.style.height = ""; track.style.transform = ""; sec.dataset.dist = "0"; continue; }
        const dist = Math.max(0, track.scrollWidth - window.innerWidth);
        sec.dataset.dist = String(dist);
        sec.style.height = `${window.innerHeight + dist}px`;
      }
    };

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const vh = window.innerHeight;
        for (const el of progressEls) {
          const r = el.getBoundingClientRect();
          const start = Number(el.dataset.start ?? 0.85), end = Number(el.dataset.end ?? 0.35);
          // 0 when the top reaches start*vh, 1 when the bottom reaches end*vh
          const total = r.height + vh * (start - end);
          const p = Math.min(1, Math.max(0, (vh * start - r.top) / total));
          el.style.setProperty("--p", p.toFixed(4));
        }
        for (const sec of hscrolls) {
          const dist = Number(sec.dataset.dist ?? 0);
          const track = sec.querySelector<HTMLElement>("[data-track]");
          if (!track || !dist) continue;
          const r = sec.getBoundingClientRect();
          const p = Math.min(1, Math.max(0, -r.top / (r.height - vh)));
          track.style.transform = `translate3d(${(-p * dist).toFixed(1)}px,0,0)`;
          sec.style.setProperty("--p", p.toFixed(4));
        }
        if (nav) {
          const y = window.scrollY;
          nav.classList.toggle("scrolled", y > 40);
          nav.classList.toggle("hidden", y > lastY && y > 400);
          lastY = y;
        }
      });
    };

    if (!reduced) {
      progressEls.forEach((el) => el.style.setProperty("--p", "0"));
    }
    layoutH();
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    const onResize = () => { layoutH(); onScroll(); };
    window.addEventListener("resize", onResize);
    wide.addEventListener("change", onResize);
    document.fonts?.ready.then(onResize);
    cleanups.push(() => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      wide.removeEventListener("change", onResize);
    });

    /* Magnetic buttons */
    if (fine && !reduced) {
      document.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((el) => {
        const strength = Number(el.dataset.magnetic || 0.35);
        const move = (e: PointerEvent) => {
          const r = el.getBoundingClientRect();
          const x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
          el.style.transform = `translate(${x * strength}px, ${y * strength}px)`;
        };
        const leave = () => { el.style.transform = ""; };
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerleave", leave);
        cleanups.push(() => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); });
      });
    }

    /* Spotlight */
    if (fine) {
      document.querySelectorAll<HTMLElement>("[data-spotlight]").forEach((el) => {
        const move = (e: PointerEvent) => {
          const r = el.getBoundingClientRect();
          el.style.setProperty("--mx", `${e.clientX - r.left}px`);
          el.style.setProperty("--my", `${e.clientY - r.top}px`);
        };
        el.addEventListener("pointermove", move);
        cleanups.push(() => el.removeEventListener("pointermove", move));
      });
    }

    /* Toronto clock */
    const clocks = document.querySelectorAll<HTMLElement>("[data-clock]");
    const tf = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "numeric", minute: "2-digit" });
    const setClock = () => clocks.forEach((c) => { c.textContent = tf.format(new Date()); });
    setClock();
    const clockId = window.setInterval(setClock, 15000);
    cleanups.push(() => window.clearInterval(clockId));

    /* Copy to clipboard */
    document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((btn) => {
      const label = btn.querySelector<HTMLElement>("[data-copy-label]");
      const original = label?.textContent ?? "";
      let t = 0;
      const click = async () => {
        try {
          await navigator.clipboard.writeText(btn.dataset.copy ?? "");
          if (label) label.textContent = "Copied";
        } catch {
          if (label) label.textContent = "Copy failed";
        }
        window.clearTimeout(t);
        t = window.setTimeout(() => { if (label) label.textContent = original; }, 1800);
      };
      btn.addEventListener("click", click);
      cleanups.push(() => btn.removeEventListener("click", click));
    });

    root.classList.add("fx-ready");
    return () => cleanups.forEach((f) => f());
  }, []);

  return null;
}
