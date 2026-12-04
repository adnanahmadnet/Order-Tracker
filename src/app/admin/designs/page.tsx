import Link from "next/link";
import { createDesignAction } from "../design-actions";
import { listDesigns, listSections, sectionLabel } from "@/lib/designs";
import { SectionSelect } from "@/components/SectionSelect";
import { SearchBox } from "@/components/SearchBox";
import { cleanQuery, matchesQuery } from "@/lib/list-search";
import { PictureInput } from "@/components/PictureInput";
import { Field, PageHeader, btnPrimary, input, textarea } from "@/components/ui";

/** Product (called Design Category until 4 Dec 2026): the office's design numbers with their pictures, in a Mens and a Womens section. */
export default async function ProductImages({ searchParams }: { searchParams: Promise<{ e?: string; added?: string; show?: string; q?: string }> }) {
  const { e, added, show, q } = await searchParams;
  const search = cleanQuery(q); // design number; kept when the section tab changes
  const all = listDesigns();
  const sections = listSections();
  const chosen = sections.find((s) => s.key === show);
  const designs = (chosen ? all.filter((d) => d.section === chosen.key) : all).filter((d) => matchesQuery(search, { text: [d.name] }));
  const tabHref = (key?: string) => {
    const p = new URLSearchParams();
    if (key) p.set("show", key);
    if (search) p.set("q", search);
    return `/admin/designs${p.size ? `?${p}` : ""}`;
  };
  const tab = (href: string, label: string, n: number, on: boolean) => (
    <Link
      key={href}
      href={href}
      aria-current={on ? "page" : undefined}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-base font-medium ${on ? "bg-ink text-white" : "border border-rule-2 bg-paper-2 hover:border-ink"}`}
    >
      {label}
      <span className={`rounded-full px-2 text-sm ${on ? "bg-white/20" : "bg-paper-3"}`}>{n}</span>
    </Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Product" icon="designs" sub="Your design numbers and their pictures, by section." />

      {e && (
        <p role="alert" className="alert alert-error text-base font-medium">
          {e}
        </p>
      )}
      {added && <p className="alert alert-success text-base font-medium">Design added.</p>}

      <form action={createDesignAction} className="panel space-y-4">
        <h2 className="text-xl font-medium">Add a design</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Design number" required>
            <input name="name" required placeholder="e.g. NS-1042" className={`${input} uppercase`} autoCapitalize="characters" spellCheck={false} />
          </Field>
          <SectionSelect key={`${show}-${added}`} sections={sections} value={chosen?.key ?? "men"} />
          <Field label="Reference price (only you see it)">
            <input name="price" placeholder="e.g. $500" className={input} />
          </Field>
        </div>
        <Field label="Notes (optional)">
          <textarea name="notes" rows={2} className={textarea} />
        </Field>
        <Field label="Pictures of the design">
          <PictureInput name="pics" />
        </Field>
        <button className={btnPrimary}>Add design</button>
      </form>

      <nav aria-label="Show designs by section" className="flex flex-wrap gap-2">
        {tab(tabHref(), "All", all.length, !chosen)}
        {sections.map((s) => tab(tabHref(s.key), s.label, all.filter((d) => d.section === s.key).length, chosen?.key === s.key))}
      </nav>

      {all.length > 0 && <SearchBox q={search} placeholder="Search design number" />}

      {designs.length === 0 ? (
        <p className="text-lg">{search && all.length > 0 ? "No designs match. Try another word, or press Clear." : all.length === 0 ? "No designs yet. Add the first one above." : `No ${chosen?.label ?? ""} designs yet.`}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {designs.map((d) => (
            <li key={d.id} className={`panel relative !p-3 ${d.active ? "" : "opacity-60"}`}>
              <div className="aspect-square overflow-hidden rounded-xl bg-paper-3">
                {d.photoIds[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/admin/designs/${d.photoIds[0]}?thumb=1`} alt={d.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="grid h-full place-items-center text-sm text-muted">No picture</div>
                )}
              </div>
              <Link href={`/admin/designs/${d.id}`} className="mt-2 block text-lg font-medium after:absolute after:inset-0">
                {d.name}
              </Link>
              <p className="text-sm text-muted">
                {sectionLabel(d.section)} &middot; {d.photoIds.length} {d.photoIds.length === 1 ? "picture" : "pictures"}
                {d.active ? "" : " - hidden"}
              </p>
              {d.price && <p className="text-sm font-medium text-ink-2">{d.price}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
