// The days on screen as columns, the way Google Calendar draws them: a heading per day, a band for all-day events
// (drawn only when one is in it), and the hours, with each timed event placed in its day and a line at the time now.
import { useEffect, useMemo, useRef } from "react";
import { Video } from "lucide-react";
import { layout, type CalEvent } from "./events";
import { colorOf, DAY_PX, HOUR_PX, LINE, RED, sameDay, WEEKDAYS } from "./look";

export function Grid({ days, events, now, open, onOpen }: {
  days: Date[]; events: CalEvent[]; now: Date; open: string | null; onOpen: (e: CalEvent) => void;
}) {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const scroller = useRef<HTMLDivElement>(null);
  // Open on the working day rather than at midnight: two hours above "now". Only on mount, or it would pull the
  // view back while the user scrolls.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = Math.max(0, (nowMin / 60 - 2) * HOUR_PX);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const byDay = useMemo(() => {
    const m = new Map<string, CalEvent[]>();
    for (const e of events) { if (!m.has(e.dayKey)) m.set(e.dayKey, []); m.get(e.dayKey)!.push(e); }
    return m;
  }, [events]);
  const allDay = days.map((d) => (byDay.get(d.toDateString()) ?? []).filter((e) => e.allDay));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Outside the scroller so they stay put while the hours scroll. */}
      <div className="flex shrink-0 border-b border-subtle pr-[var(--sb)] [--sb:10px]">
        <div className="w-14 shrink-0" />
        {days.map((d) => {
          const today = sameDay(d, now), weekend = d.getDay() === 0 || d.getDay() === 6;
          return (
            <div key={d.toDateString()} className="flex min-w-0 flex-1 items-center gap-1.5 border-l px-2.5 py-2" style={{ borderColor: LINE }}>
              <span className="text-[11.5px]" style={{ color: today ? "var(--accent)" : weekend ? "var(--text-muted)" : "var(--text-secondary)" }}>{WEEKDAYS[d.getDay()]}</span>
              <span className="grid h-6 min-w-6 place-items-center rounded-[6px] px-1 text-[13px] font-semibold tabular-nums"
                style={today ? { background: "var(--accent)", color: "#fff" } : { color: weekend ? "var(--text-muted)" : "var(--text-primary)" }}>
                {d.getDate()}
              </span>
            </div>
          );
        })}
      </div>

      {allDay.some((r) => r.length) && (
        <div className="flex shrink-0 border-b border-subtle pr-[var(--sb)] [--sb:10px]">
          <div className="w-14 shrink-0 pr-2 pt-1.5 text-right text-[10.5px] text-text-muted">All day</div>
          {days.map((d, i) => (
            <div key={d.toDateString()} className="min-w-0 flex-1 space-y-0.5 border-l p-1" style={{ borderColor: LINE }}>
              {allDay[i].map((e) => (
                <button key={e.id} title={e.title} onClick={() => onOpen(e)}
                  className={"block h-[22px] w-full truncate rounded-[6px] px-2 text-left text-[11.5px] font-medium " + (e.status === "declined" ? "line-through opacity-60" : "")}
                  style={{ background: `${colorOf(e)}26`, color: colorOf(e), boxShadow: open === e.id ? `0 0 0 1.5px ${colorOf(e)}` : undefined }}>
                  {e.title}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto scroll-thin">
        <div className="relative flex" style={{ height: DAY_PX }}>
          <div className="w-14 shrink-0">
            {Array.from({ length: 24 }, (_, h) => (
              <div key={h} className="relative" style={{ height: HOUR_PX }}>
                {h > 0 && <span className="absolute -top-1.5 right-2 text-[10.5px] tabular-nums text-text-muted">{String(h).padStart(2, "0")}:00</span>}
              </div>
            ))}
          </div>
          {days.map((d) => {
            const timed = (byDay.get(d.toDateString()) ?? []).filter((e) => !e.allDay);
            const slots = layout(timed);
            const today = sameDay(d, now), before = !today && d < now, weekend = d.getDay() === 0 || d.getDay() === 6;
            return (
              <div key={d.toDateString()} className="relative min-w-0 flex-1 border-l"
                style={{ borderColor: LINE, background: weekend ? "rgb(var(--overlay-rgb) / 0.012)" : undefined }}>
                {/* One hairline per hour, as a gradient rather than 24 bordered divs whose borders meet and read as two. */}
                <div className="absolute inset-0" style={{ backgroundImage: `linear-gradient(to bottom, ${LINE} 1px, transparent 1px)`, backgroundSize: `100% ${HOUR_PX}px` }} />
                {timed.map((e) => {
                  const s = slots.get(e.id) ?? { left: 0, width: 1 };
                  return <Block key={e.id} e={e} left={s.left} width={s.width} past={before || (today && e.endMin <= nowMin)} on={open === e.id} onOpen={onOpen} />;
                })}
                {today && (
                  <div className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: (nowMin / 60) * HOUR_PX }}>
                    <span className="-ml-1 size-2 rounded-full" style={{ background: RED }} />
                    <span className="h-px flex-1" style={{ background: RED }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** One timed event in its day: tinted in its calendar's colour, struck through when declined, a dashed edge when
 *  the answer is maybe, faded once over. */
function Block({ e, left, width, past, on, onOpen }: {
  e: CalEvent; left: number; width: number; past: boolean; on: boolean; onOpen: (e: CalEvent) => void;
}) {
  const color = colorOf(e);
  const height = Math.max((e.endMin - e.startMin) / 60 * HOUR_PX - 2, 20);
  // Under about half an hour there is no room for a second line, so the time sits beside the title.
  const short = height < 36;
  const declined = e.status === "declined", maybe = e.status === "tentative";
  const detail = [e.time && `${e.time}–${e.end}`, e.location, e.attendees > 1 && `${e.attendees} people`].filter(Boolean).join(" · ");
  return (
    <button onClick={() => onOpen(e)} title={detail ? `${e.title}\n${detail}` : e.title}
      // Inline: these are computed pixel values, which Tailwind's content scan never sees.
      style={{
        position: "absolute", top: (e.startMin / 60) * HOUR_PX + 1, height,
        left: `calc(${left * 100}% + 3px)`, width: `calc(${width * 100}% - 6px)`,
        background: declined ? "transparent" : `${color}${past ? "14" : "22"}`,
        border: `1px ${maybe ? "dashed" : "solid"} ${declined ? "var(--border-strong)" : `${color}${past ? "30" : "55"}`}`,
        boxShadow: on ? `0 0 0 2px var(--bg-card), 0 0 0 3.5px ${color}` : undefined,
        opacity: past ? 0.6 : 1, color,
      }}
      className="overflow-hidden rounded-[6px] text-left transition-[filter] hover:brightness-125">
      <span className={"flex h-full gap-1.5 px-2 " + (short ? "items-center" : "flex-col pt-1")}>
        <span className="flex min-w-0 items-center gap-1">
          <span className={"truncate text-[11.5px] font-medium leading-tight " + (declined ? "text-text-muted line-through" : "text-text-primary")}>{e.title}</span>
          {e.link && !declined && <Video size={11} className="shrink-0" />}
        </span>
        <span className="shrink-0 text-[10.5px] tabular-nums leading-tight" style={{ color: declined ? "var(--text-muted)" : color }}>
          {e.time}{short ? "" : ` – ${e.end}`}
        </span>
      </span>
    </button>
  );
}
