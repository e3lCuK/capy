import { describe, expect, it } from "vitest";
import {
  computeVisitStreakOnLogin,
  parseClientVisitDate,
  resolveRecordedVisitDay,
  shiftIsoDate,
} from "./economy-v3-visit-streak";

const DAY1 = Date.parse("2026-08-25T12:00:00.000Z");
const DAY2_UTC = Date.parse("2026-08-26T12:00:00.000Z");
const DAY2_BEFORE_UTC_MIDNIGHT = Date.parse("2026-08-25T22:00:00.000Z"); // 01:00 UTC+3 Aug 26

describe("parseClientVisitDate", () => {
  it("accepts UTC today and UTC tomorrow", () => {
    expect(parseClientVisitDate("2026-08-25", DAY1)).toBe("2026-08-25");
    expect(parseClientVisitDate("2026-08-26", DAY1)).toBe("2026-08-26");
  });

  it("rejects yesterday and far-future dates", () => {
    expect(parseClientVisitDate("2026-08-24", DAY1)).toBeNull();
    expect(parseClientVisitDate("2026-09-01", DAY1)).toBeNull();
    expect(parseClientVisitDate("nope", DAY1)).toBeNull();
  });
});

describe("resolveRecordedVisitDay", () => {
  it("requires recordVisit=1 and an accepted client date", () => {
    expect(
      resolveRecordedVisitDay(
        { recordVisit: "1", visitDate: "2026-08-26" },
        DAY1,
      ),
    ).toBe("2026-08-26");
  });

  it("does not count a state poll that only repeats visitDate", () => {
    expect(
      resolveRecordedVisitDay({ visitDate: "2026-08-25" }, DAY1),
    ).toBeNull();
    expect(
      resolveRecordedVisitDay(
        { recordVisit: "0", visitDate: "2026-08-25" },
        DAY1,
      ),
    ).toBeNull();
  });

  it("does not fall back to UTC when visitDate is missing", () => {
    expect(resolveRecordedVisitDay({ recordVisit: "1" }, DAY1)).toBeNull();
    expect(resolveRecordedVisitDay({}, DAY1)).toBeNull();
    expect(resolveRecordedVisitDay(null, DAY1)).toBeNull();
  });

  it("rejects a date captured before the day change", () => {
    expect(
      resolveRecordedVisitDay(
        { recordVisit: "1", visitDate: "2026-08-25" },
        DAY2_UTC,
      ),
    ).toBeNull();
  });

  it("accepts the local date just after midnight in UTC+3", () => {
    expect(
      resolveRecordedVisitDay(
        { recordVisit: "1", visitDate: "2026-08-26" },
        DAY2_BEFORE_UTC_MIDNIGHT,
      ),
    ).toBe("2026-08-26");
  });
});

describe("computeVisitStreakOnLogin", () => {
  it("first visit ever → day 1", () => {
    const r = computeVisitStreakOnLogin({
      nowMs: DAY1,
      lastStreakDate: null,
      lastLoginDate: null,
      currentStreak: 0,
    });
    expect(r).toEqual({
      today: "2026-08-25",
      newStreak: 1,
      loginChanged: true,
      persist: true,
    });
  });

  it("same calendar day does not increment", () => {
    const r = computeVisitStreakOnLogin({
      nowMs: DAY1,
      lastStreakDate: "2026-08-25",
      lastLoginDate: "2026-08-25",
      currentStreak: 1,
    });
    expect(r.loginChanged).toBe(false);
    expect(r.newStreak).toBe(1);
    expect(r.persist).toBe(false);
  });

  it("next UTC day with streak 0 (never completed a session) → day 2, not 1", () => {
    const r = computeVisitStreakOnLogin({
      nowMs: DAY2_UTC,
      lastStreakDate: null,
      lastLoginDate: "2026-08-25",
      currentStreak: 0,
    });
    expect(r.loginChanged).toBe(true);
    expect(r.newStreak).toBe(2);
    expect(r.today).toBe("2026-08-26");
    expect(r.persist).toBe(true);
  });

  it("next UTC day with streak 1 → day 2", () => {
    const r = computeVisitStreakOnLogin({
      nowMs: DAY2_UTC,
      lastStreakDate: "2026-08-25",
      lastLoginDate: "2026-08-25",
      currentStreak: 1,
    });
    expect(r.newStreak).toBe(2);
    expect(r.loginChanged).toBe(true);
  });

  it("gap resets to day 1", () => {
    const r = computeVisitStreakOnLogin({
      nowMs: DAY2_UTC,
      lastStreakDate: "2026-08-20",
      lastLoginDate: "2026-08-20",
      currentStreak: 4,
    });
    expect(r.newStreak).toBe(1);
    expect(r.loginChanged).toBe(true);
  });

  it("UTC+3 after local midnight uses client visitDate as the next day", () => {
    const r = computeVisitStreakOnLogin({
      nowMs: DAY2_BEFORE_UTC_MIDNIGHT,
      clientVisitDate: "2026-08-26",
      lastStreakDate: null,
      lastLoginDate: "2026-08-25",
      currentStreak: 0,
    });
    expect(r.today).toBe("2026-08-26");
    expect(r.newStreak).toBe(2);
    expect(r.loginChanged).toBe(true);
  });

  it("recovers day 2 when last_login was already ticked today without last_streak", () => {
    const r = computeVisitStreakOnLogin({
      nowMs: DAY2_UTC,
      lastStreakDate: null,
      lastLoginDate: "2026-08-26",
      currentStreak: 0,
      totalLoginDays: 2,
    });
    expect(r.loginChanged).toBe(false);
    expect(r.persist).toBe(true);
    expect(r.newStreak).toBe(2);
  });

  it("does not recover on the true first login day", () => {
    const r = computeVisitStreakOnLogin({
      nowMs: DAY1,
      lastStreakDate: null,
      lastLoginDate: "2026-08-25",
      currentStreak: 0,
      totalLoginDays: 1,
    });
    expect(r.persist).toBe(false);
    expect(r.newStreak).toBe(1);
  });

  it("shiftIsoDate walks calendar days", () => {
    expect(shiftIsoDate("2026-08-25", 1)).toBe("2026-08-26");
    expect(shiftIsoDate("2026-08-01", -1)).toBe("2026-07-31");
  });
});

