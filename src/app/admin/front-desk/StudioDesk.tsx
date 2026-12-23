import Link from "next/link";
import { redirect } from "next/navigation";
import { SearchBox } from "@/components/SearchBox";
import { StudioPanel } from "@/components/StudioPanel";
import { EmptyState, Notice, card, fmtDate } from "@/components/ui";
import { deskName, listDeskCustomers } from "@/lib/desk";
import { cleanQuery, matchesQuery } from "@/lib/list-search";
import { syncDeskCustomerSoon } from "@/lib/pos-sync";
import { consultationsOf, studioArrival } from "@/lib/studio";

type Params = Record<string, string | undefined>;

/**
 * Front desk as the studio's limited sign-in sees it: find a person and read what the studio sent about them. Nothing
 * can be changed here, and no email, order, contract or setting is shown. The studio's Order button opens it with the
 * person in the address (?name=&phone=...): that finds or makes the person, then shows their card.
 */
export async function StudioDesk({ sp }: { sp: Params }) {
  let error = "";
  if (sp.name || sp.phone) {
    const came = studioArrival({ name: sp.name, phone: sp.phone, event_date: sp.event_date, dept: sp.dept, visit: sp.visit, ref: sp.ref, consent: sp.consent });
    if ("error" in came) error = came.error;
    else {
      if (came.created) syncDeskCustomerSoon(came.deskId); // a new person goes to the POS like any sign-in
      redirect(`/admin/front-desk?id=${came.deskId}`);
    }
  }

  const all = listDeskCustomers();
  const visits = consultationsOf(all.map((r) => r.id));
  const one = sp.id ? all.find((r) => r.id === Number(sp.id)) : undefined;
  const q = cleanQuery(sp.q);
  const found =
    one || q.length < 2
      ? []
      : all
          .filter((r) => matchesQuery(q, { text: [deskName(r), r.phone, ...visits.filter((v) => v.deskCustomerId === r.id).map((v) => v.ref)] }))
          .slice(0, 20);

  const person = (r: (typeof all)[number]) => (
    <li key={r.id} className={`${card} space-y-3`}>
      <div>
        <h2 className="max-w-none break-words text-xl font-semibold leading-tight">{deskName(r)}</h2>
        <p className="text-base text-muted">
          {r.phone} · signed in {fmtDate(r.createdAt)}
        </p>
      </div>
      <StudioPanel visits={visits.filter((v) => v.deskCustomerId === r.id)} open />
      {visits.every((v) => v.deskCustomerId !== r.id) && <p className="text-base text-muted">Nothing from the studio for this person yet.</p>}
    </li>
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">Front desk</h1>
        <p className="page-sub mt-1">Find a client and see what the studio sent.</p>
      </div>
      {error && <Notice tone="error">The studio&apos;s link could not be used: {error}</Notice>}
      <SearchBox q={q} placeholder="Search name, phone or reference number" large />
      {one ? (
        <>
          <ul className="space-y-4">{person(one)}</ul>
          <Link href="/admin/front-desk" className="link font-medium">
            Search for someone else
          </Link>
        </>
      ) : q.length < 2 ? (
        <EmptyState title="Search for a client">Type a name, a phone number or a reference number such as M-1042.</EmptyState>
      ) : found.length === 0 ? (
        <EmptyState title="Nothing found">Try another name, phone number or reference number.</EmptyState>
      ) : (
        <ul className="space-y-4">{found.map(person)}</ul>
      )}
    </div>
  );
}
