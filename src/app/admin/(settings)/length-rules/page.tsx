import Link from "next/link";
import { CATALOG, resolveKind } from "@/lib/boutique-catalog";
import { itemRules } from "@/lib/item-rules";
import { lengthConfig } from "@/lib/length-rules";
import { listCategoryTree } from "@/lib/templates";
import { Icon } from "@/components/Icon";
import { LengthRulesForm, type SideGroup } from "@/components/LengthRulesForm";
import { PageHeader } from "@/components/ui";
import { resetLengthRulesAction, saveLengthRulesAction } from "@/app/admin/actions";

/** Measurement rules: what is compared between the items of one customer before it is saved. The office edits them here. */
export default async function LengthRules({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  const cfg = lengthConfig();
  const on = itemRules().lengthCheck;
  const types = listCategoryTree().flatMap((main) =>
    main.subs
      .filter((sub) => sub.template)
      .map((sub) => ({ id: sub.template.id, catId: sub.id, name: `${main.name} > ${sub.name}`, never: sub.template.kind === "none", kind: resolveKind(sub.template.kind, sub.name, main.name) })),
  );
  const usedKinds = [...new Set(types.map((t) => t.kind?.key).filter((k): k is string => !!k))];
  const sides: SideGroup[] = [
    { label: "One of your items", options: types.map((t) => ({ value: `t:${t.id}`, label: t.name })) },
    { label: "Every item of a kind", options: CATALOG.map((c) => ({ value: c.key, label: `Any ${c.label}` })) },
  ].filter((g) => g.options.length > 0);

  return (
    <div className="space-y-5">
      <PageHeader icon="tape" title="Measurement rules" sub="What is compared between the items of one customer before it is saved." />

      {saved && <p className="alert alert-success text-base font-medium">{saved === "reset" ? "The usual rules are back." : "Rules saved."}</p>}
      {!on && (
        <p role="alert" className="alert alert-warning text-base font-medium">
          The check is switched off, so no rule warns.{" "}
          <Link href="/admin/due-colours#items" className="underline">
            Switch it on in Settings
          </Link>
        </p>
      )}

      <section className="rounded-2xl border border-accent/25 bg-accent-soft/60 p-4">
        <h2 className="flex items-center gap-2 text-base font-semibold text-accent-deep">
          <Icon name="info" className="h-4 w-4 text-current" /> How a rule reads
        </h2>
        <p className="mt-1 text-sm text-ink-2">
          Pick an item, the box to look at, the rule, and the item to compare it with. Leave the box empty for the garment length, or type a word of its name, such as Chest.
          &ldquo;Any Kurta&rdquo; means every item of yours that counts as a Kurta.
        </p>
      </section>

      <LengthRulesForm key={JSON.stringify(cfg)} rules={cfg.rules} sameLength={cfg.sameLength} sides={sides} usedKinds={usedKinds} save={saveLengthRulesAction} reset={resetLengthRulesAction} custom={cfg.custom} />

      <details className="group rounded-2xl border border-rule bg-paper-2">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-base font-medium [&::-webkit-details-marker]:hidden">
          <Icon name="chevron" className="h-4 w-4 transition-transform group-open:rotate-180" />
          Your items and the kind each one counts as ({types.length})
        </summary>
        <div className="border-t border-rule/70 p-4">
          <p className="mb-3 text-sm text-muted">A rule about &ldquo;Any Sherwani&rdquo; uses this. Open an item to change its kind.</p>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {types.map((t) => (
              <li key={t.id}>
                <Link href={`/admin/templates/${t.catId}`} className="flex items-center justify-between gap-2 rounded-xl border border-rule px-3 py-2 hover:border-accent/60">
                  <span className="min-w-0 truncate text-base font-medium">{t.name}</span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-sm font-medium ${t.kind ? "bg-accent-soft text-accent-deep" : "bg-paper-3 text-ink-2"}`}>
                    {t.kind ? t.kind.label : t.never ? "Never compared" : "No kind"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </details>
    </div>
  );
}
