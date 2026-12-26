import activity from "../../activity.json";

/**
 * What runs on the screens. Each painter draws one screen for a moment in time, so the same second always looks
 * the same and nothing has to be remembered between frames. The agents, prices and orders are a simulation.
 * The code is from this site, and the commits are the real ones from GitHub.
 */
export type Paint = (c: CanvasRenderingContext2D, t: number) => void;
export type Screen = { name: ScreenName; label: string; w: number; h: number; paint: Paint };
export type ScreenName = "agents" | "code" | "trade" | "book" | "commits";

const C = { ground: "#071130", panel: "#0b1840", raised: "#122355", rule: "#22356c", text: "#dbe7fb", soft: "#8fa6d3", faint: "#5a70a6", sky: "#7fd0ff", blue: "#3d8bff", up: "#4fd3a6", down: "#ff7466", amber: "#f3bd62", violet: "#c3a4ff" };
const mono = "ui-monospace, Menlo, Consolas, monospace";
let page = "serif";
/** The page's own typeface, for the one screen that belongs to the page. The software on the others keeps a mono. */
export const usePageFont = (family: string) => { page = family; };
const code = (px: number, weight = 400) => `${weight} ${px}px ${mono}`;
const type = (px: number, weight = 500) => `${weight} ${(px * 0.93).toFixed(1)}px ${mono}`;
const own = (px: number, weight = 450) => `${weight} ${px}px ${page}`;

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const mod = (n: number, m: number) => ((n % m) + m) % m;
/** A fixed random number for every whole number. */
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** The same, joined up smoothly. */
const noise = (x: number) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u; };

function rect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, r = 0) {
  c.fillStyle = fill;
  if (!r) return c.fillRect(x, y, w, h);
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
}
function say(c: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, font: string, align: CanvasTextAlign = "left") {
  c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(text, x, y); c.textAlign = "left";
}

/* ───────────── cmux: a sidebar of workspaces and four agents side by side ───────────── */
/** Kind of line, its text, and how long the agent works before the next one. */
type Line = [kind: "ask" | "say" | "run" | "out" | "ok" | "no" | "add" | "cut" | "wait" | "gap", text: string, pause?: number];
type Agent = { name: string; color: string; x: number; y: number; w: number; h: number; from: number; lines: Line[] };

