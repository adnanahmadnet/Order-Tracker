import { redirect } from "next/navigation";

/** The Order form page was taken out of the office (28 Dec 2026, user request): its address goes to Front desk. */
export default function Gone() {
  redirect("/admin/front-desk");
}
