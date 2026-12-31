import type { CSSProperties } from "react";
import { active, end, show, type Clock, type Item } from "../engine";

/** Puts items that overlap side by side. */
function lanes(items: Item[]): Map<string, number> {
  const free: number[] = [];
  const out = new Map<string, number>();
  for (const i of [...items].sort((a, b) => a.start - b.start || b.length - a.length)) {
    let lane = free.findIndex((t) => t <= i.start);
    if (lane < 0) lane = free.length;
    free[lane] = end(i);
    out.set(i.id, lane);
  }
  return out;
}

/**
 * The day as one length of cloth. A part that was shortened is drawn gathered. A part that can't move has a pin.
 * It is a picture of the list beside it, so screen readers skip it.
 */
export function Cloth({ items, plan, from, to, clock, across }: { items: Item[]; plan: Item[]; from: number; to: number; clock: Clock; across?: boolean }) {
  const shown = items.filter((i) => active(i) && i.length > 0 && i.start >= from && i.start < to);
  const lane = lanes(plan.filter((i) => i.length > 0 && i.start >= from && i.start < to));
  const count = Math.max(1, ...[...lane.values()].map((l) => l + 1));
  const at = (t: number) => ((t - from) / (to - from)) * 100;
  const hours = Array.from({ length: Math.floor(to / 60) - Math.ceil(from / 60) + 1 }, (_, k) => (Math.ceil(from / 60) + k) * 60);
  return (
    <div className={across ? "cloth across" : "cloth"} aria-hidden="true" style={{ "--lanes": count, "--hours": (to - from) / 60 } as CSSProperties}>
      {hours.map((h) => <span key={h} className="cloth-hour" style={{ "--at": `${at(h)}%` } as CSSProperties}>{show(h, clock).replace(":00", "")}</span>)}
      {shown.map((i) => {
        const old = plan.find((p) => p.id === i.id);
        const cut = old ? Math.max(0, 1 - i.length / old.length) : 0;
        const alone = ![...lane].some(([id, l]) => id !== i.id && l !== lane.get(i.id) && plan.some((p) => p.id === id && old && p.start < end(old) && end(p) > old.start));
        return (
          <div key={i.id} className="panel" data-pinned={i.fixed || undefined} data-cut={cut > 0 || undefined} data-moved={(old && old.start !== i.start) || undefined}
            style={{ "--at": `${at(i.start)}%`, "--len": `${((Math.min(end(i), to) - i.start) / (to - from)) * 100}%`, "--lane": lane.get(i.id) ?? 0, "--span": alone ? count : 1, "--pleat": `${Math.round(22 - cut * 26)}px` } as CSSProperties}>
            <span>{i.title}</span>
          </div>
        );
      })}
    </div>
  );
}
