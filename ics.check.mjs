// A calendar feed (.ics) read into Google's shape: repeating events, skipped and moved occurrences, a time zone
// as Outlook names it, all-day events, folded lines, and a page that is not a calendar.
//
//   node ics.check.mjs
//
// Runs src/ics.ts itself, bundled with ical.js, rather than a copy of it.
process.env.TZ = "UTC";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";

const dir = mkdtempSync(join(tmpdir(), "deck-ics-"));
const out = join(dir, "ics.mjs");
await build({ entryPoints: [join(import.meta.dirname, "src/ics.ts")], outfile: out, format: "esm", bundle: true, platform: "node" });
const { parseIcs, expand, callLink } = await import(`file://${out}`);
const ev = await build({ entryPoints: [join(import.meta.dirname, "src/events.ts")], outfile: join(dir, "events.mjs"), format: "esm", bundle: false });
const { toEvents } = await import(`file://${join(dir, "events.mjs")}`);
rmSync(dir, { recursive: true, force: true });
void ev;

const ics = (...lines) => ["BEGIN:VCALENDAR", "VERSION:2.0", "X-WR-CALNAME:Team", ...lines, "END:VCALENDAR"].join("\r\n");
// Outlook's name for Central European time, with its rules, as Outlook writes them.
const tz = ["BEGIN:VTIMEZONE", "TZID:W. Europe Standard Time",
  "BEGIN:STANDARD", "DTSTART:16010101T030000", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "RRULE:FREQ=YEARLY;BYDAY=-1SU;BYMONTH=10", "END:STANDARD",
  "BEGIN:DAYLIGHT", "DTSTART:16010101T020000", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "RRULE:FREQ=YEARLY;BYDAY=-1SU;BYMONTH=3", "END:DAYLIGHT",
  "END:VTIMEZONE"];
const series = ["BEGIN:VEVENT", "UID:standup@x", "SUMMARY:Standup",
  "DTSTART;TZID=W. Europe Standard Time:20260106T100000", "DTEND;TZID=W. Europe Standard Time:20260106T103000",
  "RRULE:FREQ=WEEKLY;BYDAY=TU,TH", "END:VEVENT"];
const week = (a, b) => [new Date(a), new Date(b)];
const dec = week("2026-12-06T00:00:00Z", "2026-12-13T00:00:00Z");

// A weekly series begun in January lands in December's week, at 10:00 Central European time: 09:00 UTC in
// winter, 08:00 UTC in summer.
{
  const p = parseIcs(ics(...tz, ...series));
  assert.equal(p.name, "Team");
  const got = expand(p, ...dec);
  assert.deepEqual(got.map((e) => e.start.dateTime), ["2026-12-08T09:00:00.000Z", "2026-12-10T09:00:00.000Z"]);
  assert.equal(got[0].iCalUID, "standup@x");
  const july = expand(p, ...week("2026-07-05T00:00:00Z", "2026-07-12T00:00:00Z"));
  assert.deepEqual(july.map((e) => e.start.dateTime), ["2026-07-07T08:00:00.000Z", "2026-07-09T08:00:00.000Z"]);
}

// EXDATE skips Thursday; a RECURRENCE-ID moves Tuesday to Wednesday afternoon under a new name; a cancelled
// occurrence comes back cancelled, which toEvents drops.
{
  const p = parseIcs(ics(...tz,
    ...series.slice(0, -1), "EXDATE;TZID=W. Europe Standard Time:20261210T100000", "END:VEVENT",
    "BEGIN:VEVENT", "UID:standup@x", "RECURRENCE-ID;TZID=W. Europe Standard Time:20261208T100000", "SUMMARY:Standup (moved)",
    "DTSTART;TZID=W. Europe Standard Time:20261209T140000", "DTEND;TZID=W. Europe Standard Time:20261209T143000", "END:VEVENT",
    "BEGIN:VEVENT", "UID:standup@x", "RECURRENCE-ID;TZID=W. Europe Standard Time:20261203T100000", "STATUS:CANCELLED",
    "DTSTART;TZID=W. Europe Standard Time:20261203T100000", "DTEND;TZID=W. Europe Standard Time:20261203T103000", "END:VEVENT"));
  const got = expand(p, ...dec);
  assert.deepEqual(got.map((e) => [e.summary, e.start.dateTime]), [["Standup (moved)", "2026-12-09T13:00:00.000Z"]]);
  const before = expand(p, ...week("2026-11-29T00:00:00Z", "2026-12-06T00:00:00Z"));
  assert.deepEqual(before.map((e) => e.status), ["confirmed", "cancelled"]);
  assert.equal(toEvents(before).length, 1, "the cancelled one is not drawn");
}

// An all-day event, a folded line and an escaped comma, and a call link found in the notes.
{
  const p = parseIcs(ics("BEGIN:VEVENT", "UID:off@x", "SUMMARY:Day off\\, finally", "DTSTART;VALUE=DATE:20261211", "DTEND;VALUE=DATE:20261212", "END:VEVENT",
    "BEGIN:VEVENT", "UID:call@x", "SUMMARY:Review", "DTSTART:20261209T120000Z", "DTEND:20261209T130000Z",
    "DESCRIPTION:Join: https://meet.google.com/abc-defg-h", " ij and bring notes", "END:VEVENT"));
  const got = expand(p, ...dec);
  const off = got.find((e) => e.iCalUID === "off@x");
  assert.equal(off.summary, "Day off, finally");
  assert.deepEqual([off.start, off.end], [{ date: "2026-12-11" }, { date: "2026-12-12" }]);
  const [drawn] = toEvents([off]);
  assert.equal(drawn.allDay, true);
  assert.equal(toEvents([off]).length, 1, "one day, not two");
  assert.equal(got.find((e) => e.iCalUID === "call@x").hangoutLink, "https://meet.google.com/abc-defg-hij");
  assert.equal(expand(p, ...week("2026-12-13T00:00:00Z", "2026-12-20T00:00:00Z")).length, 0);
}

// Teams and Zoom links; and a sign-in page or an error page is refused, never read as an empty calendar.
assert.equal(callLink("x https://teams.microsoft.com/l/meetup-join/19%3a1@thread/0?c=1 y"), "https://teams.microsoft.com/l/meetup-join/19%3a1@thread/0?c=1");
assert.equal(callLink("https://us02web.zoom.us/j/123?pwd=a"), "https://us02web.zoom.us/j/123?pwd=a");
assert.equal(callLink("nothing here"), undefined);
assert.throws(() => parseIcs("<!doctype html><html>Sign in</html>"), /not a calendar/);

console.log("ics: all checks passed");
