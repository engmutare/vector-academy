import "./styles/vector.css";
import "./styles/theme.css";
import "./styles/premium.css";
// Version 2 visual language: warm ivory, deep navy, strong blue and lime.
// It is loaded before the mobile layer so the phone rules remain authoritative.
import "./styles/v2.css";
// KaTeX stylesheet for the mathematical typesetting layer (src/ui/math.ts).
import "katex/dist/katex.min.css";
// The engineering visual standard: schematics, equations, mathematics and
// diagrams. Loaded after the base layers so it is authoritative for technical
// figures, and before the mobile layer so phone rules remain authoritative.
import "./styles/engineering.css";
// The mobile layer is imported last on purpose: it is the only stylesheet
// allowed to override the desktop shell on a phone.
import "./styles/mobile.css";
// The motion layer is imported last of all: it is the single authority on
// how the interface moves.
import "./styles/motion.css";
// Field design system: loaded last, authoritative for tokens, buttons,
// cards, navigation and the job workflow. See docs/DESIGN_SYSTEM.md.
import "./styles/field.css";
import { renderLampLab } from "./views/labLamp";
import { renderPvLab } from "./views/labPv";
import { renderPvDesignLab } from "./views/labPvDesign";
import { renderElectronicsLab } from "./views/labElectronics";
import { renderLabDocs } from "./views/labDocs";
import { jobPathwaySummary, prototypeWarning, renderJobPack, renderJobs, KIT_LABELS, LOCK_ICON, SIGN_OFF_SHORT_LABELS } from "./views/jobs";
import scenarioJson from "../content/scenarios/lamp-12v-open-fuse.json";
import { CourseSchema } from "../schemas/course";
import type { Course } from "../schemas/course";
import { courses as allCourses, primaryCourse } from "./data/program";
import { listAttempts, getAttempt, initStorage, getProgress, setProgress, getNotes, setNote, getPreferences, setPreference, resetProgress, resetNotes, resetPreferences, exportLearnerData, validateImport, applyImport, loadCompetencies, getCompetencyRecord, recordKnowledgeEvidence, recordSimulatedEvidence, setVerifiedStatus, loadProjects, getProjectRecord, saveProjectRecord, resetProject, addDemonstratedObjectives, setLessonResponse, type CompetencyRecord, type ProjectRecord } from "./storage";
import { installCoursePackage, removeCoursePackage, getCoursePackage, verifyCoursePackage } from "./packageStore";
import { icon, icons, type IconName } from "./ui/icons";
import { isTabRoute, matchesRoute, navItemById, renderBottomNav, renderMoreSheet } from "./ui/navigation";
import { isPilotRoute, PILOT_HOME_ROUTE } from "./data/pilotScope";
import { jobPacks } from "./data/jobPacks";
import { moveNavIndicator, observeNavIndicator, runExit } from "./ui/motion";
import { badge, emptyState, progressBar, progressText, alert, formatDate, formatDateTime } from "./ui/components";
import { engineeringCompetencies, labs, virtualLabs, pathways, subjectRegister } from "./data/program";
import { engineeringProjects, projectById, type EngineeringProject } from "./data/projects";
import {
  canSee,
  currentAudience,
  isStaff,
  routeCapability,
  setAudience,
  type Audience,
  type Capability,
} from "./data/visibility";
import { lessonDocument, lessonDocuments, assessedObjectives, unassessedObjectives, invalidLessonDocuments } from "./data/lessonContent";
import { resolveLessonDocument } from "./data/publishedContent";
import { labHref as resolveLabHref } from "./ui/lessonBlocks";
import { renderExperienceView } from "./ui/experienceView";
import { mountStudio, unmountStudio } from "./ui/studio";
import type { LessonContentDocument, ReferenceItem } from "../schemas/content";

const app = document.getElementById("app")!;
const view = document.getElementById("view")!;
const courses: Course[] = allCourses;
const course: Course = primaryCourse;

interface Progress { completedLessons: string[]; completedLabs: string[]; lastRoute: string; demonstratedObjectives: string[]; responses: Record<string, string>; }
let progress: Progress = { completedLessons: [], completedLabs: [], lastRoute: "#/home", demonstratedObjectives: [], responses: {} };

function loadProgressFromStore(): void {
  const p = getProgress();
  progress = {
    completedLessons: [...p.completedLessons],
    completedLabs: [...p.completedLabs],
    lastRoute: p.lastRoute || "#/home",
    demonstratedObjectives: [...(p.demonstratedObjectives ?? [])],
    responses: { ...(p.responses ?? {}) },
  };
}
function saveProgress(p: Progress): void {
  setProgress({ completedLessons: p.completedLessons, completedLabs: p.completedLabs, lastRoute: p.lastRoute });
}

function allLessons() { return courses.flatMap((c) => c.modules.flatMap((m) => m.lessons)); }
function isLessonComplete(id: string): boolean { return progress.completedLessons.includes(id); }
function markLessonComplete(id: string): void { if (!progress.completedLessons.includes(id)) progress.completedLessons.push(id); saveProgress(progress); }
function courseCompleted(courseId?: string): boolean {
  const target = courseId ? courses.find((c) => c.id === courseId) : null;
  const lessons = target ? target.modules.flatMap((m) => m.lessons) : allLessons();
  return lessons.length > 0 && lessons.every((l) => isLessonComplete(l.id));
}
function lessonById(id: string) { return allLessons().find((l) => l.id === id) ?? null; }
function moduleById(moduleId: string) {
  for (const c of courses) {
    const m = c.modules.find((m) => m.id === moduleId);
    if (m) return m;
  }
  return null;
}
function courseById(id: string): Course | null { return courses.find((c) => c.id === id) ?? null; }

/**
 * The references of a lesson, de-duplicated.
 *
 * A document-level reference and a references block may carry the same item.
 * The learner should be told how many distinct sources there are, not how
 * many times the list repeats one.
 */
function distinctReferences(doc: LessonContentDocument): ReferenceItem[] {
  const all: ReferenceItem[] = [
    ...doc.references,
    ...doc.blocks.flatMap((b) => (b.type === "references" ? b.items : [])),
  ];
  const seen = new Set<string>();
  const out: ReferenceItem[] = [];
  for (const r of all) {
    const key = `${r.title}|${r.identifier ?? ""}|${r.edition ?? ""}|${r.year ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
  }
  return out;
}
function courseForLesson(lessonId: string): Course | null {
  for (const c of courses) {
    if (c.modules.some((m) => m.lessons.some((l) => l.id === lessonId))) return c;
  }
  return null;
}
function courseForModule(moduleId: string): Course | null {
  for (const c of courses) {
    if (c.modules.some((m) => m.id === moduleId)) return c;
  }
  return null;
}
function labHref(labId: string | undefined): string | null {
  if (!labId) return null;
  return resolveLabHref(labId);
}

/** Keeps editorial summaries to a readable length without inventing copy. */
function truncateText(value: string, max = 190): string {
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1).trimEnd()}…`;
}

/**
 * Marks the navigation item that owns the current route.
 *
 * The desktop rail and the phone bottom bar share one route map, so a lesson
 * keeps "Learning Paths" lit in the rail and "Courses" lit in the tab bar.
 * The "More" trigger is lit for everything that has no tab of its own.
 */
function setActiveNav(route: string): void {
  document.querySelectorAll<HTMLAnchorElement>("a[data-route]").forEach((b) => {
    const item = navItemById(b.getAttribute("data-nav-item"));
    const active = item ? matchesRoute(item, route) : false;
    b.classList.toggle("active", !!b.getAttribute("data-route") && active);
    if (b instanceof HTMLAnchorElement) b.setAttribute("aria-current", active ? "page" : "false");
  });
  const more = document.querySelector<HTMLElement>("[data-more-trigger]");
  if (more) {
    const active = !isTabRoute(route);
    more.classList.toggle("active", active);
    more.setAttribute("aria-current", active ? "page" : "false");
  }
  // The tab bar's highlight slides to wherever the learner is now.
  const nav = document.getElementById("bottomNav");
  const indicator = document.getElementById("bottomNavIndicator");
  if (nav && indicator) {
    moveNavIndicator(indicator, nav.querySelector<HTMLElement>("a.active, button.active"));
  }
}

/**
 * Shows or hides the parts of the interface the current audience may not see.
 *
 * The markup marks staff-only regions with `data-audience="staff"`. This is
 * the single place that decides whether they are present, so that a view can
 * never leak an internal region by forgetting a check.
 */
function syncAudienceVisibility(): void {
  const staff = isStaff();
  document.querySelectorAll<HTMLElement>("[data-audience]").forEach((el) => {
    const required = el.getAttribute("data-audience");
    el.hidden = required === "staff" ? !staff : required === "learner" ? staff : false;
  });
  const chip = document.getElementById("workspaceChipLabel");
  if (chip) chip.textContent = staff ? "Staff" : "Learner";
  const sheetChip = document.getElementById("workspaceSheetLabel");
  if (sheetChip) sheetChip.textContent = staff ? "Staff" : "Learner";
  const chipButton = document.getElementById("workspaceChip");
  chipButton?.classList.toggle("is-staff", staff);
  const menu = document.getElementById("workspaceMenu");
  menu?.querySelectorAll<HTMLElement>("[data-audience-choice]").forEach((item) => {
    item.classList.toggle("is-current", item.getAttribute("data-audience-choice") === currentAudience());
  });
}

/** Applies an audience change and re-renders the current view. */
async function applyAudience(audience: Audience): Promise<void> {
  setAudience(audience);
  syncAudienceVisibility();
  await route();
  showToast(
    audience === "staff"
      ? "Staff workspace: authoring tools and programme structure are available."
      : "Learner workspace: staff tools and programme internals are hidden.",
    "info",
  );
}

function setTopbar(path: string, query: string): void {
  const params = new URLSearchParams(query);
  const labId = params.get("id") ?? "";
  const labTitle =
    labId === "electronics" || labId === "electronics-lab"
      ? "Electronics Laboratory"
      : labId === "pv-lab"
        ? "PV Virtual Laboratory"
        : "Practice Lab";
  const title = path === "#/explore" ? "Explore"
    : path === "#/practice" ? "Practice Studio"
    : path === "#/leaderboard" ? "Leaderboard"
    : path === "#/question" ? "Practice Question"
    : path === "#/jobs" ? "Jobs"
    : path === "#/job" ? "Job Pack"
    : path === "#/home" ? "Learner Home"
    : path === "#/learning" ? "My Learning"
    : path === "#/library" ? "Course Library"
    : path === "#/paths" ? "Learning Paths"
    : path === "#/programme" ? "VECTOR Programme"
    : path === "#/labs" ? "Practice Labs"
    : path.startsWith("#/lab") ? labTitle
    : path === "#/assessments" ? "Assessments"
    : path === "#/competencies" ? "Competencies"
    : path === "#/instructor" ? "Instructor Workspace"
    : path === "#/notes" ? "Reading Notes"
    : path === "#/profile" ? "Personal Profile"
    : path === "#/settings" ? "Preferences"
    : path === "#/offline" ? "Offline Centre"
    : "Vector Learning";
  const crumb = path === "#/explore" ? "Learner Workspace / Explore"
    : path === "#/practice" ? "Learner Workspace / Practice Studio"
    : path === "#/leaderboard" ? "Learner Workspace / Leaderboard"
    : path === "#/question" ? "Learner Workspace / Practice Question"
    : path === "#/jobs" ? "Learner Workspace / Jobs"
    : path === "#/job" ? "Jobs / Job Pack"
    : path === "#/home" ? "Learner Workspace / Home"
    : path === "#/learning" ? "Learner Workspace / My Learning"
    : path === "#/library" ? "Learner Workspace / Course Library"
    : path === "#/paths" ? "Learner Workspace / Learning Paths"
    : path === "#/programme" ? "Curriculum / VECTOR Programme"
    : path === "#/labs" ? "Learner Workspace / Practice Labs"
    : path.startsWith("#/lab") ? "Practice / " + labTitle
    : path === "#/assessments" ? "Learner Workspace / Assessments"
    : path === "#/competencies" ? "Learner Workspace / Competencies"
    : path === "#/instructor" ? "Operations / Instructor Workspace"
    : path === "#/notes" ? "Personal / Reading Notes"
    : path === "#/profile" ? "Personal / Profile"
    : path === "#/settings" ? "Personal / Preferences"
    : path === "#/offline" ? "Platform / Offline Centre"
    : "Vector Learning";
  const titleEl = document.getElementById("topbarTitle")!;
  if (titleEl.textContent !== title) {
    // The title is the only part of the chrome that changes on a route
    // change, so it is the only part that says so.
    titleEl.classList.remove("is-changing");
    void titleEl.offsetWidth;
    titleEl.classList.add("is-changing");
    titleEl.textContent = title;
  }
  document.getElementById("topbarCrumb")!.textContent = crumb;
}

function dismissToast(el: HTMLElement): void {
  el.classList.add("leaving");
  window.setTimeout(() => el.remove(), 260);
}

function toast(message: string, tone: "success" | "info" | "warning" | "error" = "success"): void {
  const region = document.getElementById("toastRegion")!;
  const el = document.createElement("div");
  el.className = "toast";
  el.setAttribute("role", "status");
  el.innerHTML = `<span class="row"><span class="grow">${message}</span></div>`;
  region.appendChild(el);
  window.setTimeout(() => dismissToast(el), 3600);
}

function renderToastIcon(tone: string): string {
  const icons: Record<string, string> = {
    success: '<path d="M4.5 12.5 L9 17 L19.5 6.5"/>',
    info: '<circle cx="12" cy="12" r="8"/><path d="M12 8 V13"/><path d="M12 16 H12.01"/>',
    warning: '<path d="M12 3.5 L21 20 H3 Z"/><path d="M12 9.5 V13.5"/><path d="M12 16.5 H12"/>',
    error: '<path d="M12 3.5 L21 20 H3 Z"/><path d="M12 9.5 V13.5"/><path d="M12 16.5 H12"/>',
  };
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[tone] ?? icons.info}</svg>`;
}

function showToast(message: string, tone: "success" | "info" | "warning" | "error" = "success"): void {
  const region = document.getElementById("toastRegion")!;
  const el = document.createElement("div");
  el.className = "toast";
  el.setAttribute("role", tone === "error" ? "alert" : "status");
  el.innerHTML = `<span class="row"><span class="grow">${renderToastIcon(tone)}</span><span class="grow">${message}</span></div>`;
  region.appendChild(el);
  window.setTimeout(() => dismissToast(el), 3600);
}

const knownIcons = new Set<string>(Object.keys(icons));

/**
 * Fills every `[data-nav-icon]` placeholder with its SVG. It is idempotent:
 * a placeholder that already has an icon is left alone, so it can run on
 * every render (and from a MutationObserver) without churn.
 *
 * The lookup is against the full icon register rather than a small whitelist,
 * so every `data-nav-icon` value in the app (including `file-text`, `cpu`,
 * `check`, `info`, …) resolves instead of silently falling back to the mark.
 */
function updateIcons(): void {
  document.querySelectorAll<HTMLElement>("[data-nav-icon]").forEach((node) => {
    if (node.firstElementChild) return;
    const key = node.getAttribute("data-nav-icon") || "";
    node.innerHTML = icon(knownIcons.has(key) ? (key as IconName) : "vector", 16);
  });
}

function renderNotifications(): void {
  const node = document.getElementById("notificationList");
  if (!node) return;
  const items: string[] = [];
  // Pilot scope: notifications point at the next job only — no legacy
  // lessons, labs or courses.
  const { next } = jobPathwaySummary();
  if (next) items.push(`<button class="menu-item" type="button" data-route="#/job?id=${encodeURIComponent(next.pack.id)}"><span data-nav-icon="activity"></span><span class="grow">Job ${next.pack.sequence} — ${next.pack.title}</span><span class="badge">Next</span></button>`);
  items.push(`<div class="menu-item" style="cursor:default"><span data-nav-icon="offline"></span><span class="grow">Offline learning shell available</span></div>`);
  node.innerHTML = items.join("");
}

function isCommandPaletteOpen(): boolean {
  const overlay = document.getElementById("searchOverlay");
  return !!overlay && !overlay.hidden;
}

/**
 * The topbar menus.
 *
 * Notifications, the account menu and the workspace switch share the topbar,
 * so only one of them may be showing at a time and every one of them must be
 * dismissible by clicking its trigger a second time, clicking anywhere else,
 * pressing Escape, or navigating. A menu that cannot be dismissed is worse
 * than no menu at all: it covers the page the learner is trying to use.
 */
function setTopbarMenu(menuId: string, buttonId: string, open: boolean): void {
  const menu = document.getElementById(menuId);
  const button = document.getElementById(buttonId);
  if (menu) {
    menu.hidden = !open;
    menu.classList.toggle("open", open);
  }
  button?.setAttribute("aria-expanded", String(open));
}

function isTopbarMenuOpen(menuId: string): boolean {
  const menu = document.getElementById(menuId);
  return !!menu && !menu.hidden;
}

/** Closes every topbar menu, whichever one happens to be open. */
function closeTopbarMenus(): void {
  setTopbarMenu("notificationMenu", "notificationButton", false);
  setTopbarMenu("userMenu", "userButton", false);
  setTopbarMenu("workspaceMenu", "workspaceChip", false);
}

/**
 * Opens `menuId` and closes its siblings. `open` comes from the caller so a
 * second click on the same trigger closes it instead of re-opening it.
 */
function toggleTopbarMenu(menuId: string, buttonId: string): void {
  const open = !isTopbarMenuOpen(menuId);
  closeTopbarMenus();
  setTopbarMenu(menuId, buttonId, open);
}

function openCommandPalette(): void {
  const overlay = document.getElementById("searchOverlay");
  const input = document.getElementById("searchInput") as HTMLInputElement;
  const results = document.getElementById("searchResults")!;
  closeTopbarMenus();
  overlay!.hidden = false;
  overlay!.classList.remove("is-closing");
  overlay!.querySelector(".command-palette")?.classList.remove("is-closing");
  document.getElementById("openSearch")?.setAttribute("aria-expanded", "true");
  input.value = "";
  input.focus();
  renderSearchResults("");
}

function closeCommandPalette(): void {
  const overlay = document.getElementById("searchOverlay");
  if (!overlay || overlay.hidden) return;
  const palette = overlay.querySelector<HTMLElement>(".command-palette");
  if (palette) void runExit(palette);
  document.getElementById("openSearch")?.setAttribute("aria-expanded", "false");
  void runExit(overlay).then(() => {
    overlay.hidden = true;
    overlay.classList.remove("is-closing");
    palette?.classList.remove("is-closing");
  });
}

function renderSearchResults(query: string): void {
  const input = document.getElementById("searchInput") as HTMLInputElement;
  const results = document.getElementById("searchResults")!;
  const q = input.value.trim().toLowerCase();
  // Pilot scope: search indexes only the Solar Installer job packs.
  const all: Array<{ id: string; title: string; type: string; route: string; group: string }> = jobPacks.map((pack) => ({ id: pack.id, title: pack.title, type: `Job ${pack.sequence}`, route: `#/job?id=${encodeURIComponent(pack.id)}`, group: "Solar Installer" }));
  const filtered = q ? all.filter((x) => `${x.title} ${x.group} ${x.type}`.toLowerCase().includes(q)) : all;
  if (!filtered.length) {
    results.innerHTML = `<div class="empty"><strong>No results</strong><p>Try a broader term such as “fuse”, “safety” or “measurement”.</p></div>`;
    return;
  }
  results.innerHTML = `<div class="stack">${filtered.slice(0, 10).map((x) => `
    <button class="command-result" type="button" data-search-route="${x.route}">
      <span data-nav-icon="book"></span>
      <span class="grow"><strong>${x.title}</strong><span class="small muted block">${x.group} · ${x.type}</span></span>
      <span class="small muted">Open</span>
    </button>`).join("")}</div>`;
}

