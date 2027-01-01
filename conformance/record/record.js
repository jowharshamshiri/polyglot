// Copyright 2026 The polyglot contributors
// SPDX-License-Identifier: Apache-2.0

// Writes what Node.js gives for a grid of numbers, plurals, lists and relative times, one case to a line:
//
//     node conformance/record/record.js TAGS > FILE
//
// TAGS is a file with a tag to a line. A line has fields between tabs: what it is, the tag, its options, its input and the
// parts of the answer, each as KIND=TEXT, or KIND@SOURCE=TEXT in a range, between U+001F.

"use strict";
const tags = require("fs").readFileSync(process.argv[2], "utf8").trim().split("\n");
// The comparison is with the same data, so another version of Node.js may not do.
if (process.versions.cldr !== "48.0" || !process.versions.icu.startsWith("78.")) {
  console.error(`error: this Node.js has ICU ${process.versions.icu} and CLDR ${process.versions.cldr}, and not ICU 78 with CLDR 48`);
  process.exit(1);
}
const out = [];
const joined = parts => parts.map(p => (p.source && p.source !== "shared" ? `${p.type}@${p.source}` : p.type) + "=" + p.value).join("\x1f");
const line = (...fields) => out.push(fields.join("\t"));

const WIDTH = { long: "long", short: "short", narrow: "narrow" };
const UNITS = Intl.supportedValuesOf("unit");
const VALUES = ["0", "-0", "1", "2", "5", "11", "21", "1234", "-1234.5", "12345", "1234567.891", "0.256", "-0.0004", "NaN", "-Infinity"];
const LARGE = ["999", "1000", "1999", "-15500", "999999", "1000000", "2345678", "12345678", "123456789", "5000000000", "7e12", "1.2e16"];
const COUNTS = ["0", "1", "1.5", "2", "3", "5", "11", "100"];
const CODES = ["USD", "EUR", "JPY", "GBP", "INR", "IRR", "SEK", "CHF", "PLN", "KWD", "XYZ"];

const number = (tag, name, options, values) => {
  const format = new Intl.NumberFormat(tag, options);
  for (const value of values) line("number", tag, name, value, joined(format.formatToParts(value)));
};
const range = (tag, name, options, pairs) => {
  const format = new Intl.NumberFormat(tag, options);
  for (const [a, b] of pairs) line("range", tag, name, `${a} ${b}`, joined(format.formatRangeToParts(a, b)));
};
const PAIRS = [["1", "2"], ["3", "5"], ["3", "3"], ["-3", "5"], ["-5", "-3"], ["1000", "2000"], ["1000", "3000000"]];

// How numbers are rounded, which no language changes: once, with the locales that `en` is among.
const ROUNDED = ["0", "-0", "0.5", "1.5", "2.5", "-0.5", "-1.5", "-2.5", "1.25", "1.35", "-1.25", "0.05", "0.0049", "9.995", "99.5", "999.95", "1234.5678",
  "-1234.5678", "0.000123456", "12345678901234567890", "1e21", "5e-7", "1.005", "62.5", "-87.5", "100", "1000", "1050"];
