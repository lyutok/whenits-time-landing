import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import appIcon from "../assets/app-icon.png";
import {
  convertWorkingHours,
  formatClock,
  formatDifference,
  getOffsetMinutes,
  getZonedDateTime,
  isWithinWorkingHours,
} from "../lib/time-zone-converter";

const APP_STORE_URL = "https://apps.apple.com/us/app/whenitstime/id6793032524";

type City = {
  name: string;
  zone: string;
};

const CITIES: City[] = [
  { name: "Amsterdam", zone: "Europe/Amsterdam" },
  { name: "Auckland", zone: "Pacific/Auckland" },
  { name: "Bangkok", zone: "Asia/Bangkok" },
  { name: "Berlin", zone: "Europe/Berlin" },
  { name: "Buenos Aires", zone: "America/Argentina/Buenos_Aires" },
  { name: "Cairo", zone: "Africa/Cairo" },
  { name: "Chicago", zone: "America/Chicago" },
  { name: "Delhi", zone: "Asia/Kolkata" },
  { name: "Denver", zone: "America/Denver" },
  { name: "Dubai", zone: "Asia/Dubai" },
  { name: "Helsinki", zone: "Europe/Helsinki" },
  { name: "Hong Kong", zone: "Asia/Hong_Kong" },
  { name: "Istanbul", zone: "Europe/Istanbul" },
  { name: "Jakarta", zone: "Asia/Jakarta" },
  { name: "Johannesburg", zone: "Africa/Johannesburg" },
  { name: "Kathmandu", zone: "Asia/Kathmandu" },
  { name: "Kuala Lumpur", zone: "Asia/Kuala_Lumpur" },
  { name: "Kyiv", zone: "Europe/Kyiv" },
  { name: "Lagos", zone: "Africa/Lagos" },
  { name: "Las Palmas de Gran Canaria", zone: "Atlantic/Canary" },
  { name: "Lisbon", zone: "Europe/Lisbon" },
  { name: "London", zone: "Europe/London" },
  { name: "Los Angeles", zone: "America/Los_Angeles" },
  { name: "Madrid", zone: "Europe/Madrid" },
  { name: "Manila", zone: "Asia/Manila" },
  { name: "Mexico City", zone: "America/Mexico_City" },
  { name: "Mumbai", zone: "Asia/Kolkata" },
  { name: "Nairobi", zone: "Africa/Nairobi" },
  { name: "New York", zone: "America/New_York" },
  { name: "Paris", zone: "Europe/Paris" },
  { name: "Praia", zone: "Atlantic/Cape_Verde" },
  { name: "Riyadh", zone: "Asia/Riyadh" },
  { name: "Rome", zone: "Europe/Rome" },
  { name: "San Francisco", zone: "America/Los_Angeles" },
  { name: "Santa Cruz de Tenerife", zone: "Atlantic/Canary" },
  { name: "São Paulo", zone: "America/Sao_Paulo" },
  { name: "Seoul", zone: "Asia/Seoul" },
  { name: "Shanghai", zone: "Asia/Shanghai" },
  { name: "Singapore", zone: "Asia/Singapore" },
  { name: "Sofia", zone: "Europe/Sofia" },
  { name: "Stockholm", zone: "Europe/Stockholm" },
  { name: "Sydney", zone: "Australia/Sydney" },
  { name: "Tel Aviv", zone: "Asia/Tel_Aviv" },
  { name: "Tbilisi", zone: "Asia/Tbilisi" },
  { name: "Tokyo", zone: "Asia/Tokyo" },
  { name: "Toronto", zone: "America/Toronto" },
  { name: "Vancouver", zone: "America/Vancouver" },
  { name: "Warsaw", zone: "Europe/Warsaw" },
];

export const Route = createFileRoute("/app")({
  head: () => ({
    links: [{ rel: "canonical", href: "https://whenitstimeapp.com/app" }],
    meta: [
      {
        title: "Working Hours Converter: See a Company's Hours in Your Time Zone",
      },
      {
        name: "description",
        content:
          "Convert a company's working hours into your local time. Choose your city and company city to see their start and end times where you live. Free online tool.",
      },
      { name: "robots", content: "index, follow" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://whenitstimeapp.com/app" },
      {
        property: "og:title",
        content: "Working Hours Converter: See a Company's Hours in Your Time Zone",
      },
      {
        property: "og:description",
        content:
          "Convert a company's working hours into your local time, with time zones and daylight saving handled for the date you choose.",
      },
      { property: "og:image", content: "https://whenitstimeapp.com/og-image.png" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "twitter:title",
        content: "Working Hours Converter: See a Company's Hours in Your Time Zone",
      },
      {
        name: "twitter:description",
        content:
          "Convert a company's working hours into your local time, with daylight saving handled for the date you choose.",
      },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "WhenItsTime Working Hours Converter",
          applicationCategory: "UtilitiesApplication",
          operatingSystem: "Any",
          description:
            "Convert a company's working hours into your local time using IANA time zones and daylight-saving rules.",
          url: "https://whenitstimeapp.com/app",
          offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
          },
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: [
            {
              "@type": "Question",
              name: "How do I convert a company's working hours to my local time?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "Choose your city, the company's city, and their start and end times. The converter shows those hours in your local time.",
              },
            },
            {
              "@type": "Question",
              name: "Does the converter account for daylight saving time?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "Yes. It uses each city's time zone rules for the displayed date, including daylight-saving changes.",
              },
            },
          ],
        }),
      },
    ],
  }),
  component: WorkingHoursConverter,
});

