import Link from "next/link";
import { createDesignAction } from "../design-actions";
import { listDesigns, listSections, sectionLabel } from "@/lib/designs";
import { DesignForm } from "@/components/DesignForm";
import { SectionSelect } from "@/components/SectionSelect";
import { SearchBox } from "@/components/SearchBox";
import { cleanQuery, matchesQuery } from "@/lib/list-search";
import { Icon } from "@/components/Icon";
import { PictureInput } from "@/components/PictureInput";
import { EmptyState, Field, PageHeader, btnPrimary, input, textarea } from "@/components/ui";

function Stat({ n, label, icon, tone }: { n: number; label: string; icon: string; tone: string }) {
  return (
    <div className={`flex items-center gap-3 rounded-2xl border p-4 ${tone}`}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/70">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <div>
        <p className="text-2xl font-semibold leading-none">{n}</p>
        <p className="mt-1 text-sm leading-tight">{label}</p>
      </div>
    </div>
  );
}

/** Product (called Design Category until 4 Dec 2026): the office's design numbers with their pictures, in a Mens and a Womens section. */
export default async function ProductImages({ searchParams }: { searchParams: Promise<{ e?: string; added?: string; show?: string; q?: string; skipped?: string }> }) {
  const { e, added, show, q, skipped } = await searchParams;
  const search = cleanQuery(q); // design number; kept when the section tab changes
  const all = listDesigns();
  const sections = listSections();
  const chosen = sections.find((s) => s.key === show);
  const designs = (chosen ? all.filter((d) => d.section === chosen.key) : all).filter((d) => matchesQuery(search, { text: [d.name] }));
  const pictures = all.reduce((n, d) => n + d.photoIds.length, 0);
  const noPicture = all.filter((d) => d.photoIds.length === 0).length;
  const hidden = all.filter((d) => !d.active).length;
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
      className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl px-3.5 text-base font-medium transition-colors ${on ? "bg-accent text-white shadow-sm" : "text-ink-2 hover:bg-paper-3"}`}
    >
      {label}
      <span className={`rounded-full px-2 text-sm ${on ? "bg-white/20" : "bg-paper-3"}`}>{n}</span>
    </Link>
  );

  return (
    <div className="space-y-5">
      <PageHeader title="Product" icon="designs" sub="Your design numbers and their pictures, by section." />

      {e && (
        <p role="alert" className="alert alert-error text-base font-medium">
          {e}
        </p>
      )}
      {added && <p className="alert alert-success text-base font-medium">Design added.</p>}
      {Number(skipped) > 0 && (
        <p role="alert" className="alert alert-warning text-base font-medium">
          {Number(skipped) === 1 ? "1 picture could not be saved." : `${Number(skipped)} pictures could not be saved.`} Add it again as a JPG or PNG.
        </p>
      )}

      {all.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat n={all.length} label={all.length === 1 ? "design" : "designs"} icon="designs" tone="border-accent/30 bg-accent/10 text-accent-deep" />
          <Stat n={pictures} label={pictures === 1 ? "picture" : "pictures"} icon="picture" tone="border-ok/30 bg-ok-soft text-ok" />
          <Stat n={noPicture} label="with no picture yet" icon="alert" tone={noPicture ? "border-bad/40 bg-bad-soft text-bad" : "border-rule bg-paper-2 text-muted"} />
          <Stat n={hidden} label="hidden from the customer form" icon="eye" tone="border-rule bg-paper-2 text-ink-2" />
        </div>
      )}

      <details id="add-design" className="group/add scroll-mt-4 rounded-2xl border border-rule bg-paper-2 open:shadow-sm" open={all.length === 0 || Boolean(e)}>
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 text-lg font-medium [&::-webkit-details-marker]:hidden">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-deep">
            <Icon name="plus" className="h-5 w-5" />
          </span>
          <span className="flex-1">Add a design</span>
          <Icon name="chevron" className="h-5 w-5 text-muted transition-transform group-open/add:rotate-180" />
        </summary>
        <DesignForm action={createDesignAction} className="border-t border-rule">
          <div className="grid grid-cols-1 gap-x-6 gap-y-5 p-4 sm:p-5 lg:grid-cols-2">
          <div className="space-y-4">
            <p className="text-sm font-semibold uppercase tracking-wide text-muted">1. Details</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Design number" required>
                <input name="name" required placeholder="e.g. NS-1042" className={`${input} uppercase`} autoCapitalize="characters" spellCheck={false} />
              </Field>
              <SectionSelect key={`${show}-${added}`} sections={sections} value={chosen?.key ?? "men"} />
            </div>
            <Field label="Reference price (only you see it)">
              <input name="price" placeholder="e.g. $500" className={input} />
            </Field>
            <Field label="Notes (optional)">
              <textarea name="notes" rows={3} className={textarea} />
            </Field>
          </div>
          <div className="flex flex-col gap-4">
            <p className="text-sm font-semibold uppercase tracking-wide text-muted">2. Pictures</p>
            <div className="flex-1">
              <PictureInput name="pics" drop />
            </div>
          </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-2xl border-t border-rule bg-paper px-4 py-3 sm:px-5">
            <p className="text-sm text-muted">Staff can pick it on the customer form right away.</p>
            <button className={btnPrimary}>
              <Icon name="plus" className="h-4 w-4" /> Add design
            </button>
          </div>
        </DesignForm>
      </details>

      <div className="flex flex-col gap-3 rounded-2xl border border-rule bg-paper-2 p-2 lg:flex-row lg:items-center">
        <nav aria-label="Show designs by section" className="flex min-w-0 flex-1 flex-wrap gap-1">
          {tab(tabHref(), "All", all.length, !chosen)}
          {sections.map((s) => tab(tabHref(s.key), s.label, all.filter((d) => d.section === s.key).length, chosen?.key === s.key))}
        </nav>
        {all.length > 0 && (
          <div className="lg:w-72">
            <SearchBox q={search} placeholder="Search design number" />
          </div>
        )}
      </div>

      {designs.length === 0 ? (
        <EmptyState title={search && all.length > 0 ? "No designs match" : all.length === 0 ? "No designs yet" : `No ${chosen?.label ?? ""} designs yet`}>
          {search && all.length > 0 ? "Try another word, or press Clear." : "Open Add a design above to add one."}
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {designs.map((d) => (
            <li key={d.id} className={`group relative overflow-hidden rounded-2xl border border-rule bg-paper-2 transition hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-md ${d.active ? "" : "opacity-70"}`}>
              <div className="relative aspect-[4/5] overflow-hidden bg-paper-3">
                {d.photoIds[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/admin/designs/${d.photoIds[0]}?thumb=1`} alt={d.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                ) : (
                  <div className="grid h-full place-items-center text-muted">
                    <span className="flex flex-col items-center gap-1 text-sm">
                      <Icon name="picture" className="h-8 w-8" />
                      No picture
                    </span>
                  </div>
                )}
                <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2.5 py-0.5 text-sm font-medium text-ink shadow-sm">{sectionLabel(d.section)}</span>
                {!d.active && <span className="absolute right-2 top-2 rounded-full bg-ink px-2.5 py-0.5 text-sm font-medium text-white">Hidden</span>}
                {d.photoIds.length > 1 && (
                  <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-ink/75 px-2 py-0.5 text-sm font-medium text-white">
                    <Icon name="photos" className="h-3.5 w-3.5 !text-white" /> {d.photoIds.length}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 p-3">
                <Link href={`/admin/designs/${d.id}`} className="min-w-0 break-words text-lg font-semibold leading-tight after:absolute after:inset-0">
                  {d.name}
                </Link>
                {d.price && <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-sm font-medium text-accent-deep">{d.price}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
