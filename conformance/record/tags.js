// Copyright 2026 The polyglot contributors
// SPDX-License-Identifier: Apache-2.0

// Writes what Node.js makes of language tags, one to a line, as record.js does: the canonical form, the likely subtags and the
// shortest form, or `refused`:
//
//     node conformance/record/tags.js DATA > FILE
//
// DATA is the folder with CLDR's files, whose aliases and likely subtags are asked for.

"use strict";
const fs = require("fs");
const read = name => JSON.parse(fs.readFileSync(`${process.argv[2]}/cldr-core/supplemental/${name}.json`, "utf8")).supplemental;
const alias = read("aliases").metadata.alias;
const tags = new Set([
  "x-private", "en", "EN-us", "en-Latn-US", "en-US-posix", "sl-rozaj-biske-1994", "sl-1994-biske-rozaj", "de-DE-1996-1996", "de-1901-u-co-phonebk",
  "fa-u-nu-latn-ca-persian", "ar-u-ca-islamicc", "en-u-ca-gregorian", "en-u-kn-true", "en-u-kn-false", "en-u-kb-yes", "en-u-foo-bar-nu-thai-ca-buddhist-kk-true",
  "en-u-ca-gregory-ca-buddhist", "en-a-bbb-x-a-ccc", "en-b-foo-a-bar", "en-a-foo-a-bar", "en-t-de-t0-und", "en-t-DE-Latn-x0-foo", "de-t-sh-m0-ungegn",
  "en-t-he-hebrew-t0", "en-u", "en-x", "en-", "-en", "e", "abcd", "english1", "en-gb-oed", "i-klingon", "zh-min-nan", "zh-min", "cmn", "zh-cmn-Hans-CN", "no", "no-NO",
  "sh", "sh-Cyrl", "sh-ME", "sr-CS", "ru-SU", "hy-SU", "und-SU", "az-SU", "uk-810", "en-840", "en-001", "en-999", "iw", "in", "ji", "mo", "tl", "ja-latn-hepburn-heploc",
  "ja-latn-hepburn", "en-polytoni", "el-polytoni", "hy-arevela", "hy-arevmda", "und-Arab-AE", "und-Latn", "und", "und-US", "und-Cyrl-RU", "zh-TW", "zh-Hant", "zh-Hans-TW", "zh-HK",
  "sr-Latn", "sr-ME", "pa-PK", "uz-AF", "en-Shaw", "en-Arab", "de-Qaai", "en-u-rg-uszzzz", "en-u-rg-no23", "en-u-sd-cn11", "en-u-rg-cn71", "en-u-tz-cnckg", "en-u-tz-usnavajo",
  "fr-u-ks-primary", "en-u-ms-imperial", "und-u-co-dictionary", "aaa-bbb", "de-419-DE", "ja-JP-u-ca-japanese-nu-jpan-x-lvariant-jp", "es-419", "pt-BR", "pt-PT", "en-GB-oxendict", "en-scotland-fonipa",
]);
const clean = name => name.replace(/_/g, "-");
for (const name of Object.keys(alias.languageAlias)) tags.add(clean(name)).add(`${clean(name)}-u-nu-latn`);
for (const name of Object.keys(alias.territoryAlias)) for (const language of ["en", "und", "ru", "hy", "sr-Latn", "uz-Cyrl"]) tags.add(`${language}-${name}`);
for (const name of Object.keys(alias.subdivisionAlias)) tags.add(`en-u-rg-${name}`).add(`en-u-sd-${name}`);
for (const name of Object.keys(read("likelySubtags").likelySubtags)) tags.add(clean(name));
const out = [];
for (const tag of tags) {
  let answer = "refused";
  try {
    const locale = new Intl.Locale(tag);
    answer = `${Intl.getCanonicalLocales(tag)[0]} ${locale.maximize()} ${locale.minimize()}`;
  } catch {}
  out.push(`tag\t${tag}\t\t\t${answer}`);
}
process.stdout.write(out.join("\n") + "\n");
