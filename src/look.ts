// What the calendar's pieces share: colours, sizes and small formatters.
import type { CalEvent } from "./events";

/** Pixels per hour. The grid is 24 of these tall and scrolls; everything is positioned off it. */
export const HOUR_PX = 48;
export const DAY_PX = 24 * HOUR_PX;

/** Fallback when a calendar has no colour of its own. */
export const DEFAULT_COLOR = "#7c6df2";
export const colorOf = (e: CalEvent) => e.color || DEFAULT_COLOR;

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** A toolbar icon button. */
export const toolBtn = "grid size-7 place-items-center rounded-[6px] text-text-muted transition-colors hover:bg-white/5 hover:text-text-primary disabled:opacity-40";

/** Every line in the grid: far fainter than --border-subtle, which reads as white once it is repeated 24 times
 *  down and 7 across. */
export const LINE = "rgb(var(--overlay-rgb) / 0.055)";

/** The now-line and a declined guest. */
export const RED = "rgb(var(--tone-red-400))";

export const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** "3m ago": how stale the grid is, which is the question a refresh button raises. */
export function ago(ts: number): string {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
}

/** "December 2026", or "Aug – Sep 2026" for days that straddle two months. */
export function rangeLabel(days: Date[]): string {
  const [a, b] = [days[0], days[days.length - 1]];
  const month = (d: Date) => d.toLocaleDateString(undefined, { month: "long" });
  if (a.getMonth() === b.getMonth()) return `${month(a)} ${a.getFullYear()}`;
  const short = (d: Date) => d.toLocaleDateString(undefined, { month: "short" });
  return a.getFullYear() === b.getFullYear()
    ? `${short(a)} – ${short(b)} ${b.getFullYear()}`
    : `${short(a)} ${a.getFullYear()} – ${short(b)} ${b.getFullYear()}`;
}

/** "in 25 min", "in 1 h 5 min". */
export function inMinutes(m: number): string {
  if (m < 60) return `in ${m} min`;
  return `in ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
}
