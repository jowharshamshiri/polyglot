# Conformance

`run.sh` makes polyglot's data files from Unicode CLDR, and compares polyglot with ICU, as Node.js has it. `run.sh --files` only makes the files. It needs an installed Rattle
toolchain 0.33.440, `curl`, `unzip` and, for the comparison, a Node.js with ICU 78. None of this folder is part of the can.

| | |
|---|---|
| `languages.txt` | The languages that files are made for |
| `fetch.sh` | Downloads CLDR, checked by SHA-256, and keeps what `make/` reads |
| `make/` | Makes the files. It stops at anything in CLDR that it does not expect, and reads back each text that it writes |
| `record/` | The cases: what Node.js gives for each |
| `src/` | Compares, and prints each case that has another answer |

## What is compared

Each locale of the languages that Node.js has too, 294: 15 to 27 numbers in each notation, style and way to show a sign; 11 currencies in 4 ways; 45 units and 5 pairs of units in 3 widths; percentages and a unit in compact and scientific notation; ranges;
the plurals of 136 numbers and 8 ranges, of cardinals and ordinals; lists; and times from now. Some numbers and dates are also asked for in the digits `latn`, `arab`, `arabext` and `beng`. In English also every rounding mode with digits after the decimal sign, significant digits, both, and 14 increments. Then the
canonical, longest and shortest form of 12,982 tags: each alias and each likely subtag of CLDR, and some made to be difficult.

Of dates, in each locale: every style of dates and times; 40 choices of fields, those with an hour in every way to count hours; each value of each option that chooses a field, alone and with a date and a time; the parts of the day at each hour; six calendars, and of the Japanese one the first and last days of its eras; the parts of the day around noon and midnight; the names of 12 time zones in six forms; and 250 ranges or so, some of them within a second, and some from one era to another. What
Node.js writes as a narrow space before `PM` is compared as a plain one, which Chromium writes.

Of names, in each locale: every language, region and script that CLDR names in English, and every calendar, long and short; and in each language itself also each of these scripts and regions beside a language, each variant, and codes without a name, as dialects and not; the currencies, and the fields of a date in three widths: 965,242 names.

**Node.js has CLDR 48.2, and polyglot 49.0.0.** So the comparison is made with files of CLDR 48.2.3, which `make/` makes in the same way. Then what differs is the code and not the data.

## What differs

| How often | Why |
|---|---|
| 3,085 | **Signs of one currency used for others.** Some locales have a pattern or signs for the currency of their region: `€1.00` in European English, `1$00` for the escudo of Cape Verde. ICU uses them for every currency there, as in `1234$50 US$`, or with the root's signs in place of the locale's |
| 1,176 | **A shortened percentage.** ICU writes `50%` with the pattern of the unit `percent` and calls the sign a unit. ECMA-402 calls it a percent sign, and polyglot writes it as the locale writes other percentages |
| 976 | **The currency twice.** In the same locales ICU writes `US$ 1,00 US dollars` |
| 746 | **Parts of a range.** The text is the same, but ICU's list of parts is one character off after a space that it puts between a currency's letters and the digits |
| 116 | **The name of a currency or a unit beside a shortened number.** For -1234, ICU takes the Russian form of 1234, `1,2 тыс. доллара США`; for 1200, and always in polyglot, it is `долларов` |
| 249 | **Dates in other calendars than the Gregorian with a time,** in 14 regions such as `zh-Hant-HK`. ICU takes the form of the date from another locale as soon as a time is with it |
| 221 | **`fr-ML`:** ICU joins a date and a time as in `fr`, without the comma that CLDR has there |
| 180 | **Ranges of ordinals,** as from 100th to 101st. CLDR has rules only for ranges of cardinals, and by UTS #35 the end decides where there is none. ICU looks among those of cardinals |
| 114 | **Small numbers in scientific notation in French and Portuguese.** 0.05 is `5E-2 kilomètre`, as it is `0,05 kilomètre`, and ICU writes `5E-2 kilomètres` |
| 50 | **Two months in a Persian range,** of which ICU says that each belongs to both dates. The text is the same |
| 26 | **A mistake in CLDR:** its Swedish pattern for ranges of years in other calendars has the day twice. Both write it so, and ICU counts one of them to the other date |
| 52 | **Ranges from one era to another,** as from 44 BC to 1914 AD. In 52 cases ICU writes `marzo de 44 – agosto de 1914` without the eras, where it has no pattern of the language for them |
| 2 | **A Turkish pattern** of CLDR's for two years of Taiwan's calendar has an era three times. Both write it so |
| 1 | **A pattern in `th`** that ICU has and CLDR's JSON has not |
| 1 | **Ranges in European Portuguese.** ICU finds no rules for `pt-PT` and polyglot takes those of `pt` |
| 638 | **Twi.** ICU takes `tw` for an alias of Akan and gives that name. CLDR has one of its own for it |
| 18 | **Tags without a language.** `und-CW` is `pap` at its shortest by UTS #35, and stays as it is in ICU |
| 4 | **Aliases** that ICU has otherwise than CLDR's JSON |
| 2 | **The unknown region `ZZ`,** which ICU removes from a tag when it shortens it |
| 2 | **ICU's own:** it makes `-u-va-posix` of the variant `posix`, and refuses a private part that begins with `lvariant` |

`src/main.rt` knows these by locale and option. Anything else fails the run.

## Where the texts are from

CLDR's JSON has most of them. Its XML has the signs and patterns for digits that are not the language's own, as the comma that Swedish keeps with Persian digits. `make/` takes those from there, and leaves out, as the JSON
does, what CLDR calls an unconfirmed or provisional draft.
