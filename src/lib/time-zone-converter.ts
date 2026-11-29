export type ZonedDateTime = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

export type WorkingHoursConversion = {
  companyStart: string;
  companyEnd: string;
  localStart: string;
  localEnd: string;
  startDayMarker: string | null;
  endDayMarker: string | null;
  rangeDayMarker: string | null;
};

const MINUTES_PER_DAY = 24 * 60;
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

export function getZonedDateTime(date: Date, timeZone: string): ZonedDateTime {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((item) => item.type === type)?.value);

  return {
    year: part("year"),
    month: part("month"),
    day: part("day"),
    hour: part("hour"),
    minute: part("minute"),
    second: part("second"),
  };
}

export function getOffsetMinutes(date: Date, timeZone: string): number {
  const timestamp = Math.floor(date.getTime() / 1000) * 1000;
  const local = getZonedDateTime(new Date(timestamp), timeZone);
  return (
    (Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second) -
      timestamp) /
    60_000
  );
}

export function formatClock(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

export function formatDifference(minutes: number): string {
  if (minutes === 0) return "Same time";
  const absolute = Math.abs(minutes);
  const hours = Math.floor(absolute / 60);
  const remainder = absolute % 60;
  const sign = minutes > 0 ? "+" : "−";
  return `${sign}${hours ? `${hours}h` : ""}${hours && remainder ? " " : ""}${remainder ? `${remainder}m` : ""}`;
}

function parseTime(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function dateKey(date: Pick<ZonedDateTime, "year" | "month" | "day">): string {
  return `${String(date.year).padStart(4, "0")}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
}

function shiftDate(date: Pick<ZonedDateTime, "year" | "month" | "day">, days: number) {
  const shifted = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

function localDateTimeToInstant(
  date: Pick<ZonedDateTime, "year" | "month" | "day">,
  minutesAfterMidnight: number,
  timeZone: string,
): Date {
  const hour = Math.floor(minutesAfterMidnight / 60);
  const minute = minutesAfterMidnight % 60;
  const wallTime = Date.UTC(date.year, date.month - 1, date.day, hour, minute);
  const offsets = new Set<number>();

  for (const dayOffset of [-2, -1, 0, 1, 2]) {
    offsets.add(getOffsetMinutes(new Date(wallTime + dayOffset * DAY_IN_MILLISECONDS), timeZone));
  }

  const candidates = [...offsets].map((offset) => {
    const instant = new Date(wallTime - offset * 60_000);
    const local = getZonedDateTime(instant, timeZone);
    const localWallTime = Date.UTC(
      local.year,
      local.month - 1,
      local.day,
      local.hour,
      local.minute,
    );
    return { instant, localWallTime };
  });
  const exactMatches = candidates
    .filter((candidate) => candidate.localWallTime === wallTime)
    .sort((a, b) => a.instant.getTime() - b.instant.getTime());

  if (exactMatches.length) return exactMatches[0]!.instant;

  const afterGap = candidates
    .filter((candidate) => candidate.localWallTime > wallTime)
    .sort((a, b) => a.localWallTime - b.localWallTime)[0];
  if (afterGap) return afterGap.instant;

  throw new RangeError(`Could not resolve ${dateKey(date)} in time zone ${timeZone}`);
}

function dayOffset(fromDate: string, toDate: string): number {
  const [fromYear, fromMonth, fromDay] = fromDate.split("-").map(Number);
  const [toYear, toMonth, toDay] = toDate.split("-").map(Number);
  return (
    (Date.UTC(toYear!, toMonth! - 1, toDay!) - Date.UTC(fromYear!, fromMonth! - 1, fromDay!)) /
    DAY_IN_MILLISECONDS
  );
}

function formatDayMarker(offset: number): string {
  return offset > 0 ? "next day" : "previous day";
}

export function convertWorkingHours({
  companyDate,
  start,
  end,
  companyTimeZone,
  localTimeZone,
}: {
  companyDate: Pick<ZonedDateTime, "year" | "month" | "day">;
  start: string;
  end: string;
  companyTimeZone: string;
  localTimeZone: string;
}): WorkingHoursConversion | null {
  const startMinutes = parseTime(start);
  const endMinutes = parseTime(end);
  if (startMinutes === null || endMinutes === null || startMinutes === endMinutes) return null;

  const endDate = shiftDate(companyDate, endMinutes < startMinutes ? 1 : 0);
  const startInstant = localDateTimeToInstant(companyDate, startMinutes, companyTimeZone);
  const endInstant = localDateTimeToInstant(endDate, endMinutes, companyTimeZone);
  const convertedStart = getZonedDateTime(startInstant, localTimeZone);
  const convertedEnd = getZonedDateTime(endInstant, localTimeZone);
  const companyDateKey = dateKey(companyDate);
  const convertedStartDateKey = dateKey(convertedStart);
  const convertedEndDateKey = dateKey(convertedEnd);
  const startDayOffset = dayOffset(companyDateKey, convertedStartDateKey);
  const endDayOffset = dayOffset(companyDateKey, convertedEndDateKey);
  const sameOffset = startDayOffset === endDayOffset;

  return {
    companyStart: start,
    companyEnd: end,
    localStart: `${String(convertedStart.hour).padStart(2, "0")}:${String(convertedStart.minute).padStart(2, "0")}`,
    localEnd: `${String(convertedEnd.hour).padStart(2, "0")}:${String(convertedEnd.minute).padStart(2, "0")}`,
    startDayMarker: !sameOffset && startDayOffset !== 0 ? formatDayMarker(startDayOffset) : null,
    endDayMarker: !sameOffset && endDayOffset !== 0 ? formatDayMarker(endDayOffset) : null,
    rangeDayMarker: sameOffset && startDayOffset !== 0 ? formatDayMarker(startDayOffset) : null,
  };
}

export function isWithinWorkingHours(
  instant: Date,
  start: string,
  end: string,
  companyTimeZone: string,
): boolean | null {
  const startMinutes = parseTime(start);
  const endMinutes = parseTime(end);
  if (startMinutes === null || endMinutes === null || startMinutes === endMinutes) return null;

  const companyTime = getZonedDateTime(instant, companyTimeZone);
  const localMinute = companyTime.hour * 60 + companyTime.minute;
  return startMinutes < endMinutes
    ? localMinute >= startMinutes && localMinute < endMinutes
    : localMinute >= startMinutes || localMinute < endMinutes;
}
