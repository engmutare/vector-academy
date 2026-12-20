import { describe, it, expect } from "vitest";
import {
  bottomTabs,
  isTabRoute,
  matchesRoute,
  navGroups,
  navItemById,
  renderBottomNav,
  renderMoreSheet,
} from "../src/ui/navigation";

describe("navigation model", () => {
  it("gives every destination a unique id", () => {
    const ids = [...navGroups.flatMap((g) => g.items), ...bottomTabs].map((i) => i.id);
    expect(new Set(ids).size, `duplicate nav ids: ${ids.join(", ")}`).toBe(ids.length);
  });

  it("keeps the tab bar to the four primary destinations", () => {
    expect(bottomTabs.map((t) => t.label)).toEqual(["Home", "Jobs", "Labs", "Progress"]);
  });

  it("reaches every destination from the More sheet", () => {
    const sheet = document.createElement("nav");
    renderMoreSheet(sheet);
    const sheetRoutes = [...sheet.querySelectorAll("a")].map((a) => a.getAttribute("data-route"));
    for (const group of navGroups) {
      for (const item of group.items) {
        expect(sheetRoutes, `${item.label} missing from the More sheet`).toContain(item.route);
      }
    }
  });

  it("renders a bottom bar with four tabs and a More trigger", () => {
    const nav = document.createElement("nav");
    renderBottomNav(nav);
    expect(nav.querySelectorAll("a")).toHaveLength(4);
    expect(nav.querySelector("[data-more-trigger]")).not.toBeNull();
  });

  it("marks the owning destination as active for a route", () => {
    const paths = navItemById("paths");
    expect(paths).toBeDefined();
    expect(matchesRoute(paths!, "#/paths")).toBe(true);
    expect(matchesRoute(paths!, "#/lesson")).toBe(true);
    expect(matchesRoute(paths!, "#/lesson?id=ef-l1")).toBe(true);
    expect(matchesRoute(paths!, "#/home")).toBe(false);
  });

  it("gives the phone tabs the routes they cover", () => {
    expect(isTabRoute("#/home")).toBe(true);
    // Pathway-first: Jobs owns a tab, including a single job pack.
    expect(isTabRoute("#/jobs")).toBe(true);
    expect(isTabRoute("#/job?id=job-01-multimeter-battery-checks")).toBe(true);
    // Courses are reference now and live in the More sheet.
    expect(isTabRoute("#/lesson?id=ef-l1")).toBe(false);
    expect(isTabRoute("#/lab?id=lamp-12v-open-fuse")).toBe(true);
    expect(isTabRoute("#/attempt?id=1")).toBe(true);
    // Everything else belongs in the More sheet.
    expect(isTabRoute("#/profile")).toBe(false);
    expect(isTabRoute("#/notes")).toBe(false);
    expect(isTabRoute("#/projects")).toBe(false);
  });

  it("hides staff-only destinations from the learner workspace", () => {
    const sheet = document.createElement("nav");
    renderMoreSheet(sheet);
    const staff = sheet.querySelector('[data-nav-item="studio"]');
    expect(staff).not.toBeNull();
    expect(staff!.closest("[data-audience]")).not.toBeNull();
  });
});
