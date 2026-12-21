import Link from "next/link";
import { notFound } from "next/navigation";
import { ContractSheet } from "@/components/ContractSheet";
import { Icon } from "@/components/Icon";
import { PrintButton } from "@/components/PrintButton";
import { PageTitle, btnSecondary, fmtDate } from "@/components/ui";
import { getContract } from "@/lib/review";

const photoUrl = (id: number, thumb?: boolean) => `/api/admin/photos/${id}${thumb ? "?thumb=1" : ""}`;

/** One signed contract: the frozen copy of what the customer read, with the signature. */
export default async function SignedContract({ params }: { params: Promise<{ id: string }> }) {
  const c = getContract(Number((await params).id));
  if (!c) notFound();

  return (
    <div className="space-y-4">
      <Link href="/admin/contracts" className="link inline-flex min-h-11 items-center gap-2 text-base font-medium print:hidden">
        <Icon name="arrow" className="h-4 w-4 rotate-180" /> Order form
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <PageTitle icon="pencil">Signed contract</PageTitle>
          <p className="mt-1 text-sm text-muted">As the customer read it on {fmtDate(c.signedAt)}. Later changes are not in it.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/admin/orders/${c.orderId}`} className="btn btn-quiet h-auto min-h-11 px-5 py-2 text-base">
            Open customer
          </Link>
          <PrintButton pdfUrl={`/api/admin/contracts/${c.id}/pdf?view=1`} label="Print Order Form" />
          <a href={`/api/admin/contracts/${c.id}/pdf`} className={btnSecondary}>
            Download Order Form
          </a>
        </div>
      </div>
      <div className="panel max-w-3xl sm:p-8 print:max-w-none print:border-0 print:p-0">
        <ContractSheet template={c.template} data={c.data} photoUrl={photoUrl}>
          <div className="space-y-3 border-t border-rule pt-5">
            <p className="text-lg font-medium">{c.template.confirmText}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/admin/contracts/${c.id}/signature`} alt="The customer's signature" className="h-auto max-h-48 w-auto max-w-full rounded-2xl border border-rule bg-white" />
            <p className="text-base">
              <span className="font-medium">Date:</span> {fmtDate(c.signedAt)}
            </p>
          </div>
        </ContractSheet>
      </div>
    </div>
  );
}
