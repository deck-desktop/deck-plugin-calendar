// "Add by link": a dialog over the calendar that says where each calendar app keeps its private link, and
// takes it.
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ExternalLink, Plus, X } from "lucide-react";
import { openExternal } from "../shim/bridge.js";
import { createPortal } from "../shim/react-dom.js";
import { addFeed } from "./feeds";

const RED = "rgb(var(--tone-red-400))";

/** Where each app keeps the link, as the steps to follow there. */
const SOURCES = [
  {
    id: "google", label: "Google",
    open: { label: "Open Google Calendar settings", url: "https://calendar.google.com/calendar/r/settings" },
    steps: [
      "Under Settings for my calendars, pick the calendar.",
      "Go to Integrate calendar.",
      "Copy Secret address in iCal format (not the public one).",
    ],
  },
  {
    id: "outlook", label: "Outlook",
    open: { label: "Open Outlook calendar settings", url: "https://outlook.live.com/calendar/0/options/calendar/SharedCalendars" },
    steps: [
      "Under Publish a calendar, pick the calendar and Can view all details.",
      "Select Publish.",
      "Copy the ICS link. For a work account, the same page is in Outlook on the web.",
    ],
  },
  {
    id: "icloud", label: "iCloud",
    steps: [
      "In Calendar on an iPhone, a Mac or iCloud.com, open the calendar's sharing.",
      "Turn on Public Calendar.",
      "Copy the link that starts with webcal://.",
    ],
  },
] as const;

export function AddFeed({ onAdded }: { onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="mt-1 flex w-full items-center gap-2 rounded-[6px] px-1.5 py-1 text-left text-[12.5px] text-text-muted hover:bg-white/[0.04] hover:text-text-primary">
        <Plus size={14} className="shrink-0" />Add by link
      </button>
      {createPortal(
        <AnimatePresence>{open && <Dialog onClose={() => setOpen(false)} onAdded={onAdded} />}</AnimatePresence>,
        document.body,
      )}
    </>
  );
}

function Dialog({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const [source, setSource] = useState<(typeof SOURCES)[number]["id"]>("google");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const s = SOURCES.find((x) => x.id === source)!;

  // Escape closes this alone: caught first, so the calendar behind stays open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const add = async () => {
    setBusy(true); setErr("");
    try { await addFeed(address); onClose(); onAdded(); }
    catch (e) { setErr(e instanceof Error ? e.message : "That calendar could not be added."); setBusy(false); }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }}
      className="fixed inset-0 z-[160] flex items-center justify-center bg-black/40"
      onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <motion.form initial={{ opacity: 0, scale: 0.97, y: 6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: 6 }}
        transition={{ duration: 0.16, ease: "easeOut" }}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); if (address.trim() && !busy) void add(); }}
        className="w-[440px] max-w-[92vw] overflow-hidden rounded-[12px] border border-subtle bg-card shadow-2xl">
        <div className="flex items-start gap-3 px-5 pb-1 pt-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold text-text-primary">Add a calendar by its link</h2>
            <p className="mt-1 text-[12px] leading-relaxed text-text-secondary">
              Calendar apps give each calendar a private link that other apps can read it from. Paste it here and the
              calendar shows beside your Google accounts, read only.
            </p>
          </div>
          <button type="button" onClick={onClose} title="Close" className="grid size-7 shrink-0 place-items-center rounded-[6px] text-text-muted hover:bg-white/5 hover:text-text-primary">
            <X size={15} />
          </button>
        </div>

        <div className="px-5 pt-3">
          <div className="text-[11.5px] font-medium text-text-secondary">Where to find it</div>
          <div className="mt-1.5 flex gap-1 rounded-[8px] p-0.5" style={{ background: "var(--bg-elev)" }}>
            {SOURCES.map((x) => (
              <button key={x.id} type="button" onClick={() => setSource(x.id)}
                className={"h-7 flex-1 rounded-[6px] text-[12px] transition-colors " + (x.id === source ? "bg-card font-medium text-text-primary shadow-sm" : "text-text-muted hover:text-text-primary")}>
                {x.label}
              </button>
            ))}
          </div>
          <ol className="mt-2.5 flex flex-col gap-1.5">
            {"open" in s && (
              <li className="flex gap-2 text-[12px] leading-snug text-text-primary">
                <span className="w-4 shrink-0 tabular-nums text-text-muted">1</span>
                <button type="button" onClick={() => void openExternal(s.open.url).catch((e) => console.warn("[calendar] opening the settings page failed", e))}
                  className="inline-flex items-center gap-1 text-left hover:underline" style={{ color: "var(--accent)" }}>
                  {s.open.label}<ExternalLink size={11} />
                </button>
              </li>
            )}
            {s.steps.map((step, i) => (
              <li key={step} className="flex gap-2 text-[12px] leading-snug text-text-primary">
                <span className="w-4 shrink-0 tabular-nums text-text-muted">{i + ("open" in s ? 2 : 1)}</span>{step}
              </li>
            ))}
          </ol>
        </div>

        <div className="px-5 pt-4">
          <label className="text-[11.5px] font-medium text-text-secondary" htmlFor="calendar-feed-address">Calendar link</label>
          <input id="calendar-feed-address" autoFocus value={address} onChange={(e) => { setAddress(e.target.value); setErr(""); }}
            placeholder="https://…  or  webcal://…" spellCheck={false}
            className="mt-1.5 h-9 w-full rounded-[8px] border border-subtle bg-transparent px-3 text-[12.5px] text-text-primary outline-none placeholder:text-text-muted focus:border-[var(--accent)]" />
          {err
            ? <div className="mt-1.5 text-[11.5px]" style={{ color: RED }}>{err}</div>
            : <div className="mt-1.5 text-[11.5px] leading-snug text-text-muted">Anyone with this link can read the calendar. Deck keeps it on this computer and shows only the site it is from.</div>}
        </div>

        <div className="mt-4 flex justify-end gap-2 border-t border-subtle px-5 py-3">
          <button type="button" onClick={onClose} className="h-8 rounded-[8px] border border-subtle px-3 text-[12.5px] text-text-secondary hover:text-text-primary">Cancel</button>
          <button type="submit" disabled={!address.trim() || busy}
            className="h-8 rounded-[8px] px-4 text-[12.5px] font-medium text-white transition hover:brightness-110 disabled:opacity-50" style={{ background: "var(--accent)" }}>
            {busy ? "Checking the link…" : "Add calendar"}
          </button>
        </div>
      </motion.form>
    </motion.div>
  );
}
