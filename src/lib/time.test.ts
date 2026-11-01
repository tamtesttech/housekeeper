import { describe, expect, it } from "vitest";
import { isValidTimeZone, localDate, zonedTimeToUtc } from "./time";

describe("zonedTimeToUtc", () => {
  it("handles Helsinki winter time (UTC+2)", () => {
    expect(zonedTimeToUtc("2026-11-02", "22:00", "Europe/Helsinki").toISOString()).toBe(
      "2026-11-02T20:00:00.000Z",
    );
  });

  it("handles Helsinki summer time (UTC+3)", () => {
    expect(zonedTimeToUtc("2026-07-15", "22:00", "Europe/Helsinki").toISOString()).toBe(
      "2026-07-15T19:00:00.000Z",
    );
  });

  it("handles the day clocks go back", () => {
    // Helsinki falls back on 2026-10-25 at 04:00 local.
    expect(zonedTimeToUtc("2026-10-25", "22:00", "Europe/Helsinki").toISOString()).toBe(
      "2026-10-25T20:00:00.000Z",
    );
  });

  it("works for other time zones", () => {
    expect(zonedTimeToUtc("2026-11-02", "22:00", "America/New_York").toISOString()).toBe(
      "2026-11-03T03:00:00.000Z",
    );
    expect(zonedTimeToUtc("2026-11-02", "22:00", "Asia/Kolkata").toISOString()).toBe(
      "2026-11-02T16:30:00.000Z",
    );
  });

  it("rejects bad input", () => {
    expect(() => zonedTimeToUtc("2026-11-2", "22:00", "Europe/Helsinki")).toThrow();
    expect(() => zonedTimeToUtc("2026-11-02", "24:00", "Europe/Helsinki")).toThrow();
    expect(() => zonedTimeToUtc("2026-11-02", "22:00", "Mars/Base")).toThrow();
  });
});

describe("localDate", () => {
  it("returns the date as seen in the zone", () => {
    const instant = new Date("2026-11-02T23:30:00Z"); // 01:30 on the 3rd in Helsinki
    expect(localDate(instant, "Europe/Helsinki")).toBe("2026-11-03");
    expect(localDate(instant, "America/New_York")).toBe("2026-11-02");
  });
});

describe("isValidTimeZone", () => {
  it("accepts IANA names only", () => {
    expect(isValidTimeZone("Europe/Helsinki")).toBe(true);
    expect(isValidTimeZone("Nowhere/City")).toBe(false);
  });
});
