// The Calendar on Deck's phone app (the `Mobile` export), drawn with Deck's phone kit: a week's days as a strip, the
// picked day's events in order, and an event's details on a screen of its own. This week comes from what the PC keeps
// (the cache the PC's calendar and its reminders write); another week, or a refresh, is read again as the PC tab does.
// Read only, as the PC's is.
import { useEffect, useMemo, useState } from "react";
import { AlignLeft, ChevronLeft, ChevronRight, Link2, MapPin, RefreshCw, Repeat, Users, Video } from "lucide-react";
import { configRead } from "../../shim/bridge.js";
import { Group, Row, Stack, toast, useNav } from "../../shim/mobile.js";
import { weekDays, type CalEvent } from "../events";
import { fetchWeek, readCache, weekKey } from "../api";
import { colorOf, rangeLabel, WEEKDAYS } from "../look";

const errOf = (e: unknown) => String((e as Error)?.message ?? e);
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const time12 = (hhmm: string) => {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!m) return hhmm;
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
};
const when = (e: CalEvent) => (e.allDay ? "All day" : `${time12(e.time)} – ${time12(e.end)}`);

function EventScreen({ e }: { e: CalEvent }) {
  const guests = e.guests ?? [];
  const going = guests.filter((g) => g.status === "accepted").length;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-8">
      <div className="mx-5 mt-4 flex items-start gap-3">
        <span className="mt-2 size-3 shrink-0 rounded-full" style={{ background: colorOf(e) }} />
        <div className="min-w-0">
          <h2 className={"break-words text-[20px] font-semibold leading-snug text-text-primary " + (e.status === "declined" ? "line-through opacity-60" : "")}>{e.title || "(no title)"}</h2>
          <p className="mt-1 text-[14px] text-text-secondary">{new Date(e.dayKey).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })} · {when(e)}</p>
          {e.calendar && <p className="text-[13px] text-text-muted">{e.calendar}</p>}
        </div>
      </div>
      <Group>
        {e.link && <Row icon={<Video size={19} />} label="Join link" note={<span className="block break-all" style={{ userSelect: "text" }}>{e.link}</span>} />}
        {e.recurrence && <Row icon={<Repeat size={19} />} label={e.recurrence} />}
        {e.location && <Row icon={<MapPin size={19} />} label={<span className="block break-words">{e.location}</span>} />}
        {guests.length > 0 && <Row icon={<Users size={19} />} label={`${guests.length} guest${guests.length === 1 ? "" : "s"}`} note={`${going} going${e.organizer ? ` · organised by ${e.organizer}` : ""}`} />}
        {e.url && <Row icon={<Link2 size={19} />} label="In Google Calendar" note={<span className="block break-all" style={{ userSelect: "text" }}>{e.url}</span>} />}
      </Group>
      {guests.length > 0 && (
        <Group title="Guests">
          {guests.map((g, i) => <Row key={i} label={g.name + (g.self ? " (you)" : "")} note={g.organizer ? "Organiser" : undefined}
            value={{ accepted: "Going", declined: "Declined", tentative: "Maybe", unknown: "" }[g.status]} />)}
        </Group>
      )}
      {e.description && (
        <Group title="Notes"><div className="flex gap-3 p-4 text-[14px] leading-relaxed text-text-secondary"><AlignLeft size={18} className="mt-0.5 shrink-0 text-text-muted" /><p className="min-w-0 whitespace-pre-wrap break-words">{e.description}</p></div></Group>
      )}
    </div>
  );
}

