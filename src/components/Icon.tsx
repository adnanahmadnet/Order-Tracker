// Small outline icons (inline SVG, no icon library to download).
const PATHS: Record<string, string> = {
  home: "M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10M10 19.5v-5h4v5",
  customers: "M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11.5a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5ZM20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 5.2a3.25 3.25 0 0 1 0 6.1",
  categories: "M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z",
  photos: "M4 8h3l1.5-2h7L17 8h3v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z",
  reminders: "M18 16v-5a6 6 0 1 0-12 0v5l-1.5 2h15zM10 20a2 2 0 0 0 4 0",
  shipments: "M3 6.5h11v9H3zM14 9.5h4l3 3v3h-7zM7 18.5a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5ZM17 18.5a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5Z",
  designs: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 10a1.25 1.25 0 1 0 0-2.5A1.25 1.25 0 0 0 9 10Z",
  masters: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1",
  finished: "M4 7.5h16V19H4zM3 4.5h18v3H3zM10 12h4",
  logout: "M9 4.5H5v15h4M16 8l4 4-4 4M20 12H9.5",
  menu: "M4 6.5h16M4 12h16M4 17.5h16",
  chevron: "m6 9 6 6 6-6",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-4.2-4.2",
  star: "m12 3.5 2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8L3.5 9.7l5.9-.9L12 3.5Z",
  moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z",
  plus: "M12 5v14M5 12h14",
  // field type icons (form builder)
  text: "M4 7h16M4 12h10M4 17h13",
  longtext: "M4 6h16M4 10.5h16M4 15h16M4 19.5h9",
  notesline: "M4 6h16M4 10.5h16M4 15h16M4 19.5h9",
  number: "M9 4 7 20M17 4l-2 16M4 9h16M3.5 15h16",
  mail: "M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Zm-.5 1.5 8.5 6 8.5-6",
  phone: "M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2 2A15 15 0 0 1 4.5 6a2 2 0 0 1 2-2Z",
  customername: "M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11.5a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5Z",
  ordernumber: "M5 9h14M5 15h14M10 4 8 20M16 4l-2 16",
  designnumber: "M5 9h14M5 15h14M10 4 8 20M16 4l-2 16",
  deliverydate: "M4 6.5h16V20H4zM4 10.5h16M8 3.5v4M16 3.5v4",
  date: "M4 6.5h16V20H4zM4 10.5h16M8 3.5v4M16 3.5v4",
  time: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 7.5V12l3 2",
  select: "M4 7h16v10H4zM14 11l2 2 2-2",
  radio: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  checkboxes: "M4 4h16v16H4zM8 12.5l3 3 5-6",
  yesno: "M3 8.5h10M3 15.5h10M17 5l-3 3 3 3M20 13l-3 3 3 3",
  picture: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 10a1.25 1.25 0 1 0 0-2.5A1.25 1.25 0 0 0 9 10Z",
  heading: "M6 4v16M18 4v16M6 12h12",
  note: "M5 4h14v16H5zM8.5 9h7M8.5 13h7M8.5 17h4",
  grip: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
  pencil: "M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Zm9.5-13.5 4 4",
  trash: "M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13",
  up: "m6 15 6-6 6 6",
  down: "m6 9 6 6 6-6",
  close: "M6 6l12 12M18 6 6 18",
  check: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM8.5 12.5l2.5 2.5 4.5-5",
  alert: "M12 4 3 19.5h18zM12 10v4.5M12 17h.01",
  info: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 11v5M12 8h.01",
  arrow: "M5 12h14M13 6l6 6-6 6",
  clock: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 7.5V12l3 2",
  calendar: "M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4M15.5 4v4",
  download: "M12 4v11M7.5 11 12 15.5 16.5 11M5 19.5h14",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  copy: "M9 9h10v11H9zM5 15V4h10",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  group: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  box: "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8",
  // pictures of the steps of the work (a master who cannot read well knows the picture): see src/lib/step-icon.ts
  scissors: "M9 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM8.2 8.2 20 20M8.2 15.8 20 4",
  thread: "M3 3.5h8v2.2H3ZM3 18.3h8v2.2H3ZM4.2 5.7v12.6M9.8 5.7v12.6M4.2 9h5.6M4.2 12h5.6M4.2 15h5.6M9.8 8.5C13.5 8 14.5 5.5 17.5 5M20.5 3.5 14 21M20.8 2.8a1.6 1.6 0 1 1 .5 2.6",
  machine: "M4 15h16a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1ZM5.5 15V8.5A3 3 0 0 1 8.5 5.5H15A4 4 0 0 1 19 9.5V15M3.2 6.5a1.2 1.2 0 0 1 2.4 0v3.5a1.2 1.2 0 0 1-2.4 0ZM4.4 11.2V14M16.5 10.5a1.7 1.7 0 1 1-3.4 0 1.7 1.7 0 0 1 3.4 0ZM19 8.2h2v4h-2ZM6.5 17.5h1.2M10 17.5h1.2M13.5 17.5h1.2M17 17.5h1.2",
  qc: "M16.5 10.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM15 15l5.5 5.5M7.8 10.5l2 2 3.4-4",
  hanger: "M12 7a2.2 2.2 0 1 1 2.2 2.2c-1.2.4-2.2 1-2.2 2.3V12M12 12l-8.7 5.6a1 1 0 0 0 .55 1.85h16.3a1 1 0 0 0 .55-1.85Z",
  clipboard: "M9 3.5h6v3H9zM15 5h2.5a1 1 0 0 1 1 1v14.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1H9M9 14l2.2 2.2L15.5 12",
  iron: "M3 19h18l-3-8H9a6 6 0 0 0-6 6ZM9.5 7.5h5.8a2 2 0 0 1 1.9 1.4l.800 2.1M8 15h8",
  button: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9.5 9.5h.01M14.5 9.5h.01M9.5 14.5h.01M14.5 14.5h.01",
  tape: "M2.5 7.5h19v9h-19zM6.5 7.5v3M10 7.5v4.5M13.5 7.5v3M17 7.5v4.5",
  cloth: "M3.5 6c3-2.5 5 2.5 8.5 0s5.5 2.5 8.5 0v12c-3 2.5-5-2.5-8.5 0S6.5 20.5 3.5 18Z",
  drop: "M12 3C9 7.5 6.5 10.5 6.5 14.5a5.5 5.5 0 0 0 11 0C17.5 10.5 15 7.5 12 3Z",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  history: "M5.5 20V5.5A1.5 1.5 0 0 1 7 4h9a1.5 1.5 0 0 1 1.5 1.5v4M5.5 20h6.5M7.4 8.1l.9.9 1.6-1.6M7.4 12.1l.9.9 1.6-1.6M7.4 16.1l.9.9 1.6-1.6M12 8h3.2M12 12h1.8M17.5 20.2a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6ZM17.5 14.6v2l1.3 1",
  receipt: "M6 3.5h12v17l-2.5-1.5-2 1.5-1.5-1.5-1.5 1.5-2-1.5ZM9 8.5h6M9 12h6M9 15.5h3",
  remake: "M20.5 12a8.5 8.5 0 1 1-2.5-6M20.5 4v4.5H16M12 8v4.2l2.6 1.6",
  video: "M3.5 7h11v10h-11zM14.5 10.5 20.5 7.5v9l-6-3z",
};

