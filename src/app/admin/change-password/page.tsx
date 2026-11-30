import Link from "next/link";
import { redirect } from "next/navigation";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { isAdmin } from "@/lib/admin-auth";

export default async function ChangePassword() {
  if (await isAdmin()) redirect("/admin");

  return (
    <main className="flex min-h-[85vh] items-center justify-center p-2">
      <div className="w-full max-w-sm space-y-4">
        <div className="mb-4 text-center">
          <h1 className="mx-auto text-3xl">Change password</h1>
          <hr className="stitch mx-auto my-3 w-24" />
          <p className="page-sub">Forgot your current one? Ask your developer.</p>
        </div>
        <ChangePasswordForm />
        <p className="text-center">
          <Link href="/admin/login" className="inline-flex min-h-11 items-center text-base font-medium text-accent-deep hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
