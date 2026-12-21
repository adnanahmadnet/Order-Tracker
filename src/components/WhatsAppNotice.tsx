import type { Notice } from "@/lib/notify";
import { btn } from "./ui";
import { WhatsAppIcon } from "./WhatsAppIcon";

/** A calm row with one clear "send on WhatsApp" button (opens WhatsApp with the text ready). */
export function WhatsAppNotice({ notice, notices }: { notice?: Notice | null; notices?: Notice[] }) {
  const all = notices ?? (notice ? [notice] : []);
  return (
    <>
      {all.map((n) => (
        <Row key={n.masterName} notice={n} />
      ))}
    </>
  );
}

function Row({ notice }: { notice: Notice }) {
  return (
    <div className="panel flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-l-4 !border-l-ok !py-3">
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-base font-medium">{notice.label}</p>
        {!notice.hasNumber && (
          <p className="text-sm text-muted">No WhatsApp number saved for {notice.masterName}. You can pick the chat yourself.</p>
        )}
      </div>
      <a href={notice.link} rel="noreferrer" className={`${btn} !bg-ok-soft !text-ok hover:!brightness-95`}>
        Send on WhatsApp to {notice.masterName}
      </a>
    </div>
  );
}

/**
 * The customer page's always-there WhatsApp buttons, in one slim bar instead of a card per message:
 * for each master a small button per message ("New order", "Order changed").
 */
export function WhatsAppBar({ groups }: { groups: { short: string; notices: Notice[] }[] }) {
  const names = [...new Set(groups.flatMap((g) => g.notices.map((n) => n.masterName)))];
  if (names.length === 0) return null;
  const noNumber = names.filter((name) => groups.some((g) => g.notices.some((n) => n.masterName === name && !n.hasNumber)));
  return (
    <div className="panel flex flex-wrap items-center gap-x-3 gap-y-2 border-l-4 !border-l-ok !px-4 !py-2">
      <span className="flex items-center gap-2 text-sm font-semibold text-ink">
        <WhatsAppIcon className="h-4 w-4 text-ok" />
        Tell the master on WhatsApp
      </span>
      {names.map((name) => (
        <span key={name} className="flex flex-wrap items-center gap-1.5">
          {names.length > 1 && <span className="text-sm font-medium text-ink-2">{name}:</span>}
          {groups.map((g) => {
            const n = g.notices.find((x) => x.masterName === name);
            return n ? (
              <a key={g.short} href={n.link} rel="noreferrer" title={`${n.label} (${name})`} className="rounded-full bg-ok-soft px-3 py-1.5 text-sm font-semibold text-ok hover:brightness-95">
                {g.short}
              </a>
            ) : null;
          })}
        </span>
      ))}
      {noNumber.length > 0 && <span className="text-sm text-muted">No number saved for {noNumber.join(", ")}: pick the chat yourself.</span>}
    </div>
  );
}