const digits = (name, options) => {
  const format = new Intl.NumberFormat("en", { useGrouping: false, ...options });
  for (const value of ROUNDED) line("digits", "en", name, value, joined(format.formatToParts(value)));
};
if (tags.includes("en")) {
  for (const mode of ["ceil", "floor", "expand", "trunc", "halfCeil", "halfFloor", "halfExpand", "halfTrunc", "halfEven"]) {
    for (const most of [0, 1, 2, 5]) digits(`mode=${mode} fraction=0-${most}`, { roundingMode: mode, minimumFractionDigits: 0, maximumFractionDigits: most });
    for (const most of [1, 2, 3, 21]) digits(`mode=${mode} significant=1-${most}`, { roundingMode: mode, maximumSignificantDigits: most });
    for (const step of [2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000]) {
      for (const most of [0, 2]) {
        digits(`mode=${mode} fraction=${most}-${most} step=${step}`,
          { roundingMode: mode, minimumFractionDigits: most, maximumFractionDigits: most, roundingIncrement: step });
      }
    }
  }
  for (const [least, most] of [[1, 1], [2, 4], [3, 3], [5, 8]]) {
    digits(`significant=${least}-${most}`, { minimumSignificantDigits: least, maximumSignificantDigits: most });
    digits(`significant=${least}-${most} strip`, { minimumSignificantDigits: least, maximumSignificantDigits: most, trailingZeroDisplay: "stripIfInteger" });
    for (const [low, high] of [[0, 0], [0, 2], [2, 2], [1, 4]]) {
      for (const priority of ["morePrecision", "lessPrecision"]) {
        digits(`significant=${least}-${most} fraction=${low}-${high} priority=${priority}`, { roundingPriority: priority,
          minimumSignificantDigits: least, maximumSignificantDigits: most, minimumFractionDigits: low, maximumFractionDigits: high });
      }
    }
  }
  for (const least of [1, 2, 5, 21]) digits(`integer=${least}`, { minimumIntegerDigits: least });
  digits("fraction=2-2 strip", { minimumFractionDigits: 2, maximumFractionDigits: 2, trailingZeroDisplay: "stripIfInteger" });
  digits("fraction=3-7", { minimumFractionDigits: 3, maximumFractionDigits: 7 });
}

