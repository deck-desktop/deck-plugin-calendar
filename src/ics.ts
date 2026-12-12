// A calendar's iCal (.ics) feed, turned into the same items Google's API gives, so the rest of the calendar
// (toEvents, the grid, reminders) does not know where an event came from.
//
// ical.js does the parsing: a feed's repeating events (RRULE with EXDATE, and single occurrences moved with
// RECURRENCE-ID) and its time zones (Outlook names them its own way and ships each one's rules as a VTIMEZONE)
// are too much to get right by hand. Pure: no IO, so events.check.mjs runs it on fixtures.
import ICAL from "ical.js";
import type { GoogleEvent } from "./events";

export interface Parsed {
  /** The calendar's own name (X-WR-CALNAME), "" when it has none. */
  name: string;
  /** One per event: a repeating one holds its moved and changed occurrences. */
  events: ICAL.Event[];
}

/** A feed's text parsed, or an error saying it is not a calendar. */
export function parseIcs(text: string): Parsed {
  if (!/^\s*BEGIN:VCALENDAR/i.test(text)) throw new Error("not a calendar");
  const cal = new ICAL.Component(ICAL.parse(text));
  // Registered before any time is read, so a TZID resolves to the feed's own rules.
  for (const tz of cal.getAllSubcomponents("vtimezone")) ICAL.TimezoneService.register(tz);

  const masters = new Map<string, ICAL.Event>();
  const moved: ICAL.Event[] = [];
  const singles: ICAL.Event[] = [];
  for (const v of cal.getAllSubcomponents("vevent")) {
    const e = new ICAL.Event(v);
    if (e.isRecurrenceException()) moved.push(e);
    else if (e.uid && !masters.has(e.uid)) masters.set(e.uid, e);
    else singles.push(e);
  }
  for (const m of moved) {
    const master = masters.get(m.uid);
    if (master) master.relateException(m); else singles.push(m);
  }
  return { name: String(cal.getFirstPropertyValue("x-wr-calname") ?? "").trim(), events: [...masters.values(), ...singles] };
}

// ponytail: a cap on how many occurrences one series is walked, from its start; a daily series begun 30 years ago
// fits. One that runs past it shows nothing for later weeks. Start the walk nearer the week if that ever matters.
const MAX_STEPS = 12000;

/** The occurrences of `parsed` that overlap [from, to), in Google's shape. */
export function expand(parsed: Parsed, from: Date, to: Date): GoogleEvent[] {
  const out: GoogleEvent[] = [];
  const overlaps = (s: ICAL.Time, e: ICAL.Time) => s.toJSDate() < to && e.toJSDate() > from;

  for (const ev of parsed.events) {
    if (!ev.startDate) continue;
    if (!ev.isRecurring()) {
      const end = ev.endDate ?? ev.startDate;
      if (overlaps(ev.startDate, end)) out.push(item(ev, ev.startDate, end));
      continue;
    }
    const it = ev.iterator();
    for (let i = 0, t = it.next(); t && i < MAX_STEPS; i++, t = it.next()) {
      const o = ev.getOccurrenceDetails(t);
      // Occurrences come in order of their original time; a moved one can land earlier or later, so the walk
      // stops a day past the window rather than at it.
      if (t.toJSDate().getTime() > to.getTime() + 864e5 && o.startDate.toJSDate() >= to) break;
      if (overlaps(o.startDate, o.endDate)) out.push(item(o.item, o.startDate, o.endDate));
    }
  }
  return out;
}

/** A Google item for one occurrence of `ev`. */
function item(ev: ICAL.Event, start: ICAL.Time, end: ICAL.Time): GoogleEvent {
  const when = (t: ICAL.Time) => (t.isDate ? { date: t.toString() } : { dateTime: t.toJSDate().toISOString() });
  const description = ev.description ?? "";
  const location = ev.location ?? "";
  const url = String(ev.component.getFirstPropertyValue("url") ?? "");
  return {
    id: `${ev.uid}|${start.toString()}`,
    iCalUID: ev.uid,
    status: String(ev.component.getFirstPropertyValue("status") ?? "").toLowerCase() === "cancelled" ? "cancelled" : "confirmed",
    summary: ev.summary ?? "",
    description,
    location,
    htmlLink: url,
    // A feed has no field for the call; its link is in the notes or the place, where Google and Outlook put it.
    hangoutLink: callLink(`${location}\n${description}`),
    start: when(start),
    end: when(end),
  };
}

/** The first video-call link in `text`: Meet, Teams, Zoom or Webex. */
export function callLink(text: string): string | undefined {
  return /https:\/\/(?:meet\.google\.com\/[\w-]+|teams\.microsoft\.com\/l\/meetup-join\/[^\s<>"]+|[\w.-]*zoom\.us\/j\/[^\s<>"]+|[\w.-]*webex\.com\/[^\s<>"]+)/i
    .exec(text)?.[0];
}
