import Link from "next/link";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/ui";
import { isAdmin } from "@/lib/admin-auth";

const NOTES = [
  { icon: "logout", title: "Every device is signed out", text: "In every workspace. You sign in again with the new password, also on the Live board TV." },
  { icon: "masters", title: "Masters are not affected", text: "Their links and codes stay the same. So do the tablet and the receiving staff." },
  { icon: "info", title: "Forgot the current one?", text: "It cannot be reset here. Ask your developer." },
];

function Notes() {
  return (
    <ul className="space-y-3">
      {NOTES.map((n) => (
        <li key={n.title} className="flex gap-3 rounded-2xl border border-rule bg-paper-2 p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-paper-3">
            <Icon name={n.icon} className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-base font-medium">{n.title}</p>
            <p className="text-base text-muted">{n.text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function ChangePassword() {
  // open signed out (from the sign-in page) and signed in (from the menu)
  const signedIn = await isAdmin();

  if (signedIn) {
    // inside the office pages: the usual title row, the form on the left and what to know beside it
    return (
      <div className="space-y-5">
        <PageHeader icon="lock" title="Change password" sub="The one password for the office pages and every workspace." />
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,26rem)_minmax(0,24rem)]">
          <ChangePasswordForm />
          <Notes />
        </div>
      </div>
    );
  }

  return (
    <main className="flex min-h-[85vh] items-center justify-center p-2">
      <div className="w-full max-w-sm space-y-4">
        <div className="text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-accent-soft">
            <Icon name="lock" className="h-7 w-7" />
          </span>
          <h1 className="mx-auto mt-3 text-3xl">Change password</h1>
          <p className="page-sub mt-1">You need the current password to set a new one.</p>
        </div>
        <ChangePasswordForm />
        <p className="rounded-2xl bg-paper-2 px-4 py-3 text-center text-base text-muted">Forgot the current one? Ask your developer.</p>
        <p className="text-center">
          <Link href="/admin/login" className="inline-flex min-h-11 items-center gap-2 text-base font-medium text-accent-deep hover:underline">
            <Icon name="arrow" className="h-4 w-4 rotate-180" /> Back to sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
