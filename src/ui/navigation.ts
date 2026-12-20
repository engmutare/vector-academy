/**
 * The navigation model.
 *
 * One list of destinations, rendered into two surfaces that every screen
 * size shares:
 *
 *   - the tab bar (four primary destinations plus "More"), and
 *   - the "More" sheet, which holds every other destination.
 *
 * There is no sidebar. Keeping a single source of truth means a destination
 * can never be missing from the "More" sheet, which is the failure mode that
 * matters most: it is the only way to reach anything without its own tab.
 */

import { type IconName } from "./icons";

export interface NavItem {
  /** A stable identifier, used to resolve the active state per element. */
  id: string;
  /** The route this item opens. */
  route: string;
  label: string;
  icon: IconName;
  /**
   * Other route prefixes that should light this item up.
   * A lesson belongs to a course, so it keeps the course item active.
   */
  aliases?: string[];
  /** Staff-only destinations are hidden from the learner workspace. */
  audience?: "staff";
}

export interface NavGroup {
  label: string;
  items: NavItem[];
  /** Staff-only groups are hidden from the learner workspace. */
  audience?: "staff";
}

// Pilot scope (src/data/pilotScope.ts): learners see only the Solar
// Installer Jobs 1-9 pathway. Legacy courses/labs/projects/assessments
// and staff tools are hidden until fixed and reviewed.
export const navGroups: NavGroup[] = [
  {
    label: "Solar Installer",
    items: [
      { id: "home", route: "#/home", label: "Home", icon: "home" },
      { id: "jobs", route: "#/jobs", label: "Jobs (prototype)", icon: "check", aliases: ["#/job"] },
      { id: "offline", route: "#/offline", label: "Offline Centre", icon: "offline" },
    ],
  },
];

/**
 * The destinations that get their own tab on the bottom bar.
 * Pilot: Home, Jobs and Offline only — no Labs/Progress legacy tabs.
 */
export const bottomTabs: NavItem[] = [
  { id: "tab-home", route: "#/home", label: "Home", icon: "home" },
  {
    id: "tab-jobs",
    route: "#/jobs",
    label: "Jobs",
    icon: "check",
    aliases: ["#/job"],
  },
  { id: "tab-offline", route: "#/offline", label: "Offline", icon: "offline" },
];

/** Every navigable item, by id. */
const itemsById = new Map<string, NavItem>(
  [...navGroups.flatMap((g) => g.items), ...bottomTabs].map((item) => [item.id, item]),
);

/** Whether a route belongs to one of the four bottom tabs. */
export function isTabRoute(route: string): boolean {
  return bottomTabs.some((tab) => matchesRoute(tab, route));
}

/** Whether the given navigation item should be shown as active for a route. */
export function matchesRoute(item: NavItem, route: string): boolean {
  if (item.route === route) return true;
  return (item.aliases ?? []).some(
    (prefix) => route === prefix || route.startsWith(`${prefix}/`) || route.startsWith(`${prefix}?`),
  );
}

/** Resolves a navigation item from the id carried in the markup. */
export function navItemById(id: string | null): NavItem | undefined {
  return id ? itemsById.get(id) : undefined;
}

function navItemHtml(item: NavItem): string {
  const glyph = `<span class="nav-glyph" data-nav-icon="${item.icon}"></span>`;
  const audience = item.audience === "staff" ? ' data-audience="staff"' : "";
  return `<a class="sheet-item" href="${item.route}" data-route="${item.route}" data-nav-item="${item.id}"${audience}>${glyph}<span class="grow"><span class="sheet-item-label">${item.label}</span></span><span class="sheet-item-chevron" data-nav-icon="chevron-right"></span></a>`;
}

/** Renders the "More" sheet. */
export function renderMoreSheet(target: HTMLElement): void {
  target.innerHTML = navGroups
    .map((group) => {
      const items = group.items.map((item) => navItemHtml(item)).join("");
      const audience = group.audience === "staff" ? ' data-audience="staff"' : "";
      return `<div class="sheet-group"${audience}><p class="sheet-label">${group.label}</p>${items}</div>`;
    })
    .join("");
}

/** Renders the bottom tab bar: four destinations plus the "More" trigger. */
export function renderBottomNav(target: HTMLElement): void {
  const tabs = bottomTabs
    .map((tab) => `<a href="${tab.route}" data-route="${tab.route}" data-nav-item="${tab.id}"><span data-nav-icon="${tab.icon}"></span><span>${tab.label}</span></a>`)
    .join("");
  const more = `<button type="button" id="moreSheetOpen" data-more-trigger="true" aria-haspopup="dialog" aria-controls="moreSheet"><span data-nav-icon="grid"></span><span>More</span></button>`;
  // The indicator is the highlight that slides between tabs. It is
  // positioned by script; see src/ui/motion.ts.
  const indicator = `<span class="bottom-nav-indicator" id="bottomNavIndicator" aria-hidden="true"></span>`;
  target.innerHTML = indicator + tabs + more;
}