const LEAD: Line[] = [
  ["ask", "ship the next build with a team of three", 0.5], ["gap", ""],
  ["say", "Splitting this into three jobs, one agent each.", 0.5],
  ["run", "Team(server, tests, reviewer)", 0.5],
  ["out", "@server    keep both players in sync", 0.15], ["out", "@tests     replay a race from its log", 0.15], ["out", "@reviewer  read every diff", 0.9], ["gap", ""],
  ["say", "@server is done. Checking its diff.", 0.6],
  ["run", "Bash(git diff --stat)", 0.6], ["out", "server/room.ts     | 41 ++++++----", 0.1], ["out", "server/raceLog.ts  | 18 ++++", 1.1], ["gap", ""],
  ["say", "@tests found a race on reconnect. Sending it back.", 0.8],
  ["run", "Message(@server, \"hold the seat for 20 s\")", 1.6], ["out", "delivered", 0.9], ["gap", ""],
  ["say", "All green. Building.", 0.5], ["run", "Bash(npm run build)", 1.5], ["ok", "built in 2.1 s", 0.6], ["gap", ""],
  ["say", "Ready to merge. Want me to?", 0.4], ["wait", "Waiting for Noah", 4.5],
];
const SERVER: Line[] = [
  ["ask", "keep both players in sync", 0.4], ["run", "Read(server/room.ts)", 0.7], ["out", "214 lines", 0.5],
  ["say", "Two writes can land out of order.", 0.6], ["run", "Edit(server/room.ts)", 0.4],
  ["cut", "  this.state = next", 0.2], ["add", "  if (next.seq <= this.seq) return", 0.2], ["add", "  this.apply(next)", 0.8],
  ["run", "Bash(npm run check)", 1.3], ["ok", "no type errors", 1.2], ["say", "Holding a dropped seat for 20 s.", 0.7], ["run", "Edit(server/raceLog.ts)", 0.4], ["add", "  hold(seat, 20_000)", 1.0], ["ok", "done, over to @reviewer", 3],
];
const TESTS: Line[] = [
  ["ask", "replay a race from its log", 0.5], ["run", "Write(test/replay.test.ts)", 1.0], ["out", "+ 46 lines", 0.4], ["run", "Bash(npm test)", 1.2],
  ["ok", "same standings after a restart", 0.35], ["ok", "late racers wait for the next page", 0.35], ["no", "a racer who reconnects keeps the seat", 1.0],
  ["say", "Failing case saved. Telling the lead.", 1.8], ["run", "Bash(npm test)", 1.4], ["ok", "same standings after a restart", 0.3], ["ok", "late racers wait for the next page", 0.3], ["ok", "a racer who reconnects keeps the seat", 3],
];
const REVIEW: Line[] = [
  ["ask", "read every diff", 0.6], ["run", "Bash(git log --oneline -5)", 0.8], ["run", "Read(server/room.ts)", 0.9], ["say", "Checking order, limits and names.", 1.0],
  ["run", "Grep(\"setTimeout\")", 0.7], ["out", "3 matches", 0.6], ["say", "One timer is never cleared.", 0.8], ["run", "Edit(server/room.ts)", 0.4], ["add", "  clearTimeout(this.hold)", 1.2], ["ok", "looks good to me", 3.2],
];
const AGENTS: Agent[] = [
  { name: "lead", color: C.sky, x: 208, y: 38, w: 418, h: 518, from: 4.6, lines: LEAD },
  { name: "@server", color: C.blue, x: 628, y: 38, w: 332, h: 172, from: 2.9, lines: SERVER },
  { name: "@tests", color: C.up, x: 628, y: 212, w: 332, h: 171, from: 4.1, lines: TESTS },
  { name: "@reviewer", color: C.amber, x: 628, y: 385, w: 332, h: 171, from: 1.6, lines: REVIEW },
];
/** Seconds a line takes to appear: requests are typed, the rest arrives in a burst. */
const writes = ([kind, text]: Line) => (kind === "ask" ? text.length / 26 : kind === "say" ? text.length / 75 : 0.08);
const lengthOf = (lines: Line[]) => lines.reduce((s, l) => s + writes(l) + (l[2] ?? 0), 0);
const PERIOD = new Map(AGENTS.map((a) => [a, lengthOf(a.lines)]));
const INKS = { ask: C.text, say: C.text, run: C.sky, out: C.soft, ok: C.up, no: C.down, add: C.up, cut: C.down, wait: C.amber, gap: C.text };
const MARKS = { ask: "❯ ", say: "● ", run: "● ", out: "  ⎿ ", ok: "  ✓ ", no: "  ✗ ", add: "  + ", cut: "  - ", wait: "◆ ", gap: "" };
const SPIN = ["·", "✢", "✳", "✶", "✻", "✽"];

/** Which line an agent is on, how far into it, and whether it waits for a person. */
function progress(a: Agent, t: number) {
  let left = mod(t + a.from, PERIOD.get(a)!);
  for (let i = 0; i < a.lines.length; i++) {
    const w = writes(a.lines[i]), all = w + (a.lines[i][2] ?? 0);
    if (left < all) return { at: i, part: clamp(left / w), waiting: a.lines[i][0] === "wait", busy: left > w };
    left -= all;
  }
  return { at: a.lines.length - 1, part: 1, waiting: false, busy: false };
}

