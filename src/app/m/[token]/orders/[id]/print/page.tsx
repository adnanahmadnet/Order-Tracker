import Link from "next/link";
import { notFound } from "next/navigation";
import { PinForm } from "@/components/PinForm";
import { AutoPrint } from "@/components/AutoPrint";
import { PrintButton } from "@/components/PrintButton";
import { PrintSheets } from "@/components/PrintSheets";
import { btnSecondary } from "@/components/ui";
import { linkState, requireMaster } from "@/lib/master-session";
import { masterOrder } from "@/lib/orders";
import { buildPrintData, hasSlips } from "@/lib/print";
import { Icon } from "@/components/Icon";

export default async function MasterPrint({ params, searchParams }: { params: Promise<{ token: string; id: string }>; searchParams: Promise<{ autoprint?: string }> }) {
  const { token, id } = await params;
  const { autoprint } = await searchParams;
  const state = await linkState(token);
  if (state === "invalid") return <p className="text-xl">This link is not valid. Ask the office for a new link.</p>;
  if (state === "need-pin") return <PinForm token={token} />;

  const master = (await requireMaster(token))!;
  const order = masterOrder(master.id, Number(id));
  const data = order ? buildPrintData(order.id, master.id) : null;
  if (!order || !data) notFound();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 print:hidden">
        <Link href={`/m/${token}/orders/${order.id}`} className={`${btnSecondary} gap-2`}>
          <Icon name="arrow" className="h-4 w-4 rotate-180 rtl:rotate-0" /> Back
        </Link>
        <PrintButton pdfUrl={`/api/m/${token}/orders/${order.id}/pdf?view=1`} />
        {hasSlips(data) && <PrintButton pdfUrl={`/api/m/${token}/orders/${order.id}/pdf?only=slips&view=1`} label="Print tailor slips" />}
        <a href={`/api/m/${token}/orders/${order.id}/pdf`} className={btnSecondary}>
          Download PDF
        </a>
        {hasSlips(data) && (
          <a href={`/api/m/${token}/orders/${order.id}/pdf?only=slips`} className={btnSecondary}>
            Download tailor slips
          </a>
        )}
      </div>
      {autoprint === "1" && <AutoPrint />}
      <PrintSheets data={data} imgUrl={(pid) => `/api/m/${token}/photos/${pid}`} />
    </div>
  );
}
