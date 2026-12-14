import type { ContractData, ContractTemplate } from "@/lib/contract-template";

/** One line of the form: the name, then the answer on a ruled line (the line stays when there is no answer, like paper). */
function Line({ label, value, className = "" }: { label: string; value?: string; className?: string }) {
  return (
    <div className={`flex min-w-0 items-end gap-2 ${className}`}>
      <span className="shrink-0 font-medium">{label}:</span>
      <span className="min-h-7 min-w-0 flex-1 whitespace-pre-wrap break-words border-b border-ink/40 px-1 text-lg leading-snug">{value || " "}</span>
    </div>
  );
}

/** A tick box as on the paper form. */
function Tick({ on, label }: { on: boolean; label: string }) {
  return (
    <span className={`flex min-w-0 items-center gap-2 ${on ? "font-medium" : "text-muted"}`}>
      <span aria-hidden className="flex h-5 w-5 shrink-0 items-center justify-center border border-ink/60 text-sm leading-none">
        {on ? "✓" : ""}
      </span>
      <span className="min-w-0 break-words">{label}</span>
      <span className="sr-only">{on ? "(ordered)" : "(not ordered)"}</span>
    </span>
  );
}

/**
 * The contract as the customer reads it, laid out like the shop's paper Order Form: delivery range and deposit on top,
 * the title, the customer's details on ruled lines, "Custom Order Items" as tick boxes, each ordered item with its
 * fields, the price, notes and terms. No hooks, so the template page (live preview), the review page and the signed
 * copy all draw it. `photoUrl` gives the address of a picture; `children` go at the end (the signature).
 */
export function ContractSheet({
  template: t,
  data,
  photoUrl,
  children,
}: {
  template: ContractTemplate;
  data: ContractData;
  photoUrl?: (id: number, thumb?: boolean) => string;
  children?: React.ReactNode;
}) {
  const form = data.form ?? {};
  const show = t.show;

  const pics = (ids: number[], what: string) =>
    show.pictures && photoUrl && ids.length > 0 ? (
      <div className="mt-2 flex flex-wrap gap-2">
        {ids.map((id) => (
          <a key={id} href={photoUrl(id)} target="_blank" rel="noreferrer" className="block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl(id, true)} alt={`Picture for ${what}`} className="h-24 w-24 rounded-xl border border-rule object-cover" />
          </a>
        ))}
      </div>
    ) : null;

  const items = data.items
    .map((it) => ({
      ...it,
      // without pictures, a row that only had pictures has nothing left to show, and a heading may be left with nothing under it
      rows: it.rows
        .filter((r) => r.kind === "heading" || r.value || (show.pictures && r.photoIds.length > 0))
        .filter((r, i, all) => r.kind !== "heading" || all[i + 1]?.kind === "field"),
    }))
    .filter((it) => it.rows.length > 0);

  // "Custom Order Items": every item type the shop makes, ticked when this customer ordered it (with how many)
  const ordered = new Map<string, number>();
  for (const it of data.items) ordered.set(it.kind || it.label, (ordered.get(it.kind || it.label) ?? 0) + 1);
  const kinds = [...new Set([...(data.catalog ?? []), ...ordered.keys()])];

  const section = "max-w-none border-b border-ink/30 pb-1 text-lg font-medium underline underline-offset-4";
  return (
    <article className="space-y-5 text-base">
      {(show.deliveryRange || show.deposit || show.orderNumber) && (
        <div className="flex flex-wrap items-end gap-x-6 gap-y-2 text-sm">
          {show.deliveryRange && <Line label="Delivery Date Range" value={form.deliveryRange} className="min-w-56 flex-1" />}
          {show.deposit && <Line label="Deposit" value={form.deposit} className="w-40" />}
          {show.orderNumber && <Line label="Order" value={data.orderNumber} className="w-32" />}
        </div>
      )}

      <header className="space-y-2 text-center">
        <h1 className="max-w-none text-4xl font-medium leading-tight">{t.title}</h1>
        {t.intro && <p className="whitespace-pre-wrap text-lg text-muted">{t.intro}</p>}
      </header>

      <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        <Line label="Name" value={data.customerName} className="col-span-full" />
        {show.contact && <Line label="Tel No" value={data.phone} />}
        {show.contact && <Line label="Email" value={data.email} />}
        {show.address && <Line label="Mailing Address" value={form.address} className="col-span-full" />}
        {show.address && <Line label="City" value={form.city} />}
        {show.address && <Line label="State" value={form.state} />}
        {show.eventDate && <Line label="Event Date" value={data.eventDate} />}
        {show.eventType && <Line label="Event Type" value={form.eventType} />}
        {show.deliveryDate && <Line label="Delivery Date" value={data.deliveryDate} />}
      </div>

      {((show.itemList && kinds.length > 0) || show.price) && (
        <section className="space-y-3">
          <h2 className={section}>Custom Order Items</h2>
          {show.itemList && kinds.length > 0 && (
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
              {kinds.map((k) => (
                <Tick key={k} on={ordered.has(k)} label={(ordered.get(k) ?? 0) > 1 ? `${k} x ${ordered.get(k)}` : k} />
              ))}
            </div>
          )}
          {show.price && <Line label="Price" value={form.price} className="max-w-sm" />}
        </section>
      )}

      {items.map((it) => (
        <section key={it.id} className="space-y-3">
          <h2 className={section}>{it.label}</h2>
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
            {it.rows.map((r, i) =>
              r.kind === "heading" ? (
                <h3 key={i} className="col-span-full max-w-none pt-1 text-sm font-medium uppercase tracking-wide text-muted">
                  {r.label}
                </h3>
              ) : (
                <div key={i} className={`min-w-0 ${r.value.length > 32 || r.value.includes("\n") || r.photoIds.length > 0 ? "col-span-full" : ""}`}>
                  <Line label={r.label} value={r.value} />
                  {r.note && <p className="mt-0.5 text-sm uppercase text-muted">{r.note}</p>}
                  {pics(r.photoIds, r.label)}
                </div>
              ),
            )}
          </div>
        </section>
      ))}

      {show.notes && (
        <section className="space-y-2">
          <h2 className={section}>Notes</h2>
          <p className="min-h-16 whitespace-pre-wrap border-b border-ink/40 px-1 text-lg">{data.notes || " "}</p>
          {pics(data.notePhotoIds, "the notes")}
        </section>
      )}

      {t.terms && (
        <section className="space-y-2">
          <h2 className={section}>Terms</h2>
          <p className="whitespace-pre-wrap">{t.terms}</p>
        </section>
      )}

      {children}
    </article>
  );
}
