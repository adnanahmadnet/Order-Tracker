import Link from "next/link";
import { ContractTemplateForm } from "@/components/ContractTemplateForm";
import { Icon } from "@/components/Icon";
import { Notice, PageHeader } from "@/components/ui";
import { buildContract, contractTemplate, latestContractOrderId } from "@/lib/contract";
import { SAMPLE_CONTRACT } from "@/lib/contract-template";
import { saveContractTemplateAction } from "./actions";

export default async function ContractPage({ searchParams }: { searchParams: Promise<{ saved?: string; order?: string }> }) {
  const { saved, order } = await searchParams;
  // ?order=ID draws the preview for that customer; otherwise the customer saved last
  const latest = Number(order) || latestContractOrderId();
  const real = latest ? buildContract(latest) : null;

  return (
    <div className="space-y-5">
      <Link href="/admin/contracts" className="link inline-flex min-h-11 items-center gap-2 text-base font-medium">
        <Icon name="arrow" className="h-4 w-4 rotate-180" /> Order form
      </Link>
      <PageHeader icon="pencil" title="Contract template" sub="What the customer reads and signs." />
      {saved && <Notice tone="success">Contract saved.</Notice>}
      <ContractTemplateForm initial={contractTemplate()} data={real ?? SAMPLE_CONTRACT} sample={!real} action={saveContractTemplateAction} />
    </div>
  );
}
