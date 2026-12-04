import Link from "next/link";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { isAdmin } from "@/lib/admin-auth";

export default async function ChangePassword() {
  // open signed out (from the sign-in page) and signed in (from the menu)
  const signedIn = await isAdmin();
  // signed in, the admin layout already has a <main>
  const Wrap = signedIn ? "div" : "main";

  return (
    <Wrap className="flex min-h-[85vh] items-center justify-center p-2">
      <div className="w-full max-w-sm space-y-4">
        <div className="mb-4 text-center">
          <h1 className="mx-auto text-3xl">Change password</h1>
          <hr className="stitch mx-auto my-3 w-24" />
          <p className="page-sub">Forgot your current one? Ask your developer.</p>
        </div>
        <ChangePasswordForm />
        <p className="text-center">
          <Link
            href={signedIn ? "/admin" : "/admin/login"}
            className="inline-flex min-h-11 items-center text-base font-medium text-accent-deep hover:underline"
          >
            {signedIn ? "Back" : "Back to sign in"}
          </Link>
        </p>
      </div>
    </Wrap>
  );
}
