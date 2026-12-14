import { newReviewLinkAction, setReviewOrderAction } from "@/app/admin/contract/actions";
import { APP_URL } from "@/lib/config";
import { buildContract } from "@/lib/contract";
import { currentReview, reviewTarget, reviewToken } from "@/lib/review";
import { AskFirst } from "./AskFirst";
import { CopyLink } from "./CopyLink";
import { btnPrimary, btnSecondary, card } from "./ui";

/** The office's control of the review page: its link, whose contract is on it now, and "Back to latest draft". */
export function ReviewPanel({ back }: { back: string }) {
  const link = `${APP_URL}/review/${reviewToken()}`;
  const target = reviewTarget();
  const onPage = target ? buildContract(target.orderId) : null;
  const waiting = currentReview(); // null when the one it would show is already signed as it is

  return (
    <section className={`${card} space-y-3`}>
      <div>
        <h2 className="text-xl font-medium">Review page</h2>
        <p className="text-sm text-muted">Open this on the tablet. The customer reads the contract there and signs.</p>
      </div>
      <CopyLink link={link} />
      <p className="text-base">
        <span className="text-muted">Showing now: </span>
        <span className="font-medium">{!onPage ? "nothing (no draft)" : `${onPage.orderNumber} ${onPage.customerName}`}</span>
        {onPage && <span className="text-muted">{!waiting ? " - already signed, so the page is empty" : target?.chosen ? " - chosen by you" : " - the draft saved last"}</span>}
      </p>
      <div className="flex flex-wrap gap-2">
        <a href={link} target="_blank" rel="noreferrer" className={btnSecondary}>
          Open the review page
        </a>
        {target?.chosen && (
          <form action={setReviewOrderAction}>
            <input type="hidden" name="back" value={back} />
            <button className={btnSecondary}>Back to latest draft</button>
          </form>
        )}
        <AskFirst label="New link" question="Make a new link? The old one stops working on the tablet." className={btnSecondary}>
          <form action={newReviewLinkAction}>
            <button className={btnPrimary}>Yes, new link</button>
          </form>
        </AskFirst>
      </div>
    </section>
  );
}