function handleSearchRouteClick(event: Event): void {
  const target = event.target as HTMLElement;
  const button = target.closest<HTMLButtonElement>("[data-search-route]");
  const route = button?.getAttribute("data-search-route");
  if (!route) return;
  closeCommandPalette();
  location.hash = route;
}

async function handleGlobalClicks(event: Event): Promise<void> {
  const target = event.target as HTMLElement;
  // Destinations are rendered as links in the tab bar and the More sheet and
  // as buttons in the toast-style menus. Both must navigate.
  const nav = target.closest<HTMLElement>("a[data-route], button[data-route]");
  const searchResult = target.closest<HTMLButtonElement>("[data-search-route]");
  const menuItem = target.closest<HTMLButtonElement>("[data-menu-item]");
  if (target.id === "searchOverlay") {
    // A click on the dimmed area, not on the palette itself.
    closeCommandPalette();
    return;
  }
  if (nav) {
    event.preventDefault();
    // The learner has already chosen a destination: the menu steps aside
    // rather than animating out over the new page.
    closeMoreSheet(false);
    closeTopbarMenus();
    location.hash = nav.getAttribute("data-route") || "#/home";
    return;
  }
  if (searchResult) { handleSearchRouteClick(event); return; }
  const moreTrigger = target.closest<HTMLElement>("[data-more-trigger]");
  if (moreTrigger) {
    event.preventDefault();
    openMoreSheet();
    return;
  }
  const sheetClose = target.closest<HTMLElement>("#moreSheetClose");
  if (sheetClose) {
    event.preventDefault();
    closeMoreSheet();
    return;
  }
  if (target.id === "moreSheet") {
    event.preventDefault();
    closeMoreSheet();
    return;
  }
  const workspaceChip = target.closest<HTMLElement>("#workspaceChip, #workspaceSheetChip");
  if (workspaceChip) {
    event.preventDefault();
    toggleTopbarMenu("workspaceMenu", "workspaceChip");
    return;
  }
  const audienceChoice = target.closest<HTMLButtonElement>("[data-audience-choice]");
  if (audienceChoice) {
    event.preventDefault();
    const choice = audienceChoice.getAttribute("data-audience-choice") as Audience;
    closeTopbarMenus();
    void applyAudience(choice);
    return;
  }
  // A click anywhere outside an open topbar menu, and outside its trigger,
  // dismisses it. Without this the notification and account panels stay on
  // screen while the learner works and look like a stuck overlay.
  const insideTopbarMenu = target.closest("#notificationMenu, #userMenu, #workspaceMenu");
  const onTopbarTrigger = target.closest("#notificationButton, #userButton, #workspaceChip, #workspaceSheetChip, #openSearch");
  if (!insideTopbarMenu && !onTopbarTrigger) closeTopbarMenus();
  if (menuItem?.dataset.userAction === "reset") {
    event.preventDefault();
    if (confirm("Reset local Vector progress, notes and preferences?")) {
      await resetProgress();
      await resetNotes();
      await resetPreferences();
      loadProgressFromStore();
      location.hash = "#/home";
    }
  }
}

/**
 * The phone menu.
 *
 * On a small screen the desktop rail is replaced by a bottom bar and this
 * sheet. The sheet is the only way to reach the destinations that do not
 * deserve a tab of their own, so it must be reachable from anywhere, and it
 * must never leave the page in a half-open state.
 */
let moreSheetRestoreFocus: HTMLElement | null = null;

function openMoreSheet(): void {
  const sheet = document.getElementById("moreSheet");
  if (!sheet) return;
  closeTopbarMenus();
  moreSheetRestoreFocus = (document.activeElement as HTMLElement | null) ?? null;
  sheet.hidden = false;
  sheet.classList.remove("is-closing");
  document.body.classList.add("sheet-open");
  const first = sheet.querySelector<HTMLElement>(".sheet-item, .sheet-header button");
  first?.focus();
}

/**
 * Closes the phone menu.
 *
 * `animated` is false when the menu is closing because the learner has
 * already navigated somewhere else: the new page should not be covered
 * by a menu that is still leaving.
 */
function closeMoreSheet(animated = true): void {
  const sheet = document.getElementById("moreSheet");
  if (!sheet || sheet.hidden) return;
  document.body.classList.remove("sheet-open");
  const restore = moreSheetRestoreFocus;
  moreSheetRestoreFocus = null;

  const hide = (): void => {
    sheet.hidden = true;
    sheet.classList.remove("is-closing");
  };

  if (!animated) {
    // The learner has already navigated: do not pull focus back to the
    // button that opened the menu.
    hide();
    return;
  }
  void runExit(sheet).then(() => {
    hide();
    if (restore && document.contains(restore)) restore.focus();
  });
}

function isMoreSheetOpen(): boolean {
  return !(document.getElementById("moreSheet") as HTMLElement | null)?.hidden;
}

/**
 * Puts the view back at the top of the page.
 *
 * The document is the primary scroller, but a shell that scrolls its own
 * content (which a phone layout may do) has to be reset too, otherwise a
 * learner lands halfway down the lesson they just opened.
 */
function resetScrollPosition(target: HTMLElement): void {
  window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  let node: HTMLElement | null = target;
  while (node && node !== document.body) {
    if (node.scrollTop > 0) node.scrollTop = 0;
    if (node.scrollLeft > 0) node.scrollLeft = 0;
    node = node.parentElement;
  }
  document.body.scrollTop = 0;
  document.body.scrollLeft = 0;
}

function route(): void | Promise<void> {
  // A new view must start at the top. `window.scrollTo` only reaches the
  // document scroller, so the reset is applied to every scrollable ancestor
  // of the view as well: on a phone the shell can be its own scroll box.
  resetScrollPosition(view);
  const hash = location.hash || "#/home";
  const [path, query] = hash.split("?");
  // Pilot scope guard: legacy courses/labs/projects/assessments/staff
  // routes are not fixed for the pilot. Typing one redirects to the
  // jobs pathway instead of rendering unfixed content.
  if (!isPilotRoute(path)) {
    if (location.hash !== PILOT_HOME_ROUTE) location.hash = PILOT_HOME_ROUTE;
    return renderJobs(view);
  }
  progress.lastRoute = hash; saveProgress(progress);
  const sheetProgress = document.getElementById("sheetProgress");
  if (sheetProgress) {
    const summary = jobPathwaySummary();
    sheetProgress.textContent = `${summary.completedJobs} / ${summary.entries.length}`;
  }
  const params = new URLSearchParams(query || "");
  setActiveNav(path);
  setTopbar(path, query);
  syncAudienceVisibility();
  view.classList.toggle("is-studio", path === "#/studio");
  if (path !== "#/studio") unmountStudio();

  // Staff-only routes are refused to the learner workspace rather than
  // rendered and hidden, so that the view cannot be reached by typing the
  // route either.
  const required = routeCapability(path);
  if (required && !canSee(required)) return renderStaffOnly(required, path);
  if (path === "#/explore") return renderExplore();
  if (path === "#/practice") return renderPractice();
  if (path === "#/leaderboard") return renderLeaderboard();
  if (path === "#/question") return renderQuestion();
  if (path === "#/home") return renderHome();
  if (path === "#/jobs") return renderJobs(view);
  if (path === "#/job") return renderJobPack(view, params.get("id") || "");
  if (path === "#/learning") return renderLearning();
  if (path === "#/library") return renderLibrary();
  if (path === "#/paths") return renderPaths();
  if (path === "#/programme") return renderProgramme();
  if (path === "#/labs") return renderLabs();
  if (path === "#/lab" || path.startsWith("#/lab/")) {
    const labId = params.get("id") || "lamp-12v-open-fuse";
    if (labId === "electronics" || labId === "electronics-lab") return renderElectronicsLab(view);
    return renderLab(labId);
  }
  if (path === "#/lab-pv") return renderLabPv();
  if (path === "#/lab-pv-design" || path === "#/design-studio") return renderLabPvDesign();
  if (path === "#/lab-docs" || path === "#/missions") return renderLabDocs(view);
  if (path === "#/projects") return renderProjects();
  if (path === "#/project") return renderProject(params.get("id") || "");
  if (path === "#/studio") return renderStudio();
  if (path === "#/lesson") return renderLesson(params.get("id") || "");
  if (path === "#/module") return renderModule(params.get("id") || "");
  if (path === "#/course") return renderCourse(params.get("id") || "electrical-fundamentals");
  if (path === "#/assessments") return renderAssessments();
  if (path === "#/competencies") return renderCompetencies();
  if (path === "#/attempt") return renderAttempt(params.get("id") || "");
  if (path === "#/instructor") return renderInstructor();
  if (path === "#/notes") return renderNotes();
  if (path === "#/profile") return renderProfile();
  if (path === "#/settings") return renderSettings();
  if (path === "#/offline") return renderOffline();
  return renderHome();
}

window.addEventListener("hashchange", () => { Promise.resolve(route()).catch((e) => { console.error(e); view.innerHTML = `<div class="card">${alert({ tone: "error", title: "Unable to load workspace", body: String(e) })}</div>`; }); });

function el(html: string): void { view.innerHTML = html; }

function badgeHtml(value: string, tone: "neutral" | "success" | "warning" | "error" | "info" = "neutral"): string { return badge(value, tone); }

function renderHome(): void {
  // Pilot home: only the Solar Installer pathway. Legacy reference
  // courses are hidden until fixed (src/data/pilotScope.ts).
  const { entries, next, completedJobs } = jobPathwaySummary();
  const pathwayPct = entries.length ? Math.round((completedJobs / entries.length) * 100) : 0;

  const hero = next
    ? `
      <article class="card home-hero">
        <span class="eyebrow"><span class="eyebrow-part">Solar installer</span><span class="eyebrow-part">Prototype pathway</span></span>
        <h1><span class="sr-only">${next.doneSteps > 0 ? "Continue" : "Start"}: Job ${next.pack.sequence} — </span>${next.pack.title}</h1>
        <p class="hero-sub">${next.pack.subtitle}</p>
        <ul class="outcome-list">${next.pack.outcomeSummary.slice(0, 2).map((o) => `<li>${o}</li>`).join("")}</ul>
        <div class="chip-row">
          <span class="chip">${next.pack.estimatedMinutes} min</span>
          <span class="chip">${KIT_LABELS[next.pack.kitTier]}</span>
          <span class="chip">Target: ${SIGN_OFF_SHORT_LABELS[next.pack.signOff.level]}</span>
          ${next.doneSteps > 0 ? `<span class="chip">Step ${next.doneSteps + 1} of ${next.totalSteps}</span>` : ""}
        </div>
        <div class="progress-row">
          <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${entries.length}" aria-valuenow="${completedJobs}" aria-label="Jobs complete">
            <div class="progress-fill" style="width:${pathwayPct}%"></div>
          </div>
          <span class="progress-label">${pathwayPct}% · ${completedJobs} of ${entries.length} complete</span>
        </div>
        <p class="hero-action"><a class="btn btn-block" href="#/job?id=${encodeURIComponent(next.pack.id)}" aria-label="${next.doneSteps > 0 ? `Continue Job ${next.pack.sequence}` : `Start Job ${next.pack.sequence}`} — ${next.pack.title}">${next.doneSteps > 0 ? `Continue Job ${next.pack.sequence}` : `Start Job ${next.pack.sequence}`} →</a></p>
      </article>`
    : `
      <article class="card home-hero">
        <span class="eyebrow"><span class="eyebrow-part">Solar installer</span><span class="eyebrow-part">Prototype pathway</span></span>
        <h1>All ${entries.length} job checklists complete</h1>
        <p class="hero-sub">Review any job, capture missing evidence, or practise the variations in each pack. Sign-off still needs an assessor — ticks alone do not make this supervised.</p>
        <p class="hero-action"><a class="btn btn-block" href="#/jobs">Review the pathway →</a></p>
      </article>`;

  const pathwayList = entries
    .map((entry) => {
      const pack = entry.pack;
      const stateLabel =
        entry.state === "done" ? "✓ Checklist complete"
        : entry.state === "current" ? (entry.doneSteps > 0 ? `In progress · step ${entry.doneSteps + 1} of ${entry.totalSteps}` : "Start here")
        : entry.state === "locked" ? `Locked${entry.lockedBy ? ` — Job ${entry.lockedBy.pack.sequence} first` : ""}`
        : "Available";
      return `
        <li class="pathway-item is-${entry.state}">
          <span class="pathway-node" aria-hidden="true">${entry.state === "done" ? "✓" : pack.sequence}</span>
          <article class="card pathway-card">
            <p class="eyebrow"><span class="eyebrow-part">Job ${pack.sequence}</span><span class="eyebrow-part">${pack.stage}</span></p>
            <h2>${pack.title}</h2>
            <div class="chip-row">
              <span class="chip${entry.state === "done" ? " chip-done" : entry.state === "current" ? " chip-current" : entry.state === "locked" ? " chip-locked" : ""}">${stateLabel}</span>
              <span class="chip">About ${pack.estimatedMinutes} min</span>
              <span class="chip">${KIT_LABELS[pack.kitTier]}</span>
            </div>
            ${entry.state === "locked" ? `<p class="small locked-note">${LOCK_ICON} <strong>Locked — finish Job ${entry.lockedBy?.pack.sequence ?? ""} first.</strong> Preview only until then.</p>` : ""}
            <p class="pathway-action"><a class="btn${entry.state === "current" ? "" : entry.state === "locked" ? " btn-locked" : " btn-secondary"} btn-block" href="#/job?id=${encodeURIComponent(pack.id)}" aria-label="${entry.state === "locked" ? `Preview Job ${pack.sequence} (locked — finish Job ${entry.lockedBy?.pack.sequence ?? ""} first): ${pack.title}` : `Open Job ${pack.sequence} — ${pack.title}`}">${entry.state === "locked" ? `${LOCK_ICON}<span class="btn-label">Locked · Preview</span>` : `Open Job ${pack.sequence} →`}</a></p>
          </article>
        </li>`;
    })
    .join("");

  view.innerHTML = `
    <section class="page">
      ${hero}
      ${prototypeWarning(true)}
      <section aria-labelledby="home-pathway-title">
        <h2 id="home-pathway-title">The pathway</h2>
        <ol class="pathway">${pathwayList}</ol>
      </section>
    </section>
  `;
}

