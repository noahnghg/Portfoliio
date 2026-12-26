/**
 * Refreshes app/activity.json, the data behind the commit chart on the laptop in the hero: public commits by noahnghg, per week.
 * It asks GitHub's public commit search without signing in, so private work never ends up in the count.
 *
 *   node tools/activity.mjs
 */
import { writeFileSync } from "node:fs";

const WEEK = 7 * 864e5;
const seen = new Map();
for (let page = 1; page <= 10; page++) {
  const res = await fetch(`https://api.github.com/search/commits?q=author:noahnghg&sort=author-date&per_page=100&page=${page}`, { headers: { accept: "application/vnd.github+json", "user-agent": "portfolio-activity" } });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  const { items } = await res.json();
  /* The same commit can sit in a fork as well. */
  for (const c of items) if (!c.repository.private) seen.set(c.sha, c.commit.author.date.slice(0, 10));
  if (items.length < 100) break;
}
const days = [...seen.values()].sort();
const start = Date.parse(days[0]), weeks = Array(Math.floor((Date.now() - start) / WEEK) + 1).fill(0);
for (const day of days) weeks[Math.floor((Date.parse(day) - start) / WEEK)]++;
writeFileSync(new URL("../app/activity.json", import.meta.url), JSON.stringify({ start: days[0], until: new Date().toISOString().slice(0, 10), weeks }) + "\n");
console.log(`${days.length} commits in ${weeks.length} weeks`);
