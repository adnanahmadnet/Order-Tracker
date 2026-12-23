import Link from "next/link";
import { Icon } from "@/components/Icon";
import { btnPrimary } from "@/components/ui";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center gap-5 p-6 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="" aria-hidden className="h-20 w-20 rounded-3xl border border-rule bg-white object-contain p-1.5" />
      <h1 className="mx-auto text-4xl">Custom Order Manager</h1>
      <p className="page-sub -mt-2">Custom orders, from first measurement to shipment.</p>
      <Link href="/admin" className={`${btnPrimary} mt-1 w-full sm:w-auto sm:px-12`}>
        Open orders
        <Icon name="arrow" className="h-4 w-4" />
      </Link>
    </main>
  );
}
