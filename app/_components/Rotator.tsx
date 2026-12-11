"use client";

import { useEffect, useState } from "react";

/** Cycles through words with a vertical slide. The full list is available to screen readers. */
export default function Rotator({ words, interval = 2400 }: { words: string[]; interval?: number }) {
  const [n, setN] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setN((v) => (v + 1) % words.length), interval);
    return () => window.clearInterval(id);
  }, [words.length, interval]);

  return (
    <span className="rotator">
      <span className="visually-hidden">{words.join(", ")}</span>
      <span className="rotator-track" aria-hidden="true">
        {words.map((w, i) => (
          <span key={w} className={`rotator-word${i === n ? " on" : ""}${i === (n - 1 + words.length) % words.length ? " off" : ""}`}>
            {w}
          </span>
        ))}
        {/* Sizer keeps the line width of the longest word. */}
        <span className="rotator-sizer">{words.reduce((a, b) => (b.length > a.length ? b : a))}</span>
      </span>
    </span>
  );
}
