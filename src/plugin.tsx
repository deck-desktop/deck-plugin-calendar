// The Calendar: a week or a day, the way Google Calendar draws them, in a modal over the app.
//
// No tab. The grid is a thing you glance at and dismiss, not a place you navigate to and stay —
// so it opens over whatever you were doing (from the footer readout or the command palette) and
// closes again. What is always on screen is the footer readout: the next meeting and its Join
// button, which is the part you act on.
//
// Deck contributes the Google account and a token; everything calendar-shaped is here. The
// account is Deck's because a refresh token is access to a whole Google account and does not
// belong in a plugin bundle — but the API calls, the event shape and this grid are the plugin's,
// and someone else could write a different one against the same token.
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { CalendarDays, Video } from "lucide-react";
import { googleAccount, openExternal } from "../shim/bridge.js";
import { createPortal } from "../shim/react-dom.js";
import { listen } from "../shim/event.js";
import { StatusItem } from "../shim/ui.js";
import { currentIndex, until, type CalEvent } from "./events";
import { clearCache, forgetAccount, readCache, weekKey } from "./api";
import { Calendar } from "./Calendar";
import { checkReminders, isOpen, setOpen as setModalOpen, subscribe, TICK_MS } from "./store";

/**
 * The modal the grid lives in.
 *
 * Portalled to <body>, so no transformed or clipped ancestor of the Provider can trap it. The
 * z-index sits below the toast stack's z-[200] so a reminder still paints over an open calendar.
 *
 * Escape closes it; with an event's details open, the details catch it first and close alone.
 */
function Modal() {
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") setModalOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/50"
      onClick={() => setModalOpen(false)}>
      {/* Stop the click from reaching the backdrop, or every click inside the grid closes it. */}
      <div onClick={(e) => e.stopPropagation()}
        // Grows with the window instead of stopping at a fixed ceiling: seven day columns is the
        // layout that most wants width, and 1100px left half a large screen empty. The 94vw
        // floor still keeps it off the edges, and 1600px stops it becoming a wall of grid.
        className="flex h-[88vh] w-[min(1600px,94vw)] flex-col overflow-hidden rounded-[8px] border border-subtle shadow-2xl"
        style={{ background: "var(--bg-card)" }}>
        <Calendar />
      </div>
    </div>,
    document.body,
  );
}

/**
 * Where the modal is rendered, and where the reminder loop runs.
 *
 * The loop is here rather than at module scope because re-importing a plugin runs module scope
 * again — a reload would leave the old interval running with no handle to clear it. A Provider
 * unmounts on reload, so its cleanup does the right thing. It is not in `Status` either: footer
 * readouts can be switched off in Settings, and reminders should not stop because the readout
 * was hidden.
 */
export function Provider({ children }: { children: ReactNode }) {
  const open = useSyncExternalStore(subscribe, isOpen);

  useEffect(() => {
    // Immediately as well as on the interval: Deck started four minutes before a meeting should
    // say so now, not at the next minute boundary.
    void checkReminders();
    const t = setInterval(() => void checkReminders(), TICK_MS);
    return () => clearInterval(t);
  }, []);

  // Disconnecting the Google account throws the cached week away.
  //
  // The cache holds meeting titles, attendee counts and join links fetched with that account, so
  // keeping them after a disconnect would leave Google data on disk with no account attached —
  // and Deck's privacy policy says a disconnect removes the data, not just the credential. Deck
  // cannot clear this itself: the cache is the plugin's, under the plugin's own config key, and
  // the backend knowing that key would put plugin knowledge into Rust. The event is the seam.
  //
  // The same event fires on sign-IN, where clearing would throw away a week the grid may have
  // just fetched. Deck says which account went (`account` null: all of them); a Deck from before
  // several accounts says nothing, and there `googleAccount()` is null only when disconnected.
  useEffect(() => {
    const un = listen<{ account: string | null; removed: boolean } | null>("google-auth-changed", (ev) => {
      const p = ev.payload;
      if (p) { if (p.removed) void (p.account ? forgetAccount(p.account) : clearCache()); return; }
      void googleAccount().then((a) => { if (!a) void clearCache(); }).catch((e) => console.warn("[calendar] account check failed", e));
    });
    return () => { void un.then((f) => f()); };
  }, []);

  return (
    <>
      {children}
      {open && <Modal />}
    </>
  );
}

/**
 * The footer readout: the next meeting, and the one button worth having on it.
 *
 * This is what replaces the tab. The countdown is the part you act on, so it is always visible;
 * the grid behind it is one click away and otherwise out of the way.
 */
export function Status() {
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  // Read from the cache the grid and the reminder loop both write, so all three agree. Re-read
  // on the tick because the loop refreshes it in the background.
  useEffect(() => {
    let alive = true;
    void readCache().then((c) => {
      if (alive && c && c.week === weekKey(0)) setEvents(c.events);
    }).catch(() => {});
    return () => { alive = false; };
  }, [now]);

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const today = events.filter((e) => e.dayKey === now.toDateString());
  const idx = currentIndex(today, nowMin);
  const next = idx >= 0 ? today[idx] : null;

  // Cut here because the label is plain text: a long meeting title would otherwise push the rest
  // of the footer aside. The full title is in the tooltip.
  const name = next && next.title.length > 16 ? next.title.slice(0, 15) + "…" : next?.title;

  return (
    <div className="flex items-center">
      <StatusItem
        icon={<CalendarDays />}
        color="var(--text-secondary)"
        label={name ?? "No meetings"}
        detail={next ? until(next, nowMin) : undefined}
        title={next ? `${next.title} — open the calendar` : "Open the calendar"}
        onClick={() => setModalOpen(true)}
      />
      {next?.link && (
        // Beside the readout rather than inside it: a button cannot hold another button.
        <button onClick={() => void openExternal(next.link)} title="Join"
          className="flex h-[22px] items-center rounded-[4px] px-1.5 transition-colors hover:bg-white/[0.06]"
          style={{ color: "var(--accent)" }}>
          <Video size={13} />
        </button>
      )}
    </div>
  );
}

/** Palette entries, so the calendar is reachable with the footer readout switched off. */
export function commands() {
  return [
    { id: "open", title: "Calendar: open", run: () => setModalOpen(true) },
    { id: "reminders", title: "Calendar: check for reminders now",
      run: () => { void checkReminders(); } },
  ];
}

// A pane as well as the footer's modal, so the + offers it, on the phone too.
export const PaneView = () => <Calendar />;

// Its tab on Deck's phone app: the week's days and their events, drawn for a phone (mobile/Mobile.tsx).
export { Mobile } from "./mobile/Mobile";
