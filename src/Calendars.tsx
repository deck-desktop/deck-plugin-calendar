// The calendars in the left column: each can be hidden here, those added by their address can be removed and
// say when they could not be read, and a new one is added by pasting its secret iCal address.
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Check, Plus, X } from "lucide-react";
import { addFeed, feedSite } from "./feeds";

export interface Cal {
  name: string; color: string; account: string;
  /** The address of a calendar added by it; absent for a Google account's. */
  feed?: string;
  /** Why it could not be read at the last try. */
  error?: string;
}

export function Calendars({ calendars, hidden, onToggle, onRemove, onAdded }: {
  calendars: Cal[]; hidden: string[]; onToggle: (name: string) => void;
  onRemove: (c: Cal) => void; onAdded: () => void;
}) {
  // Each account's calendars together, then those added by their address.
  const group = (c?: Cal) => (c?.feed ? "Added by address" : c?.account);
  const several = new Set(calendars.map(group)).size > 1;
  return (
    <div>
      <div className="mb-1.5 text-[12px] font-medium text-text-secondary">Calendars</div>
      {calendars.map((c, i) => {
        const on = !hidden.includes(c.name);
        // With several groups, each under its name, unless an account's first calendar is named after it (its
        // own calendar is).
        const heading = several && group(c) !== group(calendars[i - 1]) && (!!c.feed || c.name !== c.account);
        return (
          <div key={c.name}>
            {heading && <div className="truncate px-1.5 pb-0.5 pt-1.5 text-[11px] text-text-muted">{group(c)}</div>}
            <div className="group flex items-center rounded-[6px] hover:bg-white/[0.04]">
              <button onClick={() => onToggle(c.name)} title={c.feed ? `Added by its address, from ${feedSite(c.feed)}` : undefined}
                className="flex min-w-0 flex-1 items-center gap-2 px-1.5 py-1 text-left text-[12.5px]">
                <span className="grid size-3.5 shrink-0 place-items-center rounded-[4px] border" style={{ borderColor: c.color, background: on ? c.color : "transparent" }}>
                  {on && <Check size={10} strokeWidth={3} color="#111" />}
                </span>
                <span className={"truncate " + (on ? "text-text-primary" : "text-text-muted")}>{c.name}</span>
                {c.error && <span title={c.error} className="shrink-0" style={{ color: "rgb(var(--tone-red-400))" }}><AlertCircle size={12} /></span>}
              </button>
              {c.feed && (
                <button onClick={() => onRemove(c)} title={`Remove ${c.name}`}
                  className="mr-1 grid size-5 shrink-0 place-items-center rounded-[4px] text-text-muted opacity-0 transition-opacity hover:text-[rgb(var(--tone-red-400))] group-hover:opacity-100 focus-visible:opacity-100">
                  <X size={12} />
                </button>
              )}
            </div>
            {c.error && <div className="px-1.5 pb-1 pl-7 text-[11px]" style={{ color: "rgb(var(--tone-red-400))" }}>{c.error}</div>}
          </div>
        );
      })}
      <AddFeed onAdded={onAdded} />
      <div className="mt-2 px-1.5 text-[11px] text-text-muted">Read only</div>
    </div>
  );
}

/** "Add by address", which folds open into a field for the calendar's secret iCal address. */
function AddFeed({ onAdded }: { onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const close = () => { setOpen(false); setAddress(""); setErr(""); };
  const add = async () => {
    setBusy(true); setErr("");
    try { await addFeed(address); close(); onAdded(); }
    catch (e) { setErr(e instanceof Error ? e.message : "That calendar could not be added."); }
    setBusy(false);
  };

  return (
    <div>
      {!open && (
        <button onClick={() => setOpen(true)} className="mt-1 flex w-full items-center gap-2 rounded-[6px] px-1.5 py-1 text-left text-[12.5px] text-text-muted hover:bg-white/[0.04] hover:text-text-primary">
          <Plus size={14} className="shrink-0" />Add by address
        </button>
      )}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }} className="overflow-hidden">
            <form className="mt-1.5 flex flex-col gap-1.5 px-1.5" onSubmit={(e) => { e.preventDefault(); if (address.trim() && !busy) void add(); }}>
              <input autoFocus value={address} onChange={(e) => setAddress(e.target.value)} placeholder="https:// or webcal:// address"
                onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } }}
                className="h-8 w-full rounded-[8px] border border-subtle bg-transparent px-2.5 text-[12px] text-text-primary outline-none placeholder:text-text-muted focus:border-[var(--accent)]" />
              <div className="text-[11px] leading-snug text-text-muted">
                The calendar's secret address in iCal format, from its settings in Google Calendar, Outlook or iCloud.
                Anyone with it can read the calendar, so Deck shows only where it is from.
              </div>
              {err && <div className="text-[11px]" style={{ color: "rgb(var(--tone-red-400))" }}>{err}</div>}
              <div className="flex gap-1.5">
                <button type="submit" disabled={!address.trim() || busy}
                  className="h-7 flex-1 rounded-[8px] text-[12px] font-medium text-white transition hover:brightness-110 disabled:opacity-50" style={{ background: "var(--accent)" }}>
                  {busy ? "Reading it…" : "Add calendar"}
                </button>
                <button type="button" onClick={close} className="h-7 rounded-[8px] border border-subtle px-2.5 text-[12px] text-text-secondary hover:text-text-primary">Cancel</button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
