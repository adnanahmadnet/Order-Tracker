import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContractSheet } from "@/components/ContractSheet";
import { QuietRefresh } from "@/components/QuietRefresh";
import { SignBox } from "@/components/SignBox";
import { currentReview, isReviewToken } from "@/lib/review";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Review your order", robots: { index: false, follow: false } };

/**
 * The review page on the counter tablet: the contract of the customer the office is working on (the draft saved last,
 * or the one the office chose), for the customer to read and sign. Only this address is open, nothing else.
 */
export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isReviewToken(token)) notFound();
  const now = currentReview();

  if (!now) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col items-center justify-center p-8 text-center">
        <QuietRefresh />
        <h1 className="max-w-none text-3xl font-medium">Nothing to review right now</h1>
        <p className="mt-2 text-xl text-muted">Your order will show here when it is ready.</p>
      </main>
    );
  }

  const photoUrl = (id: number, thumb?: boolean) => `/api/review/${token}/photos/${id}${thumb ? "?thumb=1" : ""}`;
  return (
    <main className="mx-auto w-full max-w-3xl p-4 sm:p-8">
      <div className="panel sm:p-8">
        <ContractSheet template={now.template} data={now.data} photoUrl={photoUrl}>
          {/* a changed contract gets a fresh, empty signature box */}
          <SignBox key={now.hash} token={token} orderId={now.orderId} hash={now.hash} confirmText={now.template.confirmText} />
        </ContractSheet>
      </div>
    </main>
  );
}
