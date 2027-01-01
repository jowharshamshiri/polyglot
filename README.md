# polyglot

Dates, times, numbers, sums of money, measures, plurals, lists and times from now, as the world's languages write them, for Rattle programs. By Unicode CLDR
49.0.0. It also reads language tags, such as `fa-IR-u-nu-latn`, and finds the language that fits one.

```rattle
use polyglot::{CurrencyDisplay, Decimal, Language, NumberFormat, Precision, Shared, Style};

/// A price in euros, as `1.234,50 €` in German and `€۱٬۲۳۴٫۵۰` in Persian with its own digits.
fn price(shared: &Shared, language: &Language, name: &str, amount: &str) -> Option<String> {
    let locale = language.locale(name)?;
    let style = Style::Currency { code: String::from("EUR"), display: CurrencyDisplay::Symbol, is_accounting: false };
    let precision = Precision { fraction: (2, 2), ..Precision::new() };
    Some(NumberFormat::new(&locale, shared).style(style).precision(precision).format(&Decimal::parse(amount)?))
}
```

```rattle
use polyglot::{Calendar, DateFormat, DateStyle, HourCycle, Language, Shared, Shown};

/// A day, as `January 1, 2027` in English and `۱۱ دی ۱۴۰۵` in Persian by its own calendar.
fn day(shared: &Shared, language: &Language, name: &str, calendar: Calendar, shown: &Shown<'_>) -> Option<String> {
    let locale = language.locale(name)?;
    Some(DateFormat::of_styles(&locale, shared, calendar, HourCycle::H23, Some(DateStyle::Long), None).format(shown))
}
```

## The data

The words and patterns are not in the can. They are files that your program reads and gives to polyglot as bytes: `shared`, and one for each
language, as `de` or `fa`, with all its regions. Make them once from this repository, and ship those that you need:

```sh
git clone https://github.com/jowharshamshiri/polyglot && cd polyglot
conformance/run.sh --files      # downloads CLDR, and writes conformance/data/files
```

`conformance/languages.txt` lists the languages: Arabic, Chinese, Czech, Danish, Dutch, English, French, German, Hebrew, Hindi, Indonesian, Italian,
Japanese, Korean, Persian, Polish, Portuguese, Russian, Spanish, Swedish, Thai, Turkish, Ukrainian and Vietnamese. For another of CLDR's languages, add a
line and run it again. The files take 58 to 171 KB a language and 211 KB for `shared`: 2.4 MB for all. What a language calls
the languages, regions, scripts and calendars of the world is in a file of its own, `names/de`, of 21 to 61 KB, 0.7 MB for all: only `Names` reads it. They are under the Unicode licence, so give `NOTICE` with them.

To go from what a user asks for to a language:

```rattle
/// The file to read and the locale in it for a tag, as `zh` and `zh-Hant` for `zh-TW`. None if there is no data for the language.
fn language_for(shared: &Shared, text: &str) -> Result<Option<Found>, TagError> {
    Ok(shared.find(&shared.canonical(&Tag::parse(text)?)))
}
```

## Interface

