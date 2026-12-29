import Link from "next/link";
import { notFound } from "next/navigation";
import { FormBuilder } from "@/components/FormBuilder";
import { Notice, btnDanger, btnSecondary, input, select } from "@/components/ui";
import { getTemplate, listCategoryTree } from "@/lib/templates";
import { WorkspaceCopy, WorkspaceCopyNotice } from "@/components/WorkspaceCopy";
import { listWorkspaces } from "@/lib/workspaces";
import { copyItemAction, copyToWorkspaceAction, deleteCategoryAction, saveCategoryAction, updateCategoryAction } from "../actions";
import { Icon } from "@/components/Icon";
import { listWorkflows } from "@/lib/workflows";
import { followingCount } from "@/lib/item-sync";
import { itemRules } from "@/lib/item-rules";
import { ExistingAsk } from "@/components/ExistingAsk";
import { FAMILIES, KIND_NONE, catalogFor, catalogItem, genderOfGroup, guessKind } from "@/lib/boutique-catalog";
import { saveStepsAsWorkflowAction } from "../../workflows/actions";

export default async function CategoryBuilder({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; synced?: string; kept?: string; e?: string; wf?: string; wfError?: string; copied?: string; ws?: string; wsc?: string; wss?: string; wsn?: string }>;
}) {
  const t = getTemplate(Number((await params).id));
  if (!t) notFound();
  const { saved, synced, kept, e, wf, wfError, copied, ws, wsc, wss, wsn } = await searchParams;
  const others = listWorkspaces().filter((w) => !w.current).map((w) => ({ code: w.code || "main", name: w.name }));
  const followers = followingCount({ templateId: t.id });
  const ask = itemRules().update === "ask";
  const guessed = guessKind(t.sub.name, t.main?.name);
  const chosen = t.kind === KIND_NONE ? KIND_NONE : (catalogItem(t.kind)?.key ?? "");
  // the products of this group's gender first; a kind chosen from the other list stays offered
  const kinds = catalogFor(genderOfGroup(t.main?.name));
  const extra = catalogItem(chosen) && !kinds.some((k) => k.key === chosen) ? [catalogItem(chosen)!] : [];

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link href="/admin/templates" className="link inline-flex min-h-12 items-center gap-2 text-base font-medium">
          <Icon name="arrow" className="h-4 w-4 rotate-180" /> All items
        </Link>
        <h1 className="page-title normal-case">
          {t.main?.name} &gt; {t.sub.name}
        </h1>
      </div>

      {e === "duplicate" && (
        <Notice tone="error">Two fields have the same name. Nothing was saved. Rename one and save again.</Notice>
      )}
      <WorkspaceCopyNotice ws={ws} copied={wsc} skipped={wss} name={wsn} />
      {copied && <Notice tone="success">This is a copy. Change its name and details, then press Save item.</Notice>}
      {wf === "made" && <Notice tone="success">The steps were saved, and this item now uses them.</Notice>}
      {wfError && <Notice tone="error">{wfError}</Notice>}
      {saved && (
        <p role="status" className="alert alert-success text-lg font-medium">
          Saved. New customers will use this form.
          {Number(synced) > 0 && ` ${synced} customer item${Number(synced) === 1 ? "" : "s"} already in progress ${Number(synced) === 1 ? "was" : "were"} updated too.`}
          {Number(kept) > 0 && ` ${kept} customer item${Number(kept) === 1 ? "" : "s"} already in progress kept the old form.`}
        </p>
      )}
      {!saved && Number(kept) > 0 && <Notice tone="success">Saved. {kept} customer item{Number(kept) === 1 ? "" : "s"} already in progress kept the old name.</Notice>}

      <form id="item-details" action={updateCategoryAction} className="panel flex flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={t.sub.id} />
        <input type="hidden" name="back" value={`/admin/templates/${t.id}`} />
        <input name="name" defaultValue={t.sub.name} required className={`${input} min-w-0 flex-1 basis-40`} aria-label="Item name" />
        <input type="color" name="colour" defaultValue={t.sub.colour} className="h-12 w-14 shrink-0 cursor-pointer rounded-full border border-muted bg-paper p-1" aria-label="Colour" />
        <select name="parentId" defaultValue={t.main?.id} className={`${select} min-w-0 flex-1 basis-40`} aria-label="Group">
          {listCategoryTree().map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
        <select name="kind" defaultValue={chosen} className={`${select} min-w-0 flex-1 basis-48`} aria-label="Kind of item" title="Kind of item: decides which lengths are compared before a customer is sent">
          <option value="">Kind: {guessed ? `${guessed.label} (from the name)` : "not known"}</option>
          <option value={KIND_NONE}>Kind: none, never compared</option>
          {FAMILIES.map((fam) => {
            const list = [...kinds, ...extra].filter((k) => k.family === fam.key);
            return list.length === 0 ? null : (
              <optgroup key={fam.key} label={fam.label}>
                {list.map((k) => (
                  <option key={k.key} value={k.key}>
                    {k.label} ({k.role === "main" ? "main product" : "goes with a main product"})
                  </option>
                ))}
              </optgroup>
            );
          })}
        </select>
        <button className={btnSecondary}>Save</button>
        <ExistingAsk count={followers} ask={ask} />
      </form>

      <FormBuilder
        key={`${t.id}-${t.version}-${saved ?? ""}`}
        id={t.id}
        action={saveCategoryAction}
        followers={followers}
        askExisting={ask}
        initialFields={t.fields.map((f) => ({
          key: f.key,
          label: f.label,
          type: f.type,
          required: f.required,
          masterCanEdit: !!f.masterCanEdit,
          pictures: !!f.pictures,
          short: f.short ?? "",
          ...(f.perRow ? { perRow: f.perRow } : {}),
          ...(f.newRow ? { newRow: true } : {}),
          ...(f.slip !== undefined ? { slip: f.slip } : {}),
          ...(f.contract === false ? { contract: false } : {}),
          ...(f.check === true ? { check: true } : {}),
          unit: f.unit ?? "",
          options: (f.options ?? []).join("\n"),
        }))}
        initialSteps={t.stages.map((s) => ({ key: s.key, label: s.label, photo: s.photo, days: s.days ? String(s.days) : "", needs: s.requiresFields ?? [] }))}
        workflows={listWorkflows().map((w) => ({ id: w.id, name: w.name, steps: w.stages.map((s) => ({ key: s.key, label: s.label, photo: s.photo, days: s.days ? String(s.days) : "" })) }))}
        initialWorkflowId={t.workflowId}
        initialPrint={t.printLayout ?? null}
        copySources={listCategoryTree().flatMap((m) =>
          m.subs
            .filter((x) => x.template.id !== t.id && x.template.fields.length > 0)
            .map((x) => ({
              id: x.template.id,
              name: `${m.name} > ${x.name}`,
              fields: x.template.fields.map((f) => ({
                key: "",
                label: f.label,
                type: f.type,
                required: f.required,
                masterCanEdit: !!f.masterCanEdit,
                pictures: !!f.pictures,
                short: f.short ?? "",
                ...(f.perRow ? { perRow: f.perRow } : {}),
                ...(f.newRow ? { newRow: true } : {}),
                ...(f.slip !== undefined ? { slip: f.slip } : {}),
          ...(f.contract === false ? { contract: false } : {}),
          ...(f.check === true ? { check: true } : {}),
                unit: f.unit ?? "",
                options: (f.options ?? []).join("\n"),
              })),
            })),
        )}
      />

      {t.workflowId === null && t.stages.length > 0 && (
        <form action={saveStepsAsWorkflowAction} className="panel space-y-3">
          <input type="hidden" name="templateId" value={t.id} />
          <h2 className="text-xl font-medium">Save these steps to use again</h2>
          <p className="text-base">
            Keep this item&apos;s saved steps ({t.stages.map((s) => s.label).join(", ")}), so other items can use them too. This item will use them.
          </p>
          <input name="name" required placeholder="Name of the steps (for example Garment)" className={input} aria-label="Name of the steps" />
          <button className={btnSecondary}>Save these steps</button>
        </form>
      )}

      <form action={copyItemAction} className="panel space-y-2">
        <input type="hidden" name="id" value={t.sub.id} />
        <h2 className="text-xl font-medium">Copy this whole item</h2>
        <p className="text-base text-muted">Makes a new item in {t.main?.name} with the same form and steps. Then change the details.</p>
        <button className={btnSecondary}>
          <Icon name="copy" className="h-4 w-4" /> Make a copy
        </button>
      </form>

      {others.length > 0 && (
        <section className="panel space-y-2" aria-label="Copy to another workspace">
          <h2 className="text-xl font-medium">Copy to another workspace</h2>
          <p className="text-base text-muted">Puts a copy of this item, with its form and steps, in the other workspace. Save your changes first.</p>
          <WorkspaceCopy item={t.sub.id} others={others} action={copyToWorkspaceAction} label="Copy this item" />
        </section>
      )}

      <details className="group">
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full border border-thread/40 px-5 py-2 text-base font-medium text-thread transition-colors hover:bg-thread/10 group-open:bg-thread/10 [&::-webkit-details-marker]:hidden">
          <Icon name="trash" className="h-4 w-4" /> Delete this item
        </summary>
        <form action={deleteCategoryAction} className="mt-3 space-y-3 rounded-2xl border border-thread/30 bg-paper-2 p-4">
          <p className="text-base text-muted">Existing customers are not changed.</p>
          <input type="hidden" name="id" value={t.sub.id} />
          <button className={btnDanger}>Yes, delete {t.sub.name}</button>
        </form>
      </details>
    </div>
  );
}
