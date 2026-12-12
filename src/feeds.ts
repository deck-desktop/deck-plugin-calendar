// Calendars added by their secret iCal address (Google, Outlook and iCloud each give one), read beside the
// Google accounts.
//
// The address is a credential: anyone holding it reads the calendar. So it is shown only as its site once added,
// and never logged; a failure is logged by the feed's name and what went wrong, never with the error itself,
// whose text can carry the address.
import { configRead, configWrite, httpSend } from "../shim/bridge.js";
import { expand, parseIcs, type Parsed } from "./ics";
import { toEvents, weekBounds, type CalEvent } from "./events";

export interface Feed { url: string; name: string; color: string }

const FEEDS = "feeds";
const COLORS = ["#4ad08f", "#f5a524", "#e86fbf", "#5aa9f0", "#b18cf5", "#f0705a"];

export async function loadFeeds(): Promise<Feed[]> {
  const t = await configRead(FEEDS).catch(() => ""); // none yet is normal
  try { const v = t.trim() ? JSON.parse(t) : []; return Array.isArray(v) ? v.filter((f) => typeof f?.url === "string") : []; }
  catch { return []; }
}

const saveFeeds = (feeds: Feed[]) => configWrite(FEEDS, JSON.stringify(feeds));

/** `address` as fetched: webcal:// is https under another name; anything but https is refused. */
export function feedUrl(address: string): string {
  const a = address.trim().replace(/^webcal:\/\//i, "https://");
  let u: URL;
  try { u = new URL(a); } catch { throw new Error("That is not a web address."); }
  if (u.protocol !== "https:") throw new Error("The address must start with https:// or webcal://.");
  return u.toString();
}

/** Where a feed is from, as shown in place of its address. */
export const feedSite = (url: string) => { try { return new URL(url).host; } catch { return ""; } };

/** What went wrong with each feed at its last read, by address, for its row in the column. */
export const feedErrors = new Map<string, string>();

// Each feed parsed once and kept a few minutes, so moving between weeks does not download it again.
const TTL_MS = 10 * 60_000;
const parsed = new Map<string, { at: number; cal: Parsed }>();

async function read(url: string, fresh: boolean): Promise<Parsed> {
  const kept = parsed.get(url);
  if (kept && !fresh && Date.now() - kept.at < TTL_MS) return kept.cal;
  let res;
  try { res = await httpSend({ method: "GET", url, headers: [["Accept", "text/calendar"]] }); }
  catch { throw new Error("Could not reach it"); }
  if (res.status !== 200) throw new Error(res.status === 404 || res.status === 401 || res.status === 403
    ? `The address no longer works (${res.status})` : `It answered ${res.status}`);
  if (res.truncated) throw new Error("It is too big to read (over 10 MB)");
  let cal: Parsed;
  try { cal = parseIcs(res.body); } catch { throw new Error("That address is not a calendar"); }
  parsed.set(url, { at: Date.now(), cal });
  return cal;
}

/** Add the calendar at `address`: read once first, so a wrong address is said now rather than as a missing calendar. */
export async function addFeed(address: string): Promise<Feed> {
  const url = feedUrl(address);
  const feeds = await loadFeeds();
  if (feeds.some((f) => f.url === url)) throw new Error("That calendar is already added.");
  const cal = await read(url, true);
  const taken = new Set(feeds.map((f) => f.name));
  let name = cal.name || feedSite(url) || "Calendar";
  for (let n = 2; taken.has(name); n++) name = `${cal.name || feedSite(url)} (${n})`;
  const feed = { url, name, color: COLORS[feeds.length % COLORS.length] };
  await saveFeeds([...feeds, feed]);
  return feed;
}

export async function removeFeed(url: string): Promise<void> {
  parsed.delete(url);
  feedErrors.delete(url);
  await saveFeeds((await loadFeeds()).filter((f) => f.url !== url));
}

/**
 * Each feed's events in the week `weekOffset` from this one, its name as both the calendar and the account,
 * so the column lists it on its own and forgetAccount drops it. Null for a feed that could not be read.
 */
export async function fetchFeeds(weekOffset: number, fresh: boolean): Promise<(CalEvent[] | null)[]> {
  const feeds = await loadFeeds();
  const { timeMin, timeMax } = weekBounds(weekOffset);
  return Promise.all(feeds.map(async (f) => {
    try {
      const items = expand(await read(f.url, fresh), new Date(timeMin), new Date(timeMax));
      feedErrors.delete(f.url);
      return toEvents(items, f.color, f.name, f.name);
    } catch (e) {
      const why = e instanceof Error ? e.message : "It could not be read";
      feedErrors.set(f.url, why);
      console.warn(`[calendar] the calendar "${f.name}" could not be read: ${why}`);
      return null;
    }
  }));
}
