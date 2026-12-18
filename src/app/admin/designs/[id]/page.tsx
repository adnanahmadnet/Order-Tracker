import Link from "next/link";
import { notFound } from "next/navigation";
import { getDesign, listSections, sectionLabel } from "@/lib/designs";
import { DesignForm } from "@/components/DesignForm";
import { RemovePictureButton } from "@/components/RemovePictureButton";
import { SectionSelect } from "@/components/SectionSelect";
import { Icon } from "@/components/Icon";
import { PictureInput } from "@/components/PictureInput";
import { Field, PageHeader, btnPrimary, btnSecondary, input, textarea } from "@/components/ui";
import { removeDesignPictureAction, saveDesignAction, setDesignActiveAction } from "../../design-actions";

export default async function EditDesign({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ e?: string; saved?: string; skipped?: string }> }) {
  const d = getDesign(Number((await params).id));
  if (!d) notFound();
  const { e, saved, skipped } = await searchParams;
  const n = d.photoIds.length;

  return (
    <div className="space-y-5">
      <Link href={`/admin/designs?show=${encodeURIComponent(d.section)}`} className="inline-flex min-h-10 items-center gap-2 text-base font-medium text-accent-deep hover:underline">
        <Icon name="arrow" className="h-4 w-4 rotate-180" /> Back to Product
      </Link>
      <PageHeader title={d.name} icon="designs" sub="Change this design number or its pictures.">
        <span className="rounded-full bg-paper-3 px-3 py-1 text-sm font-medium">{sectionLabel(d.section)}</span>
        {d.price && <span className="rounded-full bg-accent-soft px-3 py-1 text-sm font-medium text-accent-deep">{d.price}</span>}
        <span className={`rounded-full px-3 py-1 text-sm font-medium ${d.active ? "bg-ok-soft text-ok" : "bg-ink text-white"}`}>{d.active ? "On the customer form" : "Hidden"}</span>
      </PageHeader>
      {e && (
        <p role="alert" className="alert alert-error text-base font-medium">
          {e}
        </p>
      )}
      {saved && <p className="alert alert-success text-base font-medium">Saved.</p>}
      {Number(skipped) > 0 && (
        <p role="alert" className="alert alert-warning text-base font-medium">
          {Number(skipped) === 1 ? "1 picture could not be saved." : `${Number(skipped)} pictures could not be saved.`} Add it again as a JPG or PNG.
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <section className="panel space-y-3">
          <h2 className="flex items-center justify-between text-xl font-medium">
            Pictures
            <span className="rounded-full bg-paper-3 px-2.5 py-0.5 text-sm">{n}</span>
          </h2>
          {n === 0 ? (
            <div className="grid aspect-[4/3] place-items-center rounded-xl bg-paper-3 text-muted">
              <span className="flex flex-col items-center gap-1 text-base">
                <Icon name="picture" className="h-10 w-10" />
                No picture yet. Add one in the form.
              </span>
            </div>
          ) : (
            <ul className="grid grid-cols-3 gap-3">
              {d.photoIds.map((pid, i) => (
                <li key={pid} className={`relative ${i === 0 ? "col-span-3" : ""}`}>
                  <a href={`/api/admin/designs/${pid}`} target="_blank" rel="noreferrer" className={`block overflow-hidden rounded-xl border border-rule bg-paper-3 ${i === 0 ? "aspect-[4/3]" : "aspect-square"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/admin/designs/${pid}${i === 0 ? "" : "?thumb=1"}`} alt={d.name} className={`h-full w-full ${i === 0 ? "object-contain" : "object-cover"}`} />
                  </a>
                  <form action={removeDesignPictureAction}>
                    <input type="hidden" name="id" value={d.id} />
                    <input type="hidden" name="photoId" value={pid} />
                    <RemovePictureButton />
                  </form>
                </li>
              ))}
            </ul>
          )}
          {n > 0 && <p className="text-sm text-muted">Press a picture to open it full size. The cross removes it, after asking.</p>}
        </section>

        <div className="space-y-5">
          <DesignForm action={saveDesignAction} ownId={d.id} className="panel space-y-4">
            <h2 className="text-xl font-medium">Details</h2>
            <input type="hidden" name="id" value={d.id} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Design number" required>
                <input name="name" required defaultValue={d.name} className={`${input} uppercase`} autoCapitalize="characters" spellCheck={false} />
              </Field>
              <SectionSelect sections={listSections()} value={d.section} />
            </div>
            <Field label="Reference price (only you see it)">
              <input name="price" defaultValue={d.price} placeholder="e.g. $500" className={input} />
            </Field>
            <Field label="Notes (optional)">
              <textarea name="notes" rows={2} defaultValue={d.notes} className={textarea} />
            </Field>
            <Field label="Add more pictures">
              <PictureInput name="pics" />
            </Field>
            <button className={btnPrimary}>Save</button>
          </DesignForm>

          <form action={setDesignActiveAction} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-rule-2 bg-paper p-4">
            <input type="hidden" name="id" value={d.id} />
            <input type="hidden" name="active" value={d.active ? "0" : "1"} />
            <p className="min-w-0 flex-1 text-base text-ink-2">{d.active ? "Staff can choose this design on the customer form." : "This design is hidden. Staff cannot choose it on the customer form."}</p>
            <button className={btnSecondary}>{d.active ? "Hide from the customer form" : "Show on the customer form again"}</button>
          </form>
        </div>
      </div>
    </div>
  );
}