// The colour of each icon (classes ic-<hue> in globals.css). Arrows, chevrons, the menu and the drag handle have none
// and take the colour of the text around them. On a filled button or a coloured status the icon follows the text too.
const HUES: Record<string, string[]> = {
  purple: ["home", "categories", "group", "plus", "copy", "history", "select", "radio", "heading", "machine"],
  blue: ["customers", "note", "info", "download", "link", "eye", "pencil", "mail", "text", "longtext", "notesline", "customername", "clipboard", "drop"],
  teal: ["shipments", "box", "receipt", "number", "ordernumber", "yesno", "hanger", "cloth"],
  green: ["masters", "finished", "check", "qc", "phone", "checkboxes"],
  orange: ["reminders", "clock", "time", "calendar", "date", "deliverydate", "lock", "alert", "remake", "iron", "tape"],
  red: ["trash", "close", "scissors"],
  pink: ["designs", "picture", "photos", "video", "designnumber", "thread", "button"],
};
const HUE_OF = new Map(Object.entries(HUES).flatMap(([hue, names]) => names.map((n) => [n, hue] as const)));

/** The colour class of an icon ("ic-blue"), or "" for one that follows the text. Also used by the tile around an icon. */
export const iconHue = (name: string): string => (HUE_OF.has(name) ? `ic-${HUE_OF.get(name)}` : "");

export function Icon({ name, className = "h-5 w-5" }: { name: keyof typeof PATHS | string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "grip" ? 3 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`${iconHue(name) && `ic ${iconHue(name)}`} ${className}`}
      aria-hidden="true"
    >
      <path d={PATHS[name] ?? PATHS.text} />
    </svg>
  );
}
