import { followingCount } from "@/lib/item-sync";
import { itemRules } from "@/lib/item-rules";
import { notFound } from "next/navigation";
import Link from "next/link";
import { PageTitle } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { WorkflowEditor } from "@/components/WorkflowEditor";
import { getWorkflow } from "@/lib/workflows";
import { saveWorkflowAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function EditWorkflow({ params }: { params: Promise<{ id: string }> }) {
  const w = getWorkflow(Number((await params).id));
  if (!w) notFound();
  return (
    <div className="space-y-5">
      <Link href="/admin/workflows" className="link inline-flex min-h-11 items-center gap-2 text-base font-medium">
        <Icon name="arrow" className="h-4 w-4 rotate-180" /> All steps
      </Link>
      <PageTitle icon="note">{w.name}</PageTitle>
      <WorkflowEditor
        key={`${w.id}-${w.stages.map((s) => s.key).join(",")}`}
        id={w.id}
        initialName={w.name}
        initialSteps={w.stages.map((s) => ({ key: s.key, label: s.label, photo: s.photo, days: s.days ? String(s.days) : "" }))}
        usedBy={w.usedBy}
        followers={followingCount({ workflowId: w.id })}
        askExisting={itemRules().update === "ask"}
        action={saveWorkflowAction}
      />
    </div>
  );
}