const WORK: [name: string, branch: string, note: string, port?: string][] = [
  ["DoomType", "race-log", "", ":5173"], ["Portfolio", "redesign/court", "Agent turn complete", ":3000"], ["Apartment 404", "main", "Night three is in", ":8080"], ["WiseXpense", "main", "Synced, all local"], ["Deep Notes", "main", "Index rebuilt"],
];
const agents: Paint = (c, t) => {
  rect(c, 0, 0, 960, 556, C.ground);
  const state = AGENTS.map((a) => progress(a, t)), waiting = state[0].waiting;
  rect(c, 0, 0, 206, 556, C.panel);
  [C.down, C.amber, C.up].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(18 + i * 17, 19, 5, 0, 7); c.fill(); });
  say(c, "+", 186, 25, C.soft, type(18, 400), "center");
  WORK.forEach(([name, branch, note, port], i) => {
    const y = 40 + i * 72, on = i === 0;
    if (on) rect(c, 8, y, 190, 64, "#2468d8", 7);
    if (on ? waiting : i === 1) { c.fillStyle = on ? "#fff" : C.blue; c.beginPath(); c.arc(184, y + 17, 5, 0, 7); c.fill(); }
    say(c, name, 20, y + 21, on ? "#fff" : C.text, type(13, 650));
    say(c, on ? (waiting ? "Waiting for you" : "3 agents working") : note, 20, y + 38, on ? "#dce9ff" : C.soft, type(11.5));
    say(c, `${branch}${port ? `  ${port}` : ""}`, 20, y + 54, on ? "#c5dbff" : C.faint, code(10.5));
  });
  rect(c, 206, 0, 754, 36, C.panel);
  say(c, "DoomType", 222, 23, C.text, type(13, 650)); say(c, "team of 4", 292, 23, C.soft, type(12));
  AGENTS.forEach((a, i) => {
    const s = state[i], line = 17, head = 26, foot = 24, fit = Math.floor((a.h - head - foot - 6) / line);
    c.save(); c.beginPath(); c.rect(a.x, a.y, a.w, a.h); c.clip();
    rect(c, a.x, a.y, a.w, a.h, C.ground); rect(c, a.x, a.y, a.w, head, C.panel);
    say(c, a.name, a.x + 12, a.y + 18, C.text, code(12, 600));
    const last = a.lines[s.at][0], working = s.busy && last !== "wait";
    say(c, s.waiting ? "needs you" : working ? "working" : "writing", a.x + a.w - 12, a.y + 18, s.waiting ? C.amber : C.faint, type(11.5), "right");
    const first = Math.max(0, s.at - fit + 1);
    for (let n = first; n <= s.at; n++) {
      const [kind, text] = a.lines[n], y = a.y + head + 17 + (n - first) * line, shown = n === s.at ? text.slice(0, Math.ceil(text.length * s.part)) : text;
      if (kind === "gap") continue;
      if (kind === "ask") rect(c, a.x + 6, y - 13, a.w - 12, line, C.raised, 3);
      if (kind === "add" || kind === "cut") rect(c, a.x + 6, y - 13, a.w - 12, line, kind === "add" ? "#0d3444" : "#391f3c");
      say(c, MARKS[kind], a.x + 12, y, kind === "say" ? C.soft : kind === "run" ? C.up : INKS[kind], code(12)); 
      say(c, shown, a.x + 12 + c.measureText(MARKS[kind]).width, y, INKS[kind], code(12));
      if (n === s.at && s.part < 1) rect(c, a.x + 13 + c.measureText(MARKS[kind] + shown).width, y - 10, 7, 13, C.text);
    }
    /* The line at the foot of a pane carries the agent's name and what it is up to. */
    const y = a.y + a.h - foot; rect(c, a.x, y, a.w, 1.5, a.color);
    say(c, working ? `${SPIN[Math.floor(t * 9 + i) % SPIN.length]} ${Math.floor(mod(t + a.from, PERIOD.get(a)!))}s` : "❯", a.x + 12, y + 16, a.color, code(11.5));
    say(c, a.name === "lead" ? "3 teammates" : a.name, a.x + a.w - 12, y + 16, a.color, code(11.5), "right");
    c.restore();
    if (s.waiting) { c.strokeStyle = C.blue; c.lineWidth = 3; c.globalAlpha = 0.7 + 0.3 * Math.sin(t * 5); c.strokeRect(a.x + 1.5, a.y + 1.5, a.w - 3, a.h - 3); c.globalAlpha = 1; }
  });
  rect(c, 206, 36, 1.5, 520, C.rule); rect(c, 626, 36, 2, 520, C.rule); rect(c, 628, 210, 332, 2, C.rule); rect(c, 628, 383, 332, 2, C.rule);
};

