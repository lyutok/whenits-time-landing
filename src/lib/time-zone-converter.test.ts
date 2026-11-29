import assert from "node:assert/strict";
import test from "node:test";

import {
  convertWorkingHours,
  getZonedDateTime,
  isWithinWorkingHours,
} from "./time-zone-converter.ts";

test("keeps the converted result fixed as the preview crosses both cities' midnights", () => {
  const companyTimeZone = "America/New_York";
  const localTimeZone = "Europe/Berlin";
  const start = "09:00";
  const end = "18:00";
  const realNow = new Date("2026-11-29T15:00:00Z");
  const companyDate = getZonedDateTime(realNow, companyTimeZone);
  const result = convertWorkingHours({
    companyDate,
    start,
    end,
    companyTimeZone,
    localTimeZone,
  });

  assert.deepEqual(result, {
    companyStart: start,
    companyEnd: end,
    localStart: "15:00",
    localEnd: "00:00",
    startDayMarker: null,
    endDayMarker: "next day",
  });

  const previewInstants = [
    new Date("2026-11-28T22:59:00Z"),
    new Date("2026-11-28T23:01:00Z"),
    new Date("2026-11-29T04:59:00Z"),
    new Date("2026-11-29T05:01:00Z"),
    new Date("2026-11-29T02:01:00Z"),
    new Date("2026-11-29T21:46:00Z"),
  ];
  const expectedStatuses = [true, false, false, false, false, true];

  for (const [index, previewAt] of previewInstants.entries()) {
    assert.deepEqual(
      convertWorkingHours({ companyDate, start, end, companyTimeZone, localTimeZone }),
      result,
    );
    assert.equal(
      isWithinWorkingHours(previewAt, start, end, companyTimeZone),
      expectedStatuses[index],
    );
  }
});
