import { PageTitle } from "@/components/ui";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { WorkflowEditor } from "@/components/WorkflowEditor";
import { saveWorkflowAction } from "../actions";

export default function NewWorkflow() {
  return (
    <div className="space-y-5">
      <Link href="/admin/workflows" className="link inline-flex min-h-11 items-center gap-2 text-base font-medium">
        <Icon name="arrow" className="h-4 w-4 rotate-180" /> All steps
      </Link>
      <PageTitle icon="note">New steps</PageTitle>
      <WorkflowEditor
        initialName=""
        initialSteps={[
          { key: "", label: "", photo: "optional" },
          { key: "", label: "", photo: "optional" },
        ]}
        usedBy={[]}
        action={saveWorkflowAction}
      />
    </div>
  );
}
