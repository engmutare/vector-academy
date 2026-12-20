import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  isPilotRoute,
  PILOT_ALLOWED_ROUTES,
  PILOT_HIDDEN_ROUTES,
} from "../src/data/pilotScope";
import { bottomTabs, navGroups, renderBottomNav, renderMoreSheet } from "../src/ui/navigation";

const LEGACY_LABELS = [
  "Explore", "My Learning", "Course Library", "Learning Paths", "Programme",
  "Practice Studio", "Practice Labs", "Labs", "Engineering Projects",
  "Assessments", "Competencies", "Progress", "Leaderboard", "Reading Notes",
  "Instructor Workspace", "Content Studio",
];

describe("pilot scope — legacy courses/labs hidden", () => {
  it("nav and bottom tabs expose only Home, Jobs and Offline", () => {
    const routes = [
      ...navGroups.flatMap((g) => g.items.map((i) => i.route)),
      ...bottomTabs.map((t) => t.route),
    ];
    for (const route of routes) expect(PILOT_ALLOWED_ROUTES).toContain(route);
    const labels = [
      ...navGroups.flatMap((g) => g.items.map((i) => i.label)),
      ...bottomTabs.map((t) => t.label),
    ];
    for (const legacy of LEGACY_LABELS) expect(labels).not.toContain(legacy);
  });

  it("rendered More sheet and tab bar contain no legacy destinations", () => {
    const sheet = document.createElement("nav");
    renderMoreSheet(sheet);
    const tabs = document.createElement("nav");
    renderBottomNav(tabs);
    const html = sheet.innerHTML + tabs.innerHTML;
    for (const legacy of LEGACY_LABELS) expect(html).not.toContain(legacy);
    for (const hidden of PILOT_HIDDEN_ROUTES) expect(html).not.toContain(`href="${hidden}"`);
    expect(html).toContain("#/jobs");
  });

  it("route guard allows only the pathway and refuses every legacy route", () => {
    for (const route of PILOT_ALLOWED_ROUTES) expect(isPilotRoute(route)).toBe(true);
    for (const route of PILOT_HIDDEN_ROUTES) expect(isPilotRoute(route)).toBe(false);
    expect(isPilotRoute("#/unknown-thing")).toBe(false);
  });

  it("search indexes job packs only, Home has no reference courses, shell has no legacy menu", () => {
    const main = readFileSync("src/main.ts", "utf8");
    const search = main.slice(main.indexOf("function renderSearchResults"), main.indexOf("function handleSearchRouteClick"));
    expect(search).toContain("jobPacks.map");
    expect(search).not.toContain("allLessons()");
    expect(search).not.toContain("#/course");
    expect(search).not.toContain("#/lab");
    const home = main.slice(main.indexOf("function renderHome"), main.indexOf("function renderExplore"));
    expect(home).not.toContain("Reference courses");
    expect(home).not.toContain("#/learning");
    expect(home).not.toContain("#/lesson");
    expect(home).not.toContain("#/lab");
    const shell = readFileSync("index.html", "utf8");
    expect(shell).toContain("Search jobs");
    expect(shell).not.toContain("Search courses");
    expect(shell).not.toContain('data-route="#/profile"');
    expect(shell).not.toContain("data-audience-choice");
  });

  it("router redirects non-pilot routes to the jobs pathway", () => {
    const main = readFileSync("src/main.ts", "utf8");
    const router = main.slice(main.indexOf("function route()"), main.indexOf("window.addEventListener(\"hashchange\""));
    expect(router).toContain("isPilotRoute(path)");
    expect(router).toContain("PILOT_HOME_ROUTE");
  });
});
