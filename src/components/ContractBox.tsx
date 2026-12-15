import Link from "next/link";
import { setReviewOrderAction } from "@/app/admin/contract/actions";
import { contractState, reviewTarget } from "@/lib/review";
import { Icon } from "./Icon";
import { PrintButton } from "./PrintButton";
import { btnSecondary, fmtDate } from "./ui";

/**
 * On the office's customer page: where this customer's contract stands (not signed, confirmed, or changed since it was
 * signed), Print and Download for the Order Form, a button to put it on the review page, and a link to what was signed.
 */
export function ContractBox({ orderId, canShow }: { orderId: number; canShow: boolean }) {
  const { status, latest } = contractState(orderId);
  const showing = reviewTarget()?.orderId === orderId;
  const tone = status === "signed" ? "border-ok/40 bg-ok-soft" : status === "changed" ? "bg-paper-3" : "";

  return (
    <div className={`panel flex flex-wrap items-center gap-x-5 gap-y-3 text-base ${tone}`}>
      <span className="flex items-center gap-2 font-medium">
        <Icon name={status === "signed" ? "check" : "pencil"} className="h-5 w-5 shrink-0" />
        {status === "signed" ? "Customer confirmed" : status === "changed" ? "Changed since the customer signed" : "Contract not signed yet"}
      </span>
      {latest && <span className="text-muted">Signed {fmtDate(latest.signedAt)}</span>}
      {status !== "signed" && showing && <span className="badge badge-lg badge-accent">On the review page now</span>}
      <span className="flex flex-wrap gap-2 sm:ms-auto">
        <PrintButton pdfUrl={`/api/admin/orders/${orderId}/order-form?view=1`} label="Print Order Form" primary={false} />
        <a href={`/api/admin/orders/${orderId}/order-form`} className={btnSecondary}>
          Download Order Form
        </a>
        {latest && (
          <Link href={`/admin/contracts/${latest.id}`} className={btnSecondary}>
            See signed contract
          </Link>
        )}
        {canShow && status !== "signed" && !showing && (
          <form action={setReviewOrderAction}>
            <input type="hidden" name="orderId" value={orderId} />
            <input type="hidden" name="back" value={`/admin/orders/${orderId}`} />
            <button className={btnSecondary}>Show on review page</button>
          </form>
        )}
      </span>
    </div>
  );
}
