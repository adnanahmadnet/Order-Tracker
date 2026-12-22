import type { Consultation } from "@/lib/studio";
import { Icon } from "./Icon";
import { fmtDate } from "./ui";

const day = (d: string) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "");
const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")} visit`;

/**
 * What the studio app sent about a person: each visit's choices (event role, silhouette, colours, craftsmanship),
 * the consultant, the visit notes and the reference photos. Office only. Folded by default; `open` shows the newest visit.
 */
export function StudioPanel({ visits, open = false }: { visits: Consultation[]; open?: boolean }) {
  if (visits.length === 0) return null;
  return (
    <section className="overflow-hidden rounded-2xl border border-rule bg-paper-2">
      <p className="flex items-center gap-2 border-b border-rule/70 bg-paper-3/50 px-4 py-2.5 text-sm font-semibold uppercase tracking-wider text-muted">
        <Icon name="hanger" className="h-4 w-4" />
        From the studio
        <span className="ms-auto rounded-full bg-paper-2 px-2 py-0.5 text-xs normal-case tracking-normal">{visits.length === 1 ? "1 visit" : `${visits.length} visits`}</span>
      </p>
      <ul className="divide-y divide-rule/70">
        {visits.map((v, i) => {
          const groups = [
            ["Event role", v.eventRole],
            ["Silhouette", v.silhouette],
            ["Colour palette", v.palette],
            ["Craftsmanship", v.craft],
          ] as const;
          const facts = [v.consultant && `Consultant: ${v.consultant}`, v.dept && (v.dept === "men" ? "Men's studio" : "Women's studio"), v.eventDate && `Event ${day(v.eventDate)}`, v.deadline && `Order by ${v.deadline}`].filter(Boolean);
          const empty = groups.every(([, list]) => list.length === 0) && !v.notes && v.photoIds.length === 0;
          return (
            <li key={v.id}>
              <details open={open && i === 0} className="group/visit">
                <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 hover:bg-accent-soft/40 [&::-webkit-details-marker]:hidden">
                  <span className="text-base font-semibold">{nth(v.visit)}</span>
                  {v.ref && (
                    <bdi translate="no" className="rounded-full border border-accent/30 bg-accent-soft px-2.5 py-0.5 text-sm font-semibold text-accent-deep">
                      {v.ref}
                    </bdi>
                  )}
                  <span className="text-sm text-muted">{fmtDate(v.updatedAt)}</span>
                  {v.photoIds.length > 0 && <span className="text-sm text-muted">{v.photoIds.length === 1 ? "1 photo" : `${v.photoIds.length} photos`}</span>}
                  <Icon name="chevron" className="ms-auto h-4 w-4 shrink-0 transition-transform group-open/visit:rotate-180" />
                </summary>
                <div className="space-y-3 px-4 pb-4">
                  {facts.length > 0 && <p className="text-base text-ink-2">{facts.join(" · ")}</p>}
                  {groups.map(
                    ([label, list]) =>
                      list.length > 0 && (
                        <div key={label} className="flex flex-wrap items-center gap-1.5">
                          <span className="w-full text-sm font-semibold text-ink-2 sm:w-36">{label}</span>
                          {list.map((w) => (
                            <span key={w} className="rounded-full border border-rule bg-paper-3/60 px-2.5 py-0.5 text-sm font-medium">
                              {w}
                            </span>
                          ))}
                        </div>
                      ),
                  )}
                  {v.notes && (
                    <div>
                      <p className="text-sm font-semibold text-ink-2">Visit notes</p>
                      <p className="whitespace-pre-wrap break-words text-base">{v.notes}</p>
                    </div>
                  )}
                  {v.photoIds.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-sm font-semibold text-ink-2">Reference photos</p>
                      <div className="flex flex-wrap gap-2">
                        {v.photoIds.map((id) => (
                          <a key={id} href={`/api/admin/studio-photos/${id}`} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-rule hover:border-accent">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={`/api/admin/studio-photos/${id}?thumb=1`} alt="Reference photo" loading="lazy" className="h-20 w-20 object-cover" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                  {empty && <p className="text-base text-muted">Only the visit was noted. The studio sent no choices, notes or photos.</p>}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
