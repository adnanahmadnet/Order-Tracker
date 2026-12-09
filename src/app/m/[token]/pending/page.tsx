import { LanguageButton } from "@/components/LanguageButton";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { PendingWork } from "@/components/PendingWork";
import { PageTitle } from "@/components/ui";
import { PinForm } from "@/components/PinForm";
import { itemRows, pendingWork } from "@/lib/item-search";
import { itemStageViews } from "@/lib/stages";
import { undoStageAction } from "../../actions";
import { linkState, requireMaster } from "@/lib/master-session";

export const dynamic = "force-dynamic";

/** For a master: the steps waiting for him, across all his orders. */
export default async function MasterPending({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string; done?: string; step?: string }> }) {
  const { token } = await params;
  const { e, done, step } = await searchParams;
  const state = await linkState(token);
  if (state === "invalid") return <p className="text-xl">This link is not valid. Ask the office for a new link.</p>;
  if (state === "need-pin") return <PinForm token={token} error={e} />;
  const master = (await requireMaster(token))!;
  const steps = pendingWork(master.id);
  // the step he has just finished here: shown at the top, as long as it can still be taken back
  const doneItem = done ? itemRows(master.id).find((r) => r.itemId === Number(done)) : undefined;
  const doneStep = doneItem ? itemStageViews(doneItem.itemId).find((s) => s.key === step && s.lastDone && s.completedBy === "master") : undefined;
  return (
    <div className="space-y-5">
      <Link href={`/m/${token}`} className="link inline-flex min-h-12 items-center gap-2 text-lg font-medium">
        <Icon name="arrow" className="h-4 w-4 rotate-180 rtl:rotate-0" /> Back
      </Link>
      <PageTitle icon="clock" large end={<LanguageButton />}>My pending work</PageTitle>
      {e === "not-finished" && <p role="alert" className="alert alert-error text-lg font-medium">Open the order to finish this step.</p>}
      {e === "undo-no" && <p role="alert" className="alert alert-error text-lg font-medium">This step cannot be undone now. Ask the office.</p>}
      {doneItem && doneStep && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl border border-ok/40 bg-ok-soft p-4">
          <Icon name="check" className="h-8 w-8 shrink-0 text-ok" />
          <div className="min-w-0 flex-1 basis-48">
            <p className="text-lg font-medium text-ok">Step finished.</p>
            <p className="text-base">
              <bdi translate="no">
                {doneItem.orderNumber}) {doneItem.customerName}
              </bdi>
            </p>
            <p className="text-base">
              {doneItem.label}: {doneStep.label}
            </p>
            {doneItem.status === "ready" && <p className="text-base">Finished. It is in your cart, ready to send.</p>}
          </div>
          <form action={undoStageAction}>
            <input type="hidden" name="token" value={token} />
            <input type="hidden" name="orderId" value={doneItem.orderId} />
            <input type="hidden" name="itemId" value={doneItem.itemId} />
            <input type="hidden" name="stageKey" value={doneStep.key} />
            <input type="hidden" name="from" value="pending" />
            <button className="btn btn-quiet gap-2">
              <Icon name="remake" className="h-5 w-5" /> Undo this step
            </button>
          </form>
        </div>
      )}
      {steps.length === 0 ? <p className="text-xl">Nothing is waiting for you.</p> : <PendingWork token={token} steps={steps} all />}
    </div>
  );
}
