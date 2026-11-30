"use client";

import Link from "next/link";
import { useActionState } from "react";
import { changePasswordAction } from "@/app/admin/change-password/actions";
import { Notice, btnPrimary, input } from "./ui";

function Field({ label, ...rest }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-base font-medium">{label}</span>
      <input type="password" required className={input} {...rest} />
    </label>
  );
}

export function ChangePasswordForm() {
  const [state, action, busy] = useActionState(changePasswordAction, {});

  if (state.done) {
    return (
      <div className="panel space-y-4 p-6">
        <Notice tone="success">Password changed.</Notice>
        <Link href="/admin/login" className={`${btnPrimary} w-full`}>
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="panel space-y-4 p-6">
      <Field label="Current password" name="current" autoComplete="current-password" autoFocus />
      <Field label="New password" name="password" minLength={8} autoComplete="new-password" placeholder="At least 8 characters" />
      <Field label="New password again" name="confirm" minLength={8} autoComplete="new-password" />
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <button disabled={busy} className={`${btnPrimary} w-full`}>
        Save new password
      </button>
    </form>
  );
}
