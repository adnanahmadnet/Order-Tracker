import Link from "next/link";
import { OrderEditor } from "@/components/OrderEditor";
import { btnPrimary, PageTitle } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { listDesigns } from "@/lib/designs";
import { deskName, getDeskCustomer } from "@/lib/desk";
import { DeskContact } from "@/components/DeskContact";
import { listMasters } from "@/lib/masters";
import { bodyBoxes } from "@/lib/body-measure";
import { bodyConfig } from "@/lib/body-measure-settings";
import { newCustomerPicker } from "@/lib/picker";
import { saveOrderAction } from "../../actions";

export default async function NewOrder({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const masters = listMasters().filter((m) => m.active);

  if (masters.length === 0) {
    return (
      <div className="space-y-3">
        <PageTitle icon="customers">New customer</PageTitle>
        <p className="text-lg">Add a master first.</p>
        <Link href="/admin/masters" className={btnPrimary}>
          Go to Masters
        </Link>
      </div>
    );
  }

  // an older link like ?q12=1&q15=2 still pre-fills the numbers
  const initial: Record<number, number> = {};
  for (const [k, v] of Object.entries(sp)) {
    const m = /^q(\d+)$/.exec(k);
    const qty = Math.min(Number(Array.isArray(v) ? v[0] : v) || 0, 10);
    if (m && qty > 0) initial[Number(m[1])] = qty;
  }

  // started from a front desk sign-in (?desk=ID): the name is filled in and the contact details stay with the customer
  const desk = getDeskCustomer(Number(sp.desk) || 0);

  return (
    <div className="space-y-4">
      <Link href={desk ? "/admin/front-desk" : "/admin/customers"} className="link inline-flex min-h-11 items-center gap-2 text-base font-medium">
        <Icon name="arrow" className="h-4 w-4 rotate-180" /> {desk ? "Front desk" : "All customers"}
      </Link>
      <PageTitle icon="customers">New customer</PageTitle>
      {desk && <DeskContact contact={desk} />}
      <OrderEditor body={{ rows: bodyBoxes(null, bodyConfig().rows), notes: bodyConfig().notes }} base={desk ? { customerName: deskName(desk), customerPhone: desk.phone, deskCustomerId: desk.id } : undefined} action={saveOrderAction} masters={masters.map((m) => ({ id: m.id, name: m.name }))} items={[]} submitLabel="Save customer" designs={listDesigns({ activeOnly: true })} picker={newCustomerPicker(initial)} />
    </div>
  );
}
