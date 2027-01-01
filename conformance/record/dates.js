// Copyright 2026 The polyglot contributors
// SPDX-License-Identifier: Apache-2.0

// Writes what Node.js gives for a grid of dates and times, as record.js does:
//
//     node conformance/record/dates.js TAGS > FILE
//
// The input of a case is the date's fields in their calendar, as polyglot takes them.

"use strict";
const tags = require("fs").readFileSync(process.argv[2], "utf8").trim().split("\n");
const out = [];
// CLDR has a narrow space before `PM`. Node.js writes it, and Chromium a plain one, as polyglot does.
const spaced = text => text.replace(/\u202f/g, " ");
const at = (...fields) => Date.UTC(...fields);
// Each with a zone, in which it is summer or winter.
const MOMENTS = [
  [at(2027, 0, 5, 21, 4, 9, 123), "Europe/Berlin"], [at(2026, 6, 31, 12, 0, 0, 0), "UTC"], [at(1999, 11, 31, 0, 0, 0, 7), "America/New_York"],
  [at(2024, 1, 29, 8, 30, 0, 50), "Asia/Tehran"],
];
const MORE_ZONES = ["Asia/Kolkata", "America/Los_Angeles", "Europe/London", "Asia/Tokyo", "Australia/Lord_Howe", "America/Sao_Paulo", "Europe/Moscow", "Africa/Lagos"];
const number = new Map();
const fieldsOf = (calendar, zone) => {
  const key = `${calendar} ${zone}`;
  if (!number.has(key)) {
    number.set(key, [
      new Intl.DateTimeFormat(`en-u-ca-${calendar}-nu-latn-hc-h23`, { timeZone: zone, era: "short", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }),
      new Intl.DateTimeFormat("en", { timeZone: zone, weekday: "short" }),
      new Intl.DateTimeFormat("en", { timeZone: zone, timeZoneName: "longOffset" }),
      new Intl.DateTimeFormat("en", { timeZone: zone, timeZoneName: "long" }),
    ]);
  }
  return number.get(key);
};
const input = (calendar, moment, zone) => {
  const [fields, weekday, offset, name] = fieldsOf(calendar, zone);
  const part = Object.fromEntries(fields.formatToParts(moment).map(p => [p.type, p.value]));
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekday.format(moment));
  const shift = offset.format(moment).match(/GMT(?:([+-])(\d\d):(\d\d))?/);
  const seconds = shift[1] ? (shift[1] === "-" ? -1 : 1) * (shift[2] * 3600 + shift[3] * 60) : 0;
  const era = { BC: 0, AD: 1, "B.R.O.C.": 0, Minguo: 1 }[part.era] ?? 0;
  const isSummerAt = time => /Summer|Daylight/.test(name.format(time)) ? 1 : 0;
  const isSummer = isSummerAt(moment);
  const half = 184 * 86400000;
  const hasSummer = [-half, -half / 2, 0, half / 2, half].some(shift => isSummerAt(moment + shift)) ? 1 : 0;
  return [era, part.year, part.month, part.day, day, part.hour, part.minute, part.second, new Date(moment).getUTCMilliseconds(), zone, seconds, isSummer, hasSummer,
    Math.floor(moment / 60000)].join(" ");
};
const inputs = new Map();
const line = (tag, calendar, hours, name, options, moments) => {
  const format = {};
  for (const [moment, zone] of moments) {
    const key = `${calendar} ${moment} ${zone}`;
    if (!inputs.has(key)) inputs.set(key, input(calendar, moment, zone));
    format[zone] ??= new Intl.DateTimeFormat(`${tag}-u-ca-${calendar}`, { timeZone: zone, ...(hours && { hourCycle: hours }), ...options });
    const text = format[zone].formatToParts(moment).map(p => `${p.type}=${spaced(p.value)}`).join("\x1f");
    out.push(["date", tag, `${calendar} ${hours || "-"} ${name}`, inputs.get(key), text].join("\t"));
  }
};
const LETTER = { weekday: "E", era: "G", year: "y", month: "M", day: "d", dayPeriod: "B", hour: "h", minute: "m", second: "s", fractionalSecondDigits: "S", timeZoneName: "z" };
const fields = (tag, calendar, hours, options, moments) =>
  line(tag, calendar, hours, Object.entries(options).map(([k, v]) => `${LETTER[k]}=${v}`).join(","), options, moments);
const STYLES = ["full", "long", "medium", "short"];
const two = MOMENTS.slice(0, 2);

for (const tag of tags) {
  for (const calendar of ["gregory", "persian", "buddhist", "roc"]) {
    const isFirst = calendar === "gregory";
    for (const dateStyle of STYLES) {
      line(tag, calendar, "", `date=${dateStyle}`, { dateStyle }, MOMENTS);
      line(tag, calendar, "", `date=${dateStyle} time=short`, { dateStyle, timeStyle: "short" }, two);
    }
    for (const options of [
      { year: "numeric", month: "numeric", day: "numeric" }, { year: "numeric", month: "2-digit", day: "2-digit" }, { year: "2-digit", month: "numeric", day: "numeric" },
      { year: "numeric", month: "short", day: "numeric" }, { year: "numeric", month: "long", day: "numeric" }, { weekday: "long", year: "numeric", month: "long", day: "numeric" },
      { weekday: "short", month: "short", day: "numeric" }, { month: "long", year: "numeric" }, { month: "short", day: "numeric" }, { month: "long", day: "numeric" }, { month: "numeric", day: "numeric" },
      { year: "numeric" }, { month: "long" }, { month: "short" }, { month: "narrow" }, { month: "numeric" }, { day: "numeric" }, { year: "numeric", era: "short" },
      { year: "numeric", month: "long", day: "numeric", era: "long" },
    ]) fields(tag, calendar, "", options, two);
    if (!isFirst) continue;
    for (const timeStyle of STYLES) {
      for (const hours of ["", "h12", "h23"]) line(tag, calendar, hours, `time=${timeStyle}`, { timeStyle }, MOMENTS);
      line(tag, calendar, "", `date=full time=${timeStyle}`, { dateStyle: "full", timeStyle }, two);
    }
    for (const options of [
      { weekday: "long" }, { weekday: "short" }, { weekday: "narrow" }, { weekday: "long", day: "numeric" }, { weekday: "short", month: "long" },
      { hour: "numeric" }, { hour: "2-digit" }, { hour: "numeric", minute: "2-digit" }, { hour: "2-digit", minute: "2-digit", second: "2-digit" }, { minute: "2-digit", second: "2-digit" }, { minute: "numeric" }, { second: "numeric" },
      { hour: "numeric", minute: "numeric", second: "numeric", fractionalSecondDigits: 3 }, { second: "numeric", fractionalSecondDigits: 2 }, { hour: "numeric", weekday: "short" },
      { year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" },
      { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }, { year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" },
      { hour: "numeric", minute: "2-digit", timeZoneName: "short" },
    ]) for (const hours of options.hour ? ["", "h12", "h23", "h11", "h24"] : [""]) fields(tag, calendar, hours, options, two);
    for (const dayPeriod of ["short", "long", "narrow"]) fields(tag, calendar, "h12", { hour: "numeric", dayPeriod }, MOMENTS);
    for (const timeZoneName of ["short", "long", "shortOffset", "longOffset", "shortGeneric", "longGeneric"]) {
      fields(tag, calendar, "", { timeZoneName, year: "numeric", month: "numeric", day: "numeric" }, MOMENTS.concat(MORE_ZONES.map(zone => [at(2026, 6, 31, 12), zone])));
    }
  }
}
process.stdout.write(out.join("\n") + "\n");
