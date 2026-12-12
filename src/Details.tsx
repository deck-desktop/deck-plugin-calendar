// An event's details, in a sheet that slides in at the calendar's right: when, Join, how it repeats, where, the
// guests with each one's answer, its notes, your own answer, and a way to it in Google Calendar.
//
// Read only, deliberately. Editing, deleting and answering all need calendar write scope, which would mean a new
// consent screen for buttons nobody asked for yet.
import { useEffect } from "react";
import { motion } from "framer-motion";
import { AlignLeft, Check, ExternalLink, HelpCircle, MapPin, Minus, Repeat, Users, Video, X } from "lucide-react";
import { openExternal } from "../shim/bridge.js";
import type { CalEvent, Guest } from "./events";
import { colorOf, RED, toolBtn } from "./look";

const ANSWER: Record<Guest["status"], { icon: typeof Check; color: string; word: string } | null> = {
  accepted: { icon: Check, color: "rgb(var(--tone-green-400))", word: "Going" },
  declined: { icon: Minus, color: RED, word: "Declined" },
  tentative: { icon: HelpCircle, color: "rgb(var(--tone-amber-400))", word: "Maybe" },
  unknown: null,
};

export function Details({ e, onClose }: { e: CalEvent; onClose: () => void }) {
  const color = colorOf(e);
  // Defensive: `events` can come from a cache an older build wrote.
  const guests = e.guests ?? [];
  const going = guests.filter((g) => g.status === "accepted").length;
  const when = new Date(e.dayKey).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  const mine = guests.length ? ANSWER[e.status] : null;

  // Escape closes this, and only this: caught first, so the calendar behind stays open.
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") { ev.stopImmediatePropagation(); onClose(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return (
    <motion.div key={e.id} initial={{ x: 24, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.18, ease: "easeOut" }}
      className="absolute bottom-3 right-3 top-3 z-30 flex w-[340px] flex-col overflow-hidden rounded-[10px] border border-subtle shadow-2xl"
      style={{ background: "var(--bg-card)" }}>
      <div className="h-1 shrink-0" style={{ background: color }} />
      <div className="min-h-0 flex-1 overflow-y-auto scroll-thin p-5">
        <div className="flex items-start gap-2">
          <h2 className={"min-w-0 flex-1 break-words text-[16px] font-semibold leading-snug text-text-primary " + (e.status === "declined" ? "line-through opacity-70" : "")}>{e.title}</h2>
          <button onClick={onClose} title="Close" className={toolBtn + " -mr-1 -mt-0.5"}><X size={15} /></button>
        </div>
        <div className="mt-1 text-[12.5px] text-text-secondary">{when}{e.allDay ? " · all day" : ` · ${e.time} – ${e.end}`}</div>
        {e.calendar && (
          <div className="mt-1 flex items-center gap-1.5 text-[11.5px] text-text-muted"><span className="size-2 rounded-full" style={{ background: color }} />{e.calendar}{e.account && e.account !== e.calendar ? ` · ${e.account}` : ""}</div>
        )}

        {e.link && (
          <button onClick={() => void openExternal(e.link)}
            className="mt-4 flex h-9 w-full items-center justify-center gap-2 rounded-[8px] text-[13px] font-medium text-white transition hover:brightness-110"
            style={{ background: "var(--accent)" }}>
            <Video size={15} />Join
          </button>
        )}

        <div className="mt-4 space-y-2.5 text-[12.5px] text-text-secondary">
          {e.recurrence && <Row icon={Repeat}>{e.recurrence}</Row>}
          {e.location && <Row icon={MapPin}><span className="min-w-0 break-words">{e.location}</span></Row>}
          {guests.length > 0 && <Row icon={Users}>{guests.length} guest{guests.length === 1 ? "" : "s"}{going ? ` · ${going} going` : ""}</Row>}
          {!guests.length && e.organizer && <Row icon={Users}>{e.organizer}</Row>}
        </div>

        {guests.length > 0 && (
          <ul className="mt-2 space-y-1 pl-6">
            {guests.map((g, i) => {
              const a = ANSWER[g.status];
              return (
                <li key={`${g.name}-${i}`} className="flex items-center gap-2 text-[12.5px]">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full text-[9.5px] font-semibold text-text-secondary" style={{ background: "var(--bg-elev)" }}>
                    {g.name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("")}
                  </span>
                  <span className={"min-w-0 truncate " + (g.status === "declined" ? "text-text-muted line-through" : "text-text-primary")}>{g.name}</span>
                  {g.organizer && <span className="shrink-0 text-[11px] text-text-muted">organiser</span>}
                  {a && <a.icon size={12} className="ml-auto shrink-0" style={{ color: a.color }} />}
                </li>
              );
            })}
          </ul>
        )}

        {e.description && (
          <div className="mt-4 flex items-start gap-2.5 border-t border-subtle pt-3">
            <AlignLeft size={14} className="mt-0.5 shrink-0 text-text-muted" />
            <p className="min-w-0 whitespace-pre-wrap break-words text-[12.5px] leading-relaxed text-text-secondary">{e.description}</p>
          </div>
        )}
      </div>
      {(mine || e.url) && (
        <div className="flex shrink-0 items-center gap-2 border-t border-subtle px-5 py-3 text-[12px]">
          {mine && <span className="flex items-center gap-1.5" style={{ color: mine.color }}><mine.icon size={13} />You: {mine.word.toLowerCase()}</span>}
          {e.url && (
            <button onClick={() => void openExternal(e.url)}
              className="ml-auto flex h-7 items-center gap-1.5 rounded-[8px] border border-subtle px-2.5 text-text-secondary transition-colors hover:border-strong hover:text-text-primary">
              <ExternalLink size={12} />Open in Google Calendar
            </button>
          )}
        </div>
      )}
    </motion.div>
  );
}

function Row({ icon: I, children }: { icon: typeof Check; children: React.ReactNode }) {
  return <div className="flex items-start gap-2.5"><I size={14} className="mt-0.5 shrink-0 text-text-muted" />{children}</div>;
}
