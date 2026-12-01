"use client";

import Link from "next/link";
import { useState } from "react";
import type { OrderDesign } from "@/lib/items";
import { Icon } from "./Icon";

const chip = "inline-flex items-center rounded-lg border border-rule bg-paper-2 font-medium break-all text-ink-2 hover:border-accent hover:bg-accent-soft hover:text-accent-deep";
const toggle = "inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-accent/40 bg-accent-soft font-medium text-accent-deep hover:border-accent";

/**
 * An order's design numbers, on the Customers list and on the master's screens: the top item's only, then "+3" shows the
 * others next to it (and folds them again). Each number opens the order (`href`) at the item that has it. `open` starts
 * unfolded ("Show all design numbers"). Everything sits above a card's own link. `master`: bigger to tap, and its words
 * are ones the language lists have.
 */
export function DesignChips({ href, designs, open = false, master = false }: { href: string; designs: OrderDesign[]; open?: boolean; master?: boolean }) {
  const [all, setAll] = useState(open);
  if (designs.length === 0) return null;
  const more = designs.length - 1;
  const size = master ? "min-h-11 px-3 py-1 text-base" : "min-h-8 px-2 py-0.5 text-sm";
  return (
    <span className="relative z-10 flex min-w-0 flex-wrap items-center gap-1.5">
      {(all ? designs : designs.slice(0, 1)).map((d) => {
        const item = d.items[0];
        const names = d.items.map((i) => i.label).join(", ");
        return (
          <Link
            key={d.design}
            href={item ? `${href}?item=${item.id}#item-${item.id}` : href}
            title={master ? undefined : names || undefined}
            aria-label={master ? undefined : names ? `Design ${d.design}, ${names}` : `Design ${d.design}`}
            className={`${chip} ${size}`}
          >
            <bdi translate="no">{d.design}</bdi>
          </Link>
        );
      })}
      {more > 0 && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          aria-expanded={all}
          aria-label={master ? (all ? "Show less" : "Show all design numbers") : all ? "Show only the first design number" : `Show ${more} more design number${more === 1 ? "" : "s"}`}
          title={all ? "Show less" : "Show all design numbers"}
          className={`${toggle} ${size} ${master ? "min-w-12" : ""}`}
        >
          {all ? <Icon name="chevron" className="h-4 w-4 rotate-90" /> : <bdi translate="no">+{more}</bdi>}
        </button>
      )}
    </span>
  );
}
