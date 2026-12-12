/**
 * Visit-day streak when the player’s tab is visible.
 *
 * Economy v3 does not complete the legacy Care session, so last_streak_date
 * was never ticked on a new calendar day. A background state load is not a
 * visit: the client must send recordVisit=1 together with its calendar date.
 */
import {
  nextVisitStreakDays,
  resolveV3CurrentVisitDay,
} from "./economy-v3-effective-capacity";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Calendar YYYY-MM-DD from a stored date. Time suffixes and Date values use UTC. */
export function asCalendarDate(raw: unknown): string | null {
  if (raw == null) return null;
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return null;
    return raw.toISOString().slice(0, 10);
  }
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value) return null;
  if (ISO_DATE.test(value)) return value;
  const day = value.slice(0, 10);
  if (
    ISO_DATE.test(day) &&
    (value.length === 10 || value[10] === "T" || value[10] === " ")
  ) {
    return day;
  }
  return null;
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map((part) => parseInt(part, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function utcCalendarDate(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

/**
 * Client local YYYY-MM-DD. Allow UTC today or UTC tomorrow so UTC+ offsets
 * after local midnight still count as the next visit day. Reject other dates
 * so a client cannot jump the calendar backward or far forward.
 */
export function parseClientVisitDate(raw: unknown, nowMs: number): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string" || !ISO_DATE.test(value)) return null;
  const utcToday = utcCalendarDate(nowMs);
  const utcTomorrow = shiftIsoDate(utcToday, 1);
  if (value === utcToday || value === utcTomorrow) return value;
  return null;
}

/**
 * Game day to record, or null when this request must not count as a visit.
 * Missing visitDate does not fall back to UTC. A state poll without
 * recordVisit=1 does not count even if it repeats a date.
 */
export function resolveRecordedVisitDay(
  query: { recordVisit?: unknown; visitDate?: unknown } | null | undefined,
  nowMs: number,
): string | null {
  if (query == null) return null;
  const flag = Array.isArray(query.recordVisit)
    ? query.recordVisit[0]
    : query.recordVisit;
  if (flag !== "1") return null;
  return parseClientVisitDate(query.visitDate, nowMs);
}

export type VisitStreakLoginUpdate = {
  today: string;
  newStreak: number;
  /** last_login_date is not already `today` — persist login + streak. */
  loginChanged: boolean;
  /** Persist streak even when login was already ticked today (v3 recovery). */
  persist: boolean;
};

export function computeVisitStreakOnLogin(input: {
  nowMs: number;
  clientVisitDate?: unknown;
  lastStreakDate: unknown;
  lastLoginDate: unknown;
  currentStreak: unknown;
  totalLoginDays?: unknown;
}): VisitStreakLoginUpdate {
  const today =
    parseClientVisitDate(input.clientVisitDate, input.nowMs) ??
    utcCalendarDate(input.nowMs);
  const yesterday = shiftIsoDate(today, -1);
  const lastStreakDate = asCalendarDate(input.lastStreakDate);
  const lastLoginDate = asCalendarDate(input.lastLoginDate);
  const loginChanged = lastLoginDate !== today;
  const totalLoginDays = floorNonNegInt(input.totalLoginDays);
  // Old GET ticked last_login_date without last_streak_date. After that the
  // previous calendar day is gone — recover consecutive visit from login count.
  const recoveredFromLoginOnly =
    !lastStreakDate && lastLoginDate === today && totalLoginDays >= 2;

  let lastVisit = lastStreakDate || lastLoginDate;
  if (recoveredFromLoginOnly) {
    lastVisit = yesterday;
  }

  const storedDay = resolveV3CurrentVisitDay(input.currentStreak);
  let newStreak: number;
  if (!lastVisit) {
    // No recorded visit day. A stored counter is not proof of yesterday.
    newStreak = 1;
  } else if (lastVisit === today) {
    newStreak = storedDay;
  } else if (lastVisit === yesterday) {
    newStreak = nextVisitStreakDays(input.currentStreak);
  } else {
    newStreak = 1;
  }

  // loginChanged is false when last_login_date was already stamped today.
  // A gap in last_streak_date must still be saved, or the old series stays.
  const gapNeedsStamp = lastVisit !== today && lastStreakDate !== today;

  return {
    today,
    newStreak,
    loginChanged,
    persist:
      loginChanged ||
      recoveredFromLoginOnly ||
      newStreak !== storedDay ||
      gapNeedsStamp,
  };
}

function floorNonNegInt(raw: unknown): number {
  const n = typeof raw === "number" ? raw : parseInt(String(raw ?? "0"), 10);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.floor(n);
}
