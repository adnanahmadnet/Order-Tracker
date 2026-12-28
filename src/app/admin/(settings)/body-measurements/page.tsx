import { bodyConfig } from "@/lib/body-measure-settings";
import { BodyMeasuresForm } from "@/components/BodyMeasuresForm";
import { PageHeader } from "@/components/ui";
import { resetBodyMeasuresAction, saveBodyMeasuresAction } from "@/app/admin/actions";

/** Body measurements: the one list of measurements that opens on a customer, and the notes that can be picked beside one. */
export default async function BodyMeasurements({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  const cfg = bodyConfig();
  return (
    <div className="space-y-5">
      <PageHeader icon="tape" title="Body measurements" sub="The list that opens on a customer, its notes, and the comments with their tags." />
      {saved && <p className="alert alert-success text-base font-medium">{saved === "reset" ? "The usual list is back." : "Saved."}</p>}
      <BodyMeasuresForm key={JSON.stringify(cfg)} config={{ rows: cfg.rows, notes: cfg.notes, tags: cfg.tags, comments: cfg.comments }} custom={cfg.custom} save={saveBodyMeasuresAction} reset={resetBodyMeasuresAction} />
    </div>
  );
}
