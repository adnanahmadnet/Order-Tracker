"use client";

import Link from "next/link";
import { useState } from "react";
import type { OrderDesign } from "@/lib/orders";
import { Icon } from "./Icon";

const chip =
  "inline-flex min-h-8 items-center rounded-lg border border-rule bg-paper-2 px-2 py-0.5 text-sm font-medium break-all text-ink-2 hover:border-accent hover:bg-accent-soft hover:text-accent-deep";
const toggle =
  "inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg border border-accent/40 bg-accent-soft px-2 py-0.5 text-sm font-medium text-accent-deep hover:border-accent";

/**
 * A customer's design numbers on the Customers list: the top item's only, then "+3" shows the others next to it (and
 * folds them again). Each number opens the customer at the item that has it. `open` starts unfolded ("Show all design
 * numbers"). Everything sits above the card's own link.
 */
export function DesignChips({ orderId, designs, open = false }: { orderId: number; designs: OrderDesign[]; open?: boolean }) {
  const [all, setAll] = useState(open);
  if (designs.length === 0) return null;
  const more = designs.length - 1;
  return (
    <span className="relative z-10 flex min-w-0 flex-wrap items-center gap-1.5">
      {(all ? designs : designs.slice(0, 1)).map((d) => {
        const item = d.items[0];
        const names = d.items.map((i) => i.label).join(", ");
        return (
          <Link
            key={d.design}
            href={item ? `/admin/orders/${orderId}?item=${item.id}#item-${item.id}` : `/admin/orders/${orderId}`}
            title={names || undefined}
            aria-label={names ? `Design ${d.design}, ${names}` : `Design ${d.design}`}
            className={chip}
          >
            {d.design}
          </Link>
        );
      })}
      {more > 0 && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          aria-expanded={all}
          aria-label={all ? "Show only the first design number" : `Show ${more} more design number${more === 1 ? "" : "s"}`}
          title={all ? "Show less" : "Show all design numbers"}
          className={toggle}
        >
          {all ? <Icon name="chevron" className="h-4 w-4 rotate-90" /> : `+${more}`}
        </button>
      )}
    </span>
  );
}
