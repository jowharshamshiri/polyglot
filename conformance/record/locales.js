// Copyright 2026 The polyglot contributors
// SPDX-License-Identifier: Apache-2.0

// Writes the locales of CLDR's folder DATA, of the languages that the file LANGUAGES lists, that Node.js has too, one to a line:
//
//     node conformance/record/locales.js DATA LANGUAGES

"use strict";
const fs = require("fs");
const languages = fs.readFileSync(process.argv[3], "utf8").trim().split("\n");
const all = JSON.parse(fs.readFileSync(`${process.argv[2]}/cldr-core/availableLocales.json`, "utf8")).availableLocales.full;
const own = all.filter(tag => languages.includes(tag.split("-")[0]));
const has = tag => new Intl.NumberFormat(tag).resolvedOptions().locale === tag;
for (const tag of own.filter(tag => !has(tag))) console.error(`note: this Node.js has no ${tag}`);
process.stdout.write(own.filter(has).join("\n") + "\n");
