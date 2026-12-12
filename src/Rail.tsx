// The calendar's left column: the next meeting today with its countdown and Join, the rest of today, a month to
// jump to any day, and the calendars, each of which can be hidden.
import { useEffect, useState } from "react";
import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock, Video } from "lucide-react";
import { openExternal } from "../shim/bridge.js";
import { monthCells, type CalEvent } from "./events";
import { colorOf, inMinutes, sameDay, toolBtn } from "./look";

export interface Cal { name: string; color: string; account: string }

export function Rail({ today, nowMin, picked, week, onPick, calendars, hidden, onToggle, onOpen }: {
  /** Today's events, timed ones only, and not declined. */
  today: CalEvent[]; nowMin: number;
  /** The day open in Day view, and the days on screen in either. */
  picked: Date | null; week: Date[];
  onPick: (d: Date) => void;
  calendars: Cal[]; hidden: string[]; onToggle: (name: string) => void;
  onOpen: (e: CalEvent) => void;
}) {
  const later = today.filter((e) => e.endMin > nowMin);
  const several = new Set(calendars.map((c) => c.account)).size > 1;
  const next = later[0];
  return (
    <aside className="flex w-[240px] shrink-0 flex-col gap-5 overflow-y-auto scroll-thin border-r border-subtle p-4" style={{ background: "var(--bg-panel)" }}>
      <div className="flex items-center gap-2 text-[13px] font-medium text-text-primary">
        <CalendarDays size={15} style={{ color: "var(--accent)" }} />Calendar
      </div>

      {next && (
        <div className="rounded-[8px] border border-subtle p-3" style={{ background: "var(--bg-card)" }}>
          <div className="flex items-center gap-1.5 text-[11.5px]" style={{ color: "var(--accent)" }}>
            <Clock size={12} />{next.startMin <= nowMin ? "Now" : inMinutes(next.startMin - nowMin)}
          </div>
          <button onClick={() => onOpen(next)} className="mt-1 block text-left text-[13.5px] font-medium leading-snug text-text-primary hover:underline">{next.title}</button>
          <div className="mt-0.5 text-[12px] text-text-secondary">
            {next.time} – {next.end}{next.guests?.length ? ` · ${next.guests.length} guest${next.guests.length === 1 ? "" : "s"}` : ""}
          </div>
          {next.link && (
            <button onClick={() => void openExternal(next.link)}
              className="mt-2.5 flex h-8 w-full items-center justify-center gap-1.5 rounded-[8px] text-[12.5px] font-medium text-white transition hover:brightness-110"
              style={{ background: "var(--accent)" }}>
              <Video size={14} />Join
            </button>
          )}
        </div>
      )}

      <div>
        <div className="mb-1.5 text-[12px] font-medium text-text-secondary">{next ? "Later today" : "Today"}</div>
        {later.slice(next ? 1 : 0).map((e) => (
          <button key={e.id} onClick={() => onOpen(e)} className="flex w-full items-center gap-2 rounded-[6px] px-1.5 py-1 text-left text-[12.5px] hover:bg-white/[0.04]">
            <span className="w-10 shrink-0 tabular-nums text-text-muted">{e.time}</span>
            <span className="size-1.5 shrink-0 rounded-full" style={{ background: colorOf(e) }} />
            <span className="truncate text-text-primary">{e.title}</span>
          </button>
        ))}
        {later.length < (next ? 2 : 1) && <div className="px-1.5 text-[12px] text-text-muted">{next ? "Nothing else today" : "No more meetings today"}</div>}
      </div>

      <Month picked={picked} week={week} onPick={onPick} />

      {calendars.length > 0 && (
        <div>
          <div className="mb-1.5 text-[12px] font-medium text-text-secondary">Calendars</div>
          {calendars.map((c, i) => {
            const on = !hidden.includes(c.name);
            // With several accounts, each one's calendars under its email, unless the first is named after it
            // (an account's own calendar is).
            const heading = several && c.account !== calendars[i - 1]?.account && c.name !== c.account;
            return (
              <div key={c.name}>
              {heading && <div className="truncate px-1.5 pb-0.5 pt-1.5 text-[11px] text-text-muted">{c.account}</div>}
              <button onClick={() => onToggle(c.name)} className="flex w-full items-center gap-2 rounded-[6px] px-1.5 py-1 text-left text-[12.5px] hover:bg-white/[0.04]">
                <span className="grid size-3.5 shrink-0 place-items-center rounded-[4px] border" style={{ borderColor: c.color, background: on ? c.color : "transparent" }}>
                  {on && <Check size={10} strokeWidth={3} color="#111" />}
                </span>
                <span className={"truncate " + (on ? "text-text-primary" : "text-text-muted")}>{c.name}</span>
              </button>
              </div>
            );
          })}
          <div className="mt-2 px-1.5 text-[11px] text-text-muted">Read only</div>
        </div>
      )}
    </aside>
  );
}

/** A month to jump from: today filled with the accent, the days on screen tinted, the picked day raised. */
function Month({ picked, week, onPick }: { picked: Date | null; week: Date[]; onPick: (d: Date) => void }) {
  const [at, setAt] = useState(() => new Date(week[0].getFullYear(), week[0].getMonth(), 1));
  // Follows the days on screen when they move into another month.
  const shownMonth = (picked ?? week[3]).getMonth(), shownYear = (picked ?? week[3]).getFullYear();
  useEffect(() => { setAt(new Date(shownYear, shownMonth, 1)); }, [shownMonth, shownYear]);
  const now = new Date();
  return (
    <div>
      <div className="mb-1 flex items-center">
        <span className="flex-1 text-[12px] font-medium text-text-secondary">{at.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</span>
        <button onClick={() => setAt(new Date(at.getFullYear(), at.getMonth() - 1, 1))} title="Previous month" className={toolBtn + " !size-6"}><ChevronLeft size={13} /></button>
        <button onClick={() => setAt(new Date(at.getFullYear(), at.getMonth() + 1, 1))} title="Next month" className={toolBtn + " !size-6"}><ChevronRight size={13} /></button>
      </div>
      <div className="grid grid-cols-7 text-center text-[10.5px] text-text-muted">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <div key={i} className="pb-1">{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-y-0.5 text-center text-[11.5px] tabular-nums">
        {monthCells(at.getFullYear(), at.getMonth()).map(({ date, inMonth }) => {
          const isToday = sameDay(date, now), isPicked = !!picked && sameDay(date, picked), onScreen = week.some((d) => sameDay(d, date));
          return (
            <button key={date.toDateString()} onClick={() => onPick(date)}
              className={"mx-auto grid size-[26px] place-items-center rounded-[6px] transition-colors " + (isToday ? "font-semibold text-white" : "hover:bg-white/[0.06] " + (inMonth ? "text-text-primary" : "text-text-muted opacity-50"))}
              style={isToday ? { background: "var(--accent)" } : isPicked ? { background: "var(--bg-elev)", boxShadow: "inset 0 0 0 1px var(--border-strong)" }
                : onScreen ? { background: "color-mix(in srgb, var(--accent) 10%, transparent)" } : undefined}>
              {date.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}
