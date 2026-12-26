/**
 * The name, set in reels like the figures of a counter. The first line counts commits and the second
 * shows the year and month. When the count is done, every reel runs on for a few figures and stops at its letter.
 */
type Reel = { el: HTMLElement; letter: HTMLElement; near: HTMLElement; next: HTMLElement; digit: number };
/** One turn of a reel, in ems: far enough apart that a tail never shows in the row above. */
const ROW = 1.3;
const smooth = (t: number) => t * t * (3 - 2 * t);

export function createReels(lines: HTMLElement[]) {
  const reels = lines.map((line) => [...line.children].map((child) => {
    const el = child as HTMLElement, letter = el.firstElementChild as HTMLElement;
    const figure = () => { const s = document.createElement("span"); s.className = "figure"; el.append(s); return s; };
    return { el, letter, near: figure(), next: figure(), digit: 0 } satisfies Reel;
  }));
  const place = (s: HTMLElement, row: number, text?: string) => {
    if (text !== undefined && s.textContent !== text) s.textContent = text;
    const off = Math.abs(row) >= 1;
    s.style.visibility = off ? "hidden" : "visible";
    if (!off) s.style.translate = `0 ${(row * ROW).toFixed(3)}em`;
  };

  return {
    /** Shows a number on a line, turning towards the next one. */
    count(line: number, value: number, after: number, turn: number) {
      const size = reels[line].length, a = String(value).padStart(size, "0"), b = String(after).padStart(size, "0"), lead = size - String(value).length;
      reels[line].forEach((r, n) => {
        const t = a[n] === b[n] ? 0 : smooth(turn);
        r.digit = Number(a[n]);
        r.near.style.opacity = r.next.style.opacity = n < lead ? "0.22" : "1";
        place(r.near, -t, a[n]); place(r.next, 1 - t, b[n]);
        r.letter.style.visibility = "hidden";
      });
    },
    /** Runs a line from its figures to its letters. `at(n)` is how far reel n has come, 0 to 1. */
    spell(line: number, at: (n: number) => number) {
      reels[line].forEach((r, n) => {
        const rows = 7 + n, p = at(n) * rows, row = Math.floor(p), part = p - row;
        const show = (s: HTMLElement, k: number, y: number) => {
          if (k >= rows) { s.style.visibility = "hidden"; place(r.letter, y); }
          else { s.style.opacity = "1"; place(s, y, String((r.digit + k) % 10)); }
        };
        if (row >= rows) { r.near.style.visibility = r.next.style.visibility = "hidden"; r.letter.style.visibility = r.letter.style.translate = ""; return; }
        r.letter.style.visibility = "hidden";
        show(r.near, row, -part); show(r.next, row + 1, 1 - part);
      });
    },
  };
}