```rattle
// The data
Shared::read(bytes: Vec<u8>) -> Result<Shared, DataError>          // version, tags, currencies, numbering_systems, digits(system),
                                                                   // currency_digits(code)
    .find(&Tag) -> Option<Found>                                   // Found { tag, file, locale }
Language::read(bytes: Vec<u8>) -> Result<Language, DataError>
    .locale(name: &str) -> Option<Locale>                          // name, numbering_system

// Language tags
Tag::parse(text: &str) -> Result<Tag, TagError>                    // language, script, region, variants, keyword(key), keywords, base, text
    .with_language(..) .with_script(..) .with_region(..) .with_variants(..) .with_keyword(key, value) -> Result<Tag, TagError>
Shared: .canonical(&Tag) .maximized(&Tag) .minimized(&Tag) -> Tag

// Numbers
Decimal::parse(text: &str) -> Option<Decimal>                      // "-12.5", "1e21", "Infinity", "NaN"
Decimal::from_f64(value: f64) -> Decimal                           // is_negative, is_zero
NumberFormat::new(&Locale, &Shared) -> NumberFormat
    .numbering_system(..) .style(Style) .notation(Notation) .sign(SignDisplay) .grouping(Grouping) .precision(Precision)
    .format(&Decimal) -> String                                    // and format_to_parts -> Vec<Part>
    .format_range(&Decimal, &Decimal) -> String                    // and format_range_to_parts
    .plural(PluralKind, &Decimal) -> Plural                        // and plural_of_range, plurals

// Dates
DateFormat::of_fields(&Locale, &Shared, Calendar, HourCycle, Fields) -> DateFormat   // the fields you choose
DateFormat::of_styles(&Locale, &Shared, Calendar, HourCycle, Option<DateStyle>, Option<DateStyle>) -> DateFormat
DateFormat::of_pattern(&Locale, &Shared, Calendar, pattern: &str) -> DateFormat      // what pattern() gave before
    .numbering_system(..) .pattern() -> String
    .format(&Shown) -> String                                      // and format_to_parts
    .format_range(&Shown, &Shown) -> String                        // and format_range_to_parts
hour_cycle(&Shared, language: &str, region: &str) -> HourCycle     // how people there count hours

// Names
Names::new(&Locale, Width)                                         // of a locale of the file `names/LANGUAGE`
    .region("DE") .script("Latn") .calendar("gregory") -> Option<&str>
    .language(&Tag, has_dialects: bool) -> Option<String>
Locale: .currency_name("EUR") .field_name("week", Width) -> Option<&str>             // of a locale of the language's own file

// Lists and times from now
ListFormat::new(&Locale, ListKind, Width)                          // format(&[&str]), format_to_parts
RelativeFormat::new(&Locale, NumberFormat, Width, has_words: bool) // format(&Decimal, TimeUnit), format_to_parts

// The form of a data file
write(entries: &[(&str, &str)]) -> Option<Vec<u8>>
Table::read(bytes: Vec<u8>) -> Result<Table, DataError>            // get(key) -> Option<&str>
```

## What each does

**Numbers.** `Style` says what a number counts: nothing, hundredths, a currency or a unit of `UNITS`. `Notation` shortens it: `12K`, `12 thousand`, `1.2E4`. `Precision`
says how it is rounded, by digits after the decimal sign, by significant digits or by both, in nine modes and to multiples such as 0.05. The names and meanings are those of
ECMA-402's `Intl.NumberFormat`.

**polyglot does not choose the precision.** `NumberFormat::new` keeps at most three digits after the decimal sign. For money, take `Shared::currency_digits`; for compact
numbers, `Precision::compact()`.

**Dates.** `DateFormat` writes the fields of a `Shown`, which are in their calendar already: polyglot converts no dates and knows no time zones. The can `almanac` has the
Gregorian and the Persian calendar, and the can `sundial` the zones. The years of the Buddhist calendar are the Gregorian's and 543, and those of Taiwan's the Gregorian's less 1911: you count them yourself, and the
months and days are the same. Those of `Japanese` are an emperor's, whose number is the era: 236 for Reiwa, from 1 May 2019 on, 235 for Heisei, from 8 January 1989, and so back to 232 for Meiji, from 23 October 1868. `of_styles` writes a whole date or time as the language does; `of_fields` writes what you choose, in the language's own order and with its signs. Both look for the language's pattern,
which takes up to 50 times as long as writing a date: a program that cannot keep the format can keep `pattern()`, and make the format again by `of_pattern`. `Calendar` is
`Gregorian`, `Buddhist`, `Persian`, `Roc`, `Japanese` or `Islamic`, whichever way the months of the last are counted.

**Names of time zones** are by the time that clocks show, `Central European Summer Time`, by the place, `Germany Time`, or the offset, `GMT+1`, where a language has no such name.

**Ranges of dates** say once what both have: `Jan 5 – 9, 2027`. One from an era to another names both: `44 BC – 1914 AD`.

