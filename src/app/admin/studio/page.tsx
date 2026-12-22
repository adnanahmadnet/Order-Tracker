import { AskFirst } from "@/components/AskFirst";
import { CopyLink } from "@/components/CopyLink";
import { Notice, PageHeader, btnPrimary, btnSecondary, fmtDate } from "@/components/ui";
import { APP_URL } from "@/lib/config";
import { lastStudioAt, studioKey } from "@/lib/studio";
import { newStudioKeyAction } from "./actions";

/** Studio link: the address and the secret key the shop's studio app needs to send customers and consultations here. */
export default async function StudioLink({ searchParams }: { searchParams: Promise<{ note?: string }> }) {
  const { note } = await searchParams;
  const key = studioKey();
  const last = lastStudioAt();
  const send = `${APP_URL}/api/studio/consultation`;
  const local = !APP_URL.startsWith("https://");
  return (
    <div className="space-y-5">
      <PageHeader icon="link" title="Studio link" sub="How the studio app sends customers and consultations here." />
      {note === "new-key" && <Notice tone="success">New key made. Give it to the studio app; the old one no longer works.</Notice>}
      {local && <Notice tone="warning">This site&apos;s address is not a public https address here, so the studio cannot reach it. On the live site it is.</Notice>}

      <section className="panel space-y-2">
        <h2 className="text-lg font-semibold">Last received</h2>
        <p className="text-base">{last ? fmtDate(last) : "Nothing yet."}</p>
        <p className="text-sm text-muted">What arrives shows on the person&apos;s card on Front desk, under &quot;From the studio&quot;.</p>
      </section>

      <section className="panel space-y-3">
        <div>
          <h2 className="text-lg font-semibold">1. Where the studio app sends</h2>
          <p className="text-sm text-muted">The consultation, with its photos, goes to this address.</p>
        </div>
        <CopyLink link={send} />
      </section>

      <section className="panel space-y-3">
        <div>
          <h2 className="text-lg font-semibold">2. The secret key</h2>
          <p className="text-sm text-muted">The studio app sends it with every request. Give it only to the studio&apos;s developer.</p>
        </div>
        <CopyLink link={key} />
        <AskFirst label="New key" question="Make a new key? The studio app stops sending until it has the new one." className={btnSecondary}>
          <form action={newStudioKeyAction}>
            <button className={btnPrimary}>Yes, new key</button>
          </form>
        </AskFirst>
      </section>

      <section className="panel space-y-3">
        <div>
          <h2 className="text-lg font-semibold">3. What the iPad opens</h2>
          <p className="text-sm text-muted">After sending, the studio opens Front desk on that person. This iPad must be signed in here.</p>
        </div>
        <CopyLink link={`${APP_URL}/admin/front-desk?name=Ayaan%20Siddiqui&phone=8325550148&event_date=2027-03-20&dept=men&visit=1&ref=M-1042`} />
        <p className="text-sm text-muted">The full instructions for the studio&apos;s developer are in docs/11-studio-link.md.</p>
      </section>
    </div>
  );
}
