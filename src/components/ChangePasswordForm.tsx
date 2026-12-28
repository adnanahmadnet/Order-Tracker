"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { changePasswordAction } from "@/app/admin/(settings)/change-password/actions";
import { Icon } from "./Icon";
import { Notice, btnPrimary, input } from "./ui";

const MIN = 8; // the same as MIN_PASSWORD on the server, which checks again

/** A password box with an eye to show what was typed. */
function Field({ label, value, onChange, show, onShow, ...rest }: { label: string; value: string; onChange: (v: string) => void; show: boolean; onShow: () => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-base font-medium">{label}</span>
      <span className="relative block">
        <input type={show ? "text" : "password"} required value={value} onChange={(e) => onChange(e.target.value)} className={`${input} !pe-12`} autoCapitalize="none" spellCheck={false} {...rest} />
        <button type="button" onClick={onShow} aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} aria-pressed={show} className="absolute end-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-paper-3">
          <Icon name="eye" className={`h-5 w-5 ${show ? "" : "opacity-50"}`} />
        </button>
      </span>
    </label>
  );
}

/** One line of the checklist under the new password: a green tick once it is true. */
function Check({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className={`flex items-center gap-2 text-base ${ok ? "text-ok" : "text-muted"}`}>
      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${ok ? "bg-ok text-white" : "border border-rule-2"}`}>{ok && <Icon name="check" className="h-3.5 w-3.5 !text-white" />}</span>
      {children}
    </li>
  );
}

export function ChangePasswordForm() {
  const [state, action, busy] = useActionState(changePasswordAction, {});
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [shown, setShown] = useState({ current: false, next: false, again: false });
  const flip = (k: keyof typeof shown) => () => setShown((s) => ({ ...s, [k]: !s[k] }));

  if (state.done) {
    return (
      <div className="panel space-y-4 p-6 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-ok-soft text-ok">
          <Icon name="check" className="h-7 w-7" />
        </span>
        <div>
          <p className="text-xl font-medium">Password changed</p>
          <p className="mt-1 text-base text-muted">Every device was signed out. Sign in with the new password.</p>
        </div>
        <Link href="/admin/login" className={`${btnPrimary} w-full`}>
          Sign in
        </Link>
      </div>
    );
  }

  const long = next.trim().length >= MIN;
  const same = next.length > 0 && next === again;

  return (
    <form action={action} className="panel space-y-4 p-6">
      <Field label="Current password" name="current" value={current} onChange={setCurrent} show={shown.current} onShow={flip("current")} autoComplete="current-password" autoFocus />
      <hr className="border-rule" />
      <Field label="New password" name="password" value={next} onChange={setNext} show={shown.next} onShow={flip("next")} minLength={MIN} autoComplete="new-password" />
      <Field label="New password again" name="confirm" value={again} onChange={setAgain} show={shown.again} onShow={flip("again")} minLength={MIN} autoComplete="new-password" />
      <ul className="space-y-1.5 rounded-2xl bg-paper px-4 py-3" aria-live="polite">
        <Check ok={long}>At least {MIN} characters</Check>
        <Check ok={same}>Both new passwords are the same</Check>
      </ul>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <button disabled={busy || !current || !long || !same} className={`${btnPrimary} w-full`}>
        {busy ? "Saving..." : "Save new password"}
      </button>
    </form>
  );
}
