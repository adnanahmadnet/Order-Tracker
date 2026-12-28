import { SettingsNav } from "@/components/SettingsNav";
import { isAdmin } from "@/lib/admin-auth";

/** Every Settings page gets the same row of tabs on top. (Change password also opens signed out: no tabs then.) */
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdmin())) return children;
  return (
    <>
      <SettingsNav />
      {children}
    </>
  );
}
