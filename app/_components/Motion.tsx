"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * Scroll behaviour for the server-rendered page, wired by data attributes:
 *  [data-words]   words fill in as the paragraph is read
 *  [data-in]      gets .in once, when it arrives on screen; CSS does the rest
 *  [data-case]    the product screens advance with the scroll
 *  [data-replay]  plays its entrance again when pressed
 *  [data-clock]   the time in Toronto
 *  [data-copy]    copies its value
 */
export default function Motion() {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const off = new AbortController();
    const signal = off.signal;

    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }),
      { rootMargin: "0px 0px -18% 0px" }
    );
    document.querySelectorAll("[data-in]").forEach((el) => io.observe(el));

    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      document.querySelectorAll<HTMLElement>("[data-words]").forEach((el) => {
        gsap.fromTo(el.querySelectorAll("span"), { opacity: 0.3 }, {
          opacity: 1, stagger: 0.1, ease: "none",
          scrollTrigger: { trigger: el, start: "top 78%", end: "bottom 52%", scrub: 0.4 },
        });
      });

      document.querySelectorAll<HTMLElement>("[data-case]").forEach((el) => {
        const shots = gsap.utils.toArray<HTMLElement>(".shot", el);
        gsap.fromTo(el.querySelector(".screen"), { yPercent: 14, rotate: el.dataset.case === "right" ? 2.5 : -2.5 }, {
          yPercent: 0, rotate: 0, ease: "none",
          scrollTrigger: { trigger: el, start: "top 90%", end: "top top", scrub: 0.5 },
        });
        const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top 25%", end: "bottom bottom", scrub: 0.5 } });
        tl.to(el.querySelector(".view"), { scale: Number(el.dataset.zoom), duration: 1, ease: "power1.inOut" }, 0.2);
        shots.slice(1).forEach((shot, n) =>
          tl.fromTo(shot, { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.7, ease: "power2.inOut" }, 1.2 + n)
        );
        tl.to({}, { duration: 0.4 });
      });
    });

    document.querySelectorAll<HTMLElement>("[data-replay]").forEach((el) =>
      el.addEventListener("click", () => { el.classList.remove("in"); void el.offsetWidth; el.classList.add("in"); }, { signal })
    );

    /* The bar takes the tone of the section beneath it. */
    const bar = document.querySelector<HTMLElement>(".bar");
    const tones = gsap.utils.toArray<HTMLElement>("[data-tone]").map((el) =>
      ScrollTrigger.create({ trigger: el, start: "top 36px", end: "bottom 36px", onToggle: (t) => { if (t.isActive && bar) bar.dataset.on = el.dataset.tone; } })
    );

    const clocks = document.querySelectorAll<HTMLElement>("[data-clock]");
    const tf = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "numeric", minute: "2-digit" });
    const tick = () => clocks.forEach((c) => { c.textContent = tf.format(new Date()); });
    tick();
    const clock = window.setInterval(tick, 15000);

    document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((btn) => {
      const label = btn.textContent;
      let t = 0;
      btn.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(btn.dataset.copy ?? ""); btn.textContent = "Copied"; }
        catch { btn.textContent = "Copy failed"; }
        window.clearTimeout(t);
        t = window.setTimeout(() => { btn.textContent = label; }, 1800);
      }, { signal });
    });

    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => { off.abort(); io.disconnect(); mm.revert(); tones.forEach((t) => t.kill()); window.clearInterval(clock); };
  }, []);

  return null;
}
