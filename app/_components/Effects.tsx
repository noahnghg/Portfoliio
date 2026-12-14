"use client";

import { useEffect } from "react";

/**
 * Small page behaviours, wired by data attributes so the markup stays server-rendered:
 *  [data-loop]   its looping animations only run while it is on screen
 *  [data-clock]  shows the time in Toronto
 *  [data-copy]   copies its value to the clipboard
 */
export default function Effects() {
  useEffect(() => {
    const cleanups: (() => void)[] = [];

    /* Pause looping illustrations while offscreen */
    const loops = document.querySelectorAll<HTMLElement>("[data-loop]");
    const lio = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement;
        el.classList.toggle("playing", e.isIntersecting);
        el.querySelectorAll("svg").forEach((s) => (e.isIntersecting ? s.unpauseAnimations() : s.pauseAnimations()));
      }
    });
    loops.forEach((el) => lio.observe(el));
    cleanups.push(() => lio.disconnect());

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
          btn.classList.add("done");
        } catch {
          if (label) label.textContent = "Copy failed";
        }
        window.clearTimeout(t);
        t = window.setTimeout(() => { if (label) label.textContent = original; btn.classList.remove("done"); }, 1800);
      };
      btn.addEventListener("click", click);
      cleanups.push(() => btn.removeEventListener("click", click));
    });

    return () => cleanups.forEach((f) => f());
  }, []);

  return null;
}
