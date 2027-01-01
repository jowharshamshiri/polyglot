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
  const era = { BC: 0, AD: 1, "B.R.O.C.": 0, Minguo: 1, Meiji: 232, "Taishō": 233, "Shōwa": 234, Heisei: 235, Reiwa: 236 }[part.era] ?? 0;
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
    format[zone] ??= new Intl.DateTimeFormat(tag.includes("-u-") ? `${tag}-ca-${calendar}` : `${tag}-u-ca-${calendar}`, { timeZone: zone, ...(hours && { hourCycle: hours }), ...options });
    const text = format[zone].formatToParts(moment).map(p => `${p.type}=${spaced(p.value)}`).join("\x1f");
    out.push(["date", tag, `${calendar} ${hours || "-"} ${name}`, inputs.get(key), text].join("\t"));
  }
};
const LETTER = { weekday: "E", era: "G", year: "y", month: "M", day: "d", dayPeriod: "B", hour: "h", minute: "m", second: "s", fractionalSecondDigits: "S", timeZoneName: "z" };
const fields = (tag, calendar, hours, options, moments) =>
  line(tag, calendar, hours, Object.entries(options).map(([k, v]) => `${LETTER[k]}=${v}`).join(","), options, moments);
const ranges = (tag, calendar, name, options, pairs) => {
  const format = new Intl.DateTimeFormat(`${tag}-u-ca-${calendar}`, { timeZone: "UTC", ...options });
  for (const [start, end] of pairs) {
    const text = format.formatRangeToParts(start, end).map(p => (p.source === "shared" ? p.type : `${p.type}@${p.source}`) + "=" + spaced(p.value)).join("\x1f");
    out.push(["dates", tag, `${calendar} - ${name}`, `${input(calendar, start, "UTC")} ${input(calendar, end, "UTC")}`, text].join("\t"));
  }
};
const named = options => Object.entries(options).map(([k, v]) => LETTER[k] ? `${LETTER[k]}=${v}` : `${k.replace("Style", "")}=${v}`);
const FROM = at(2027, 0, 5, 9);
const DAYS = [[FROM, at(2027, 0, 5, 9)], [FROM, at(2027, 0, 9, 9)], [FROM, at(2027, 1, 9, 9)], [FROM, at(2028, 2, 21, 9)]];
const TIMES = [[FROM, at(2027, 0, 5, 9, 30)], [FROM, at(2027, 0, 5, 11)], [FROM, at(2027, 0, 5, 15, 45)], [FROM, at(2027, 0, 5, 9, 0, 5)], [FROM, at(2027, 0, 9, 11)], [FROM, at(2028, 2, 21, 11)]];
const FRACTIONS = [[FROM + 234, FROM + 256], [FROM + 234, FROM + 567], [FROM, FROM + 5234], [FROM, FROM + 1800567], [FROM, FROM + 25200001], [FROM, at(2027, 0, 9, 11)]];
// Midnight, and after it, have no name of their own, unlike noon.
const PERIODS = MOMENTS.concat([[at(2027, 0, 5, 0), "UTC"], [at(2027, 0, 5, 0, 30), "UTC"], [at(2027, 0, 5, 12, 30), "UTC"], [at(2027, 0, 5, 3), "UTC"]]);
const STYLES = ["full", "long", "medium", "short"];
// The first and the last day of an era, and the first year of each.
const ERAS = [at(2019, 4, 1, 12), at(2019, 3, 30, 12), at(1989, 0, 8, 12), at(1989, 0, 7, 12), at(1926, 11, 25, 12), at(1912, 6, 30, 12), at(1868, 9, 23, 12)].map(moment => [moment, "UTC"]);
const two = MOMENTS.slice(0, 2);
// Each hour of a day, so that every border between its parts is among them.
const HOURS_OF_DAY = Array.from({ length: 24 }, (_, hour) => [at(2027, 0, 5, hour), "UTC"]);
// Each value of each option that chooses a field: none is without a case of its own.
const VALUES = {
  weekday: ["narrow", "short", "long"], era: ["narrow", "short", "long"], year: ["2-digit", "numeric"], month: ["2-digit", "numeric", "narrow", "short", "long"],
  day: ["2-digit", "numeric"], dayPeriod: ["narrow", "short", "long"], hour: ["2-digit", "numeric"], minute: ["2-digit", "numeric"], second: ["2-digit", "numeric"],
  fractionalSecondDigits: [1, 2, 3], timeZoneName: ["short", "long", "shortOffset", "longOffset", "shortGeneric", "longGeneric"],
};
const WHOLE = { year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" };

for (const tag of tags) {
  for (const calendar of ["gregory", "persian", "buddhist", "roc", "japanese", "islamic-civil"]) {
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
    for (const options of [{ dateStyle: "full" }, { dateStyle: "long" }, { dateStyle: "medium" }, { dateStyle: "short" }]) ranges(tag, calendar, named(options).join(" "), options, DAYS);
    if (isFirst || calendar === "roc") {
      // From one era to another.
      const pairs = [isFirst ? [at(-43, 2, 15, 9), at(1914, 7, 19, 9)] : [at(1910, 1, 1), at(1915, 2, 3)]];
      for (const dateStyle of STYLES) ranges(tag, calendar, `date=${dateStyle}`, { dateStyle }, pairs);
      for (const options of [{ year: "numeric", month: "numeric", day: "numeric" }, { year: "numeric" }, { year: "numeric", month: "long" }, { month: "long", day: "numeric" }, { month: "short" }, { day: "numeric" }, { weekday: "long" },
        { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "numeric" }, { hour: "numeric" }]) ranges(tag, calendar, named(options).join(","), options, pairs);
    }
    if (calendar === "japanese") {
      for (const dateStyle of STYLES) {
        line(tag, calendar, "", `date=${dateStyle}`, { dateStyle }, ERAS);
        ranges(tag, calendar, `date=${dateStyle}`, { dateStyle }, [[at(2019, 3, 20), at(2019, 4, 20)], [at(2019, 4, 2), at(2019, 4, 20)]]);
      }
      for (const era of ["narrow", "short", "long"]) fields(tag, calendar, "", { era, year: "numeric", month: "long", day: "numeric" }, ERAS);
    }
    if (!isFirst) continue;
    for (const options of [{ year: "numeric", month: "numeric", day: "numeric" }, { month: "short", day: "numeric" }, { month: "long", day: "numeric" }, { weekday: "short", month: "short", day: "numeric" }, { year: "numeric", month: "long" },
      { year: "numeric", month: "short" }, { month: "long" }, { month: "numeric" }, { year: "numeric" }, { day: "numeric" }, { weekday: "long" }]) ranges(tag, calendar, named(options).join(","), options, DAYS);
    for (const options of [{ hour: "numeric" }, { hour: "numeric", minute: "2-digit" }, { hour: "numeric", minute: "numeric", second: "numeric" }, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" },
      { year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }]) ranges(tag, calendar, named(options).join(","), options, TIMES);
    for (const options of [{ minute: "numeric", second: "numeric", fractionalSecondDigits: 1 }, { second: "numeric", fractionalSecondDigits: 3 }, { hour: "numeric", minute: "numeric", second: "numeric", fractionalSecondDigits: 2 },
      { year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", fractionalSecondDigits: 3 }, { minute: "numeric", second: "numeric" },
      { year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }]) ranges(tag, calendar, named(options).join(","), options, FRACTIONS);
    for (const options of [{ dateStyle: "medium", timeStyle: "short" }, { dateStyle: "full", timeStyle: "short" }, { timeStyle: "short" }, { timeStyle: "medium" }]) ranges(tag, calendar, named(options).join(" "), options, TIMES);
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
    // In two numbering systems beside the locale's own, of which one has signs in the root and the other has none anywhere.
    for (const system of ["latn", "arabext", "beng"]) {
      for (const options of [{ second: "numeric", fractionalSecondDigits: 2 }, { hour: "numeric", minute: "numeric", second: "numeric", fractionalSecondDigits: 3 },
        { year: "numeric", month: "long", day: "numeric" }, { hour: "numeric", timeZoneName: "longOffset" }]) fields(`${tag}-u-nu-${system}`, calendar, "", options, two);
    }
    for (const [option, values] of Object.entries(VALUES)) {
      for (const value of values) {
        // ECMA-402 gives a date of numbers to an era or a zone that is asked for alone.
        const beside = option === "era" || option === "timeZoneName" ? { year: "numeric", month: "numeric", day: "numeric" } : {};
        fields(tag, calendar, "", { [option]: value, ...beside }, two);
        fields(tag, calendar, "", { ...WHOLE, [option]: value }, two);
      }
    }
    fields(tag, calendar, "", { dayPeriod: "long" }, HOURS_OF_DAY);
    fields(tag, calendar, "h12", { hour: "numeric", minute: "numeric", dayPeriod: "short" }, HOURS_OF_DAY);
    for (const dayPeriod of ["short", "long", "narrow"]) {
      for (const options of [{ hour: "numeric", dayPeriod }, { hour: "numeric", minute: "2-digit", dayPeriod }]) fields(tag, calendar, "h12", options, PERIODS);
      for (const options of [{ dayPeriod }, { day: "numeric", dayPeriod }, { year: "numeric", month: "long", day: "numeric", dayPeriod }]) fields(tag, calendar, "", options, PERIODS);
    }
    for (const timeZoneName of ["short", "long", "shortOffset", "longOffset", "shortGeneric", "longGeneric"]) {
      fields(tag, calendar, "", { timeZoneName, year: "numeric", month: "numeric", day: "numeric" }, MOMENTS.concat(MORE_ZONES.map(zone => [at(2026, 6, 31, 12), zone])));
    }
  }
}
process.stdout.write(out.join("\n") + "\n");
