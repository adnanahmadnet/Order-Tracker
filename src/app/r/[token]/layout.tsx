export const dynamic = "force-dynamic";

export default function ReceiverLayout({ children }: { children: React.ReactNode }) {
  return <div className="master-ui mx-auto w-full max-w-md p-4 md:max-w-3xl md:p-6 print:hidden">{children}</div>;
}
