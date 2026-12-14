import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeskForm } from "@/components/DeskForm";
import { CONSENT_TEXT, isDeskToken } from "@/lib/desk";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Welcome", robots: { index: false, follow: false } };

/** The counter tablet's page: a walk-in customer types their details here. Only this address is open, nothing else. */
export default async function DeskPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isDeskToken(token)) notFound();
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-center p-4 sm:p-8">
      <DeskForm token={token} consentText={CONSENT_TEXT} />
    </main>
  );
}
