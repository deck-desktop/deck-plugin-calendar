// The calendars in the left column: each can be hidden here, those added by their address can be removed and
// say when they could not be read, and a new one is added by its link (AddFeed.tsx).
import { AlertCircle, Check, X } from "lucide-react";
import { feedSite } from "./feeds";
import { AddFeed } from "./AddFeed";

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
  const group = (c?: Cal) => (c?.feed ? "Added by link" : c?.account);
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
              <button onClick={() => onToggle(c.name)} title={c.feed ? `Added by its link, from ${feedSite(c.feed)}` : undefined}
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
