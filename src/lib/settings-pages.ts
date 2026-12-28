// The pages behind the one "Settings" row of the office menu, in the order of their tabs.
export const SETTINGS_PAGES = [
  { href: "/admin/due-colours", icon: "clock", label: "General", hint: "Due date colour, picture sizes, cart check, theme, items and checks." },
  { href: "/admin/body-measurements", icon: "tape", label: "Body measurements", hint: "The measurements, notes and comments on the customer form." },
  { href: "/admin/length-rules", icon: "tape", label: "Measurement rules", hint: "What is checked before a customer is saved." },
  { href: "/admin/studio", icon: "link", label: "Studio link", hint: "How the studio app sends customers here." },
  { href: "/admin/workspaces", icon: "categories", label: "Workspaces", hint: "Separate offices, each with its own data and password." },
  { href: "/admin/change-password", icon: "lock", label: "Change password", hint: "The password you sign in with." },
];
