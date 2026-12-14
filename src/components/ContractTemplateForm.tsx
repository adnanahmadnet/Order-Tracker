"use client";

import { useState } from "react";
import { CONTRACT_DETAILS, type ContractData, type ContractTemplate } from "@/lib/contract-template";
import { ContractSheet } from "./ContractSheet";
import { btnPrimary, card, input, textarea } from "./ui";

const photoUrl = (id: number, thumb?: boolean) => `/api/admin/photos/${id}${thumb ? "?thumb=1" : ""}`;

/** The contract template: the office's words and which order details show, with the contract drawn next to it as it changes. */
export function ContractTemplateForm({
  initial,
  data,
  sample,
  action,
}: {
  initial: ContractTemplate;
  data: ContractData; // the customer the preview is drawn for
  sample: boolean; // true when there is no customer yet and the preview is made-up
  action: (f: FormData) => Promise<void>;
}) {
  const [t, setT] = useState(initial);
  const set = (p: Partial<ContractTemplate>) => setT((old) => ({ ...old, ...p }));
  const label = "mb-1 block text-base font-medium";

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <form action={action} className={`${card} space-y-5`}>
        <input type="hidden" name="template" value={JSON.stringify(t)} />
        <label className="block">
          <span className={label}>Title</span>
          <input value={t.title} onChange={(e) => set({ title: e.target.value })} maxLength={80} className={input} />
        </label>
        <label className="block">
          <span className={label}>Words under the title</span>
          <textarea value={t.intro} onChange={(e) => set({ intro: e.target.value })} rows={2} maxLength={1000} className={textarea} />
        </label>

        <fieldset className="space-y-1">
          <legend className={label}>Order details to show</legend>
          {CONTRACT_DETAILS.map(([key, name]) => (
            <label key={key} className="flex min-h-10 cursor-pointer items-center gap-3">
              <input type="checkbox" checked={t.show[key]} onChange={(e) => set({ show: { ...t.show, [key]: e.target.checked } })} className="checkbox checkbox-primary" />
              <span>{name}</span>
            </label>
          ))}
          <p className="text-sm text-muted">The customer name always shows. The Karigar due date never does.</p>
        </fieldset>

        <label className="block">
          <span className={label}>Terms (optional)</span>
          <textarea value={t.terms} onChange={(e) => set({ terms: e.target.value })} rows={6} maxLength={6000} placeholder="Deposit, delivery, changes..." className={textarea} />
        </label>
        <label className="block">
          <span className={label}>Sentence the customer agrees to</span>
          <input value={t.confirmText} onChange={(e) => set({ confirmText: e.target.value })} maxLength={300} className={input} />
        </label>

        <p className="text-sm text-muted">Which item fields show is set on each item: &quot;Show on the customer&apos;s contract&quot;.</p>
        <button className={btnPrimary}>Save contract</button>
      </form>

      <section className="min-w-0 space-y-2">
        <p className="text-sm text-muted">{sample ? "How it looks, with a made-up customer." : `How it looks for ${data.orderNumber} ${data.customerName}.`}</p>
        <div className={`${card} sm:p-8`}>
          <ContractSheet template={t} data={data} photoUrl={photoUrl}>
            <div className="space-y-3 border-t border-rule pt-5">
              <p className="text-lg font-medium">{t.confirmText}</p>
              <div className="flex h-32 items-center justify-center rounded-2xl border-2 border-dashed border-rule text-muted">The customer signs here</div>
            </div>
          </ContractSheet>
        </div>
      </section>
    </div>
  );
}
