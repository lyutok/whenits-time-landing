import assert from "node:assert/strict";
import test from "node:test";

import {
  convertWorkingHours,
  getZonedDateTime,
  isWithinWorkingHours,
} from "./time-zone-converter.ts";

const winterDate = { year: 2026, month: 11, day: 29 };

const examples = [
  {
    name: "New York to Berlin marks an end at midnight as next day",
    companyTimeZone: "America/New_York",
    localTimeZone: "Europe/Berlin",
    start: "09:00",
    end: "18:00",
    expected: {
      localStart: "15:00",
      localEnd: "00:00",
      startDayMarker: null,
      endDayMarker: "next day",
      rangeDayMarker: null,
    },
  },
  {
    name: "San Francisco to Bangkok marks a whole window on the next day",
    companyTimeZone: "America/Los_Angeles",
    localTimeZone: "Asia/Bangkok",
    start: "09:00",
    end: "18:00",
    expected: {
      localStart: "00:00",
      localEnd: "09:00",
      startDayMarker: null,
      endDayMarker: null,
      rangeDayMarker: "next day",
    },
  },
  {
    name: "San Francisco to Berlin marks only the end on the next day",
    companyTimeZone: "America/Los_Angeles",
    localTimeZone: "Europe/Berlin",
    start: "09:00",
    end: "17:00",
    expected: {
      localStart: "18:00",
      localEnd: "02:00",
      startDayMarker: null,
      endDayMarker: "next day",
      rangeDayMarker: null,
    },
  },
  {
    name: "Tokyo to Paris needs no day marker",
    companyTimeZone: "Asia/Tokyo",
    localTimeZone: "Europe/Paris",
    start: "09:00",
    end: "17:00",
    expected: {
      localStart: "01:00",
      localEnd: "09:00",
      startDayMarker: null,
      endDayMarker: null,
      rangeDayMarker: null,
    },
  },
  {
    name: "New York to Tokyo marks the end on the next day",
    companyTimeZone: "America/New_York",
    localTimeZone: "Asia/Tokyo",
    start: "09:00",
    end: "17:00",
    expected: {
      localStart: "23:00",
      localEnd: "07:00",
      startDayMarker: null,
      endDayMarker: "next day",
      rangeDayMarker: null,
    },
  },
  {
    name: "Tokyo to New York marks the start on the previous day",
    companyTimeZone: "Asia/Tokyo",
    localTimeZone: "America/New_York",
    start: "09:00",
    end: "17:00",
    expected: {
      localStart: "19:00",
      localEnd: "03:00",
      startDayMarker: "previous day",
      endDayMarker: null,
      rangeDayMarker: null,
    },
  },
  {
    name: "Tokyo to Los Angeles marks a whole window on the previous day",
    companyTimeZone: "Asia/Tokyo",
    localTimeZone: "America/Los_Angeles",
    start: "09:00",
    end: "16:00",
    expected: {
      localStart: "16:00",
      localEnd: "23:00",
      startDayMarker: null,
      endDayMarker: null,
      rangeDayMarker: "previous day",
    },
  },
  {
    name: "an overnight San Francisco window in Bangkok stays on the next day",
    companyTimeZone: "America/Los_Angeles",
    localTimeZone: "Asia/Bangkok",
    start: "22:00",
    end: "06:00",
    expected: {
      localStart: "13:00",
      localEnd: "21:00",
      startDayMarker: null,
      endDayMarker: null,
      rangeDayMarker: "next day",
    },
  },
] as const;

for (const example of examples) {
  test(example.name, () => {
    const conversion = convertWorkingHours({
      companyDate: winterDate,
      start: example.start,
      end: example.end,
      companyTimeZone: example.companyTimeZone,
      localTimeZone: example.localTimeZone,
    });

    assert.ok(conversion);
    assert.deepEqual(
      {
        localStart: conversion.localStart,
        localEnd: conversion.localEnd,
        startDayMarker: conversion.startDayMarker,
        endDayMarker: conversion.endDayMarker,
        rangeDayMarker: conversion.rangeDayMarker,
      },
      example.expected,
    );
  });
}

test("New York to Berlin uses the US/EU daylight-saving offset on March 15", () => {
  const conversion = convertWorkingHours({
    companyDate: { year: 2026, month: 3, day: 15 },
    start: "09:00",
    end: "17:00",
    companyTimeZone: "America/New_York",
    localTimeZone: "Europe/Berlin",
  });

  assert.ok(conversion);
  assert.deepEqual(
    {
      localStart: conversion.localStart,
      localEnd: conversion.localEnd,
      startDayMarker: conversion.startDayMarker,
      endDayMarker: conversion.endDayMarker,
      rangeDayMarker: conversion.rangeDayMarker,
    },
    {
      localStart: "14:00",
      localEnd: "22:00",
      startDayMarker: null,
      endDayMarker: null,
      rangeDayMarker: null,
    },
  );
});

test("keeps the result fixed as the preview crosses both cities' midnights", () => {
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
    rangeDayMarker: null,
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
