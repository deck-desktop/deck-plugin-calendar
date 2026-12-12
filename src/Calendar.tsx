// The calendar in the modal: the left column (Rail), the bar, the days (Grid) and an event's details (Details).
// It holds which days are on screen, Day or Week, the week's events, which calendars are hidden and which event
// is open.
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { AlertCircle, Link2 } from "lucide-react";
import { configRead, configWrite } from "../shim/bridge.js";
import { listen } from "../shim/event.js";
import { weekDays, weekOffsetOf, type CalEvent } from "./events";
import { fetchWeek, readCache, weekKey } from "./api";
import { setOpen as setModalOpen } from "./store";
import { Bar, type View } from "./Bar";
import { Rail, type Cal } from "./Rail";
import { Grid } from "./Grid";
import { Details } from "./Details";
import { colorOf, sameDay } from "./look";

/** The calendars hidden in this plugin (not in Google), by name. */
const HIDDEN = "hidden";

export function Calendar() {
  const [view, setView] = useState<View>("week");
  /** The day the view is on: the one shown in Day view, a day of the week shown in Week view. */
  const [day, setDay] = useState(() => new Date());
  const [events, setEvents] = useState<CalEvent[]>([]);
  /** Today's events, kept from when this week was last read, for the left column whatever week is on screen. */
  const [todays, setTodays] = useState<CalEvent[]>([]);
  const [fetched, setFetched] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<CalEvent | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  // A tick so the now-line moves and "in 5 min" stays true without a reload.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t); }, []);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  useEffect(() => {
    configRead(HIDDEN).then((t) => { const v = t.trim() ? JSON.parse(t) : []; if (Array.isArray(v)) setHidden(v.filter((x) => typeof x === "string")); }, () => {}); // none yet is normal
  }, []);
  const toggle = (name: string) => {
    const next = hidden.includes(name) ? hidden.filter((x) => x !== name) : [...hidden, name];
    setHidden(next);
    configWrite(HIDDEN, JSON.stringify(next)).catch((e) => console.warn("[calendar] saving the hidden calendars failed", e));
  };

  const offset = weekOffsetOf(day, now);
  const week = useMemo(() => weekDays(offset), [offset]);
  const days = view === "week" ? week : [day];

  const load = async (w: number, force: boolean) => {
    setBusy(true); setErr("");
    try {
      let got: CalEvent[] | null = null, at = Date.now();
      if (!force) {
        const c = await readCache();
        if (c && c.week === weekKey(w)) { got = c.events; at = c.fetched; }
      }
      got ??= await fetchWeek(w);
      setEvents(got); setFetched(at);
      if (w === 0) setTodays(got.filter((e) => e.dayKey === new Date().toDateString()));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setEvents([]); setFetched(null);
    }
    setBusy(false);
  };
  useEffect(() => { setOpen(null); void load(offset, false); }, [offset]); // eslint-disable-line react-hooks/exhaustive-deps
  // An account connected, disconnected or made the default: read the week on screen again.
  const reload = useRef(() => {});
  reload.current = () => void load(offset, true);
  useEffect(() => {
    const un = listen("google-auth-changed", () => reload.current());
    return () => { void un.then((f) => f()); };
  }, []);

  // Every calendar seen this week, in the order first met, so the list does not reshuffle.
  const calendars = useMemo(() => {
    const out: Cal[] = [];
    for (const e of [...todays, ...events]) if (e.calendar && !out.some((c) => c.name === e.calendar)) out.push({ name: e.calendar, color: colorOf(e), account: e.account });
    // Each account's together, in the order the accounts came (the default first).
    const order = [...new Set(out.map((c) => c.account))];
    return out.sort((a, b) => order.indexOf(a.account) - order.indexOf(b.account));
  }, [events, todays]);
  const shown = events.filter((e) => !hidden.includes(e.calendar));
  const today = todays.filter((e) => !e.allDay && e.status !== "declined" && !hidden.includes(e.calendar));

  // Not connected is not something retrying fixes, so it reads as guidance rather than a failure.
  const disconnected = err.includes("not connected") || err.includes("connect again") || err.includes("client ID");
  const move = (by: number) => setDay((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + by * (view === "week" ? 7 : 1)));

  return (
    <div className="flex h-full min-h-0">
      <Rail today={today} nowMin={nowMin} picked={view === "day" ? day : null} week={days} calendars={calendars} hidden={hidden} onToggle={toggle}
        onPick={(d) => { setDay(d); setView("day"); }} onOpen={setOpen} />
      <div className="relative flex min-w-0 flex-1 flex-col">
        <Bar view={view} setView={setView} days={days} isToday={view === "week" ? offset === 0 : sameDay(day, now)} fetched={fetched} busy={busy}
          onMove={move} onToday={() => setDay(new Date())} onRefresh={() => void load(offset, true)} onClose={() => setModalOpen(false)} />
        {err && (
          <div className="mx-4 mt-3 flex items-start gap-2 rounded-[8px] border border-subtle bg-elev px-3 py-2 text-[12px] leading-relaxed"
            style={{ color: disconnected ? "var(--text-secondary)" : "rgb(var(--tone-red-400))" }}>
            {disconnected ? <Link2 size={13} className="mt-0.5 shrink-0" /> : <AlertCircle size={13} className="mt-0.5 shrink-0" />}
            <span className="min-w-0">{disconnected ? "Connect a Google account from the chip at the top right to see your calendar." : err}</span>
          </div>
        )}
        <Grid days={days} events={shown} now={now} open={open?.id ?? null} onOpen={(e) => setOpen((o) => (o?.id === e.id ? null : e))} />
        <AnimatePresence>{open && <Details e={open} onClose={() => setOpen(null)} />}</AnimatePresence>
      </div>
    </div>
  );
}
