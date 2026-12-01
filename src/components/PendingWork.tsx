import Link from "next/link";
import { btnPrimary, fmtDay } from "./ui";
import { PhotoUpload } from "./PhotoUpload";
import { StepPicture } from "./StepPicture";
import { daysUntil } from "@/lib/colour";
import { completeStageAction } from "@/app/m/actions";
import { Icon } from "./Icon";
import { DesignChips } from "./DesignChips";
import type { PendingStep } from "@/lib/item-search";

const SHOWN = 6;

/**
 * For a master: what is waiting for him, one card for each order (customer, design number, due date) with a line for each item inside (the step it is at),
 * nearest due date first. When the step takes a photo, "Take photo" opens the camera straight away, and "Mark complete"
 * finishes the step right here (the same rules as on the order page).
 */
export function PendingWork({ token, steps, all = false }: { token: string; steps: PendingStep[]; all?: boolean }) {
  if (steps.length === 0) return null;
  // one card for each ORDER (its items' steps inside), nearest due date first (the list is already in that order)
  const orders: { orderId: number; first: PendingStep; steps: PendingStep[] }[] = [];
  for (const st of steps) {
    const o = orders.find((x) => x.orderId === st.orderId);
    if (o) o.steps.push(st);
    else orders.push({ orderId: st.orderId, first: st, steps: [st] });
  }
  const late = orders.filter((o) => daysUntil(o.first.karigarDueDate) < 0).length;
  const soon = orders.filter((o) => {
    const d = daysUntil(o.first.karigarDueDate);
    return d >= 0 && d <= 7;
  }).length;
  return (
    <section className="space-y-3" aria-label="My pending work">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        {!all && <h2 className="text-2xl font-medium">My pending work</h2>}
        <Link href={`/m/${token}/items?due=7`} className="link text-base font-medium">
          {late > 0 ? `${late} late, ` : ""}
          {soon} due this week
        </Link>
      </div>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {(all ? orders : orders.slice(0, SHOWN)).map((o) => {
          const s = o.first;
          const left = daysUntil(s.karigarDueDate);
          return (
            <li key={o.orderId} className="panel space-y-2">
              <Link href={`/m/${token}/orders/${o.orderId}`} className="block">
                <p className="text-xl font-medium leading-snug">
                  #{s.orderNumber} - <bdi translate="no">{s.customerName}</bdi>
                </p>
                <p className={`text-base font-medium ${left < 0 ? "text-thread" : ""}`}>
                  {left < 0 ? `Late by ${-left} day${left === -1 ? "" : "s"}` : `Due ${fmtDay(s.karigarDueDate)}`}
                </p>
              </Link>
              {s.designs.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base text-muted">Design:</span>
                  <DesignChips href={`/m/${token}/orders/${o.orderId}`} designs={s.designs} master />
                </div>
              )}
              {!s.confirmed && <p className="text-base text-muted">Open the order and confirm it first.</p>}
              <ul className="space-y-2">
                {o.steps.map((x) => (
                  <li key={x.itemId} className="space-y-2 border-t border-rule-2 pt-2">
                    <Link href={`/m/${token}/orders/${o.orderId}`} className="flex items-center gap-3">
                      <StepPicture label={x.stepLabel} />
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-lg font-medium leading-snug">
                          {x.label}: {x.stepLabel}
                        </p>
                        {x.ownDesign && (
                          <p className="text-base text-muted">
                            Design: <bdi translate="no">{x.ownDesign}</bdi>
                          </p>
                        )}
                      </div>
                    </Link>
                    {x.confirmed && x.photoRule !== "none" && (
                      <PhotoUpload endpoint={`/api/m/${token}/photos`} fields={{ itemId: String(x.itemId), stageKey: x.stepKey }} label="Take photo" camera quiet />
                    )}
                    {x.canComplete && (
                      <form action={completeStageAction}>
                        <input type="hidden" name="token" value={token} />
                        <input type="hidden" name="orderId" value={x.orderId} />
                        <input type="hidden" name="itemId" value={x.itemId} />
                        <input type="hidden" name="stageKey" value={x.stepKey} />
                        <input type="hidden" name="from" value="pending" />
                        <button className={`${btnPrimary} w-full gap-2`}>
                          <Icon name="check" className="h-5 w-5" /> Mark complete
                        </button>
                      </form>
                    )}
                    {x.confirmed && x.blocked && (
                      <p className="text-base text-muted">
                        {x.blocked === "approval" ? "Waiting for approval" : x.blocked === "photo" ? "Add a photo to finish this step." : "Open the order to finish this step."}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
      {!all && orders.length > SHOWN && (
        <Link href={`/m/${token}/pending`} className="link inline-flex min-h-12 items-center text-lg font-medium">
          See all {orders.length} pending orders
        </Link>
      )}
    </section>
  );
}
