import Link from "next/link";
import { listMasters, masterIsUnused } from "@/lib/masters";
import { itemRows } from "@/lib/item-search";
import { APP_URL } from "@/lib/config";
import { CopyLink } from "@/components/CopyLink";
import { AddMasterBox } from "@/components/AddMasterBox";
import { FoldTabs } from "@/components/FoldTabs";
import { Icon } from "@/components/Icon";
import { btnDanger, btnPrimary, btnSecondary, input } from "@/components/ui";
import { createMasterAction, deleteMasterAction, reissueLinkAction, setMasterActiveAction, setPinAction, updateMasterAction } from "../actions";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";

function Stat({ n, label, icon, tone }: { n: number; label: string; icon: string; tone: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-rule bg-paper-2 p-4">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tone}`}>
        <Icon name={icon} className="h-5 w-5 text-current" />
      </span>
      <div>
        <p className="text-2xl font-semibold leading-none">{n}</p>
        <p className="mt-1 text-sm leading-tight text-muted">{label}</p>
      </div>
    </div>
  );
}

/** Masters. Redesigned 21 Dec 2026: number tiles, then one clean card per master; the forms open from small buttons. */
export default async function Masters({ searchParams }: { searchParams: Promise<{ e?: string; saved?: string }> }) {
  const { e, saved } = await searchParams;
  const masters = listMasters().map((m) => {
    const rows = itemRows(m.id);
    const made = rows.filter((r) => r.status === "ready" || r.status === "shipped").length;
    return { ...m, items: rows.length, made, pct: rows.length === 0 ? 0 : Math.round((made / rows.length) * 100) };
  });
  const items = masters.reduce((n, m) => n + m.items, 0);
  const made = masters.reduce((n, m) => n + m.made, 0);

  return (
    <div className="space-y-5">
      <AddMasterBox action={createMasterAction} startOpen={masters.length === 0} />

      {e === "no-name" && (
        <p role="alert" className="alert alert-warning text-base font-medium">
          Type a name for the master.
        </p>
      )}

      {e === "has-work" && (
        <p role="alert" className="alert alert-warning text-base font-medium">
          This master has customers or history, so he cannot be deleted. Press Deactivate instead.
        </p>
      )}

      {masters.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat n={masters.length} label={masters.length === 1 ? "master" : "masters"} icon="masters" tone="bg-accent-soft text-accent-deep" />
          <Stat n={masters.filter((m) => m.active).length} label="active" icon="check" tone="bg-ok-soft text-ok" />
          <Stat n={items} label={items === 1 ? "item given" : "items given"} icon="box" tone="bg-paper-3 text-ink-2" />
          <Stat n={made} label="made" icon="finished" tone="bg-ok-soft text-ok" />
        </div>
      )}

      <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {masters.map((m) => {
          const link = `${APP_URL}/m/${m.token}`;
          const text = `Hello ${m.name}, this is your order link: ${link} . Ask me for your code. Please check it every day.`;
          const wa = `https://wa.me/${m.whatsappNumber ?? ""}?text=${encodeURIComponent(text)}`;
          const unused = masterIsUnused(m.id);
          return (
            <li key={m.id} className={`min-w-0 overflow-hidden rounded-2xl border border-rule bg-paper-2 ${m.active ? "" : "opacity-90"}`}>
              {/* who he is, and how far his work is */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-5">
                <span aria-hidden className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-2xl font-semibold uppercase text-white ${m.active ? "bg-accent" : "bg-muted"}`}>
                  {m.name.trim().charAt(0)}
                </span>
                <div className="min-w-0 flex-1 basis-40">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="break-words text-xl font-semibold leading-tight">{m.name}</h2>
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-sm font-medium ${m.active ? "bg-ok-soft text-ok" : "bg-paper-3 text-ink-2"}`}>
                      <span className={`h-2 w-2 rounded-full ${m.active ? "bg-ok" : "bg-muted"}`} />
                      {m.active ? "Active" : "Inactive"}
                    </span>
                    {saved === String(m.id) && <span className="rounded-full bg-ok-soft px-2.5 py-0.5 text-sm font-medium text-ok">Saved</span>}
                  </div>
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
                    <WhatsAppIcon className="h-4 w-4" />
                    {m.whatsappNumber ? `+${m.whatsappNumber}` : "No WhatsApp number saved"}
                  </p>
                </div>
                <Link href={`/admin/masters/${m.id}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-accent-soft px-4 text-sm font-semibold text-accent-deep hover:brightness-95">
                  Items &amp; progress <Icon name="arrow" className="h-4 w-4 text-current" />
                </Link>
                <div className="basis-full">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="text-ink-2">
                      <b className="font-semibold text-ink">{m.made}</b> of <b className="font-semibold text-ink">{m.items}</b> {m.items === 1 ? "item" : "items"} made
                    </span>
                    <span className="font-semibold text-accent-deep">{m.pct}%</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-paper-3" role="img" aria-label={`${m.name}: ${m.made} of ${m.items} items made`}>
                    <div className={`h-full rounded-full ${m.pct === 100 ? "bg-ok" : "bg-accent"}`} style={{ width: `${m.pct}%` }} />
                  </div>
                </div>
              </div>

              {/* his link: copy it, or send it */}
              <div className="space-y-2 border-t border-rule/70 bg-paper-3/40 px-5 py-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-2">His personal link</p>
                <div className="flex flex-wrap items-stretch gap-2">
                  <div className="min-w-0 flex-1 basis-64">
                    <CopyLink link={link} />
                  </div>
                  <a href={wa} rel="noreferrer" className="inline-flex min-h-12 flex-1 basis-48 items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-4 text-base font-semibold text-white hover:brightness-95 sm:flex-none">
                    <WhatsAppIcon className="h-5 w-5" />
                    Send on WhatsApp
                  </a>
                </div>
              </div>

              {/* everything else opens from a small button, one at a time */}
              <div className="border-t border-rule/70 px-5 py-4">
                <FoldTabs
                  tabs={[
                    {
                      key: "details",
                      label: "Edit details",
                      icon: "pencil",
                      content: (
                        <form action={updateMasterAction} className="flex flex-wrap items-end gap-2">
                          <input type="hidden" name="id" value={m.id} />
                          <label className="min-w-0 flex-1 basis-40">
                            <span className="mb-1 block text-sm font-medium text-ink-2">Name</span>
                            <input name="name" required defaultValue={m.name} className={`${input} !bg-paper-2`} />
                          </label>
                          <label className="min-w-0 flex-1 basis-40">
                            <span className="mb-1 block text-sm font-medium text-ink-2">WhatsApp number</span>
                            <input name="whatsapp" defaultValue={m.whatsappNumber ?? ""} inputMode="tel" placeholder="e.g. 923001234567" className={`${input} !bg-paper-2`} />
                          </label>
                          <button className={btnPrimary}>Save</button>
                        </form>
                      ),
                    },
                    {
                      key: "pin",
                      label: "PIN code",
                      icon: "lock",
                      content: (
                        <form action={setPinAction} className="space-y-2">
                          <input type="hidden" name="id" value={m.id} />
                          <p className="text-sm text-ink-2">He types it to open his link. A new PIN replaces the old one.</p>
                          <div className="flex flex-wrap gap-2">
                            <input name="pin" required placeholder="New PIN (e.g. 1234A)" aria-label="New PIN" className={`${input} min-w-0 flex-1 basis-40 !bg-paper-2`} />
                            <button className={btnPrimary}>Set PIN</button>
                          </div>
                        </form>
                      ),
                    },
                    {
                      key: "link",
                      label: "New link",
                      icon: "link",
                      content: (
                        <form action={reissueLinkAction} className="space-y-2">
                          <input type="hidden" name="id" value={m.id} />
                          <p className="text-sm text-ink-2">For a lost link. The old link stops working, so send him the new one.</p>
                          <button className={btnSecondary}>Make a new link</button>
                        </form>
                      ),
                    },
                    {
                      key: "active",
                      label: m.active ? "Deactivate" : "Activate",
                      icon: m.active ? "close" : "check",
                      content: (
                        <form action={setMasterActiveAction} className="space-y-2">
                          <input type="hidden" name="id" value={m.id} />
                          <input type="hidden" name="active" value={m.active ? "0" : "1"} />
                          <p className="text-sm text-ink-2">{m.active ? "His link stops opening. Everything stays on record." : "His link opens again."}</p>
                          <button className={btnSecondary}>{m.active ? `Deactivate ${m.name}` : `Activate ${m.name}`}</button>
                        </form>
                      ),
                    },
                    {
                      key: "delete",
                      label: "Delete",
                      icon: "trash",
                      danger: true,
                      content: unused ? (
                        <form action={deleteMasterAction} className="space-y-2">
                          <p className="text-sm text-ink-2">He has no customers yet. This removes him and his link for good.</p>
                          <input type="hidden" name="id" value={m.id} />
                          <button className={btnDanger}>Yes, delete {m.name}</button>
                        </form>
                      ) : (
                        <p className="text-sm text-ink-2">{m.name} has customers or history, so he cannot be deleted. Use Deactivate: his link stops and everything stays on record.</p>
                      ),
                    },
                  ]}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