**Names.** `Names::language` names a tag with its script, region and variants. With `has_dialects`, `de-AT` is `Austrian German`, and otherwise `German (Austria)`. A code without a name gives None, and so does a tag of
which a part has none; what to show then is yours. The short names are `UK` and `US English`. Read `names/de` with `Language::read`, and take its locale by the same name as in `de`.

**Parts.** Each function that gives a text has one that gives its parts, so that a program can show the sign, the digits or the currency in its own way. Spaces and marks of
direction are literals. In a range, a part says which of the two numbers it is of.

**Plurals.** `plural` gives the form of the word that goes with a number *as the format writes it*: in English `1` has `One`, and `1.0` has `Other`.

**Times from now.** With `has_words`, `-1` day is `yesterday`; without, `1 day ago`.

**Errors**

| | When |
|---|---|
| `DataError::NotAFile` | The bytes do not begin as one of polyglot's files |
| `DataError::Damaged` | A file breaks off or names a place that it does not have, or `Shared::read` was given a language |
| `TagError::Malformed` | A text does not have the syntax of a language tag. Old tags such as `i-klingon` and `zh-min-nan` do not have it either |
| `TagError::DuplicateVariant`, `DuplicateExtension` | A part stands twice that may stand once |

A file that is damaged in the middle can give a wrong text, or none, for which there is a plain one: `#,##0.###`, or the code of a currency. It never makes a function panic. If you do
not trust where a file comes from, check it by a hash first.

## Limits

| | |
|---|---|
| `Decimal` | Any number of digits, with the first at most `MAX_EXPONENT` (100,000) places from the decimal sign |
| `Precision` | At most `MAX_DIGITS` (1,000) of each kind: more are taken as 1,000 |
| A data file | 16 MB of texts, each at most 65,535 bytes long, with keys of at most 255 |
| Memory | A file's bytes, once. A format copies some names and its ten digits |

## What is proved

`rack build` checks these claims, with Rattle toolchain 0.33.440.

- **Total:** every function ends and does not panic, for every input, damaged files among them. That does not cover running out of memory.
- **In bounds:** every index, slice and sum.
- **Nothing beside their results:** the functions allocate, and read and write no file, clock or device (`specs/Allows.antt`).

**Only tested:** that the answers are CLDR's. The repository's `conformance/` compares polyglot with ICU, the library that most browsers use, as Node.js has it: 649,516 numbers, plurals, lists and
times from now and 371,910 dates and ranges of dates in 294 locales, the canonical, longest and shortest form of 12,982 tags, and 965,242 names of languages, regions, scripts, calendars, currencies and the fields of a date. 7,659 answers differ, each for a reason that `conformance/README.md` names. That comparison was made
with the texts of CLDR 48.2.3, since no ICU with 49 was there. CLDR 49's own are checked by the program that makes the files: it stops at what it does not expect, and reads each text back.

Rattle is experimental research software: a proof is checked by that toolchain, under the assumptions that the toolchain's proof report
states. A program built with proofs off has only the tests.

## Standard

[Unicode Technical Standard #35](https://www.unicode.org/reports/tr35/), with the data of [CLDR](https://cldr.unicode.org/) 49.0.0. It differs in three places, where it does as browsers do:

- The word of a compact number goes with what is written: in Czech `1,2 tisíce`, for 1.2, and not `1,2 tisíc`, for 1200.
- CLDR has a narrow space between a time and `PM`. Browsers write a plain one, and so does polyglot.
- Spanish has `e` for `y` before the sound of an i, and `u` for `o` before that of an o; Hebrew has a hyphen after `ו` before another script. CLDR's patterns do not say this.

## What it does not do

- Convert between calendars, or find the offset of a time zone. Nor has it the calendars that are not named above.
- Sorting, and upper and lower case by language.
- Names of time zones' cities by themselves, and of parts of a language's name for a menu.
- Reading numbers as a language writes them.
- Numbers in words, and numbering systems without ten digits, such as Roman numerals.
- Grammatical case and gender in measures.

## Licence

Apache-2.0. The data files, and a few words in the tests, are Unicode's, under the Unicode licence V3: see `NOTICE`.