function Home() {
  const nav = useNav();
  const [offset, setOffset] = useState(0);
  const [day, setDay] = useState(() => new Date());
  const [events, setEvents] = useState<CalEvent[] | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const days = useMemo(() => weekDays(offset), [offset]);
  useEffect(() => { configRead("hidden").then((t) => { const v = t.trim() ? JSON.parse(t) : []; if (Array.isArray(v)) setHidden(v); }, () => {}); }, []); // none yet is normal
  const load = async (fresh: boolean) => {
    setBusy(true); setErr("");
    try {
      const c = fresh ? null : await readCache();
      setEvents(c && c.week === weekKey(offset) ? c.events : await fetchWeek(offset, fresh));
    } catch (e) {
      const m = errOf(e);
      setErr(/not connected|connect again|client ID/.test(m) ? "No calendar is connected. On the PC, connect a Google account or add a calendar by its link." : m);
      setEvents([]);
    } finally { setBusy(false); }
  };
  useEffect(() => { void load(false); }, [offset]); // eslint-disable-line react-hooks/exhaustive-deps
  const move = (by: number) => { setOffset((o) => o + by); setDay((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + by * 7)); };
  const shown = (events ?? []).filter((e) => !hidden.includes(e.calendar));
  const onDay = shown.filter((e) => e.dayKey === day.toDateString()).sort((a, b) => (a.allDay === b.allDay ? a.startMin - b.startMin : a.allDay ? -1 : 1));
  const has = (d: Date) => shown.some((e) => e.dayKey === d.toDateString() && e.status !== "declined");
  const today = new Date();
  const btn = "grid shrink-0 place-items-center rounded-full text-text-secondary active:bg-white/10";
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-8">
      <div className="mx-4 mt-3 flex items-center gap-1">
        <button aria-label="Previous week" onClick={() => move(-1)} className={btn} style={{ width: 40, height: 40 }}><ChevronLeft size={22} /></button>
        <span className="min-w-0 flex-1 truncate text-center text-[16px] font-semibold text-text-primary">{rangeLabel(days)}</span>
        <button aria-label="Next week" onClick={() => move(1)} className={btn} style={{ width: 40, height: 40 }}><ChevronRight size={22} /></button>
        {(offset !== 0 || !sameDay(day, today)) && <button onClick={() => { setOffset(0); setDay(new Date()); }} className="h-9 rounded-full bg-panel px-3 text-[13px] text-text-secondary active:bg-white/10">Today</button>}
        <button aria-label="Refresh" disabled={busy} onClick={() => void load(true).then(() => toast("Calendar read again"))} className={btn} style={{ width: 40, height: 40 }}><RefreshCw size={18} className={busy ? "animate-spin" : ""} /></button>
      </div>
      <div className="mx-3 mt-2 grid grid-cols-7 gap-1">
        {days.map((d) => {
          const on = sameDay(d, day), now = sameDay(d, today);
          return (
            <button key={d.toDateString()} onClick={() => setDay(d)} className={"flex flex-col items-center gap-0.5 py-2 " + (on ? "text-white" : "text-text-secondary")}
              style={{ borderRadius: 12, background: on ? "var(--accent)" : undefined }}>
              <span className="text-[11px]" style={{ opacity: on ? 0.9 : 0.7 }}>{WEEKDAYS[d.getDay()]}</span>
              <span className="text-[17px] font-semibold" style={!on && now ? { color: "var(--accent)" } : undefined}>{d.getDate()}</span>
              <span className="size-1.5 rounded-full" style={{ background: has(d) ? (on ? "#fff" : "var(--text-muted)") : "transparent" }} />
            </button>
          );
        })}
      </div>
      {err && <p className="mx-5 mt-4 text-[14px] leading-snug text-text-muted">{err}</p>}
      {events === null ? <p className="mx-5 mt-4 text-[14px] text-text-muted">Reading the calendar…</p>
        : !err && (
          <Group title={day.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}>
            {!onDay.length && <p className="px-4 py-3 text-[14px] text-text-muted">Nothing on this day.</p>}
            {onDay.map((e) => (
              <Row key={e.id + e.dayKey} icon={<span className="size-3 rounded-full" style={{ background: colorOf(e) }} />}
                label={<span className={"block truncate " + (e.status === "declined" ? "line-through opacity-60" : "")}>{e.title || "(no title)"}</span>}
                note={`${when(e)}${e.calendar ? ` · ${e.calendar}` : ""}`} value={e.link ? <Video size={16} style={{ color: "var(--accent)" }} /> : undefined}
                onClick={() => nav.push(<EventScreen e={e} />, e.title || "Event")} />
            ))}
          </Group>
        )}
    </div>
  );
}

export function Mobile() {
  return <div className="flex h-full min-h-0 flex-col bg-app text-text-primary"><Stack root={<Home />} /></div>;
}