function WorkingHoursConverter() {
  const [cityA, setCityA] = useState(CITIES.find((city) => city.name === "Berlin")!);
  const [cityB, setCityB] = useState(CITIES.find((city) => city.name === "New York")!);
  const [workStart, setWorkStart] = useState("09:00");
  const [workEnd, setWorkEnd] = useState("17:00");
  const [now, setNow] = useState<Date | null>(null);
  const [previewOffset, setPreviewOffset] = useState<number | null>(null);
  const [previewBase, setPreviewBase] = useState<Date | null>(null);

  useEffect(() => {
    const updateTime = () => setNow(new Date());
    updateTime();
    const timer = window.setInterval(updateTime, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const companyDateInZone = now ? getZonedDateTime(now, cityB.zone) : null;
  const companyYear = companyDateInZone?.year ?? null;
  const companyMonth = companyDateInZone?.month ?? null;
  const companyDay = companyDateInZone?.day ?? null;
  const displayedAt =
    previewOffset === null
      ? now
      : previewBase
        ? new Date(previewBase.getTime() + previewOffset * 60_000)
        : now;
  const difference = displayedAt
    ? getOffsetMinutes(displayedAt, cityB.zone) - getOffsetMinutes(displayedAt, cityA.zone)
    : null;
  const conversion = useMemo(
    () =>
      companyYear === null || companyMonth === null || companyDay === null
        ? null
        : convertWorkingHours({
            companyDate: { year: companyYear, month: companyMonth, day: companyDay },
            start: workStart,
            end: workEnd,
            companyTimeZone: cityB.zone,
            localTimeZone: cityA.zone,
          }),
    [companyDay, companyMonth, companyYear, cityA.zone, cityB.zone, workEnd, workStart],
  );
  const withinWorkingHours = displayedAt
    ? isWithinWorkingHours(displayedAt, workStart, workEnd, cityB.zone)
    : null;
  const validationMessage =
    !workStart || !workEnd
      ? "Set both working hours to see the conversion."
      : workStart === workEnd
        ? "Start and end times must be different."
        : null;

  function changePreviewOffset(value: number) {
    if (value === 0) {
      setPreviewOffset(null);
      setPreviewBase(null);
      return;
    }

    const anchor = previewBase ?? now ?? new Date();
    if (!now) setNow(anchor);
    setPreviewBase(anchor);
    setPreviewOffset(value);
  }

  function returnToNow() {
    const currentTime = new Date();
    setNow(currentTime);
    setPreviewOffset(null);
    setPreviewBase(null);
  }

  const dateLabel = now
    ? new Intl.DateTimeFormat("en", {
        weekday: "long",
        month: "long",
        day: "numeric",
      }).format(now)
    : "";
  const previewLabel =
    previewOffset === null ? "Live time" : `Preview · ${formatDifference(previewOffset)}`;
  const sliderProgress = (((previewOffset ?? 0) + 720) / 1440) * 100;

  return (
    <main className="ios-app-shell">
      <section className="ios-workspace">
        <header className="ios-topbar">
          <div>
            <Link to="/" className="ios-brand" aria-label="Back to WhenItsTime landing page">
              <img src={appIcon} alt="" />
              <span>WhenItsTime</span>
            </Link>
            <p className="ios-topbar-date">{dateLabel}</p>
            <h1>
              Convert working hours <span>between time zones</span>
            </h1>
            <h2>Working for a team in another city? See their working hours in your local time.</h2>
          </div>
          <Link className="ios-back-link" to="/">
            <ArrowLeft size={16} />
            Back to website
          </Link>
        </header>

        <div className="ios-view ios-converter-view">
          <section
            className="ios-compare-controls ios-converter-controls"
            aria-label="Converter settings"
          >
            <label>
              Your city
              <span className="ios-select-wrap">
                <select
                  value={cityA.name}
                  onChange={(event) =>
                    setCityA(CITIES.find((city) => city.name === event.target.value) ?? CITIES[0]!)
                  }
                >
                  {CITIES.map((city) => (
                    <option key={city.name} value={city.name}>
                      {city.name}
                    </option>
                  ))}
                </select>
                <ChevronDown aria-hidden="true" />
              </span>
            </label>
            <label>
              Company city
              <span className="ios-select-wrap">
                <select
                  value={cityB.name}
                  onChange={(event) =>
                    setCityB(
                      CITIES.find((city) => city.name === event.target.value) ??
                        CITIES.find((city) => city.name === "New York")!,
                    )
                  }
                >
                  {CITIES.map((city) => (
                    <option key={city.name} value={city.name}>
                      {city.name}
                    </option>
                  ))}
                </select>
                <ChevronDown aria-hidden="true" />
              </span>
            </label>
            <fieldset className="ios-working-hours">
              <legend>Their working hours (in their time)</legend>
              <label>
                Start
                <input
                  type="time"
                  step="60"
                  required
                  value={workStart}
                  onChange={(event) => setWorkStart(event.target.value)}
                />
              </label>
              <label>
                End
                <input
                  type="time"
                  step="60"
                  required
                  value={workEnd}
                  onChange={(event) => setWorkEnd(event.target.value)}
                />
              </label>
            </fieldset>
          </section>

          <section className="ios-time-panel ios-compare-times" aria-label="Local times">
            <div className="ios-city-time">
              <span>{cityA.name}</span>
              <strong>{displayedAt ? formatClock(displayedAt, cityA.zone) : "--:--"}</strong>
              <small>Local time</small>
            </div>
            <div className="ios-time-difference">
              {difference === null ? "—" : formatDifference(difference)}
            </div>
            <div className="ios-city-time">
              <span>{cityB.name}</span>
              <strong>{displayedAt ? formatClock(displayedAt, cityB.zone) : "--:--"}</strong>
              <small>Local time</small>
            </div>
            <p className="ios-status-chip" aria-live="polite">
              {withinWorkingHours !== null
                ? `${cityB.name} is ${withinWorkingHours ? "within" : "outside"} working hours`
                : "Set valid working hours to see their current status."}
            </p>
          </section>

          <section className="ios-slider-panel" aria-label="Time preview">
            <div className="ios-slider-heading">
              <label htmlFor="time-preview">Preview time</label>
              <span aria-live="polite">{previewLabel}</span>
              <button type="button" className="ios-now-button" onClick={returnToNow}>
                Now
              </button>
            </div>
            <input
              id="time-preview"
              className="ios-time-slider"
              type="range"
              min="-720"
              max="720"
              step="15"
              value={previewOffset ?? 0}
              aria-valuetext={previewOffset === null ? "Live time" : previewLabel}
              style={{
                backgroundImage: `linear-gradient(90deg, var(--place-b-color) ${sliderProgress}%, var(--outside-hours-color) ${sliderProgress}%)`,
              }}
              onChange={(event) => changePreviewOffset(Number(event.target.value))}
            />
            <div className="ios-slider-scale" aria-hidden="true">
              <span>12 hours earlier</span>
              <span>12 hours later</span>
            </div>
          </section>

          <section className="ios-conversion-result" aria-live="polite">
            {validationMessage ? (
              <p className="ios-conversion-error" role="status">
                {validationMessage}
              </p>
            ) : conversion ? (
              <>
                <p className="ios-conversion-label">In {cityA.name} time</p>
                <p className="ios-conversion-value">
                  <span>
                    {conversion.startDayMarker && (
                      <small className="ios-day-marker ios-day-marker-before">
                        {conversion.startDayMarker}
                      </small>
                    )}
                    {conversion.localStart}
                  </span>
                  <span aria-hidden="true"> – </span>
                  <span>
                    {conversion.localEnd}
                    {conversion.endDayMarker && (
                      <small className="ios-day-marker">{conversion.endDayMarker}</small>
                    )}
                    {conversion.rangeDayMarker && (
                      <small className="ios-day-marker">{conversion.rangeDayMarker}</small>
                    )}
                  </span>
                </p>
                <p className="ios-conversion-source">
                  <strong>
                    {cityB.name} team works {conversion.companyStart} – {conversion.companyEnd}
                  </strong>{" "}
                  <span>(their time)</span>
                </p>
              </>
            ) : null}
          </section>
        </div>

        <details className="ios-seo-guide">
          <summary>How to convert a company's working hours</summary>
          <div className="ios-seo-guide-content">
            <p>
              Pick your city, the company's city, and the hours they work. For example, if a company
              in New York works 09:00–17:00, that's 15:00–23:00 in Berlin in winter time (standard
              time, as in November).
            </p>
            <p>
              <strong>Does the converter account for daylight saving time?</strong> Yes. It uses
              each city's time zone rules for the date shown. Daylight saving starts and ends on
              different dates in different countries, so the difference between two cities can
              change during the year. Check the exact date you need.
            </p>
            <p>
              Found a bug, have a question, or have a suggestion? We'd love to hear from you.{" "}
              <a href="mailto:helloapps.studio@outlook.com">Email us</a>.
            </p>
          </div>
        </details>

        <section className="ios-download-cta" aria-labelledby="ios-download-title">
          <div>
            <h2 id="ios-download-title">Explore the full app</h2>
            <p>
              Want to know when you can actually talk to them? The app also accounts for your own
              waking hours.
            </p>
          </div>
          <a className="ios-download-button" href={APP_STORE_URL} target="_blank" rel="noreferrer">
            <span className="ios-download-mark" aria-hidden="true">
              ●
            </span>
            <span>
              <small>Download on the</small>
              App Store
            </span>
          </a>
        </section>
      </section>
    </main>
  );
}