for (const tag of tags) {
  number(tag, "plain", {}, VALUES.concat(LARGE));
  for (const sign of ["always", "never", "exceptZero", "negative"]) number(tag, `plain sign=${sign}`, { signDisplay: sign }, ["-5", "0", "-0", "5"]);
  for (const grouping of ["always", "min2", "false"]) {
    number(tag, `plain grouping=${grouping}`, { useGrouping: grouping === "false" ? false : grouping }, ["1234", "12345", "1234567"]);
  }
  number(tag, "percent", { style: "percent" }, ["0.5", "-0.256", "12.34"]);
  number(tag, "percent sign=always", { style: "percent", signDisplay: "always" }, ["0.5"]);
  for (const display of ["short", "long"]) number(tag, `plain compact=${display}`, { notation: "compact", compactDisplay: display }, VALUES.concat(LARGE));
  for (const notation of ["scientific", "engineering"]) number(tag, `plain ${notation}`, { notation }, ["0", "-12345", "0.00012", "1e21"]);
  // In numbering systems that are not the locale's own, of which some have signs of their own and others have not.
  for (const system of ["latn", "arab", "arabext", "beng"]) {
    const other = `${tag}-u-nu-${system}`;
    number(other, "plain", {}, ["1234567.891", "-5", "NaN"]);
    number(other, "percent sign=always", { style: "percent", signDisplay: "always" }, ["0.5"]);
    number(other, "plain scientific", { notation: "scientific" }, ["12345"]);
    for (const display of ["symbol", "code"]) {
      number(other, `currency=EUR display=${display}`, { style: "currency", currency: "EUR", currencyDisplay: display }, ["-1234.5"]);
    }
    number(other, "currency=EUR display=symbol accounting", { style: "currency", currency: "EUR", currencySign: "accounting" }, ["-1234.5"]);
  }
  for (const code of CODES) {
    for (const display of ["symbol", "narrowSymbol", "code", "name"]) {
      const options = { style: "currency", currency: code, currencyDisplay: display };
      number(tag, `currency=${code} display=${display}`, options, ["1", "-1234.5", "2", "5"]);
      if (code === "USD" || code === "CHF") {
        number(tag, `currency=${code} display=${display} accounting`, { ...options, currencySign: "accounting" }, ["-1234.5", "5"]);
        number(tag, `currency=${code} display=${display} accounting sign=always`, { ...options, currencySign: "accounting", signDisplay: "always" }, ["5"]);
        number(tag, `currency=${code} display=${display} sign=always`, { ...options, signDisplay: "always" }, ["5"]);
        number(tag, `currency=${code} display=${display} compact=short`, { ...options, notation: "compact" }, ["12", "-1234", "56000", "7800000"]);
      }
    }
  }
  for (const notation of ["compact=short", "compact=long", "scientific"]) {
    const options = notation === "scientific" ? { notation } : { notation: "compact", compactDisplay: notation.slice(8) };
    number(tag, `percent ${notation}`, { style: "percent", ...options }, ["0.5", "-123.4"]);
    for (const width of Object.keys(WIDTH)) {
      number(tag, `unit=kilometer width=${width} ${notation} sign=always`, { style: "unit", unit: "kilometer", unitDisplay: width, signDisplay: "always", ...options }, ["1", "0.05", "0.00012", "1000", "1234", "2000000", "-7800000"]);
    }
  }
  for (const width of Object.keys(WIDTH)) {
    for (const unit of UNITS.filter(u => !/^(megasecond)$/.test(u))) number(tag, `unit=${unit} width=${width}`, { style: "unit", unit, unitDisplay: width }, COUNTS);
    for (const unit of ["kilometer-per-hour", "mile-per-gallon", "liter-per-second", "byte-per-day", "gram-per-liter"]) {
      number(tag, `unit=${unit} width=${width}`, { style: "unit", unit, unitDisplay: width }, ["1", "-2", "5"]);
    }
  }
  range(tag, "plain", {}, PAIRS);
  range(tag, "percent", { style: "percent" }, [["0.1", "0.2"]]);
  range(tag, "plain compact=short", { notation: "compact" }, PAIRS);
  range(tag, "currency=USD display=symbol", { style: "currency", currency: "USD" }, PAIRS);
  range(tag, "currency=CHF display=code", { style: "currency", currency: "CHF", currencyDisplay: "code" }, PAIRS);
  range(tag, "currency=EUR display=name", { style: "currency", currency: "EUR", currencyDisplay: "name" }, PAIRS);
  range(tag, "unit=kilometer width=long", { style: "unit", unit: "kilometer", unitDisplay: "long" }, PAIRS);
  for (const type of ["cardinal", "ordinal"]) {
    const rules = new Intl.PluralRules(tag, { type });
    const values = [...Array(130).keys()].map(String).concat(["1000", "1000000", "1.5", "0.1", "2.3", "10.25"]);
    line("plural", tag, type, values.join(" "), values.map(v => rules.select(v)).join(" "));
  }
  const pairs = [["0", "1"], ["1", "2"], ["1", "5"], ["2", "3"], ["2", "5"], ["5", "11"], ["21", "22"], ["100", "101"]];
  for (const type of ["cardinal", "ordinal"]) {
    const rules = new Intl.PluralRules(tag, { type });
    line("plurals", tag, type, pairs.map(p => p.join("-")).join(" "), pairs.map(p => rules.selectRange(...p)).join(" "));
  }
  for (const type of ["conjunction", "disjunction", "unit"]) {
    for (const style of Object.keys(WIDTH)) {
      const format = new Intl.ListFormat(tag, { type, style });
      for (const items of [["a"], ["a", "b"], ["a", "b", "c"], ["a", "b", "c", "d"], ["a", "iglesia"], ["a", "hielo"], ["a", "ocho"]]) {
        line("list", tag, `${type} ${style}`, items.join(" "), joined(format.formatToParts(items)));
      }
    }
  }
  for (const style of Object.keys(WIDTH)) {
    for (const numeric of ["always", "auto"]) {
      const format = new Intl.RelativeTimeFormat(tag, { style, numeric });
      for (const unit of ["year", "quarter", "month", "week", "day", "hour", "minute", "second"]) {
        for (const value of ["-1234", "-5", "-2", "-1", "-0", "0", "1", "1.5", "2", "3"]) {
          line("relative", tag, `${style} ${numeric} ${unit}`, value, joined(format.formatToParts(+value, unit)));
        }
      }
    }
  }
}
process.stdout.write(out.join("\n") + "\n");
