import { Icon } from "./Icon";

/** The front desk details of a customer (email, phone, permission to contact), for the office's customer form. */
export function DeskContact({ contact }: { contact: { firstName: string; lastName: string; email: string; phone: string; consent: boolean; consentText: string } }) {
  return (
    <div className="panel flex flex-wrap items-center gap-x-6 gap-y-2 text-base">
      <span className="flex items-center gap-2 font-medium">
        <Icon name="clipboard" className="h-5 w-5 shrink-0" />
        From the front desk
      </span>
      <span className="break-words">
        <span className="text-muted">Email:</span> {contact.email || "Not given"}
      </span>
      <span className="break-words">
        <span className="text-muted">Phone:</span> {contact.phone || "Not given"}
      </span>
      <span className={`rounded-lg px-2 py-0.5 text-sm font-medium ${contact.consent ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad"}`} title={contact.consentText}>
        {contact.consent ? "May contact: Yes" : "May contact: No"}
      </span>
    </div>
  );
}
