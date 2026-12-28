import Link from "next/link";
import { Icon } from "@/components/Icon";
import { PageHeader, TitleIcon } from "@/components/ui";
import { SETTINGS_PAGES } from "@/lib/settings-pages";

/** Settings: one page that leads to every settings page (the same ones as the tabs above). */
export default function Settings() {
  return (
    <div className="space-y-5">
      <PageHeader icon="lock" title="Settings" sub="Everything you set up once and change rarely." />
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {SETTINGS_PAGES.map((p) => (
          <li key={p.href}>
            <Link href={p.href} className="panel flex h-full items-center gap-3.5 hover:border-accent">
              <TitleIcon name={p.icon} />
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold">{p.label}</span>
                <span className="block text-sm text-muted">{p.hint}</span>
              </span>
              <Icon name="chevron" className="h-4 w-4 shrink-0 -rotate-90 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
