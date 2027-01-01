// Copyright 2027 The polyglot contributors
// SPDX-License-Identifier: Apache-2.0

// Writes what Node.js calls languages, regions, scripts, calendars, currencies and the fields of a date, as record.js writes other cases:
//
//     node conformance/record/names.js CLDR TAGS > FILE
//
// CLDR is the folder that fetch.sh made, whose English names say which codes there are.

"use strict";
const fs = require("fs");
const read = (package_, file) => JSON.parse(fs.readFileSync(`${process.argv[2]}/${package_}/${file}.json`, "utf8"));
const names = (file, key) => Object.keys(read("cldr-localenames-full/main/en", file).main.en.localeDisplayNames[key]).filter(code => !code.includes("-alt-"));
const scripts = names("scripts", "scripts");
const regions = names("territories", "territories");
const languages = new Set(names("languages", "languages").filter(code => !code.startsWith("_") && !["root", "und"].includes(code)));
const currencies = Object.keys(read("cldr-numbers-full/main/en", "currencies").main.en.numbers.currencies);
const fields = ["era", "year", "quarter", "month", "weekOfYear", "weekday", "day", "dayPeriod", "hour", "minute", "second", "timeZoneName"];
const calendars = Object.keys(read("cldr-bcp47/bcp47", "calendar").keyword.u.ca).filter(code => !code.startsWith("_"));
// A script, a region, both and variants beside a language; and what has no name.
const own = new Set(languages);
for (const tag of read("cldr-core", "availableLocales").availableLocales.full) languages.add(tag);
for (const code of scripts) languages.add(`en-${code}`);
for (const code of regions) languages.add(`de-${code}`).add(`zh-Hant-${code}`);
for (const code of names("variants", "variants")) languages.add(`en-${code.toLowerCase()}`).add(`fr-Latn-CA-${code.toLowerCase()}`);
for (const code of ["xx", "xx-US", "en-QQ", "en-Qqqq", "en-Qqqq-US", "en-foobar", "und", "und-US"]) languages.add(code);

// Each code as JavaScript gives it to ICU, in its canonical form, and once. The variant posix becomes an extension there, which no name is for.
const canonical = codes => [...new Set([...codes].flatMap(code => { try { return Intl.getCanonicalLocales(code.replace(/_/g, "-")); } catch { return []; } }))].filter(code => !code.includes("-u-"));
const out = [];
const write = (tag, type, style, codes, display) => {
  const found = new Intl.DisplayNames(tag, { type, style, fallback: "none", languageDisplay: display });
  for (const code of codes) out.push(["name", tag, `${type} ${style} ${display}`, code, found.of(code) ?? ""].join("\t"));
};
const [all, few] = [canonical(languages), canonical(own)];
const tags = fs.readFileSync(process.argv[3], "utf8").trim().split("\n");
for (const tag of tags) {
  for (const style of ["long", "short"]) {
    // A region's own file has other names, and no other way to put them together.
    if (tag.includes("-") && tag !== "zh-Hant") write(tag, "language", style, few, "dialect");
    else for (const display of ["dialect", "standard"]) write(tag, "language", style, all, display);
    write(tag, "region", style, [...regions, "QQ"], "dialect");
    write(tag, "script", style, [...scripts, "Qqqq"], "dialect");
    write(tag, "calendar", style, [...calendars, "foo"], "dialect");
  }
  // ICU has one name for a currency, whatever its style.
  write(tag, "currency", "long", [...currencies, "QQQ"], "dialect");
  for (const style of ["long", "short", "narrow"]) write(tag, "dateTimeField", style, fields, "dialect");
  process.stdout.write(out.join("\n") + "\n");
  out.length = 0;
}
