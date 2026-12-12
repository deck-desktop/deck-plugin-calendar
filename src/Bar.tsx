// The calendar's top bar: the month and which days are on screen, the arrows and Today, Day or Week, how fresh
// the events are, Refresh and Close.
import { ChevronLeft, ChevronRight, RotateCw, X } from "lucide-react";
import { Segmented } from "../shim/ui.js";
import { ago, rangeLabel, toolBtn } from "./look";

export type View = "day" | "week";

export function Bar({ view, setView, days, isToday, fetched, busy, onMove, onToday, onRefresh, onClose }: {
  view: View; setView: (v: View) => void; days: Date[]; isToday: boolean; fetched: number | null; busy: boolean;
  onMove: (by: number) => void; onToday: () => void; onRefresh: () => void; onClose: () => void;
}) {
  const sub = view === "week"
    ? `${days[0].getDate()} – ${days[6].getDate()}`
    : `${days[0].toLocaleDateString(undefined, { weekday: "long" })} ${days[0].getDate()}`;
  return (
    <div className="flex h-14 shrink-0 items-center gap-3 border-b border-subtle px-4">
      <div className="flex min-w-0 items-baseline gap-2">
        <h1 className="truncate text-[15px] font-semibold text-text-primary">{rangeLabel(days)}</h1>
        <span className="shrink-0 text-[12.5px] text-text-muted">{sub}</span>
      </div>
      <span className="flex items-center gap-0.5">
        <button onClick={() => onMove(-1)} title={view === "week" ? "Previous week" : "Previous day"} className={toolBtn}><ChevronLeft size={15} /></button>
        <button onClick={() => onMove(1)} title={view === "week" ? "Next week" : "Next day"} className={toolBtn}><ChevronRight size={15} /></button>
      </span>
      <button onClick={onToday} disabled={isToday}
        className="flex h-7 items-center rounded-[8px] border border-subtle px-2.5 text-[12px] text-text-secondary transition-colors hover:border-strong hover:text-text-primary disabled:opacity-50">
        Today
      </button>
      <span className="ml-auto flex items-center gap-3">
        <Segmented value={view} onChange={setView} layoutId="calendar-view"
          options={[{ value: "day", label: "Day" }, { value: "week", label: "Week" }]} />
        {fetched && <span className="text-[11px] text-text-muted">Updated {ago(fetched)}</span>}
        <span className="flex items-center gap-0.5">
          <button onClick={onRefresh} disabled={busy} title="Refresh" className={toolBtn}>
            <RotateCw size={14} className={busy ? "animate-spin" : ""} />
          </button>
          <button onClick={onClose} title="Close (Esc)" className={toolBtn}><X size={15} /></button>
        </span>
      </span>
    </div>
  );
}
