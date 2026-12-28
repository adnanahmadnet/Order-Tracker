import { AdminSidebar } from "@/components/AdminSidebar";
import { waitingDeskCustomers } from "@/lib/desk";
import { Icon } from "@/components/Icon";
import { isAdmin } from "@/lib/admin-auth";
import { isStudio } from "@/lib/studio-auth";
import { remindersList } from "@/lib/reminders";
import { unseenShipmentCount } from "@/lib/shipping";
import { issueCount } from "@/lib/receiving";
import { pendingPhotoCount } from "@/lib/stages";
import { listCategoryTree } from "@/lib/templates";
import { logoutAction } from "./login/actions";
import { THEME_BOOT } from "@/lib/office-theme";
import { OfficeThemeBoot } from "@/components/ThemeSettings";
import { listWorkspaces } from "@/lib/workspaces";
import { switchWorkspaceAction } from "./(settings)/workspaces/actions";

export const dynamic = "force-dynamic";

/** Wordmark: the board's face in a square plate. */
function Brand() {
  return (
    <span className="font-display text-xl font-medium leading-none tracking-tight text-white">
      Custom Order Manager
    </span>
  );
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // the sign-in page uses this layout too: no menu (and no data) until signed in
  if (!(await isAdmin())) {
    // the studio's limited sign-in: a plain bar and Front desk, no menu and no office data
    if (await isStudio()) {
      return (
        <div className="min-h-screen bg-paper text-ink">
          <header className="flex min-h-16 items-center justify-between gap-3 bg-side px-4 text-white">
            <Brand />
            <form action={logoutAction}>
              <button className="inline-flex min-h-11 items-center rounded-full border border-white/40 px-5 text-base font-medium text-white hover:bg-white/10">Sign out</button>
            </form>
          </header>
          <main className="mx-auto w-full max-w-3xl p-4 sm:p-6">{children}</main>
        </div>
      );
    }
    return <div className="mx-auto w-full max-w-3xl p-4">{children}</div>;
  }

  const groups = listCategoryTree()
    .map((g) => ({
      id: g.id,
      name: g.name,
      categories: g.subs.map((s) => ({ templateId: s.template.id, name: s.name, colour: s.colour })),
    }))
    .filter((g) => g.categories.length > 0);
  const counts = { photos: pendingPhotoCount(), reminders: remindersList().length, shipments: unseenShipmentCount(), desk: waitingDeskCustomers().length, receiving: issueCount() };

  const workspaces = listWorkspaces().map((w) => ({ code: w.code, name: w.name, current: w.current }));

  return (
    <div id="office-root" suppressHydrationWarning className="drawer min-h-screen bg-paper text-ink lg:drawer-open print:block print:bg-white">
      {/* this browser's theme (Settings > Theme), put on before the page is drawn so it never flashes in late */}
      <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      <OfficeThemeBoot />
      <input id="admin-nav" type="checkbox" className="drawer-toggle" />

      <div className="drawer-content flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex min-h-16 items-center gap-3 bg-side px-3 text-white print:hidden lg:hidden">
          <label htmlFor="admin-nav" className="btn btn-ghost btn-square nav-toggle min-h-11 min-w-11" aria-label="Open the menu">
            <Icon name="menu" className="h-6 w-6" />
          </label>
          <Brand />
        </header>

        <main className="min-w-0 flex-1 p-4 print:p-0 sm:p-6 lg:px-12 lg:py-10">
          <div className="mx-auto w-full max-w-5xl print:max-w-none">{children}</div>
        </main>
      </div>

      <div className="drawer-side z-40 print:hidden">
        <label htmlFor="admin-nav" aria-label="Close the menu" className="drawer-overlay" />
        {/* a rounded panel: curved on its open edge on a phone, a floating rounded card beside the page on a computer */}
        <div className="h-dvh overflow-hidden rounded-r-3xl border border-rule bg-[var(--sb-bg)] lg:m-3 lg:h-[calc(100dvh-1.5rem)] lg:rounded-3xl lg:shadow-sm">
          <AdminSidebar groups={groups} counts={counts} logout={logoutAction} workspaces={workspaces} switchWorkspace={switchWorkspaceAction} />
        </div>
      </div>
    </div>
  );
}