/* ───────────── The editor: the camera of this room, being typed ───────────── */
const SOURCE = `/** Moves a layer to where the camera sees it. */
export function place(layer: Layer, camera: Camera) {
  const near = Math.max(0.05, layer.depth - camera.forward);
  const scale = layer.depth / near;
  const x = (-camera.x * focal) / near;
  const y = (camera.y * focal) / near;
  layer.el.style.transform =
    \`translate(\${x}px, \${y}px) scale(\${scale})\`;
}

/** The gloves swing like the pendulum they are. */
export function swing(angle: number, speed: number, dt: number) {
  const pull = -14 * Math.sin(angle) - 0.7 * speed;
  return [angle + speed * dt, speed + pull * dt];
}

/** A fixed random number for every whole number. */
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};`.split("\n");
const TOKEN = /(\/\*\*.*?\*\/)|(`.*?`|`.*$)|\b(export|function|const|return)\b|\b(number|Layer|Camera|Math)\b|\b(\d+(?:\.\d+)?)\b|([A-Za-z_]\w*)(?=\()/g;
const paintCode = (c: CanvasRenderingContext2D, text: string, x: number, y: number) => {
  const wide = c.measureText("0").width; let at = 0;
  const put = (s: string, k: string) => { if (s.trim()) { c.fillStyle = k; c.fillText(s, x + at * wide, y); } at += s.length; };
  let from = 0;
  for (const m of text.matchAll(TOKEN)) { put(text.slice(from, m.index), C.text); put(m[0], m[1] ? C.faint : m[2] ? C.up : m[3] ? C.violet : m[4] ? C.amber : m[5] ? C.amber : C.sky); from = m.index + m[0].length; }
  put(text.slice(from), C.text);
};
const TOTAL_CHARS = SOURCE.reduce((s, l) => s + l.length + 1, 0);
const editor: Paint = (c, t) => {
  const W = 760, H = 484, side = 150, line = 21, speed = 30, loop = TOTAL_CHARS / speed + 5;
  rect(c, 0, 0, W, H, C.ground); rect(c, 0, 0, W, 34, C.panel); rect(c, 0, 34, side, H - 58, C.panel);
  rect(c, side, 0, 128, 34, C.ground); rect(c, side, 0, 128, 2, C.sky); say(c, "camera.ts", side + 16, 22, C.text, type(13, 600)); say(c, "screens.ts", side + 146, 22, C.faint, type(13));
  ["app", "  _components", "    room", "      camera.ts", "      screens.ts", "    Motion.tsx", "  data.ts", "  page.tsx", "public", "tools", "package.json"].forEach((f, i) => {
    if (i === 3) rect(c, 6, 44 + i * 23, side - 12, 22, C.raised, 4);
    const deep = f.length - f.trimStart().length; say(c, f.trim(), 14 + deep * 5, 59 + i * 23, i === 3 ? C.text : C.soft, type(12.5));
  });
  let left = clamp(mod(t + 9, loop) * speed + (Math.sin(t * 3) + Math.sin(t * 7.3)) * 1.5, 0, TOTAL_CHARS), at = 0;
  while (at < SOURCE.length - 1 && left > SOURCE[at].length) { left -= SOURCE[at].length + 1; at++; }
  const fit = Math.floor((H - 34 - 24 - 12) / line), first = Math.max(0, at - fit + 3);
  c.save(); c.beginPath(); c.rect(side, 34, W - side, H - 58); c.clip();
  for (let n = first; n <= at && n - first < fit; n++) {
    const y = 34 + 22 + (n - first) * line;
    if (n === at) rect(c, side, y - 15, W - side, line, C.panel);
    say(c, String(n + 41), side + 34, y, n === at ? C.soft : C.faint, code(12.5), "right"); c.font = code(13.5);
    const shown = n === at ? SOURCE[n].slice(0, Math.max(0, Math.ceil(left))) : SOURCE[n]; paintCode(c, shown, side + 48, y);
    if (n === at && mod(t, 1.1) < 0.75) rect(c, side + 49 + c.measureText(shown).width, y - 13, 2, 17, C.sky);
  }
  c.restore();
  rect(c, 0, H - 24, W, 24, "#1d4fb0"); say(c, "main", 14, H - 8, "#fff", type(12, 600)); say(c, `Ln ${at + 41}, Col ${Math.max(1, Math.ceil(left) + 1)}`, W - 100, H - 8, "#dce9ff", type(12), "right"); say(c, "TypeScript", W - 14, H - 8, "#dce9ff", type(12), "right");
};

/* ───────────── Trading: a made-up market ───────────── */
const BAR = 1.6;
const price = (x: number) => 184 + 9 * Math.sin(x * 0.071) + 5 * Math.sin(x * 0.19 + 1) + 2.4 * Math.sin(x * 0.47 + 2) + 5.4 * (noise(x * 1.7) - 0.5) + 2 * (noise(x * 6.1 + 40) - 0.5) + x * 0.012;
const barAt = (i: number, upTo = 1) => {
  const open = price(i), close = price(i + upTo); let hi = Math.max(open, close), lo = Math.min(open, close);
  for (let k = 1; k < 8; k++) if (k / 8 < upTo) { const p = price(i + k / 8); hi = Math.max(hi, p); lo = Math.min(lo, p); }
  return { open, close, hi, lo, volume: 0.25 + 0.75 * hash(i + 900) * (0.4 + Math.min(1, Math.abs(close - open) / 2)) };
};
const mean = (i: number, n: number) => { let s = 0; for (let k = 0; k < n; k++) s += price(i - k); return s / n; };
const START = 400;
const trade: Paint = (c, t) => {
  const W = 760, H = 484, right = 66, top = 54, floor = 352, step = 14.4, n = Math.ceil((W - right) / step) + 1, x = START + t / BAR, now = Math.floor(x), part = Math.max(0.04, x - now), last = price(x);
  rect(c, 0, 0, W, H, C.ground);
  const bars = Array.from({ length: n }, (_, k) => barAt(now - k, k ? 1 : part)), hi = Math.max(...bars.map((b) => b.hi)) + 1, lo = Math.min(...bars.map((b) => b.lo)) - 1;
  const Y = (p: number) => floor - ((p - lo) / (hi - lo)) * (floor - top), X = (k: number) => W - right - step * 0.9 - (k + part) * step + step;
  const tick = hi - lo > 24 ? 5 : 4;
  for (let p = Math.ceil(lo / tick) * tick; p < hi; p += tick) { rect(c, 0, Y(p), W - right, 1, "#16264f"); say(c, p.toFixed(2), W - 10, Y(p) + 4, C.soft, code(11.5), "right"); }
  c.save(); c.beginPath(); c.rect(0, 40, W - right, H - 40); c.clip();
  bars.forEach((b, k) => {
    const up = b.close >= b.open, ink = up ? C.up : C.down, cx = X(k);
    rect(c, cx - 0.75, Y(b.hi), 1.5, Math.max(1, Y(b.lo) - Y(b.hi)), ink); rect(c, cx - 4.6, Math.min(Y(b.open), Y(b.close)), 9.2, Math.max(1.5, Math.abs(Y(b.open) - Y(b.close))), ink);
    c.globalAlpha = 0.55; rect(c, cx - 4.6, 412 - b.volume * 48, 9.2, b.volume * 48, ink); c.globalAlpha = 1;
  });
  for (const [size, ink] of [[7, C.sky], [21, C.amber]] as const) { c.strokeStyle = ink; c.lineWidth = 1.8; c.beginPath(); for (let k = 0; k < n; k++) c.lineTo(X(k), Y(mean(k ? now - k + 1 : x, size))); c.stroke(); }
  /* A momentum line under the volume. */
  c.strokeStyle = C.violet; c.lineWidth = 1.6; c.beginPath(); for (let k = 0; k < n; k++) { const i = k ? now - k + 1 : x; c.lineTo(X(k), 450 - clamp((price(i) - mean(i, 14)) / 9, -1, 1) * 24); } c.stroke();
  c.restore();
  rect(c, 0, 418, W, 1, C.rule); rect(c, W - right, 40, 1, H - 40, C.rule);
  const y = Y(last), up = bars[0].close >= bars[0].open; c.strokeStyle = up ? C.up : C.down; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(0, y); c.lineTo(W - right, y); c.stroke(); c.setLineDash([]);
  rect(c, W - right, y - 10, right, 20, up ? C.up : C.down); say(c, last.toFixed(2), W - 10, y + 4, C.ground, code(12, 700), "right");
  rect(c, 0, 0, W, 40, C.panel); const day = (last / price(START - 60) - 1) * 100;
  say(c, "NOAH", 16, 26, C.text, type(16, 700)); say(c, last.toFixed(2), 74, 26, C.text, code(15, 600)); say(c, `${day >= 0 ? "+" : ""}${day.toFixed(2)}%`, 142, 26, day >= 0 ? C.up : C.down, code(14, 600));
  say(c, "Simulated market", W - 14, 25, C.soft, type(12.5), "right"); say(c, "1m   5m   1h   1D", 232, 25, C.faint, type(12.5));
};

const book: Paint = (c, t) => {
  const W = 330, H = 550, row = 19, mid = price(START + t / BAR), beat = Math.floor(t * 5);
  rect(c, 0, 0, W, H, C.ground); rect(c, 0, 0, W, 34, C.panel); say(c, "Order book", 14, 22, C.text, type(13.5, 650)); say(c, "Simulated", W - 14, 22, C.soft, type(12), "right");
  const level = (k: number, sell: boolean) => {
    const seed = k * 17 + (sell ? 5000 : 0), size = 60 + 840 * noise(seed + beat * 0.13 * (0.4 + hash(seed))) ** 2, p = mid + (sell ? 1 : -1) * (0.03 + k * 0.05), y = sell ? 44 + (8 - k) * row : 44 + (10.6 + k) * row, ink = sell ? C.down : C.up;
    c.globalAlpha = 0.22; rect(c, W - 14 - (size / 900) * 250, y, (size / 900) * 250, row - 3, ink); c.globalAlpha = 1;
    say(c, p.toFixed(2), 14, y + 13, ink, code(12.5)); say(c, size.toFixed(0), W - 20, y + 13, C.text, code(12.5), "right");
  };
  for (let k = 0; k < 9; k++) { level(k, true); level(k, false); }
  say(c, mid.toFixed(2), 14, 44 + 9.95 * row, C.text, code(17, 700)); say(c, "spread 0.06", W - 20, 44 + 9.9 * row, C.soft, type(12), "right");
  const y0 = 424; rect(c, 0, y0, W, 1, C.rule); say(c, "Trades", 14, y0 + 20, C.soft, type(12.5, 600));
  const tradeNo = Math.floor(t * 2.6);
  for (let k = 0; k < 5; k++) { const i = tradeNo - k, buy = hash(i + 77) > 0.46, y = y0 + 40 + k * 18; if (!k) rect(c, 6, y - 13, W - 12, 18, buy ? "#0d3444" : "#391f3c", 3); say(c, (price(START + i / 2.6 / BAR) + (buy ? 0.03 : -0.03)).toFixed(2), 14, y, buy ? C.up : C.down, code(12.5)); say(c, String(1 + Math.floor(hash(i) * 240)), W / 2 + 20, y, C.text, code(12.5), "right"); say(c, buy ? "buy" : "sell", W - 20, y, C.soft, type(12), "right"); }
};

/* ───────────── The laptop: his public commits, from GitHub ───────────── */
const SUMS = activity.weeks.reduce<number[]>((s, n) => [...s, s[s.length - 1] + n], [0]);
export const COMMITS = SUMS[SUMS.length - 1];
const commits: Paint = (c, t) => {
  const W = 480, H = 313, left = 20, right = W - 20, floor = 262, top = 96, X = (i: number) => left + (i / (SUMS.length - 1)) * (right - left), Y = (n: number) => floor - (n / COMMITS) * (floor - top), most = Math.max(...activity.weeks);
  rect(c, 0, 0, W, H, C.ground); say(c, String(COMMITS), left, 58, C.text, own(48, 400)); say(c, "public commits on GitHub", left + 88, 57, C.soft, own(17));
  activity.weeks.forEach((n, i) => { if (n) rect(c, X(i) - 0.5, floor - (n / most) * 70, 3, (n / most) * 70, C.blue); });
  c.beginPath(); SUMS.forEach((n, i) => c.lineTo(X(i), Y(n))); c.strokeStyle = C.sky; c.lineWidth = 3; c.lineJoin = "round"; c.stroke();
  c.lineTo(right, floor); c.lineTo(left, floor); c.fillStyle = "rgb(127 208 255 / 0.14)"; c.fill();
  c.fillStyle = C.sky; c.beginPath(); c.arc(right, Y(COMMITS), 5, 0, 7); c.fill(); const wave = mod(t, 2) / 2; c.globalAlpha = 0.5 * (1 - wave); c.beginPath(); c.arc(right, Y(COMMITS), 5 + wave * 16, 0, 7); c.fill(); c.globalAlpha = 1;
  say(c, "March 2025", left, 290, C.soft, own(15.5)); say(c, "Today", right, 290, C.soft, own(15.5), "right");
};

export const SCREENS: Record<ScreenName, Screen> = {
  agents: { name: "agents", label: "the AI agents in cmux", w: 960, h: 556, paint: agents },
  code: { name: "code", label: "the code editor", w: 760, h: 484, paint: editor },
  trade: { name: "trade", label: "the trading chart", w: 760, h: 484, paint: trade },
  book: { name: "book", label: "the order book", w: 330, h: 550, paint: book },
  commits: { name: "commits", label: "the commit chart", w: 480, h: 313, paint: commits },
};
