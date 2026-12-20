export type IconName =
  | "vector"
  | "home"
  | "book"
  | "grid"
  | "flask"
  | "shield"
  | "library"
  | "user"
  | "search"
  | "bell"
  | "offline"
  | "online"
  | "chevron-right"
  | "chevron-left"
  | "chevron-down"
  | "clock"
  | "check"
  | "alert"
  | "info"
  | "x"
  | "download"
  | "upload"
  | "plus"
  | "settings"
  | "logout"
  | "menu"
  | "arrow-right"
  | "activity"
  | "cpu"
  | "file-text"
  | "play"
  | "pause"
  | "rotate"
  | "eye"
  | "flag"
  | "database"
  | "book-open"
  | "layers";

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

function path(d: string): string {
  return `<path d="${d}"/>`;
}

function polygon(points: string): string {
  return `<polygon points="${points}"/>`;
}

function polyline(points: string): string {
  return `<polyline points="${points}"/>`;
}

function circle(cx: number, cy: number, r: number): string {
  return `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;
}

function rect(x: number, y: number, width: number, height: number, rx = 1): string {
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}"/>`;
}

function line(x1: number, y1: number, x2: number, y2: number): string {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
}

export const icons: Record<IconName, string> = {
  vector: `<path d="M4 20 L12 5 L20 20"/><path d="M7 14 H13"/>`,
  home: `<path d="M3.5 11.5 L12 3.5 L20.5 11.5"/><path d="M5.5 10.5 V21 H18.5 V10.5"/>`,
  book: `<path d="M4 5.5 A2.5 2.5 0 0 1 6.5 3 H20 V21 H6.5 A2.5 2.5 0 0 0 9 5.5"/><path d="M20 5.5 V21"/>`,
  grid: `<rect x="3.5" y="3.5" width="8" height="8" rx="1.5"/><rect x="12.5" y="3.5" width="8" height="8" rx="1.5"/><rect x="3.5" y="12.5" width="8" height="8" rx="1.5"/><rect x="12.5" y="12.5" width="8" height="8" rx="1.5"/>`,
  flask: `<path d="M9 3 H15 L16.5 9 H7.5 Z"/><path d="M7 9 V21 H17 V9"/><path d="M5.5 21 H18.5"/>`,
  shield: `<path d="M12 3.5 L19 5 V11.5 C19 16 16.5 19 12 21 C7.5 19 5 16 5 11.5 V5 Z"/>`,
  library: `<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 4 V20"/><path d="M16 8 H20 V20"/><path d="M4 12 H8"/>`,
  user: `<circle cx="12" cy="8" r="3.5"/><path d="M4.5 21 C5 15.8 7.8 13 12 13 C15.2 13 18 15.8 18.5 21"/>`,
  search: `<circle cx="11" cy="11" r="6.5"/><path d="M16.2 16.2 L21 21"/>`,
  // A bell that reads as a bell at 20px: knob, dome, flared skirt, clapper.
  bell: `<path d="M12 3v2"/><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15Z"/><path d="M10 21a2.2 2.2 0 0 0 4 0"/>`,
  offline: `<path d="M5 12 A7 7 0 0 0 12 19"/><path d="M12 5 A7 7 0 0 1 19 12"/><path d="M5 12 H2.5 V19 H19 V12 H16.5 V9.5 A2.5 2.5 0 0 0 13.5 7"/><path d="M2.5 5 H19 V2.5 L16.5 5"/><path d="M19 19 H16.5 V21.5 H7.5 V19 H5 V16.5"/>`,
  online: `<circle cx="12" cy="12" r="8"/><path d="M8.5 12.2 L11 14.7 L15.5 9.5"/>`,
  "chevron-right": `<path d="M9 5.5 L15 12 L9 18.5"/>`,
  "chevron-left": `<path d="M15 5.5 L9 12 L15 18.5"/>`,
  "chevron-down": `<path d="M5.5 9 L12 15.5 L18.5 9"/>`,
  clock: `<circle cx="12" cy="12" r="8"/><path d="M12 7 V13 L16 17"/>`,
  check: `<path d="M4.5 12.5 L9 17 L19.5 6.5"/>`,
  alert: `<path d="M12 3.5 L21 20 H3 Z"/><path d="M12 9.5 V13.5"/><path d="M12 16.5 H12"/>`,
  info: `<circle cx="12" cy="12" r="8"/><path d="M12 8 V13"/><path d="M12 16 H12.01"/>`,
  x: `<path d="M6 6 L18 18 M18 6 L6 18"/>`,
  download: `<path d="M12 4 V15"/><path d="M7.5 12.5 L12 17.5 L16.5 12.5"/><path d="M4 19.5 H20"/>`,
  upload: `<path d="M12 19 V9"/><path d="M7.5 13.5 L12 8.5 L16.5 13.5"/><path d="M4 4.5 H20"/>`,
  plus: `<path d="M12 5 V19"/><path d="M5 12 H19"/>`,
  settings: `<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8 V5 M12 19 V21.2 M2.8 12 H5 M19 12 H21.2 M4.9 4.9 L6.6 6.6 M16.4 16.4 L18.1 18.1 M19.1 4.9 L17.4 6.6 M7.6 16.4 L5.9 18.1"/>`,
  logout: `<path d="M14 4 H6 A2 2 0 0 0 4 6 V18 A2 2 0 0 0 6 20 H14"/><path d="M10 12 H20"/><path d="M17 8 L20 12 L17 16"/>`,
  menu: `<path d="M4 6 H20 M4 12 H20 M4 18 H20"/>`,
  "arrow-right": `<path d="M4 12 H19"/><path d="M13.5 6 L19 12 L13.5 18"/>`,
  activity: `<path d="M3 12 H6 L8 7 L11 17 L13 12 H21"/>`,
  cpu: `<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9.5" y="9.5" width="5" height="5"/>`,
  "file-text": `<path d="M6 3 H14 L18 7 V21 H6 Z"/><path d="M13 3 V7 H18"/>`,
  play: `<circle cx="12" cy="12" r="9"/><path d="M10 8.5 L15.5 12 L10 15.5 Z"/>`,
  pause: `<circle cx="12" cy="12" r="9"/><rect x="9.5" y="8" width="5" height="8" rx="1"/>`,
  rotate: `<path d="M20 12 A8 8 0 1 0 16 4"/><path d="M20 2 V7 H15"/>`,
  eye: `<path d="M2.5 12 S6.5 5.5 12 5.5 S21.5 12 21.5 12 17.5 18.5 12 18.5 2.5 12 2.5 12 Z"/><circle cx="12" cy="12" r="3"/>`,
  flag: `<path d="M5 21 V4"/><path d="M5 4 H13 L15.5 9 L18 4 H21"/>`,
  database: `<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6 V18 A8 3 0 0 0 20 18 V6"/><path d="M4 12 V18 A8 3 0 0 0 20 18 V12"/>`,
  "book-open": `<path d="M3 5 A2 2 0 0 1 5 3 H12 V21 H5 A2 2 0 0 0 7 5 H3 Z"/><path d="M21 5 A2 2 0 0 0 19 3 H12 V21 H19 A2 2 0 0 1 17 5 H21 Z"/>`,
  layers: `<path d="M12 3 L4.5 8.5 L12 14 L19.5 8.5 Z"/><path d="M4.5 12 L12 17.5 L19.5 12 M4.5 15.5 L12 21 L19.5 15.5"/>`,
};

export function icon(name: IconName, size = 16): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" ${Object.entries(base).map(([k, v]) => `${k === "viewBox" ? "" : `${k}="${v}"`}`).join(" ")} aria-hidden="true">${icons[name]}</svg>`;
}
