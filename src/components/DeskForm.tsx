"use client";

import { useActionState, useEffect, useState } from "react";
import { saveDeskAction, type DeskState } from "@/app/desk/actions";
import { Icon } from "./Icon";
import { Notice } from "./ui";

const THANKS_SECONDS = 8;
const box = "input w-full min-h-14 text-xl";
const label = "mb-1.5 block text-base font-medium";

/** The front desk form on the counter tablet: details, the permission tick, Save; then "Thank you" and a fresh form. */
export function DeskForm({ token, consentText }: { token: string; consentText: string }) {
  const [state, action, pending] = useActionState<DeskState, FormData>(saveDeskAction, { done: 0 });
  // the number of the sign-in whose "Thank you" was closed; the thanks show while the latest one is not closed yet
  const [closed, setClosed] = useState(0);
  const thanks = state.done > closed;

  useEffect(() => {
    if (!thanks) return;
    const t = setTimeout(() => setClosed(state.done), THANKS_SECONDS * 1000);
    return () => clearTimeout(t);
  }, [thanks, state.done]);

  if (thanks) {
    return (
      <div className="panel space-y-5 py-10 text-center">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-ok-soft text-ok">
          <Icon name="check" className="h-10 w-10" />
        </span>
        <h1 className="text-3xl font-medium">Thank you, {state.name}.</h1>
        <p className="text-xl text-muted">Your details are saved.</p>
        <button type="button" onClick={() => setClosed(state.done)} className="btn btn-quiet h-auto min-h-14 px-8 text-xl">
          Next customer
        </button>
      </div>
    );
  }

  const v = state.values ?? {};
  return (
    // the key gives a fresh, empty form after each saved sign-in
    <form key={state.done} action={action} className="panel space-y-6" autoComplete="off">
      <input type="hidden" name="token" value={token} />
      <div>
        <h1 className="text-3xl font-medium">Welcome</h1>
        <p className="mt-1 text-xl text-muted">Please fill in your details.</p>
      </div>

      {state.error && <Notice tone="error">{state.error}</Notice>}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <label className="block">
          <span className={label}>First name</span>
          <input name="firstName" required maxLength={60} defaultValue={v.firstName ?? ""} autoCapitalize="words" className={box} />
        </label>
        <label className="block">
          <span className={label}>Last name</span>
          <input name="lastName" required maxLength={60} defaultValue={v.lastName ?? ""} autoCapitalize="words" className={box} />
        </label>
        <label className="block">
          <span className={label}>Email (optional)</span>
          <input name="email" type="email" inputMode="email" maxLength={120} defaultValue={v.email ?? ""} autoCapitalize="none" className={box} />
        </label>
        <label className="block">
          <span className={label}>Phone number</span>
          <input name="phone" type="tel" inputMode="tel" required maxLength={30} defaultValue={v.phone ?? ""} placeholder="713 555 0123" className={box} />
        </label>
      </div>

      <label className="flex cursor-pointer items-start gap-4 rounded-2xl border border-rule bg-paper-2 p-4">
        <input type="checkbox" name="consent" defaultChecked={v.consent === "1"} className="checkbox checkbox-primary mt-0.5 h-8 w-8 shrink-0" />
        <span className="text-xl leading-snug">{consentText}</span>
      </label>

      <button disabled={pending} className="btn btn-primary h-auto min-h-16 w-full text-2xl">
        {pending ? "Saving..." : "Save"}
      </button>
    </form>
  );
}