const DEC8 = Date.parse("2026-12-08T12:00:00.000Z");
const MOSCOW_DEC7_2359 = Date.parse("2026-12-07T20:59:00.000Z");
const MOSCOW_DEC8_0000 = Date.parse("2026-12-07T21:00:00.000Z");

describe("visit streak skips a game day", () => {
  it("skips exactly one calendar day and starts a series of 1", () => {
    const r = computeVisitStreakOnLogin({
      nowMs: DEC8,
      clientVisitDate: "2026-12-08",
      lastStreakDate: "2026-12-06",
      lastLoginDate: "2026-12-06",
      currentStreak: 2,
      totalLoginDays: 2,
    });
    expect(r.today).toBe("2026-12-08");
    expect(r.newStreak).toBe(1);
    expect(r.loginChanged).toBe(true);
    expect(r.persist).toBe(true);
  });

  it("skips several calendar days and starts a series of 1", () => {
    const r = computeVisitStreakOnLogin({
      nowMs: DEC8,
      clientVisitDate: "2026-12-08",
      lastStreakDate: "2026-12-01",
      lastLoginDate: "2026-12-01",
      currentStreak: 5,
      totalLoginDays: 10,
    });
    expect(r.newStreak).toBe(1);
    expect(r.persist).toBe(true);
    expect(r.loginChanged).toBe(true);
  });

  it("still resets when last_login_date was already stamped today", () => {
    const r = computeVisitStreakOnLogin({
      nowMs: DEC8,
      clientVisitDate: "2026-12-08",
      lastStreakDate: "2026-12-06",
      lastLoginDate: "2026-12-08",
      currentStreak: 4,
      totalLoginDays: 8,
    });
    expect(r.loginChanged).toBe(false);
    expect(r.newStreak).toBe(1);
    expect(r.persist).toBe(true);
  });

  it("repairs a stale streak date even when the counter is already 1", () => {
    const r = computeVisitStreakOnLogin({
      nowMs: DEC8,
      clientVisitDate: "2026-12-08",
      lastStreakDate: "2026-12-06",
      lastLoginDate: "2026-12-08",
      currentStreak: 1,
      totalLoginDays: 4,
    });
    expect(r.newStreak).toBe(1);
    expect(r.loginChanged).toBe(false);
    expect(r.persist).toBe(true);
  });

  it("does not keep an undated counter", () => {
    const r = computeVisitStreakOnLogin({
      nowMs: DEC8,
      clientVisitDate: "2026-12-08",
      lastStreakDate: null,
      lastLoginDate: null,
      currentStreak: 4,
      totalLoginDays: 4,
    });
    expect(r.newStreak).toBe(1);
    expect(r.persist).toBe(true);
    expect(r.loginChanged).toBe(true);
  });

  it("next local day just before UTC midnight still increments", () => {
    const r = computeVisitStreakOnLogin({
      nowMs: MOSCOW_DEC8_0000,
      clientVisitDate: "2026-12-08",
      lastStreakDate: "2026-12-07",
      lastLoginDate: "2026-12-07",
      currentStreak: 2,
    });
    expect(r.today).toBe("2026-12-08");
    expect(r.newStreak).toBe(3);
    expect(r.persist).toBe(true);
  });

  it("same local minute before midnight does not increment", () => {
    const r = computeVisitStreakOnLogin({
      nowMs: MOSCOW_DEC7_2359,
      clientVisitDate: "2026-12-07",
      lastStreakDate: "2026-12-07",
      lastLoginDate: "2026-12-07",
      currentStreak: 2,
    });
    expect(r.today).toBe("2026-12-07");
    expect(r.newStreak).toBe(2);
    expect(r.persist).toBe(false);
  });

  it("a skipped local day just after Moscow midnight resets", () => {
    const r = computeVisitStreakOnLogin({
      nowMs: MOSCOW_DEC8_0000,
      clientVisitDate: "2026-12-08",
      lastStreakDate: "2026-12-06",
      lastLoginDate: "2026-12-06",
      currentStreak: 2,
    });
    expect(r.today).toBe("2026-12-08");
    expect(r.newStreak).toBe(1);
    expect(r.persist).toBe(true);
  });

  it("reads a timestamp suffix as the calendar day and still resets a gap", () => {
    const r = computeVisitStreakOnLogin({
      nowMs: DEC8,
      clientVisitDate: "2026-12-08",
      lastStreakDate: "2026-12-06T21:00:00.000Z",
      lastLoginDate: "2026-12-06T21:00:00.000Z",
      currentStreak: 3,
    });
    expect(r.newStreak).toBe(1);
    expect(r.persist).toBe(true);
  });
});