function renderExplore(): void {
  const subjects = subjectRegister.subjects;
  const featured = courses.find((c) => c.id === "electrical-fundamentals") ?? primaryCourse;
  view.innerHTML = `
    <section class="page v2-explore">
      <div class="kicker">Find your next area of mastery</div>
      <h1>Explore engineering.</h1>
      <p class="intro">Structured learning for people who want to understand how things work — and why.</p>

      <div class="v2-filters" role="group" aria-label="Filter disciplines">
        <span class="v2-filter selected">All disciplines</span>
        ${subjects.slice(0, 5).map((s) => `<span class="v2-filter">${s.title.split(" ")[0]}</span>`).join("")}
      </div>

      <div class="v2-heading-row"><h3>Choose a discipline</h3><span class="muted small">Explore by subject area</span></div>
      <div class="v2-disciplines">
        ${subjects.slice(0, 6).map((s, i) => {
          const courseLink = s.courseId ? `#/course?id=${s.courseId}` : "#/learning";
          const glyphs = ["ϟ", "⌘", "⌁", "∑", "{ }", "⚙"];
          const status = s.status === "authored" ? "Explore courses" : s.status === "partially-authored" ? "In development" : "Mapped";
          return `<a class="v2-panel v2-discipline" href="${courseLink}">
            <div class="v2-subject-icon">${glyphs[i % glyphs.length]}</div>
            <h3>${s.title}</h3>
            <p>${s.note}</p>
            <small>${status.toUpperCase()} ↗</small>
          </a>`;
        }).join("")}
      </div>

      <div class="v2-heading-row"><h3>Recommended for your next step</h3></div>
      <article class="v2-panel v2-feature-course">
        <div class="v2-feature-main">
          <div class="kicker">Foundations · Electrical engineering</div>
          <h3>${featured.title}</h3>
          <p>${truncateText(featured.description, 260)}</p>
          <a class="btn" href="#/course?id=${featured.id}">View learning path →</a>
        </div>
        <div class="v2-feature-side">
          <div><strong>${String(featured.modules.flatMap((m) => m.lessons).length).padStart(2, "0")}</strong><small>structured lessons</small></div>
          <div><strong>${featured.estimatedHours}h</strong><small>estimated learning time</small></div>
        </div>
      </article>
    </section>
  `;
}

function renderPractice(): void {
  view.innerHTML = `
    <section class="page v2-practice">
      <div class="kicker">Build understanding through application</div>
      <h1>Practice studio.</h1>
      <p class="intro">Not just more questions. Deliberate practice that helps you transfer knowledge into engineering decisions.</p>

      <article class="v2-practice-feature" style="margin-top:25px">
        <div>
          <div class="kicker">Recommended · Based on your current lesson</div>
          <h2>Voltage division: apply and verify.</h2>
          <p>Work through a short series-circuit problem. Calculate the current, determine the voltage drops and check the result against Kirchhoff's Voltage Law.</p>
          <a href="#/question" class="btn">Start practice →</a>
        </div>
        <div class="v2-subject-icon">ϟ</div>
      </article>

      <div class="v2-heading-row"><h3>Choose how to practise</h3></div>
      <div class="v2-practice-grid">
        <a class="v2-panel v2-practice-card" href="#/question"><div class="v2-subject-icon">∑</div><h3>Quick practice</h3><p>Short, focused sets that strengthen one concept at a time.</p><small>5–8 MINUTES ↗</small></a>
        <a class="v2-panel v2-practice-card" href="#/labs"><div class="v2-subject-icon">⚡</div><h3>Engineering challenges</h3><p>Multi-step problems that reward clear reasoning and verification.</p><small>APPLIED PROBLEMS ↗</small></a>
        <a class="v2-panel v2-practice-card" href="#/assessments"><div class="v2-subject-icon">◎</div><h3>Knowledge checks</h3><p>Test whether you can explain and apply the ideas you have studied.</p><small>CHECK MASTERY ↗</small></a>
      </div>
    </section>
  `;
}

function renderQuestion(): void {
  view.innerHTML = `
    <section class="page v2-question">
      <div class="kicker">Quick practice · Voltage division</div>
      <h1>Let's test your reasoning.</h1>
      <p class="intro">A 12 V DC source supplies two series resistors: R₁ = 2 kΩ and R₂ = 4 kΩ. What is the voltage across R₂?</p>
      <article class="v2-panel v2-reader" style="max-width:760px;margin:25px auto 0">
        <div class="v2-reader-meta"><span>Question 1 of 4</span><span>Application</span></div>
        <h2>Choose the most defensible answer.</h2>
        <form id="quiz" style="margin-top:20px">
          ${["4 V","6 V","8 V","12 V"].map((v) => `<label class="v2-choice"><input type="radio" name="answer" value="${v.replace(" V","")}"> <span>${v}</span></label>`).join("")}
          <button class="btn" type="submit" style="margin-top:18px">Check answer →</button>
        </form>
        <div id="feedback" class="v2-callout" hidden><b id="feedback-title"></b><p id="feedback-copy"></p></div>
      </article>
    </section>
  `;
  const quiz = document.getElementById("quiz") as HTMLFormElement | null;
  quiz?.addEventListener("submit", (e) => {
    e.preventDefault();
    const chosen = document.querySelector('input[name="answer"]:checked') as HTMLInputElement | null;
    const box = document.getElementById("feedback") as HTMLElement;
    box.hidden = false;
    const title = document.getElementById("feedback-title")!;
    const copy = document.getElementById("feedback-copy")!;
    if (!chosen) { title.textContent = "Choose an answer first"; copy.textContent = "Select the voltage you calculate for the 4 kΩ resistor."; return; }
    const ok = chosen.value === "8";
    title.textContent = ok ? "Correct — and now verify it." : "Not quite. Work through the relationship.";
    copy.textContent = ok ? "The total resistance is 6 kΩ, so current is 2 mA. Across 4 kΩ, the drop is 8 V. Check: 4 V + 8 V = 12 V." : "Find the total resistance first: 2 kΩ + 4 kΩ = 6 kΩ. The current is 12 V / 6 kΩ = 2 mA. Then use V = IR for the 4 kΩ resistor.";
  });
}

async function renderLeaderboard(): Promise<void> {
  const lessons = allLessons();
  const done = progress.completedLessons.length;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  view.innerHTML = `
    <section class="page v2-leaderboard-page">
      <div class="kicker">A little friendly competition</div>
      <h1>Progress worth celebrating.</h1>
      <p class="intro">Recognition should reflect consistency, improvement and demonstrated understanding — not simply time spent clicking.</p>
      <div class="v2-panel v2-leaderboard" style="margin-top:25px">
        <div class="v2-league-head"><h3>Weekly learning league</h3><span class="v2-pill">LOCAL</span></div>
        <div class="empty" style="padding:20px">
          <strong>No shared leaderboard yet</strong>
          <p>Vector does not currently provide a backend for learner rankings. Nothing is invented here. Your local progress is ${done} of ${lessons.length} activities complete (${pct}%).</p>
          <div class="row" style="margin-top:12px"><a class="btn btn-secondary" href="#/learning">Review my learning</a><a class="btn" href="#/assessments">Open assessments</a></div>
        </div>
      </div>
    </section>
  `;
}

function recordLessonEvidence(lessonId: string, detail: string): void {
  for (const spec of engineeringCompetencies) {
    if (spec.knowledgeRefs.includes(lessonId)) {
      void recordKnowledgeEvidence(spec.id, { type: "lesson", ref: lessonId, detail });
    }
  }
}

/**
 * Project evidence is recorded against the simulated-performance channel of
 * related competencies. It never populates verified practical competence.
 */
async function recordProjectEvidence(projectId: string, record: ProjectRecord): Promise<void> {
  const project = projectById(projectId);
  if (!project) return;
  const answered = project.tasks.filter((t) => (record.answers[t.id] ?? "").trim().length > 0).length;
  const detail = `Project ${project.code} (${project.title}) — ${answered}/${project.tasks.length} tasks evidenced`;
  for (const spec of engineeringCompetencies) {
    const related = project.relatedLessonIds.some((l) => spec.knowledgeRefs.includes(l));
    if (!related) continue;
    await recordSimulatedEvidence(spec.id, { type: "project", ref: project.id, detail });
  }
}

function renderLearning(): void {
  const lessons = allLessons();
  const pct = lessons.length ? Math.round((progress.completedLessons.length / lessons.length) * 100) : 0;
  const doneCount = progress.completedLessons.length;

  view.innerHTML = `
    <section class="page v2-learning">
      <div class="v2-heading-row" style="margin-top:0;align-items:flex-end">
        <div>
          <div class="kicker">My learning</div>
          <h1>Your engineering journey.</h1>
          <p class="intro">Continue where you left off, or start something new.</p>
        </div>
        <a class="btn btn-secondary" href="#/paths">Learning path</a>
      </div>

      <article class="v2-panel" style="display:flex;justify-content:space-between;align-items:center;gap:20px;margin-bottom:18px;flex-wrap:wrap">
        <div>
          <div class="kicker" style="margin-bottom:6px">Overall progress</div>
          <p class="muted small">${doneCount} of ${lessons.length} activities complete across ${courses.length} courses</p>
        </div>
        <div style="display:flex;align-items:center;gap:18px;min-width:220px;flex:1;justify-content:flex-end">
          ${progressBar(pct, pct === 100)}
          <strong style="font-size:24px;letter-spacing:-.06em">${pct}%</strong>
        </div>
      </article>

      ${courses.map((c) => {
        const cls = c.modules.flatMap((m) => m.lessons);
        const complete = cls.filter((l) => isLessonComplete(l.id)).length;
        const coursePct = cls.length ? Math.round((complete / cls.length) * 100) : 0;
        const isComplete = complete === cls.length && cls.length > 0;
        const hasStarted = complete > 0;
        const totalMinutes = cls.reduce((n, l) => n + (l.estimatedMinutes ?? 0), 0);
        const nextLesson = cls.find((l) => !isLessonComplete(l.id));
        const nextHref = nextLesson ? `#/lesson?id=${nextLesson.id}` : `#/course?id=${c.id}`;
        return `
          <article class="v2-panel" style="margin-top:9px">
            <div style="display:flex;justify-content:space-between;gap:14px;align-items:flex-start;flex-wrap:wrap">
              <div style="min-width:0;flex:1">
                <div class="v2-item-copy"><small>${c.subjectCategory ?? c.vector.strand} · ${isComplete ? "Complete" : hasStarted ? "In progress" : "Course available"}</small></div>
                <h2 style="font-size:18px;margin:5px 0 6px">${c.title}</h2>
                <p class="muted small" style="max-width:620px">${truncateText(c.description, 210)}</p>
                <div class="v2-resume-meta" style="color:var(--v2-muted);margin-top:10px">
                  <span>${c.modules.length} modules</span><span>${cls.length} activities</span><span>~${Math.round(totalMinutes / 60)}h</span>
                </div>
              </div>
              <span class="v2-pill">${isComplete ? "Complete" : hasStarted ? `${coursePct}%` : "Not started"}</span>
            </div>
            <div class="v2-bar" style="background:#e8e6df;margin-top:14px;max-width:none"><i style="width:${coursePct}%;background:var(--v2-blue)"></i></div>
            <div class="row" style="margin-top:14px">
              <a class="btn" href="${nextHref}">${hasStarted ? "Continue course" : "Start course"} →</a>
              <a class="btn btn-secondary" href="#/course?id=${c.id}">Course overview</a>
            </div>
          </article>`;
      }).join("")}
    </section>
  `;
}

async function renderLibrary(): Promise<void> {
  const pkg = await getCoursePackage().catch(() => null);
  const installed = !!pkg;
  view.innerHTML = `
    <section class="page">
      <div class="page-header">
        <div>
          <span class="eyebrow">Course library</span>
          <h1 class="page-title">Course library</h1>
          <p class="page-sub">Available engineering courses, offline packages and technical references.</p>
        </div>
        <button class="btn" id="installCourse" type="button">Install local package</button>
      </div>
      <div class="grid grid-2">
        ${courses.map((c) => {
          const cls = c.modules.flatMap((m) => m.lessons);
          const done = cls.filter((l) => isLessonComplete(l.id)).length;
          return `<article class="card">
            <div class="card-header"><div><h2 class="card-title">${c.title}</h2><p class="card-sub">${c.description}</p></div><span data-nav-icon="book"></span></div>
            <div class="row">
              ${badgeHtml(c.difficulty, "info")}
              <span class="badge">${c.estimatedHours} h</span>
              <span class="badge">${c.modules.length} modules</span>
              <span class="badge">${cls.length} activities</span>
            </div>
            <div class="row-between"><span>Content progress</span><strong>${done}/${cls.length}</strong></div>
            ${progressBar(cls.length ? (done / cls.length) * 100 : 0)}
            <div class="row">
              <a class="btn" href="#/course?id=${c.id}">Open course overview</a>
              ${c.id === "electrical-fundamentals" ? `<a class="btn btn-secondary" href="#/labs">Open practical lab</a>` : ""}
            </div>
          </article>`;
        }).join("")}
      </div>
      <article class="card">
        <h2 class="card-title">Offline package</h2>
        <p class="muted">Local package metadata and content are stored in the browser database.</p>
        <p class="technical">electrical-fundamentals@1.0.0</p>
        <p class="small muted">${installed ? "Installed locally for offline shell." : "Not installed as a separate package; bundled course content is available."}</p>
        <button class="btn btn-secondary" id="removeCourse" type="button">Remove package</button>
      </article>
    </section>
  `;
  const install = document.getElementById("installCourse");
  const remove = document.getElementById("removeCourse");
  install?.addEventListener("click", async () => {
    const result = await installCoursePackage();
    showToast(`Package installed. Integrity ${result.integrity.slice(0, 12)}…`);
  });
  remove?.addEventListener("click", async () => { await removeCoursePackage(); showToast("Local course package removed", "info"); });
}

function renderPaths(): void {
  view.innerHTML = `
    <section class="page">
      <div class="page-header">
        <div>
          <span class="eyebrow">Curriculum</span>
          <h1 class="page-title">Learning paths</h1>
          <p class="page-sub">Structured progression from DC fundamentals through safe practical fault-finding.</p>
        </div>
      </div>
      <div class="grid grid-3">
        ${pathways.map((p) => {
          const complete = p.moduleIds.every((id) => { const m = moduleById(id); return m?.lessons.every((l) => isLessonComplete(l.id)); });
          const total = p.moduleIds.reduce((n, id) => n + (moduleById(id)?.lessons.length ?? 0), 0);
          const done = p.moduleIds.reduce((n, id) => n + (moduleById(id)?.lessons.filter((l) => isLessonComplete(l.id)).length ?? 0), 0);
          return `<article class="card"><div class="card-header"><div><h2 class="card-title">${p.title}</h2><p class="card-sub">${p.description}</p></div>${badgeHtml(complete ? "Complete" : done ? "In progress" : "Available", complete ? "success" : done ? "warning" : "info")}</div><p class="small muted">Level ${p.level} · ${done}/${total} activities complete</p>${progressBar((done / Math.max(1, total)) * 100)}<div class="row"><a class="btn btn-secondary" href="#/learning">Open learning</a></div></article>`;
        }).join("")}
      </div>
    </section>
  `;
}

/**
 * The page shown when a learner reaches a staff-only route.
 *
 * It says plainly what the tool is and why it is not part of the learner
 * workspace, rather than failing silently or pretending the route does not
 * exist. Switching to the staff workspace is one click away, and is an
 * explicit act.
 */
function renderStaffOnly(capability: Capability, path: string): void {
  const tool =
    capability === "content-studio"
      ? {
          name: "Content Studio",
          what: "browse, edit, review and approve lesson content",
        }
      : {
          name: "Instructor Workspace",
          what: "review learner attempts, measurement logs and safety records",
        };
  view.innerHTML = `
    <section class="page">
      <div class="page-header">
        <div>
          <span class="eyebrow">Staff tools</span>
          <h1 class="page-title">${tool.name}</h1>
          <p class="page-sub">This is a staff tool for ${tool.what}. It is not part of the learner workspace.</p>
        </div>
        <a class="btn btn-secondary" href="#/home">Back to learning</a>
      </div>
      <article class="card">
        <h2 class="card-title">Why it is hidden</h2>
        <p class="muted">
          The learner workspace shows what a learner needs: the courses, the practice, the assessment and
          the evidence. The authoring and review tools work on the content itself, and the internal
          programme structure that supports them - blueprint module mapping, source licensing and the
          document register - is not learner material.
        </p>
        <p class="muted">
          The platform has no accounts and no server, so the workspace mode is a local setting on this
          device. Switching is deliberate and is remembered.
        </p>
        <div class="row">
          <button class="btn" id="switchToStaff" type="button">Open the staff workspace</button>
          <a class="btn btn-secondary" href="#/settings">Workspace settings</a>
        </div>
      </article>
    </section>
  `;
  document.getElementById("switchToStaff")?.addEventListener("click", async () => {
    setAudience("staff");
    location.hash = path;
    await applyAudience("staff");
  });
}

/**
 * The programme page.
 *
 * A learner sees the curriculum as a map: the levels, the courses at each
 * level, where their own progress sits and what the programme is built from
 * at a glance. Staff additionally see the internal structure that the
 * authoring tools work against - blueprint module mapping, delivery tier,
 * licensing category and the subject register.
 */
function renderProgramme(): void {
  const totals = subjectRegister.totals;
  const staff = isStaff();
  const byLevel = new Map<number, Course[]>();
  for (const c of courses) {
    const level = c.vector.level;
    if (!byLevel.has(level)) byLevel.set(level, []);
    byLevel.get(level)!.push(c);
  }
  const levels = [...byLevel.keys()].sort((a, b) => a - b);
  const levelNames: Record<number, string> = {
    1: "Foundation",
    2: "Equipment and components",
    3: "Safe work practices",
    4: "Installation and systems",
    5: "Fault diagnosis and repair",
    6: "Advanced industrial systems",
  };
  const levelPurpose: Record<number, string> = {
    1: "The quantities, laws and instruments every later level depends on.",
    2: "The equipment, components and systems that the work is done on.",
    3: "The hazards, the controls and the duties that apply to the work.",
    4: "Putting the equipment into service correctly and safely.",
    5: "Finding what is wrong and putting it right.",
    6: "The digital, control and protection systems that sit above the equipment.",
  };

  view.innerHTML = `
    <section class="page">
      <div class="page-header">
        <div>
          <span class="eyebrow">Curriculum architecture</span>
          <h1 class="page-title">The VECTOR programme</h1>
          <p class="page-sub">${
            staff
              ? "Every course declares the curriculum level and strand it occupies, the blueprint modules it delivers, the delivery tier that determines what it can evidence, and the source documents it was built from."
              : "The programme is organised in six levels. This page shows what each level covers, the courses that sit in it, and where your own progress stands."
          }</p>
        </div>
        <a class="btn btn-secondary" href="#/library">Course library</a>
      </div>

      <div class="grid grid-3">
        <article class="card">
          <h2 class="card-title">Programme coverage</h2>
          <ul class="clean">
            <li><strong>${courses.length}</strong> courses published</li>
            <li><strong>${allLessons().length}</strong> learning activities</li>
            <li><strong>${engineeringCompetencies.length}</strong> competencies addressed</li>
            <li><strong>${pathways.length}</strong> pathway stages</li>
          </ul>
        </article>
        <article class="card">
          <h2 class="card-title">Built on real teaching material</h2>
          <ul class="clean">
            <li><strong>${totals.subjects}</strong> disciplines in the source library</li>
            <li><strong>${totals.documents}</strong> source documents</li>
            <li><strong>${totals.pages.toLocaleString()}</strong> pages of lecture notes, laboratory handbooks and examination papers</li>
          </ul>
          <p class="small muted">Every lesson records the source material it was written from, and what it does and does not establish.</p>
        </article>
        ${
          staff
            ? `<article class="card">
          <h2 class="card-title">Delivery tiers</h2>
          <ul class="clean">
            ${[...new Set(courses.map((c) => c.vector.deliveryTier))].map((t) => `<li>${t}</li>`).join("")}
          </ul>
          <p class="small muted">A delivery tier sets the limit of what a course can evidence. Simulation evidences simulated competence only.</p>
        </article>`
            : `<article class="card">
          <h2 class="card-title">What completion means</h2>
          <p class="muted">
            Working through a course evidences your understanding and your simulated performance.
            It does not by itself prove that you can do the work unsupervised in the field.
          </p>
          <p class="small muted">Practical competence is recorded separately, by an assessor who has observed you.</p>
        </article>`
        }
      </div>

      ${levels
        .map(
          (level) => `
        <article class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Level ${level} — ${levelNames[level] ?? "Programme"}</h2>
              <p class="card-sub">${levelPurpose[level] ?? ""}</p>
            </div>
            ${badgeHtml(`${byLevel.get(level)!.length} course${byLevel.get(level)!.length === 1 ? "" : "s"}`, "neutral")}
          </div>
          <div class="stack">
            ${byLevel
              .get(level)!
              .map((c) => {
                const done = c.modules.flatMap((m) => m.lessons).filter((l) => isLessonComplete(l.id)).length;
                const total = c.modules.flatMap((m) => m.lessons).length;
                return `
              <div class="row-between" style="align-items:flex-start">
                <div>
                  <strong><a class="tap-link" href="#/course?id=${c.id}">${c.title}</a></strong>
                  <p class="small muted">${c.vector.strand} · ${c.estimatedHours} hours · ${c.difficulty}</p>
                  ${
                    staff
                      ? `<p class="small muted">Blueprint modules: ${c.vector.blueprintModules.length ? c.vector.blueprintModules.join(", ") : "not mapped to the industrial blueprint"} · ${c.vector.deliveryTier}</p>`
                      : `<p class="small muted">${done} of ${total} activities complete</p>`
                  }
                </div>
                ${badgeHtml(done === total && total > 0 ? "Complete" : done ? "In progress" : "Not started", done === total && total > 0 ? "success" : done ? "warning" : "neutral")}
              </div>`;
              })
              .join("")}
          </div>
        </article>
      `,
        )
        .join("")}

      ${
        staff
          ? `<article class="card">
        <div class="card-header">
          <div><h2 class="card-title">VECTOR subject register</h2><p class="card-sub">${totals.subjects} subjects in the source library, ${totals.documents} documents, ${totals.pages.toLocaleString()} pages</p></div>
          ${badgeHtml(`${totals.authoredSubjects} taught · ${totals.mappedSubjects} mapped`, "neutral")}
        </div>
        <div class="stack">
          ${subjectRegister.subjects
            .map(
              (s) => `
            <div class="row-between" style="align-items:flex-start">
              <div>
                <strong>${s.title}</strong>
                <p class="small muted">${s.documents} documents · ${s.pages.toLocaleString()} pages · ${s.extractedDocuments} extracted · ${s.laboratoryHandouts} laboratory handouts · ${s.assessmentDocuments} assessment documents</p>
                <p class="small muted">${s.note}</p>
              </div>
              <div class="row">
                ${s.courseId ? `<a class="btn btn-sm btn-secondary" href="#/course?id=${s.courseId}">Open course</a>` : ""}
                ${badgeHtml(s.status === "authored" ? "Taught" : s.status === "partially-authored" ? "Partly taught" : "Mapped", s.status === "authored" ? "success" : s.status === "partially-authored" ? "warning" : "neutral")}
              </div>
            </div>
          `,
            )
            .join("")}
        </div>
      </article>`
          : ""
      }
    </section>
  `;
}

function renderModule(id: string): void {
  const module = moduleById(id);
  const c = courseForModule(id ?? "");
  if (!module) { view.innerHTML = `<div class="card">${alert({ tone: "warning", title: "Module not found" })}<a class="btn" href="#/learning">Back to learning</a></div>`; return; }
  view.innerHTML = `
    <section class="page">
      <div class="page-header">
        <div><span class="eyebrow">${c ? c.title : "Module"}</span><h1 class="page-title">${module.title}</h1><p class="page-sub">${module.description}</p></div>
        <a class="btn" href="#/learning">My learning</a>
      </div>
      <div class="grid grid-2">
        ${module.lessons.map((l) => `
          <article class="card">
            <div class="card-header"><div><h2 class="card-title">${l.title}</h2><p class="card-sub">${l.type}${l.estimatedMinutes ? ` · ~${l.estimatedMinutes} min` : ""}</p></div>${isLessonComplete(l.id) ? badgeHtml("Complete", "success") : badgeHtml("Pending", "neutral")}</div>
            <p class="muted">${l.content.split("\n")[0] || l.outcomes[0] || ""}</p>
            <div class="row"><a class="btn btn-secondary" href="#/lesson?id=${l.id}">Open lesson</a>${l.type === "lab" && l.labId ? `<a class="btn" href="${labHref(l.labId) ?? "#/labs"}">Open lab</a>` : ""}</div>
          </article>`).join("")}
      </div>
    </section>
  `;
}

function renderCourse(id: string): void {
  const courseId = id || "electrical-fundamentals";
  const c = courseById(courseId) ?? courses[0];
  const cls = c.modules.flatMap((m) => m.lessons);
  const complete = cls.filter((l) => isLessonComplete(l.id)).length;
  const coursePct = cls.length ? Math.round((complete / cls.length) * 100) : 0;
  const nextLesson = cls.find((l) => !isLessonComplete(l.id)) ?? cls[0];
  let position = 0;

  view.innerHTML = `
    <section class="page v2-course">
      <div class="kicker">Your learning · ${c.subjectCategory ?? c.vector.strand}</div>
      <h1>${c.title}</h1>
      <p class="intro">${c.description}</p>

      <div class="v2-course-layout">
        <div>
          <article class="v2-course-hero">
            <div class="kicker">${c.difficulty} course</div>
            <h2>${c.outcomes[0] ?? "From principles to confident engineering reasoning."}</h2>
            <p>${truncateText(c.description, 260)}</p>
            <div class="v2-resume-meta">
              <span>~${c.estimatedHours}h</span>
              <span>${cls.length} lessons</span>
              <span>${c.difficulty}</span>
              <span>${coursePct}% complete</span>
            </div>
            <a class="btn" href="#/lesson?id=${nextLesson?.id ?? ""}">${complete ? "Continue" : "Start"} · ${nextLesson?.title ?? "Course overview"} →</a>
          </article>

          <div class="v2-heading-row"><h3>Course sequence</h3><span class="muted small">Your progress · ${complete} of ${cls.length} lessons</span></div>
          ${c.modules.map((m) => {
            const moduleComplete = m.lessons.filter((l) => isLessonComplete(l.id)).length;
            const moduleDone = moduleComplete === m.lessons.length && m.lessons.length > 0;
            return `
              <div class="v2-module" style="display:block">
                <div class="row-between" style="align-items:flex-start">
                  <div><strong style="font-size:12px">${m.title}</strong><p class="muted small" style="margin:4px 0 0">${m.description}</p></div>
                  <span class="v2-module-state" style="color:${moduleDone ? "var(--v2-green)" : "var(--v2-muted)"}">${moduleComplete}/${m.lessons.length}</span>
                </div>
                <div class="v2-learning-list" style="margin-top:10px">
                  ${m.lessons.map((l) => {
                    position += 1;
                    const done = isLessonComplete(l.id);
                    const current = nextLesson?.id === l.id;
                    return `<a class="v2-panel v2-learning-item" href="#/lesson?id=${l.id}" style="padding:11px 12px">
                      <span class="v2-module-num" style="${current ? "background:var(--v2-blue);color:#fff" : done ? "background:#e8f1e7;color:var(--v2-green)" : ""}">${String(position).padStart(2, "0")}</span>
                      <span class="v2-item-copy"><b>${l.title}</b><span>${l.type.replaceAll("_", " ")} · ${l.estimatedMinutes ?? 0} min</span></span>
                      <span class="v2-module-state" style="color:${done ? "var(--v2-green)" : current ? "var(--v2-blue)" : "var(--v2-muted)"}">${done ? "✓ Done" : current ? "Continue →" : "Open"}</span>
                    </a>`;
                  }).join("")}
                </div>
              </div>`;
          }).join("")}
        </div>

        <aside class="v2-panel v2-course-aside">
          <h3>What you'll develop</h3>
          ${c.outcomes.map((o) => `<div class="v2-outcome">${o}</div>`).join("")}
          <div class="v2-outcome" style="border-top:1px solid var(--v2-line);padding-top:12px"><strong>Prerequisites</strong><br>${c.prerequisites.length ? c.prerequisites.join(", ") : "None declared"}</div>
        </aside>
      </div>

      <details class="lesson-meta" style="margin-top:18px">
        <summary class="small"><strong>Course details, sources and review record</strong></summary>
        <div class="lesson-meta-body">
          <ul class="clean">
            ${c.code ? `<li><strong>Course code</strong> — ${c.code}</li>` : ""}
            ${c.academicLevel ? `<li><strong>Academic level</strong> — ${c.academicLevel}</li>` : ""}
            <li><strong>Curriculum level</strong> — ${c.vector.level}</li>
            <li><strong>Strand</strong> — ${c.vector.strand}</li>
            <li><strong>Estimated time</strong> — ${c.estimatedHours} hours across ${c.modules.length} modules and ${cls.length} activities</li>
            <li><strong>Review</strong> — ${c.reviewer} · ${c.reviewDate} · v${c.reviewVersion}</li>
            ${c.assessmentMethodology ? `<li><strong>Assessment</strong> — ${c.assessmentMethodology}</li>` : ""}
            ${c.vector.sourceDocuments.length ? `<li><strong>Sources</strong> — ${c.vector.sourceDocuments.map((d) => d.label ?? d.filename).join("; ")}</li>` : ""}
          </ul>
          ${canSee("curriculum-internals") ? `<p class="small muted">Blueprint modules: ${c.vector.blueprintModules.join(", ") || "not mapped"} · ${c.vector.deliveryTier} · ${c.vector.licensingCategory}</p>` : ""}
          ${c.limitationNotice ? `<p class="small muted">${c.limitationNotice}</p>` : ""}
        </div>
      </details>
    </section>
  `;
}

function renderStructuredLesson(
  lesson: { id: string; title: string; type: string; estimatedMinutes?: number },
  doc: LessonContentDocument,
  resolved?: { source: "published" | "approved-revision"; version?: number; approvedBy?: string; approvedAt?: string },
): void {
  const course = courseById(doc.courseId);
  const assessed = new Set(assessedObjectives(doc));
  const unassessed = unassessedObjectives(doc);
  const demonstrated = new Set(progress.demonstratedObjectives ?? []);
  const localRevision = resolved?.source === "approved-revision";

  // Every lesson renders as a learning journey. An explicit `experiences`
  // array is an authoring override; otherwise the journey is derived from the
  // blocks (see deriveExperiences in src/ui/experienceView.ts).
  const hasExplicitExperiences = Array.isArray((doc as any).experiences) && (doc as any).experiences.length > 0;

  const objectivesHtml = `<section class="lesson-section"><h2>Learning objectives</h2><ul class="objective-list">${doc.objectives
    .map(
      (o) => `<li><span class="badge ${demonstrated.has(o.id) ? "badge-success" : "badge-neutral"}">${demonstrated.has(o.id) ? "Demonstrated" : o.kind.toUpperCase()}</span><span>${o.statement}</span></li>`,
    )
    .join("")}</ul></section>`;

  const integrityHtml = `<section class="lesson-section"><h2>Technical integrity record</h2>
    ${renderIntegrityGroup("Established principles", doc.integrity.establishedPrinciples)}
    ${renderIntegrityGroup("Simplified educational models", doc.integrity.educationalModels)}
    ${renderIntegrityGroup("Illustrative data", doc.integrity.illustrativeData)}
    ${renderIntegrityGroup("Manufacturer data", doc.integrity.manufacturerData)}
    ${renderIntegrityGroup("Engineering requirements", doc.integrity.engineeringRequirements)}
  </section>`;

  const courseLessons = course ? course.modules.flatMap((m) => m.lessons) : [lesson];
  const lessonPosition = Math.max(0, courseLessons.findIndex((l) => l.id === lesson.id));
  const previousLesson = lessonPosition > 0 ? courseLessons[lessonPosition - 1] : null;
  const followingLesson = lessonPosition < courseLessons.length - 1 ? courseLessons[lessonPosition + 1] : null;

  view.innerHTML = `
    <section class="page page-journey">
      <div class="kicker">${course ? course.title : "Technical lesson"} · Lesson ${String(lessonPosition + 1).padStart(2, "0")}</div>
      <h1>${doc.title}</h1>
      <p class="intro">${doc.subtitle ?? lesson.title}</p>

      <div class="v2-lesson-layout">
        <aside class="v2-panel v2-lesson-nav">
          <small>In this course</small>
          ${courseLessons.slice(0, 10).map((l, i) => `<a href="#/lesson?id=${l.id}" class="${l.id === lesson.id ? "current" : ""}">${String(i + 1).padStart(2, "0")} · ${l.title}</a>`).join("")}
          <a href="#/course?id=${course?.id ?? primaryCourse.id}" style="margin-top:12px;color:var(--v2-blue);font-weight:800">← Back to course</a>
        </aside>

        <div>
          <article class="v2-panel v2-reader">
            <div class="v2-reader-meta">
              <span>Lesson ${lessonPosition + 1} of ${courseLessons.length}</span>
              <span>About ${doc.estimatedMinutes} minutes</span>
              ${badgeHtml(doc.review.status === "approved" ? "Reviewed" : "Pending review", doc.review.status === "approved" ? "success" : "warning")}
            </div>

            ${localRevision
              ? alert({
                  tone: "info",
                  title: "Showing an approved local revision",
                  body: `This device is serving the revision approved by ${resolved?.approvedBy ?? "a reviewer"}${resolved?.approvedAt ? ` on ${new Date(resolved.approvedAt).toLocaleDateString()}` : ""}.`,
                })
              : ""}
            ${doc.provenance.requiresReview
              ? alert({
                  tone: "warning",
                  title: "Lesson pending technical review",
                  body: "This lesson is awaiting technical review. Some content may change before final publication.",
                })
              : ""}

            <div id="journeyMount"></div>

            <details class="lesson-meta" style="margin-top:22px">
              <summary class="small"><strong>Lesson details, objectives and integrity record</strong></summary>
              <div class="lesson-meta-body">
                <dl class="dl">
                  <div><dt>Duration</dt><dd>~${doc.estimatedMinutes} min</dd></div>
                  <div><dt>Blocks</dt><dd>${doc.blocks.length}</dd></div>
                  <div><dt>Objectives</dt><dd>${doc.objectives.length}</dd></div>
                  <div><dt>Assessed objectives</dt><dd>${assessed.size} of ${doc.objectives.length}</dd></div>
                  <div><dt>References</dt><dd>${distinctReferences(doc).length}</dd></div>
                  <div><dt>Review status</dt><dd>${doc.review.reviewer} · ${doc.review.reviewDate ?? "—"} · v${doc.review.reviewVersion}</dd></div>
                </dl>
                ${unassessed.length ? `<p class="small" style="color:var(--warning)">Objectives without an assessment: ${unassessed.join(", ")}</p>` : `<p class="small" style="color:var(--success)">Every objective is demonstrated by at least one assessment.</p>`}
                ${doc.prerequisites.length ? `<section class="lesson-section"><h2>Prerequisites</h2><ul class="key-points">${doc.prerequisites.map((p) => `<li>${p}</li>`).join("")}</ul></section>` : ""}
                ${objectivesHtml}
                ${integrityHtml}
              </div>
            </details>

            <div class="row" style="margin-top:12px; gap:8px; flex-wrap:wrap;">
              <button class="btn ${isLessonComplete(lesson.id) ? "btn-secondary" : ""}" id="markLessonComplete" type="button">${isLessonComplete(lesson.id) ? "Completed" : "Mark lesson complete"}</button>
              <span class="small muted">Objectives demonstrated: ${progress.demonstratedObjectives?.filter((o) => doc.objectives.some((x) => x.id === o)).length ?? 0} / ${doc.objectives.length}</span>
              ${hasExplicitExperiences ? badgeHtml("Authored journey", "info") : badgeHtml("Derived journey", "neutral")}
            </div>

            <div class="v2-reader-foot">
              ${previousLesson ? `<a class="btn btn-secondary" href="#/lesson?id=${previousLesson.id}">← ${previousLesson.title}</a>` : `<a class="btn btn-secondary" href="#/course?id=${course?.id ?? primaryCourse.id}">← Course outline</a>`}
              ${followingLesson ? `<a class="btn" href="#/lesson?id=${followingLesson.id}">Next: ${followingLesson.title} →</a>` : `<a class="btn" href="#/practice">Practise this concept →</a>`}
            </div>
          </article>
        </div>
      </div>
    </section>
  `;

  document.getElementById("markLessonComplete")?.addEventListener("click", () => {
    markLessonComplete(lesson.id);
    recordLessonEvidence(lesson.id, `Structured lesson completed: ${doc.title}`);
    showToast(`Marked ${doc.title} complete`, "success");
    route();
  });

  const handlers = {
    onObjectivesDemonstrated(ids: string[], evidence: string) {
      if (ids.length) {
        addDemonstratedObjectives(ids);
        recordLessonEvidence(lesson.id, evidence);
        loadProgressFromStore();
        // refresh competence indicator text cheaply by rerendering count on next interactions/page state
      }
    },
    onExperimentRecorded(_blockId: string, payload: Record<string, unknown>) {
      recordLessonEvidence(lesson.id, `Experiment observation: ${JSON.stringify(payload).slice(0, 200)}`);
      showToast("Observation recorded with your progress", "success");
    },
    onOpenResponseSaved(blockId: string, text: string) {
      setLessonResponse(blockId, text);
      loadProgressFromStore();
    },
  };

  const mount = document.getElementById("journeyMount");
  if (mount) {
    renderExperienceView(
      mount,
      doc,
      {
        ...handlers,
        onComplete() {
          markLessonComplete(lesson.id);
          recordLessonEvidence(lesson.id, `Journey completed: ${doc.title}`);
          loadProgressFromStore();
          showToast("Journey completed and recorded", "success");
        },
      },
      {
        isComplete: isLessonComplete(lesson.id),
        demonstratedCount: (progress.demonstratedObjectives ?? []).filter((o) => doc.objectives.some((x) => x.id === o)).length,
        totalObjectives: doc.objectives.length,
      },
    );
  }
}

function renderIntegrityGroup(title: string, items: string[]): string {
  if (!items.length) return "";
  return `<p class="small" style="margin-top:8px"><strong>${title}</strong></p><ul class="small clean">${items.map((i) => `<li>${i}</li>`).join("")}</ul>`;
}

/**
 * Content Studio — in-app authoring and technical review.
 *
 * The reviewer never edits a JSON file: they browse the curriculum, read the
 * lesson as the learner sees it, edit any block field inline and record a
 * review decision. An approved revision is published to this device and the
 * learner view then serves it instead of the shipped document.
 */
async function renderStudio(): Promise<void> {
  await mountStudio(view, {
    courses,
    documents: lessonDocuments,
    invalidDocuments: invalidLessonDocuments,
    onToast: (message, tone) => showToast(message, tone ?? "success"),
  });
}
async function renderLesson(id: string): Promise<void> {
  const lesson = lessonById(id);
  if (!lesson) { view.innerHTML = `<div class="card">${alert({ tone: "warning", title: "Lesson not found", body: `No lesson with id ${id}.` })}<a class="btn" href="#/learning">Back to learning</a></div>`; return; }
  const resolved = lesson.contentRef ? await resolveLessonDocument(lesson.contentRef) : null;
  if (resolved) { renderStructuredLesson(lesson, resolved.doc, resolved); return; }
  const module = courses.flatMap((c) => c.modules).find((m) => m.lessons.some((l) => l.id === lesson.id))!;
  const index = allLessons().findIndex((l) => l.id === lesson.id);
  const next = allLessons()[index + 1] ?? null;
  const checks = lesson.knowledgeChecks ?? [];
  view.innerHTML = `
    <section class="page">
      <div class="page-header">
        <div>
          <span class="eyebrow">${courseForLesson(lesson.id)?.title ?? module.title}</span>
          <h1 class="page-title">${lesson.title}</h1>
          <p class="page-sub">${lesson.type.replaceAll("_", " ")} · ~${lesson.estimatedMinutes ?? 0} min · ${isLessonComplete(lesson.id) ? "Completed" : "In progress"}</p>
        </div>
        <div class="row">
          ${lesson.type === "lab" && lesson.labId ? `<a class="btn" href="${labHref(lesson.labId) ?? "#/labs"}">Open laboratory</a>` : ""}
          <a class="btn btn-secondary" href="#/learning">My learning</a>
        </div>
      </div>
      <div class="lesson-layout">
        <article class="card">
          <div class="article reading">
            <h2>Theory</h2>
            ${lesson.content.split("\n").filter((x) => x.trim()).map((x) => `<p>${x}</p>`).join("")}
            ${lesson.outcomes?.length ? `<h2>Learning outcomes</h2><ul>${lesson.outcomes.map((o) => `<li>${o}</li>`).join("")}</ul>` : ""}
          </div>
          ${checks.length ? `<h2 class="section-title">Knowledge check</h2>` : ""}
          ${checks.map((kc) => `
            <div class="knowledge-check" data-kc="${kc.id}">
              <p><strong>${kc.question}</strong></p>
              <div class="options">
                ${kc.options.map((opt, i) => `<label><input type="radio" name="${kc.id}" value="${i}">${opt}</label>`).join("")}
              </div>
              ${kc.reasoningPrompt ? `<div class="kc-reasoning"><p class="small"><strong>Reasoning required:</strong> ${kc.reasoningPrompt}</p><textarea class="textarea" data-kc-reason="${kc.id}" rows="3" placeholder="Explain your reasoning, state your assumptions and evaluate whether the result is plausible."></textarea></div>` : ""}
              <div class="row">
                <button class="btn btn-sm" type="button" data-kc-check="${kc.id}">Check answer</button>
                ${(kc.hints ?? []).length ? `<button class="btn btn-secondary btn-sm" type="button" data-kc-hint="${kc.id}">Show hint</button>` : ""}
              </div>
              <div class="kc-hints" data-kc-hints="${kc.id}"></div>
              <div class="kc-result" data-kc-result="${kc.id}"></div>
              ${(kc.reasoningCriteria ?? []).length ? `<div class="kc-criteria" data-kc-criteria="${kc.id}" style="display:none"><p class="small"><strong>Reasoning criteria:</strong></p><ul class="clean small">${kc.reasoningCriteria.map((c) => `<li>${c}</li>`).join("")}</ul></div>` : ""}
            </div>`).join("")}
        </article>
        <aside class="lesson-rail">
          <article class="card">
            <h2 class="card-title">Lesson details</h2>
            <dl class="dl">
              <div><dt>Type</dt><dd>${lesson.type.replaceAll("_", " ")}</dd></div>
              <div><dt>Duration</dt><dd>~${lesson.estimatedMinutes ?? 0} min</dd></div>
              <div><dt>Module</dt><dd>${module.title}</dd></div>
              <div><dt>Status</dt><dd>${isLessonComplete(lesson.id) ? "Complete" : "Pending"}</dd></div>
            </dl>
            <div class="row">
              <button class="btn btn-secondary" id="markLessonComplete" type="button">${isLessonComplete(lesson.id) ? "Completed" : "Mark complete"}</button>
              ${next ? `<a class="btn" href="#/lesson?id=${next.id}">Next: ${next.title}</a>` : ""}
            </div>
          </article>
          <article class="card">
            <h2 class="card-title">Path</h2>
            <a class="btn btn-secondary" href="#/paths">View learning path</a>
          </article>
        </aside>
      </div>
    </section>
  `;

  const mark = document.getElementById("markLessonComplete");
  mark?.addEventListener("click", () => {
    markLessonComplete(lesson.id);
    recordLessonEvidence(lesson.id, `Lesson completed: ${lesson.title}`);
    showToast(`Marked ${lesson.title} complete`, "success");
    route();
  });

  document.querySelectorAll("[data-kc-check]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.getAttribute("data-kc-check") || "";
      const kc = checks.find((c) => c.id === id);
      if (!kc) return;
      const result = document.querySelector(`.kc-result[data-kc-result="${id}"]`) as HTMLElement | null;
      const selected = document.querySelector(`input[name="${id}"]:checked`) as HTMLInputElement | null;
      if (!selected) {
        if (result) {
          result.className = "kc-result";
          result.innerHTML = "<p>Select an answer before checking. If you are unsure, use the hint — it will not give you the answer.</p>";
        }
        return;
      }
      const chosen = Number(selected.value);
      const correct = kc.correctIndex;
      const criteria = document.querySelector(`[data-kc-criteria="${id}"]`) as HTMLElement | null;

      if (chosen === correct) {
        if (result) {
          result.className = "kc-result kc-correct";
          result.innerHTML = `<p><strong>Correct.</strong> ${kc.explanation}</p>`;
        }
        if (criteria) criteria.style.display = "block";
        markLessonComplete(lesson.id);
        recordLessonEvidence(lesson.id, `Knowledge check answered correctly: ${id}`);
        const reason = (document.querySelector(`[data-kc-reason="${id}"]`) as HTMLTextAreaElement | null)?.value.trim();
        if (reason) {
          recordLessonEvidence(lesson.id, `Reasoning recorded for ${id}: ${reason.slice(0, 180)}`);
        }
        showToast("Knowledge check passed", "success");
        route();
        return;
      }

      // Incorrect: teach the misconception, offer a hint, and keep the question open.
      const misconception = (kc.misconceptions ?? {})[String(chosen)];
      const hintList = kc.hints ?? [];
      const hintBox = document.querySelector(`[data-kc-hints="${id}"]`) as HTMLElement | null;
      const revealed = hintBox ? hintBox.childElementCount : 0;
      const nextHint = hintList[revealed];
      if (result) {
        result.className = "kc-result kc-incorrect";
        result.innerHTML = `<p><strong>Not correct — keep working.</strong></p>` +
          (misconception ? `<p><strong>The reasoning behind that option:</strong> ${misconception}</p>` : "") +
          `<p>Re-read the governing relationship, state your assumptions, and check whether your result is plausible before answering again.</p>`;
      }
      if (nextHint && hintBox) {
        const item = document.createElement("div");
        item.className = "kc-hint";
        item.innerHTML = `<strong>Hint ${revealed + 1}:</strong> ${nextHint}`;
        hintBox.appendChild(item);
      }
      document.querySelectorAll<HTMLInputElement>(`input[name="${id}"]`).forEach((input) => {
        input.checked = false;
      });
    });
  });

  document.querySelectorAll("[data-kc-hint]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.getAttribute("data-kc-hint") || "";
      const kc = checks.find((c) => c.id === id);
      const hintBox = document.querySelector(`[data-kc-hints="${id}"]`) as HTMLElement | null;
      if (!kc || !hintBox) return;
      const hints = kc.hints ?? [];
      const revealed = hintBox.childElementCount;
      if (revealed >= hints.length) {
        button.setAttribute("disabled", "true");
        (button as HTMLButtonElement).textContent = "No further hints";
        return;
      }
      const item = document.createElement("div");
      item.className = "kc-hint";
      item.innerHTML = `<strong>Hint ${revealed + 1}:</strong> ${hints[revealed]}`;
      hintBox.appendChild(item);
      if (revealed + 1 >= hints.length) {
        (button as HTMLButtonElement).textContent = "No further hints";
        (button as HTMLButtonElement).setAttribute("disabled", "true");
      }
    });
  });
}

function renderLab(id: string): void {
  const scenarioId = id || "lamp-12v-open-fuse";
  if (id === "electronics" || id === "electronics-lab" || id === "dc-circuit-investigation") {
    renderElectronicsLab(view);
    return;
  }
  view.innerHTML = `<div id="labRoot"></div>`;
  const root = document.getElementById("labRoot");
  if (root) renderLampLab(root);
}

function renderLabPv(): void {
  view.innerHTML = `<div id="labRoot"></div>`;
  const root = document.getElementById("labRoot");
  if (root) renderPvLab(root);
}

function renderLabPvDesign(): void {
  view.innerHTML = `<div id="labRoot"></div>`;
  const root = document.getElementById("labRoot");
  if (root) renderPvDesignLab(root);
}

function projectReportMarkdown(project: EngineeringProject, record: ProjectRecord): string {
  const lines: string[] = [];
  lines.push(`# Project ${project.code} — ${project.title}`);
  lines.push("");
  lines.push(`**Level:** ${project.level}`);
  lines.push(`**Generated:** ${new Date().toISOString()}`);
  lines.push(`**Status:** ${record.status}`);
  lines.push("");
  lines.push("## Brief");
  lines.push(project.brief);
  lines.push("");
  lines.push("## Context");
  lines.push(project.context);
  lines.push("");
  lines.push("## Given data (illustrative)");
  lines.push("| Item | Value |");
  lines.push("|---|---|");
  for (const d of project.data) lines.push(`| ${d.label} | ${d.value} |`);
  lines.push("");
  lines.push("## Task evidence");
  for (const t of project.tasks) {
    lines.push(`### ${t.title} (${t.evidenceType})`);
    lines.push(`*Prompt:* ${t.prompt}`);
    const answer = record.answers[t.id] ?? "";
    lines.push(answer ? answer : "_No response recorded._");
    lines.push("");
  }
  lines.push("## Self-assessment against rubric");
  for (const r of project.rubric) {
    const state = record.selfAssessment[r.id] ?? "not_assessed";
    lines.push(`- **${r.title}** — ${r.description} → _${state.replaceAll("_", " ")}_`);
  }
  lines.push("");
  lines.push("## Deliverables");
  for (const d of project.deliverables) lines.push(`- ${d}`);
  lines.push("");
  lines.push("---");
  lines.push("All data in this report is illustrative and locally recorded learner evidence. It is not a verified qualification record.");
  return lines.join("\n");
}

async function renderProjects(): Promise<void> {
  const records = await loadProjects(engineeringProjects.map((p) => p.id));
  view.innerHTML = `
    <section class="page">
      <div class="page-header">
        <div>
          <span class="eyebrow">Engineering projects</span>
          <h1 class="page-title">Projects</h1>
          <p class="page-sub">Progressive engineering work with structured evidence capture and technical reporting.</p>
        </div>
      </div>
      <div class="grid grid-3">
        ${engineeringProjects.map((p, i) => {
          const rec = records[i];
          const done = p.tasks.filter((t) => (rec?.answers[t.id] ?? "").trim().length > 0).length;
          const status = rec?.status === "submitted" ? "Submitted" : done > 0 ? "In progress" : "Not started";
          const tone = rec?.status === "submitted" ? "success" : done > 0 ? "warning" : "neutral";
          return `<article class="card">
            <div class="card-header">
              <div><h2 class="card-title">Project ${p.code} — ${p.title}</h2><p class="card-sub">${p.level}</p></div>
              ${badgeHtml(status, tone)}
            </div>
            <p class="muted">${p.brief}</p>
            <p class="small muted">${done}/${p.tasks.length} tasks evidenced · ${p.deliverables.length} deliverables</p>
            <div class="row"><a class="btn" href="#/project?id=${p.id}">Open project</a></div>
          </article>`;
        }).join("")}
      </div>
    </section>
  `;
}

async function renderProject(id: string): Promise<void> {
  const project = projectById(id);
  if (!project) {
    view.innerHTML = `<div class="card">${alert({ tone: "warning", title: "Project not found" })}<a class="btn" href="#/projects">Back to projects</a></div>`;
    return;
  }
  const record = getProjectRecord(project.id);
  view.innerHTML = `
    <section class="page">
      <div class="page-header">
        <div>
          <span class="eyebrow">Project ${project.code} · ${project.level}</span>
          <h1 class="page-title">${project.title}</h1>
          <p class="page-sub">${project.brief}</p>
        </div>
        <div class="row">
          ${badgeHtml(record.status.replaceAll("_", " "), record.status === "submitted" ? "success" : record.status === "in_progress" ? "warning" : "neutral")}
          <a class="btn btn-secondary" href="#/projects">All projects</a>
        </div>
      </div>
      <div class="grid grid-3">
        <div class="stack span-2">
          <article class="card">
            <h2 class="card-title">Engineering context</h2>
            <p>${project.context}</p>
            <table class="table">
              <thead><tr><th>Given data</th><th>Value</th></tr></thead>
              <tbody>${project.data.map((d) => `<tr><td data-label="Given data">${d.label}</td><td data-label="Value" class="mono">${d.value}</td></tr>`).join("")}</tbody>
            </table>
            <p class="small muted">All figures above are illustrative teaching data, not measured or manufacturer data.</p>
          </article>

          <article class="card">
            <h2 class="card-title">Task evidence</h2>
            <p class="small muted">Show your working, state your assumptions, and evaluate whether your results are plausible.</p>
            <div class="stack">
              ${project.tasks.map((t) => `
                <section class="project-task" data-task="${t.id}">
                  <div class="row-between">
                    <div><strong>${t.title}</strong><p class="small muted">${t.prompt}</p></div>
                    ${badgeHtml(t.evidenceType, "info")}
                  </div>
                  <div class="kc-hints" data-task-hints="${t.id}"></div>
                  <div class="row"><button class="btn btn-secondary btn-sm" type="button" data-task-hint="${t.id}">Show guidance</button></div>
                  <label class="field"><span class="label">Your engineering response</span>
                    <textarea class="textarea" data-task-answer="${t.id}" rows="4" placeholder="Show the reasoning, the equation used, the numerical result with units, and any assumptions made.">${(record.answers[t.id] ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</textarea></label>
                </section>`).join("")}
            </div>
          </article>
        </div>

        <aside class="stack">
          <article class="card">
            <h2 class="card-title">Self-assessment</h2>
            <p class="small muted">Mark each criterion honestly. This is your own review, not an assessor judgement.</p>
            <div class="stack">
              ${project.rubric.map((r) => `
                <div class="field">
                  <span class="label">${r.title}</span>
                  <p class="small muted">${r.description}</p>
                  <select class="select" data-rubric="${r.id}">
                    <option value="not_assessed" ${(record.selfAssessment[r.id] ?? "not_assessed") === "not_assessed" ? "selected" : ""}>Not assessed</option>
                    <option value="met" ${record.selfAssessment[r.id] === "met" ? "selected" : ""}>Met</option>
                    <option value="partially_met" ${record.selfAssessment[r.id] === "partially_met" ? "selected" : ""}>Partially met</option>
                    <option value="not_met" ${record.selfAssessment[r.id] === "not_met" ? "selected" : ""}>Not met</option>
                  </select>
                </div>`).join("")}
            </div>
          </article>

          <article class="card">
            <h2 class="card-title">Deliverables</h2>
            <ul class="clean small">${project.deliverables.map((d) => `<li>${d}</li>`).join("")}</ul>
          </article>

          <article class="card">
            <h2 class="card-title">Submit and report</h2>
            <p class="small muted">Submitting records your evidence locally and makes it available to the competency profile as project evidence. It does not award verified practical competence.</p>
            <div class="row">
              <button class="btn" id="projectSubmit" type="button">Submit project evidence</button>
              <button class="btn btn-secondary" id="projectExport" type="button">Export report</button>
            </div>
          </article>
        </aside>
      </div>
    </section>
  `;

  const save = async () => {
    const answers: Record<string, string> = {};
    document.querySelectorAll<HTMLTextAreaElement>("[data-task-answer]").forEach((t) => {
      answers[t.getAttribute("data-task-answer") || ""] = t.value;
    });
    const selfAssessment: Record<string, "not_assessed" | "met" | "partially_met" | "not_met"> = {};
    document.querySelectorAll<HTMLSelectElement>("[data-rubric]").forEach((s) => {
      const v = s.value;
      if (v === "met" || v === "partially_met" || v === "not_met" || v === "not_assessed") {
        selfAssessment[s.getAttribute("data-rubric") || ""] = v;
      }
    });
    const hintsRevealed: Record<string, number> = {};
    document.querySelectorAll<HTMLElement>("[data-task-hints]").forEach((h) => {
      hintsRevealed[h.getAttribute("data-task-hints") || ""] = h.childElementCount;
    });
    const anyAnswer = Object.values(answers).some((a) => a.trim().length > 0);
    const updated = await saveProjectRecord({
      ...getProjectRecord(project.id),
      answers,
      selfAssessment,
      hintsRevealed,
      status: anyAnswer ? "in_progress" : "not_started",
    });
    return updated;
  };

  document.querySelectorAll<HTMLTextAreaElement>("[data-task-answer]").forEach((t) => {
    t.addEventListener("input", () => { void save(); });
  });
  document.querySelectorAll<HTMLSelectElement>("[data-rubric]").forEach((s) => {
    s.addEventListener("change", () => { void save(); });
  });

  document.querySelectorAll("[data-task-hint]").forEach((button) => {
    button.addEventListener("click", () => {
      const taskId = button.getAttribute("data-task-hint") || "";
      const task = project.tasks.find((t) => t.id === taskId);
      const box = document.querySelector(`[data-task-hints="${taskId}"]`) as HTMLElement | null;
      if (!task || !box) return;
      const revealed = box.childElementCount;
      if (revealed >= task.guidance.length) {
        (button as HTMLButtonElement).textContent = "No further guidance";
        (button as HTMLButtonElement).setAttribute("disabled", "true");
        return;
      }
      const item = document.createElement("div");
      item.className = "kc-hint";
      item.innerHTML = `<strong>Guidance ${revealed + 1}:</strong> ${task.guidance[revealed]}`;
      box.appendChild(item);
      if (revealed + 1 >= task.guidance.length) {
        (button as HTMLButtonElement).textContent = "No further guidance";
        (button as HTMLButtonElement).setAttribute("disabled", "true");
      }
      void save();
    });
  });

  document.getElementById("projectSubmit")?.addEventListener("click", async () => {
    const updated = await save();
    const submitted = await saveProjectRecord({ ...updated, status: "submitted", submittedAt: new Date().toISOString() });
    await recordProjectEvidence(project.id, submitted);
    showToast("Project evidence submitted", "success");
    renderProject(project.id);
  });

  document.getElementById("projectExport")?.addEventListener("click", async () => {
    const updated = await save();
    const markdown = projectReportMarkdown(project, updated);
    const blob = new Blob([markdown], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vector-project-${project.code}-${project.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  });
}

function renderLabs(): void {
  const totalLabs = 1 + labs.length + virtualLabs.length;
  const completedCount = labs.filter((l) => progress.completedLabs.includes(l.id)).length;
  view.innerHTML = `
    <section class="page page-labs">
      <div class="page-header">
        <div>
          <span class="eyebrow">Practical engineering</span>
          <h1 class="page-title">Practice laboratories</h1>
          <p class="page-sub">Hands-on simulations and guided investigations for building practical understanding and evidence.</p>
        </div>
        <div class="row">
          <a class="btn btn-secondary" href="#/lab-docs">Missions & Docs</a>
          <a class="btn" href="#/lab?id=electronics">Open Electronics Lab</a>
        </div>
      </div>

      <div class="grid grid-3">
        <article class="card stat-card"><p class="small muted">Available labs</p><div class="metric-value">${totalLabs}</div><p class="small muted">simulated and virtual environments</p></article>
        <article class="card stat-card"><p class="small muted">Completed</p><div class="metric-value">${completedCount}</div><p class="small muted">scenario labs finished locally</p></article>
        <article class="card stat-card"><p class="small muted">Focus</p><div class="metric-value" style="font-size:22px">Practice</div><p class="small muted">measurement, diagnosis, and reasoning</p></article>
      </div>

      <div class="grid grid-3">
        <article class="card card-primary">
          <div class="card-header"><div><span class="eyebrow">Featured lab</span><h2 class="card-title">Vector Electronics Lab 001 — Ohm's Law Investigation</h2><p class="card-sub">Source-grounded · Electronics Laboratory.pdf</p></div><span data-nav-icon="flask"></span></div>
          <div class="row" style="margin-bottom:4px">${badgeHtml("Beginner", "info")}<span class="badge badge-neutral">~45 min</span>${badgeHtml("SIMULATED", "neutral")}${badgeHtml("MNA Solver", "info")}</div>
          <p class="muted">Complete workflow A–J: theory, predictions, construction, calculation, simulation, measurement, comparison, investigation, report, and transfer.</p>
          <div class="row">
            <a class="btn" href="#/lab?id=electronics">Open electronics lab</a>
            <a class="btn btn-secondary" href="#/lab-docs">View mission docs</a>
          </div>
        </article>

        ${labs.map((lab) => `
          <article class="card">
            <div class="card-header"><div><h2 class="card-title">${lab.title}</h2><p class="card-sub">Scenario ${lab.scenarioId}</p></div><span data-nav-icon="flask"></span></div>
            <div class="row" style="margin-bottom:4px">${badgeHtml("Beginner", "info")}<span class="badge badge-neutral">~${lab.minutes} min</span></div>
            <p class="muted">${(lab.objectives ?? []).slice(0, 3).join(" · ")}${(lab.objectives ?? []).length > 3 ? "…" : ""}</p>
            <div class="row">
              <a class="btn" href="#/lab?id=${lab.id}">Open investigation</a>
              ${progress.completedLabs.includes(lab.id) ? badgeHtml("Completed", "success") : badgeHtml("Available", "info")}
            </div>
          </article>`).join("")}

        ${virtualLabs.map((lab) => `
          <article class="card">
            <div class="card-header"><div><h2 class="card-title">${lab.title}</h2><p class="card-sub">Virtual laboratory · single-diode PV model</p></div><span data-nav-icon="cpu"></span></div>
            <div class="row" style="margin-bottom:4px">${badgeHtml(lab.difficulty, "info")}<span class="badge badge-neutral">~${lab.minutes} min</span></div>
            <p class="muted">${lab.objectives.slice(0, 3).join(" · ")}${lab.objectives.length > 3 ? "…" : ""}</p>
            <div class="row">
              <a class="btn" href="${lab.route}">Open virtual lab</a>
              ${badgeHtml("Model-based simulation", "info")}
            </div>
          </article>`).join("")}
      </div>
    </section>
  `;
}

async function renderAssessments(): Promise<void> {
  const attempts = await listAttempts().catch(() => [] as any[]);
  const passed = attempts.some((a) => a.score && a.score.total >= 70);
  view.innerHTML = `
    <section class="page">
      <div class="page-header">
        <div>
          <span class="eyebrow">Evaluation</span>
          <h1 class="page-title">Assessments</h1>
          <p class="page-sub">Knowledge checks and practical simulation assessments. Scores are educational evidence, not professional certification.</p>
        </div>
        <a class="btn" href="#/lab?id=lamp-12v-open-fuse">Practical assessment</a>
      </div>
      <div class="grid grid-2">
        <article class="card"><h2 class="card-title">Final knowledge and practical assessment</h2><p>Complete Module 3 Lesson 10 knowledge checks and the open-fuse practical lab.</p><div class="row"><a class="btn" href="#/lesson?id=ef-l10">Open assessment lesson</a><a class="btn btn-secondary" href="#/lab?id=lamp-12v-open-fuse">Open lab</a></div></article>
        <article class="card"><h2 class="card-title">Practical evidence</h2><p>${passed ? "A passing practical attempt has been recorded locally." : "No passing practical attempt recorded yet."}</p><div class="row"><a class="btn btn-secondary" href="#/competencies">Review competencies</a></div></article>
      </div>
      <article class="card">
        <h2 class="card-title">Local scored attempts</h2>
        ${attempts.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Attempt</th><th>Scenario</th><th>Status</th><th>Score</th><th></th></tr></thead><tbody>${attempts.map((a) => `<tr><td data-label="Attempt" class="mono">${a.attemptId}</td><td data-label="Scenario">${a.scenarioId}</td><td data-label="Status">${a.status}</td><td data-label="Score">${a.score ? a.score.total + "/100" : "n/a"}</td><td data-label=""><a class="btn btn-sm btn-secondary" href="#/attempt?id=${a.attemptId}">Review</a></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty"><strong>No scored attempts yet</strong><p>Complete the practical lab and submit a diagnosis to create local evidence.</p></div>`}
      </article>
    </section>
  `;
}

function channelBadge(status: string): string {
  switch (status) {
    case "demonstrated": return badgeHtml("Demonstrated", "success");
    case "verified": return badgeHtml("Verified", "success");
    case "pending": return badgeHtml("Pending verification", "warning");
    case "rejected": return badgeHtml("Rejected", "error");
    case "in_progress": return badgeHtml("In progress", "info");
    default: return badgeHtml("Not evidenced", "neutral");
  }
}

function evidenceList(refs: { type: string; ref: string; detail: string; at: string }[], emptyText: string): string {
  if (!refs.length) return `<p class="small muted">${emptyText}</p>`;
  return `<ul class="clean">${refs.map((r) => `<li><span class="mono small">${r.type}</span> — ${r.detail || r.ref}<br /><span class="small muted">${formatDateTime(r.at)}</span></li>`).join("")}</ul>`;
}

function competencyHeadline(spec: typeof engineeringCompetencies[number], rec: CompetencyRecord): string {
  if (rec.verified.status === "verified") return "Competency verified";
  if (rec.verified.status === "pending") return "Awaiting assessor";
  if (!spec.requiresVerifiedPerformance && rec.knowledge.status === "demonstrated" && rec.simulated.status === "demonstrated") {
    return "Demonstrated from evidence";
  }
  if (rec.simulated.status === "demonstrated") return "Simulated performance only";
  if (rec.knowledge.status === "demonstrated") return "Knowledge only";
  return "Not evidenced";
}

function competencyTone(spec: typeof engineeringCompetencies[number], rec: CompetencyRecord): "success" | "warning" | "info" | "neutral" {
  if (rec.verified.status === "verified") return "success";
  if (rec.verified.status === "pending") return "warning";
  if (!spec.requiresVerifiedPerformance && rec.knowledge.status === "demonstrated" && rec.simulated.status === "demonstrated") return "success";
  if (rec.simulated.status === "demonstrated" || rec.knowledge.status === "demonstrated") return "info";
  return "neutral";
}

async function renderCompetencies(): Promise<void> {
  const attempts = await listAttempts().catch(() => [] as any[]);
  const records = await loadCompetencies(engineeringCompetencies.map((c) => c.id));
  const evidenced = records.filter((r, i) => competencyHeadline(engineeringCompetencies[i], r) !== "Not evidenced").length;
  const verified = records.filter((r) => r.verified.status === "verified").length;
  const simulated = records.filter((r) => r.simulated.status === "demonstrated").length;
  view.innerHTML = `
    <section class="page page-progress">
      <div class="page-header">
        <div>
          <span class="eyebrow">Progress & Evidence</span>
          <h1 class="page-title">Competency profile</h1>
          <p class="page-sub">Track knowledge, simulated performance, and verified practical competence as separate evidence channels.</p>
        </div>
        <div class="row"><a class="btn btn-secondary" href="#/assessments">Assessments</a><a class="btn" href="#/labs">Practice labs</a></div>
      </div>

      <div class="grid grid-3">
        <article class="card stat-card"><p class="small muted">Competencies evidenced</p><div class="metric-value">${evidenced}</div><p class="small muted">of ${engineeringCompetencies.length} tracked competencies</p></article>
        <article class="card stat-card"><p class="small muted">Simulated evidence</p><div class="metric-value">${simulated}</div><p class="small muted">demonstrated in simulation</p></article>
        <article class="card stat-card"><p class="small muted">Verified practical</p><div class="metric-value">${verified}</div><p class="small muted">assessor-verified competencies</p></article>
      </div>

      ${alert({ tone: "info", title: "Evidence is channel-specific", body: "Reading and quiz results do not by themselves verify practical competence. Simulation demonstrates simulated performance only; verified practical competence requires assessor confirmation." })}

      <div class="grid grid-2">
        ${engineeringCompetencies.map((spec, i) => {
          const rec = records[i] ?? getCompetencyRecord(spec.id);
          return `<article class="card" id="competency-${spec.id}">
            <div class="card-header">
              <div>
                <span class="eyebrow">${spec.domain}</span>
                <h2 class="card-title">${spec.name}</h2>
                <p class="card-sub"><span class="mono">${spec.id}</span>${spec.requiresVerifiedPerformance ? " · supervised practical required" : ""}</p>
              </div>
              ${badgeHtml(competencyHeadline(spec, rec), competencyTone(spec, rec))}
            </div>
            <div class="stack" style="gap:12px">
              <div class="inset" style="padding:12px">
                <div class="row-between"><strong class="small">KNOW · Theoretical understanding</strong>${channelBadge(rec.knowledge.status)}</div>
                ${evidenceList(rec.knowledge.evidence, "No lesson or knowledge-check evidence recorded.")}
              </div>
              <div class="inset" style="padding:12px">
                <div class="row-between"><strong class="small">DO · Simulated performance</strong>${channelBadge(rec.simulated.status)}</div>
                ${evidenceList(rec.simulated.evidence, "No simulated attempt recorded.")}
              </div>
              <div class="inset" style="padding:12px">
                <div class="row-between"><strong class="small">PROVE · Verified practical competence</strong>${channelBadge(rec.verified.status)}</div>
                ${evidenceList(rec.verified.evidence, rec.verified.assessor ? `Assessor: ${rec.verified.assessor}${rec.verified.notes ? " — " + rec.verified.notes : ""}` : "No assessor verification recorded.")}
              </div>
            </div>
          </article>`;
        }).join("")}
      </div>

      <article class="card">
        <div class="card-header"><div><h2 class="card-title">Local assessment records</h2><p class="card-sub">Stored attempts and scores from this device</p></div></div>
        ${attempts.length ? `<div class="stack">${attempts.map((a) => `<div class="inset row-between" style="padding:12px"><div><strong>${a.attemptId}</strong><p class="small muted" style="margin:2px 0 0">Scenario ${a.scenarioId} · ${a.status}</p></div><div class="row">${badgeHtml(a.score ? a.score.total + "/100" : "n/a", a.score && a.score.total >= 70 ? "success" : "neutral")}</div></div>`).join("")}</div>` : `<div class="empty"><strong>No attempts yet</strong><p>Complete a practical investigation or assessment to create local evidence records.</p><a class="btn" href="#/assessments">Go to assessments</a></div>`}
      </article>
    </section>
  `;
}

async function renderAttempt(id: string): Promise<void> {
  const a = await getAttempt(id).catch(() => undefined);
  if (!a) { view.innerHTML = `<div class="card">${alert({ tone: "warning", title: "Attempt not found" })}<a class="btn" href="#/competencies">Back to competencies</a></div>`; return; }
  view.innerHTML = `
    <section class="page">
      <div class="page-header">
        <div><span class="eyebrow">Evidence</span><h1 class="page-title">Attempt details</h1><p class="page-sub">Simulation action log, measurements, safety events and score breakdown.</p></div>
        <a class="btn btn-secondary" href="#/competencies">Competency profile</a>
      </div>
      <div class="grid grid-2">
        <article class="card">
          <h2 class="card-title">Assessment outcome</h2>
          <p>Total <strong>${a.score?.total ?? "n/a"}</strong> / ${(a.score?.maxDiagnosis ?? 50) + (a.score?.maxMethod ?? 30) + (a.score?.maxSafety ?? 20)}</p>
          <div class="stack">
            <div><span class="small muted">Diagnosis</span><strong>${a.score?.diagnosis ?? 0}/${a.score?.maxDiagnosis ?? 50}</strong></div>
            <div><span class="small muted">Method</span><strong>${a.score?.method ?? 0}/${a.score?.maxMethod ?? 30}</strong></div>
            <div><span class="small muted">Safety</span><strong>${a.score?.safety ?? 0}/${a.score?.maxSafety ?? 20}</strong></div>
          </div>
          <div class="row">${(a.score?.notes ?? []).map((n) => `<span class="badge badge-warning">${n}</span>`).join("")}</div>
        </article>
        <article class="card">
          <h2 class="card-title">Measurements</h2>
          <div class="table-wrap"><table class="table"><thead><tr><th>Time</th><th>Mode</th><th>Points</th><th>Value</th></tr></thead><tbody>${(a.measurements ?? []).map((m) => `<tr><td data-label="Time" class="mono">${formatDateTime(m.timestamp)}</td><td data-label="Mode">${m.mode}</td><td data-label="Points">${m.redPoint} / ${m.blackPoint}</td><td data-label="Value">${m.display}</td></tr>`).join("")}</tbody></table></div>
        </article>
      </div>
      <article class="card">
        <h2 class="card-title">Action timeline</h2>
        <div class="log">${(a.actionLog ?? []).map((e) => `${e.timestamp.slice(11, 19)} ${e.type} ${JSON.stringify(e.payload)}`).join("\n") || "No actions recorded."}</div>
        <h2 class="card-title" style="margin-top:12px">Safety events</h2>
        <div class="log">${(a.safetyEvents ?? []).map((e) => `${e.timestamp.slice(11, 19)} ${e.type} ${JSON.stringify(e.payload ?? {})}`).join("\n") || "No safety events."}</div>
      </article>
    </section>
  `;
}

async function renderInstructor(): Promise<void> {
  const attempts = await listAttempts().catch(() => [] as any[]);
  const records = await loadCompetencies(engineeringCompetencies.map((c) => c.id));
  view.innerHTML = `
    <section class="page">
      <div class="page-header">
        <div>
          <span class="eyebrow">Operations</span>
          <h1 class="page-title">Instructor workspace</h1>
          <p class="page-sub">Local attempt review, competency verification and evidence import for authorised teaching staff.</p>
        </div>
      </div>
      <div class="grid grid-2">
        <article class="card">
          <h2 class="card-title">Local attempt queue</h2>
          ${attempts.length ? attempts.map((a) => `<article class="card" style="background:var(--surface-subtle)"><div class="row-between"><div><strong>${a.attemptId}</strong><p class="muted">Scenario ${a.scenarioId} v${a.scenarioVersion}</p></div><p>${a.score?.total ?? "n/a"}</p></div></article>`).join("") : `<div class="empty"><strong>No attempts</strong><p>Completed learner investigations will appear here.</p></div>`}
        </article>
        <article class="card">
          <h2 class="card-title">Import evidence</h2>
          <input class="input" type="file" accept="application/json" id="attemptImport" />
          <p class="small muted">Exported attempt JSON is inspected locally. No learner data leaves the device.</p>
        </article>
        <article class="card">
          <h2 class="card-title">Early access subscribers</h2>
          <p class="small muted">Manage the Vector early-access list: export subscribers and send the launch announcement.</p>
          <div class="row"><a class="btn" href="/ea-admin" target="_blank" rel="noopener">Open early-access admin</a></div>
        </article>
      </div>
      <article class="card">
        <h2 class="card-title">Competency verification (assessor action)</h2>
        <p class="small muted">Verification records supervised practical performance. It is never set automatically by quiz scores or simulation results.</p>
        <label class="field"><span class="label">Assessor name</span><input class="input" id="assessorName" type="text" placeholder="Name of authorised assessor" /></label>
        <div class="stack">
          ${engineeringCompetencies.map((spec, i) => {
            const rec = records[i] ?? getCompetencyRecord(spec.id);
            const pre = rec.knowledge.status === "demonstrated" && rec.simulated.status === "demonstrated";
            return `<article class="card" style="background:var(--surface-subtle)">
              <div class="row-between">
                <div><strong>${spec.name}</strong><p class="small muted"><span class="mono">${spec.id}</span> · ${spec.domain} · knowledge ${rec.knowledge.status} · simulated ${rec.simulated.status}</p></div>
                ${channelBadge(rec.verified.status)}
              </div>
              ${spec.requiresVerifiedPerformance && !pre ? `<p class="small muted" style="color:var(--warning)">Supervised practical verification requires prior knowledge and simulated evidence.</p>` : ""}
              <label class="field"><span class="label">Verification note</span><input class="input" data-verify-note="${spec.id}" type="text" placeholder="What was observed and assessed" /></label>
              <div class="row">
                <button class="btn btn-sm" data-verify="${spec.id}" data-status="verified" type="button">Verify</button>
                <button class="btn btn-secondary btn-sm" data-verify="${spec.id}" data-status="pending" type="button">Mark pending</button>
                <button class="btn btn-secondary btn-sm" data-verify="${spec.id}" data-status="rejected" type="button">Reject</button>
              </div>
            </article>`;
          }).join("")}
        </div>
      </article>
    </section>
  `;
  const input = document.getElementById("attemptImport") as HTMLInputElement;
  input?.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;
    const data = JSON.parse(await file.text());
    showToast(`Imported ${data.attemptId ?? "attempt"} for local review`, "info");
  });

  document.querySelectorAll<HTMLButtonElement>("[data-verify]").forEach((button) => {
    button.addEventListener("click", async () => {
      const competencyId = button.getAttribute("data-verify") || "";
      const status = (button.getAttribute("data-status") || "pending") as "not_assessed" | "pending" | "verified" | "rejected";
      const assessor = (document.getElementById("assessorName") as HTMLInputElement | null)?.value.trim() ?? "";
      const noteField = document.querySelector(`[data-verify-note="${competencyId}"]`) as HTMLInputElement | null;
      const notes = noteField?.value.trim() ?? "";
      if (status === "verified" && !assessor) {
        showToast("Enter the assessor name before verifying", "warning");
        return;
      }
      await setVerifiedStatus(competencyId, status, { assessor: assessor || undefined, notes: notes || undefined });
      showToast(status === "verified" ? "Competency verification recorded" : `Verification status set to ${status}`, status === "verified" ? "success" : "info");
      renderInstructor();
    });
  });
}

function renderNotes(): void {
  const notes = getNotes();
  const noteEntries = Object.entries(notes).map(([id, note]) => `<article class="card"><h2 class="card-title mono">${id}</h2><p>${note.text}</p><p class="small muted">Updated ${formatDateTime(note.updatedAt)}</p></article>`).join("");
  view.innerHTML = `
    <section class="page">
      <div class="page-header">
        <div>
          <span class="eyebrow">Personal knowledge</span>
          <h1 class="page-title">Reading notes</h1>
          <p class="page-sub">Create and manage local technical annotations.</p>
        </div>
      </div>
      <div class="grid grid-2">
        <article class="card">
          <h2 class="card-title">New annotation</h2>
          <label class="field"><span class="label">Lesson or reference</span><select class="select" id="noteTarget"><option value="electrical-fundamentals">Electrical Fundamentals and Safe Fault-Finding</option></select></label>
          <label class="field"><span class="label">Annotation</span><textarea class="textarea" id="noteText" placeholder="Record measurement observations, reasoning or technical context."></textarea></label>
          <button class="btn" id="saveNote" type="button">Save note</button>
        </article>
        <article class="card">
          ${noteEntries || `<div class="empty"><strong>No notes yet</strong><p>Save your first annotation to build a local technical reading record.</p></div>`}
        </article>
      </div>
    </section>
  `;
  const save = document.getElementById("saveNote");
  const text = document.getElementById("noteText") as HTMLTextAreaElement;
  const target = document.getElementById("noteTarget") as HTMLSelectElement;
  save?.addEventListener("click", () => {
    const id = target.value;
    const value = text.value.trim();
    if (!value) { showToast("Enter an annotation before saving", "warning"); return; }
    setNote(id, value);
    showToast("Reading note saved locally");
    renderNotes();
  });
}

function renderProfile(): void {
  const prefs = getPreferences();
  const lessons = allLessons();
  const done = progress.completedLessons.length;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const achievements: string[] = [];
  if (done > 0) achievements.push("✦ First steps");
  if (done >= 3) achievements.push("✓ Regular practice");
  if (progress.completedLabs.length > 0) achievements.push("ϟ Practical evidence");
  if (pct >= 50) achievements.push("◎ Halfway through the programme");
  view.innerHTML = `
    <section class="page v2-profile">
      <div class="kicker">Your engineering journey</div>
      <h1>Learning that adds up.</h1>
      <p class="intro">A record of the knowledge you have built and the capabilities you have demonstrated.</p>

      <div class="v2-panel v2-profile-hero" style="margin-top:24px">
        <div class="avatar">EN</div>
        <div>
          <h2>Local learner</h2>
          <p>Engineering learner · Stored on this device</p>
        </div>
        <div class="row" style="margin-left:auto"><a class="btn btn-secondary" href="#/settings">Preferences</a></div>
      </div>

      <div class="v2-metrics">
        <div class="v2-panel v2-metric"><strong>${done}</strong><small>Activities complete</small></div>
        <div class="v2-panel v2-metric"><strong>${progress.completedLabs.length}</strong><small>Labs completed</small></div>
        <div class="v2-panel v2-metric"><strong>${pct}%</strong><small>Overall progress</small></div>
        <div class="v2-panel v2-metric"><strong>${courses.length}</strong><small>Courses available</small></div>
      </div>

      <div class="grid grid-2">
        <article class="v2-panel">
          <h3>Milestones & achievements</h3>
          <div class="row" style="margin-top:12px;gap:9px">
            ${achievements.length ? achievements.map((a) => `<span class="v2-pill">${a}</span>`).join("") : `<span class="muted small">Complete your first lesson to begin recording milestones.</span>`}
          </div>
        </article>
        <article class="v2-panel">
          <h3>Learning preferences</h3>
          <div class="stack" style="margin-top:12px">
            <label class="field"><span class="label">Experience level</span><select class="select" id="profileExperience"><option value="Beginner">Beginner</option><option value="Intermediate">Intermediate</option><option value="Advanced">Advanced</option></select></label>
            <label class="field"><span class="label">Primary interest</span><select class="select" id="profileInterest"><option value="DC circuits">DC circuits</option><option value="Industrial maintenance">Industrial maintenance</option><option value="Power systems">Power systems</option></select></label>
            <p class="small muted" style="margin:0">Preferences are saved locally and used to tailor recommendations where available.</p>
          </div>
        </article>
      </div>

      <div class="row" style="margin-top:16px">
        <a class="btn btn-secondary" href="#/notes">Reading notes</a>
        <a class="btn btn-secondary" href="#/competencies">Progress & evidence</a>
        <a class="btn btn-secondary" href="#/assessments">Assessments</a>
      </div>
    </section>
  `;
  const pe = document.getElementById("profileExperience") as HTMLSelectElement | null;
  const pi = document.getElementById("profileInterest") as HTMLSelectElement | null;
  if (pe && prefs.experience) pe.value = prefs.experience;
  if (pi && prefs.interest) pi.value = prefs.interest;
  pe?.addEventListener("change", () => setPreference("experience", pe.value));
  pi?.addEventListener("change", () => setPreference("interest", pi.value));
}

function renderSettings(): void {
  const prefs = getPreferences();
  view.innerHTML = `
    <section class="page">
      <div class="page-header"><div><span class="eyebrow">Personal</span><h1 class="page-title">Preferences</h1><p class="page-sub">Interface and local learning behaviour.</p></div></div>
      <div class="grid grid-2">
        <article class="card">
          <h2 class="card-title">Learning preferences</h2>
          <label class="field"><span class="label">Preferred content type</span><select class="select" id="preferenceContent"><option value="Theory first">Theory first</option><option value="Lab first">Lab first</option><option value="Adaptive">Adaptive</option></select></label>
          <label class="field"><span class="label">Accessibility</span><select class="select" id="preferenceAccessibility"><option value="Standard">Standard</option><option value="Reduced motion">Reduced motion</option><option value="Screen reader">Screen reader</option></select></label>
        </article>
        <article class="card">
          <h2 class="card-title">Workspace mode</h2>
          <p class="muted">The learner workspace is the default. The staff workspace reveals the authoring and review tools and the internal programme structure, including the source register.</p>
          <label class="field"><span class="label">Mode</span><select class="select" id="preferenceAudience"><option value="learner">Learner</option><option value="staff">Staff</option></select></label>
          <div class="row" style="margin-top:8px">
            <button class="btn btn-secondary" id="applyAudience" type="button">Apply</button>
            <span class="small muted" id="audienceStatus"></span>
          </div>
        </article>
        <article class="card">
          <h2 class="card-title">Local data</h2>
          <p class="muted">Progress, notes, preferences, attempts and sessions are stored locally in this browser.</p>
          <div class="row">
            <button class="btn btn-secondary" id="clearLocalData" type="button">Clear local progress</button>
            <button class="btn" id="exportData" type="button">Export learner data</button>
            <label class="btn btn-secondary" for="importDataFile">Import learner data</label>
            <input id="importDataFile" type="file" accept="application/json" style="display:none" />
          </div>
          <div id="importPreview" class="empty" style="display:none"></div>
        </article>
      </div>
    </section>
  `;
  const pc = document.getElementById("preferenceContent") as HTMLSelectElement | null;
  const pa = document.getElementById("preferenceAccessibility") as HTMLSelectElement | null;
  if (pc && prefs.contentType) pc.value = prefs.contentType;
  if (pa && prefs.accessibility) pa.value = prefs.accessibility;
  pc?.addEventListener("change", () => setPreference("contentType", pc.value));
  pa?.addEventListener("change", () => setPreference("accessibility", pa.value));

  const audienceSelect = document.getElementById("preferenceAudience") as HTMLSelectElement | null;
  const audienceStatus = document.getElementById("audienceStatus") as HTMLElement | null;
  if (audienceSelect) audienceSelect.value = currentAudience();
  if (audienceStatus) {
    audienceStatus.textContent =
      currentAudience() === "staff"
        ? "Staff workspace is active."
        : "Learner workspace is active.";
  }
  document.getElementById("applyAudience")?.addEventListener("click", async () => {
    const choice = (audienceSelect?.value === "staff" ? "staff" : "learner") as Audience;
    await applyAudience(choice);
    if (audienceStatus) {
      audienceStatus.textContent =
        choice === "staff" ? "Staff workspace is active." : "Learner workspace is active.";
    }
  });

  document.getElementById("clearLocalData")?.addEventListener("click", async () => {
    if (!confirm("Clear local progress, notes and preferences?")) return;
    await resetProgress(); await resetNotes(); await resetPreferences();
    loadProgressFromStore();
    location.hash = "#/home";
  });

  document.getElementById("exportData")?.addEventListener("click", async () => {
    try {
      const payload = await exportLearnerData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `vector-export-${new Date().toISOString().slice(0,10)}.json`; a.click();
      URL.revokeObjectURL(url);
      showToast("Learner data exported", "success");
    } catch (e) {
      showToast("Export failed: " + String(e), "error");
    }
  });

  const fileInput = document.getElementById("importDataFile") as HTMLInputElement | null;
  const preview = document.getElementById("importPreview") as HTMLElement | null;
  fileInput?.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text());
      const res = validateImport(raw);
      if (!res.ok) {
        if (preview) { preview.style.display = "block"; preview.innerHTML = `<strong>Invalid import file</strong><p>${res.error}</p>`; }
        showToast("Import validation failed", "error");
        return;
      }
      if (preview) {
        preview.style.display = "block";
        preview.innerHTML = `<strong>Import preview</strong><p>Progress: ${res.preview.progress ? "yes" : "no"} · Notes: ${res.preview.notes} · Preferences: ${res.preview.preferences ? "yes" : "no"} · Attempts: ${res.preview.attempts} · Sessions: ${res.preview.sessions} · Packages: ${res.preview.packages}</p><div class="row" style="margin-top:8px"><button class="btn" id="confirmImport" type="button">Confirm import (overwrites local data)</button><button class="btn btn-secondary" id="cancelImport" type="button">Cancel</button></div>`;
      }
      document.getElementById("confirmImport")?.addEventListener("click", async () => {
        await applyImport(res.payload);
        loadProgressFromStore();
        showToast("Learner data imported", "success");
        if (preview) preview.style.display = "none";
        fileInput.value = "";
        route();
      });
      document.getElementById("cancelImport")?.addEventListener("click", () => {
        if (preview) preview.style.display = "none";
        fileInput.value = "";
      });
    } catch (e) {
      showToast("Import failed: " + String(e), "error");
    }
  });
}

async function renderOffline(): Promise<void> {
  const pkg = await getCoursePackage().catch(() => null);
  const online = navigator.onLine;
  view.innerHTML = `
    <section class="page">
      <div class="page-header"><div><span class="eyebrow">Offline platform</span><h1 class="page-title">Offline and synchronisation centre</h1><p class="page-sub">Local content availability, pending activity and device status.</p></div></div>
      <div class="grid grid-3">
        <article class="card"><h2 class="card-title">Connectivity</h2><p>${online ? "Online" : "Offline"}</p><p class="small muted">The PWA shell and bundled content are available without a network request.</p></article>
        <article class="card"><h2 class="card-title">Solar Installer pathway</h2><p>Jobs 1–9 bundled</p><p class="small muted">Job packs are stored on this device and open without a connection.</p></article>
        <article class="card"><h2 class="card-title">Pilot record</h2><p>Evidence and sign-off export live on the Jobs screen.</p><a class="btn btn-secondary" href="#/jobs">Open jobs</a></article>
      </div>
      <article class="card">
        <h2 class="card-title">Learner data portability</h2>
        <p class="muted">Export or import your progress, notes, preferences, attempts and sessions as versioned JSON.</p>
        <div class="row">
          <button class="btn" id="offlineExport" type="button">Export learner data</button>
          <label class="btn btn-secondary" for="offlineImportFile">Import learner data</label>
          <input id="offlineImportFile" type="file" accept="application/json" style="display:none" />
        </div>
        <div id="offlineImportPreview" class="empty" style="display:none"></div>
      </article>
    </section>
  `;
  document.getElementById("offlineExport")?.addEventListener("click", async () => {
    try {
      const payload = await exportLearnerData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `vector-export-${new Date().toISOString().slice(0,10)}.json`; a.click();
      URL.revokeObjectURL(url);
      showToast("Learner data exported", "success");
    } catch (e) { showToast("Export failed: " + String(e), "error"); }
  });
  const offFile = document.getElementById("offlineImportFile") as HTMLInputElement | null;
  const offPreview = document.getElementById("offlineImportPreview") as HTMLElement | null;
  offFile?.addEventListener("change", async () => {
    const file = offFile.files?.[0];
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text());
      const res = validateImport(raw);
      if (!res.ok) {
        if (offPreview) { offPreview.style.display = "block"; offPreview.innerHTML = `<strong>Invalid import file</strong><p>${res.error}</p>`; }
        showToast("Import validation failed", "error"); return;
      }
      if (offPreview) {
        offPreview.style.display = "block";
        offPreview.innerHTML = `<strong>Import preview</strong><p>Progress: ${res.preview.progress ? "yes" : "no"} · Notes: ${res.preview.notes} · Preferences: ${res.preview.preferences ? "yes" : "no"} · Attempts: ${res.preview.attempts} · Sessions: ${res.preview.sessions} · Packages: ${res.preview.packages}</p><div class="row" style="margin-top:8px"><button class="btn" id="offlineConfirmImport" type="button">Confirm import</button><button class="btn btn-secondary" id="offlineCancelImport" type="button">Cancel</button></div>`;
      }
      document.getElementById("offlineConfirmImport")?.addEventListener("click", async () => {
        await applyImport(res.payload);
        loadProgressFromStore();
        showToast("Learner data imported", "success");
        if (offPreview) offPreview.style.display = "none";
        offFile.value = "";
        route();
      });
      document.getElementById("offlineCancelImport")?.addEventListener("click", () => {
        if (offPreview) offPreview.style.display = "none";
        offFile.value = "";
      });
    } catch (e) { showToast("Import failed: " + String(e), "error"); }
  });
}

async function render(): Promise<void> {
  return route();
}

async function main(): Promise<void> {
  // The navigation shell is rendered from the shared navigation model so the
  // tab bar and the "More" sheet stay in step.
  const bottomNav = document.getElementById("bottomNav");
  if (bottomNav) {
    renderBottomNav(bottomNav);
    // The tab bar's highlight slides between tabs; it has to be kept in
    // step with the bar when the window changes size.
    const indicator = document.getElementById("bottomNavIndicator");
    if (indicator) observeNavIndicator(bottomNav, indicator);
  }
  const moreSheetList = document.getElementById("moreSheetList");
  if (moreSheetList) renderMoreSheet(moreSheetList);

  // The view (and lab roots) are re-rendered on every route change, which
  // drops any icons inside them. Re-run the icon pass whenever the DOM
  // changes so icons never appear as empty placeholders.
  new MutationObserver(() => updateIcons()).observe(document.body, { childList: true, subtree: true });
  updateIcons();
  renderNotifications();
  const offlinePill = document.getElementById("offlinePill");
  const updateOfflinePill = () => { if (offlinePill) offlinePill.textContent = navigator.onLine ? "Online" : "Offline"; };
  updateOfflinePill();
  window.addEventListener("online", updateOfflinePill);
  window.addEventListener("offline", updateOfflinePill);

  document.getElementById("openSearch")?.addEventListener("click", () => {
    if (isCommandPaletteOpen()) closeCommandPalette();
    else openCommandPalette();
  });
  document.getElementById("closeSearch")?.addEventListener("click", closeCommandPalette);
  document.getElementById("searchInput")?.addEventListener("input", (event) => renderSearchResults((event.target as HTMLInputElement).value));
  document.getElementById("searchResults")?.addEventListener("click", handleSearchRouteClick);

  document.addEventListener("keydown", (event) => {
    const key = event.key;
    if ((key === "k" || key === "K") && (event.metaKey || event.ctrlKey)) { event.preventDefault(); openCommandPalette(); return; }
    if (key === "Escape" && isMoreSheetOpen()) { closeMoreSheet(); return; }
    if (key === "Escape") {
      closeCommandPalette();
      closeTopbarMenus();
    }
  });

  document.getElementById("notificationButton")?.addEventListener("click", (event) => {
    event.preventDefault();
    toggleTopbarMenu("notificationMenu", "notificationButton");
  });
  document.getElementById("userButton")?.addEventListener("click", (event) => {
    event.preventDefault();
    toggleTopbarMenu("userMenu", "userButton");
  });
  document.getElementById("resetProgress")?.addEventListener("click", async () => {
    if (confirm("Reset local Vector progress, notes and preferences?")) {
      await resetProgress();
      await resetNotes();
      await resetPreferences();
      loadProgressFromStore();
      location.hash = "#/home";
    }
  });

  await initStorage(engineeringCompetencies.map((c) => c.id), engineeringProjects.map((p) => p.id));
  await loadCompetencies(engineeringCompetencies.map((c) => c.id));
  await loadProjects(engineeringProjects.map((p) => p.id));
  loadProgressFromStore();
  syncAudienceVisibility();
  document.addEventListener("click", handleGlobalClicks);
  await render();
  window.addEventListener("hashchange", () => { closeTopbarMenus(); closeMoreSheet(false); Promise.resolve(route()).catch((e) => { console.error(e); view.innerHTML = `<div class="card">${alert({ tone: "error", title: "Unable to load workspace", body: String(e) })}</div>`; }); });
}

main();
