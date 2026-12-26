"use client";

import { useState } from "react";
import { figures } from "../../data";

/** A ticker tape of results. It runs in a loop, so the second copy is hidden from assistive tech. */
export default function Tape() {
  const [paused, pause] = useState(false);
  const run = (copy: number) => (
    <ul aria-hidden={copy > 0 || undefined}>
      {figures.map((f) => (
        <li key={f.what}><span>{f.where}</span><strong>{f.down && <svg viewBox="0 0 10 8" aria-label="down"><path d="M0 0H10L5 8Z" /></svg>}{f.value}</strong><span>{f.what}</span></li>
      ))}
    </ul>
  );
  return (
    <div className="tape" data-paused={paused || undefined}>
      <div className="tape-run">{run(0)}{run(1)}</div>
      <button type="button" className="tape-stop" aria-pressed={paused} aria-label="Pause the results" onClick={() => pause(!paused)}>
        <svg viewBox="0 0 16 16" aria-hidden="true">{paused ? <path d="M4 2L14 8L4 14Z" /> : <path d="M4 2H7V14H4ZM10 2H13V14H10Z" />}</svg>
      </button>
    </div>
  );
}
