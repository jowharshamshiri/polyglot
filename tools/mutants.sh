#!/bin/bash
# Copyright 2026 The polyglot contributors
# SPDX-License-Identifier: Apache-2.0

# Shows that polyglot's tests find defects: breaks one thing in each of many copies of the can, and checks that the test named for it
# fails. The copies are packages of one build, which runs JOBS actions at a time (default 4).
#
#   tools/mutants.sh WORK [NAME...]
#
# WORK, which must not exist, gets the copies and the logs. NAMEs run only those mutants. The tests run with proofs off, since the
# contracts say nothing of results and the proofs would accept these defects.

set -euo pipefail
# Bytes and not characters: bash finds text in a large file many times faster so.
export LC_ALL=C
root=$(dirname "$(dirname "$(realpath "$0")")")
[ $# -ge 1 ] || { echo "usage: $0 WORK [NAME...]" >&2; exit 2; }
[ ! -e "$1" ] || { echo "error: $1 exists" >&2; exit 1; }
mkdir -p "$1"
work=$(realpath "$1")
shift
only=" $* "
names=()
tests=()

# copy NAME: a package with the can's code, whose proofs are off.
copy() {
  mkdir "$work/$1"
  cp -r "$root/src" "$root/specs" "$root/proofs" "$work/$1/"
  sed -E 's/^(rattle_library|rattle_test)\($/&\n    proved = False,/' "$root/BUILD.bazel" > "$work/$1/BUILD.bazel"
}

# mutant NAME TEST FILE OLD NEW: OLD must be in FILE exactly once.
mutant() {
  [ $# = 5 ] || { echo "error: $1 has $# words and not five" >&2; exit 1; }
  local name=$1 test=$2 file=$3 old=$4 new=$5 source none
  source=$(cat "$root/src/$file"; echo .)
  source=${source%.}
  none=${source//"$old"/}
  [ "$none" != "$source" ] || { echo "error: $name: $file has no such text" >&2; exit 1; }
  [ ${#none} = $((${#source} - ${#old})) ] || { echo "error: $name: $file has that text more than once" >&2; exit 1; }
  grep -F "fn $test()" "$root/src/tests.rt" > /dev/null || { echo "error: $name: there is no test $test" >&2; exit 1; }
  [ "$only" = "  " ] || [[ $only == *" $name "* ]] || return 0
  names+=("$name")
  tests+=("$test")
  copy "$name"
  printf '%s' "${source/"$old"/"$new"}" > "$work/$name/src/$file"
}

sed -E '/^local_path_override\($/,/^\)$/d' "$root/MODULE.bazel" > "$work/MODULE.bazel"
copy unbroken

# The form of a file.
mutant block-first a_file_gives_each_of_its_texts table.rt 'let mut at = self.block(low.checked_sub(1)?)?;' 'let mut at = self.block(low.checked_sub(1)?.min(1))?;'
mutant block-order a_file_gives_each_of_its_texts table.rt '(first..first.checked_add(length)?)? > key)' '(first..first.checked_add(length)?)? >= key)'
mutant block-length a_file_gives_each_of_its_texts table.rt '        for _ in 0..BLOCK {' '        for _ in 1..BLOCK {'
mutant shared-bytes a_file_gives_each_of_its_texts table.rt '            last.truncate(shared);' '            last.truncate(shared.saturating_sub(1));'
mutant keys-in-order a_file_is_written_only_from_keys_in_order table.rt '        if key <= last {' '        if false {'
mutant keys-twice a_file_is_written_only_from_keys_in_order table.rt '        if key <= last {' '        if key < last {'
mutant number-fits a_file_is_written_only_from_keys_in_order table.rt 'if rest == 0 { Some(()) } else { None }' 'Some(())'
mutant magic a_damaged_file_is_refused_or_gives_no_text table.rt '        if !bytes.as_slice().starts_with(MAGIC) {' '        if bytes.is_empty() {'
mutant version a_damaged_file_is_refused_or_gives_no_text shared.rt '        if table.get("version").is_none() {' '        if false {'

# Tags.
mutant four-letters what_is_no_tag_is_refused tag.rt 'is_of(part, 2, 8, Kind::Letter) && part.len() != 4' 'is_of(part, 2, 8, Kind::Letter)'
mutant language-length what_is_no_tag_is_refused tag.rt 'is_of(part, 2, 8, Kind::Letter) &&' 'is_of(part, 1, 9, Kind::Letter) &&'
mutant variant-digit what_is_no_tag_is_refused tag.rt 'is_of(part, 4, 4, Kind::Either) && starts(part, Kind::Digit)' 'is_of(part, 3, 4, Kind::Either)'
mutant region-after-region what_is_no_tag_is_refused tag.rt '*place != Place::Variants && is_region(part)' 'is_region(part)'
mutant script-after-region what_is_no_tag_is_refused tag.rt '*place == Place::Script && is_script(part)' 'is_script(part)'
mutant private-length what_is_no_tag_is_refused tag.rt 'if !is_of(part, 1, 8, Kind::Either) {' 'if !is_of(part, 1, 9, Kind::Either) {'
mutant empty-field what_is_no_tag_is_refused tag.rt 'Stage::TransformStart | Stage::FieldStart | Stage::PrivateStart => false,' 'Stage::TransformStart | Stage::PrivateStart => false,
            Stage::FieldStart => true,'
mutant variant-twice what_is_no_tag_is_refused tag.rt '    list.len() == count' '    true'
mutant extension-twice what_is_no_tag_is_refused tag.rt '                if singletons.contains(singleton.as_str()) {' '                if false {'
mutant variants-order a_tag_is_put_in_regular_case_and_order tag.rt '    let count = list.len();
    list.sort();' '    let count = list.len();'
mutant keys-order a_tag_is_put_in_regular_case_and_order tag.rt '    numbered.sort();' ''
mutant key-first a_tag_is_put_in_regular_case_and_order tag.rt '        number = number.saturating_add(1);' ''
mutant key-twice a_tag_is_put_in_regular_case_and_order tag.rt '            Some(last) => last.0 != key,' '            Some(_) => true,'
mutant true-read a_tag_is_put_in_regular_case_and_order tag.rt 'self.keywords.push((key, if value == "true" { String::new() } else { value }));' 'self.keywords.push((key, value));'
mutant transform-case a_tag_is_put_in_regular_case_and_order tag.rt 'transform.push_str(&id.text().to_ascii_lowercase());' 'transform.push_str(&id.text());'
mutant true-set a_tag_can_be_changed tag.rt 'tag.keywords.push((key, if value == "true" { String::new() } else { value }));' 'tag.keywords.push((key, value));'
mutant key-removed a_tag_can_be_changed tag.rt '            if entry.0 != key {' '            if true {'

# What all languages share.
mutant alias-region old_names_give_way_to_new_ones shared.rt 'return replace(id, &text, true);' 'return replace(id, &text, false);'
mutant alias-any-language old_names_give_way_to_new_ones shared.rt 'None => self.language_alias("und", &end),' 'None => None,'
mutant alias-variants old_names_give_way_to_new_ones shared.rt '        if id.variants.len() > 1 {' '        if false {'
mutant alias-variant-left old_names_give_way_to_new_ones shared.rt '                if *variant != used {' '                if false {'
mutant alias-script-kept old_names_give_way_to_new_ones shared.rt '    if id.script.is_empty() {
        id.script = new.id.script.clone();' '    if true {
        id.script = new.id.script.clone();'
mutant alias-likely old_names_give_way_to_new_ones shared.rt '            if region == likely.region.as_str() {' '            if false {'
mutant alias-first old_names_give_way_to_new_ones shared.rt '            if first.is_none() {' '            if true {'
mutant alias-transform old_names_give_way_to_new_ones shared.rt '            self.prefer(id);' ''
mutant value-true old_names_give_way_to_new_ones shared.rt 'if value == "true" { String::new() } else { String::from(value) }' 'String::from(value)'
mutant likely-script likely_parts_are_added_and_removed shared.rt '        if let (None, false) = (text, script.is_empty()) {' '        if false {'
mutant likely-region likely_parts_are_added_and_removed shared.rt '        if let (None, false) = (text, region.is_empty()) {' '        if false {'
mutant likely-unknown likely_parts_are_added_and_removed shared.rt '        if id.region.as_str() == "ZZ" {' '        if false {'
mutant likely-language likely_parts_are_added_and_removed shared.rt '        if language == "und" {' '        if false {'
mutant short-region likely_parts_are_added_and_removed shared.rt '        out.id.region = whole.region.clone();
        if self.is_likely' '        if self.is_likely'
mutant find-region the_nearest_language_is_found shared.rt '        trial.region = String::new();' ''
mutant find-script the_nearest_language_is_found shared.rt '        trial.script = String::new();' ''
mutant find-variants the_nearest_language_is_found shared.rt '            trial.variants.pop();' ''
mutant digits-of-currency the_nearest_language_is_found shared.rt 'None => 2,' 'None => 0,'

# Decimals.
mutant zeros-front decimals_are_read_exactly decimal.rt 'point.saturating_sub(front)' 'point'
mutant point decimals_are_read_exactly decimal.rt '                    if !is_after {' '                    if true {'
mutant exponent-below decimals_are_read_exactly decimal.rt '                is_below = byte == b'\''-'\'';' ''
mutant exponent-digits decimals_are_read_exactly decimal.rt 'if !is_any || stage == 1 || stage == 2 {' 'if !is_any || stage == 2 {'
mutant exponent-most decimals_are_read_exactly decimal.rt 'if number.point > MAX_EXPONENT ||' 'if'
mutant negative-zero decimals_are_read_exactly decimal.rt 'Decimal { negative, kind: Kind::Finite, digits, point }' 'Decimal { negative: negative && !digits.is_empty(), kind: Kind::Finite, digits, point }'
mutant half-up numbers_are_rounded_as_asked decimal.rt 'RoundingMode::HalfExpand => true,' 'RoundingMode::HalfExpand => is_odd,'
mutant half-even numbers_are_rounded_as_asked decimal.rt 'RoundingMode::HalfEven => is_odd,' 'RoundingMode::HalfEven => !is_odd,'
mutant half-ceiling numbers_are_rounded_as_asked decimal.rt 'RoundingMode::HalfCeiling => !self.negative,' 'RoundingMode::HalfCeiling => true,'
mutant half-floor numbers_are_rounded_as_asked decimal.rt 'RoundingMode::HalfFloor => self.negative,' 'RoundingMode::HalfFloor => false,'
mutant ceiling numbers_are_rounded_as_asked decimal.rt '            RoundingMode::Ceiling => !self.negative,' '            RoundingMode::Ceiling => true,'
mutant floor numbers_are_rounded_as_asked decimal.rt '            RoundingMode::Floor => self.negative,' '            RoundingMode::Floor => false,'
mutant after-half numbers_are_rounded_as_asked decimal.rt '        } else if digit != 0 {
            return Ordering::Greater;' '        } else if false {
            return Ordering::Greater;'
mutant small-number numbers_are_rounded_as_asked decimal.rt 'if twice > step {' 'if twice >= step {'
mutant carry numbers_are_rounded_as_asked decimal.rt '        carry = sum.div_euclid(10);' '        carry = 0;'
mutant carry-high numbers_are_rounded_as_asked decimal.rt '    for _ in 0..12 {' '    for _ in 0..0 {'
mutant significant-zeros numbers_are_rounded_as_asked number.rt 'least.saturating_sub(first).saturating_sub(1)' 'least.saturating_sub(first)'
mutant priority-after numbers_are_rounded_as_asked number.rt 'let first = if rounded.is_zero() { 0 } else { rounded.point.saturating_sub(1) };' ''
mutant priority numbers_are_rounded_as_asked number.rt 'Priority::LessPrecision => is_fraction_finer,' 'Priority::LessPrecision => !is_fraction_finer,'
mutant strips numbers_are_rounded_as_asked number.rt 'if precision.strips_zeros && out.last_place() >= 0 {' 'if precision.strips_zeros {'
mutant integer-digits numbers_are_rounded_as_asked number.rt '.max(self.precision.integer.min(MAX_DIGITS))' ''

# Numbers.
mutant group-least digits_are_grouped_by_the_language number.rt 'count >= first.saturating_add(least)' 'count > first'
mutant group-others digits_are_grouped_by_the_language pattern.rt 'if commas > 1 { sizes.1 } else { count }' 'count'
mutant group-two digits_are_grouped_by_the_language number.rt 'Grouping::MinTwo => least.max(2),' 'Grouping::MinTwo => least,'
mutant root-symbols digits_are_grouped_by_the_language number.rt 'match locale.get(&[&key]).or(shared.text(&key)) {' 'match locale.get(&[&key]) {'
mutant pattern-of-root a_numbering_system_can_be_asked_for number.rt 'self.locale.get(&[&key]).or(self.shared.text(&key)).or(' 'self.locale.get(&[&key]).or('
mutant system-unknown a_numbering_system_can_be_asked_for number.rt '            self.system = String::from(system);
        }' '        }
        self.system = String::from(system);'
mutant sign-zero signs_are_shown_as_asked number.rt 'SignDisplay::ExceptZero if is_nothing => "",' ''
mutant sign-negative signs_are_shown_as_asked number.rt 'if is_negative && !is_nothing { "-" }' 'if is_negative { "-" }'
mutant negative-pattern currencies_stand_where_the_language_has_them pattern.rt '        if sign == "-" {
            return found;
        }' ''
mutant letters-space currencies_stand_where_the_language_has_them number.rt 'c.is_alphanumeric() || c == '\''.'\''' 'c == '\''.'\'''
mutant narrow currencies_stand_where_the_language_has_them number.rt 'self.locale.get(&["currency/", &code, "/narrow"]).or(short)' 'short'
mutant own-pattern currencies_stand_where_the_language_has_them number.rt 'self.of_currency("pattern")' 'None'
mutant name-other currencies_stand_where_the_language_has_them number.rt 'let name = match name.or(self.locale.get(&[&start, "name"])) {' 'let name = match self.locale.get(&[&start, "other"]) {'
mutant chain currencies_stand_where_the_language_has_them language.rt '        for &start in self.chain.as_slice() {' '        for &start in self.chain.get(..1).unwrap_or(&[]) {'
mutant hundredths percentages_and_units_have_their_words number.rt 'number.scaled(2)' 'number.scaled(1)'
mutant percent-unit percentages_and_units_have_their_words number.rt 'if self.is_percent_unit() { PartKind::Unit } else { PartKind::PercentSign }' 'PartKind::PercentSign'
mutant per-unit percentages_and_units_have_their_words number.rt '            return text.replace("{0}", counted);' '            return String::from(text);'
mutant per-one percentages_and_units_have_their_words number.rt '        both.replace("{1}", one.trim())' '        both.replace("{1}", per)'
mutant ends-literal percentages_and_units_have_their_words part.rt '        let inner = part.text.trim_matches(is_around);' '        let inner = part.text.as_str();'
mutant reaches-next large_numbers_are_shortened number.rt '            if next != exponent {' '            if false {'
mutant largest-word large_numbers_are_shortened number.rt '        for power in (3..=magnitude.min(MAX_POWER)).rev() {' '        for power in (magnitude.max(3)..=magnitude.min(MAX_POWER)).rev() {'
mutant word-form large_numbers_are_shortened number.rt 'PluralKind::Cardinal, &written.shortened())' 'PluralKind::Cardinal, &written)'
mutant whole-form large_numbers_are_shortened plural.rt '        for index in 0..self.exponent {' '        for index in 0..0 {'
mutant exactly-one large_numbers_are_shortened number.rt 'if written.is_one() { self.one_or(reached, form) } else { form.name() }' 'form.name()'
mutant word-alone large_numbers_are_shortened number.rt 'Some(own) if pattern::zeros(own) == 0' 'Some(own) if own.is_empty()'
mutant engineering large_numbers_are_shortened number.rt 'magnitude.div_euclid(3).saturating_mul(3)' '(magnitude / 3).saturating_mul(3)'
mutant exponent-sign large_numbers_are_shortened number.rt '            if shaped.exponent < 0 {' '            if false {'

# Ranges, plurals, lists and times.
mutant range-once a_range_says_once_what_both_have number.rt 'let is_once = length > 1 &&' 'let is_once = length > 0 &&'
mutant range-apart a_range_says_once_what_both_have number.rt '(!is_once && length > 0) ||' '(length > 0) ||'
mutant range-alike a_range_says_once_what_both_have number.rt 'let sign = join(&["~", self.sign_of(&first)]);' 'let sign = String::from("~");'
mutant range-form a_range_says_once_what_both_have number.rt 'plural::select_range(&self.locale, self.form(&first), self.form(&last))' 'self.form(&first)'
mutant visible-zeros plural_rules_look_at_what_is_written plural.rt 'for place in 0..places.max(fraction) {' 'for place in 0..places {'
mutant large-count plural_rules_look_at_what_is_written plural.rt 'value.saturating_mul(10).saturating_add(digit as u64)' '(value % 1000000000).saturating_mul(10).saturating_add(digit as u64)'
mutant not-equal plural_rules_look_at_what_is_written plural.rt '            let (left, right) = relation.split_once(" = ")?;
            (left, right, true)' '            let (left, right) = relation.split_once(" = ")?;
            (left, right, false)'
mutant between plural_rules_look_at_what_is_written plural.rt 'range.split_once("..").unwrap_or((range, range))' '(range, range)'
mutant list-two lists_are_joined_by_the_language list.rt 'let name = if items.len() == 2 {' 'let name = if false {'
mutant list-start lists_are_joined_by_the_language list.rt '} else if index == 2 {' '} else if false {'
mutant spanish-and lists_are_joined_by_the_language list.rt '            if between.ends_with(" y ") && sounds_i {' '            if false {'
mutant spanish-hie lists_are_joined_by_the_language list.rt ' && !word.starts_with("hie")' ''
mutant spanish-eleven lists_are_joined_by_the_language list.rt ' || word == "11"' ''
mutant hebrew-hyphen lists_are_joined_by_the_language list.rt 'if c < '\''\u{590}'\'' || c > '\''\u{5ff}'\'' {' 'if true {'
mutant past-zero times_from_now_have_words_where_there_are_some relative.rt 'if value.is_negative() { "past/" }' 'if value.is_negative() && !value.is_zero() { "past/" }'
mutant past-sign times_from_now_have_words_where_there_are_some relative.rt '        value.negative = false;' ''
mutant word-of-ten times_from_now_have_words_where_there_are_some relative.rt 'if value.digits.len() != 1 || value.point != 1 {' 'if value.digits.len() != 1 {'

# Dates.
mutant nearest fields_are_written_by_the_nearest_pattern skeleton.rt 'Some(best) => found.size < best.0,' 'Some(best) => found.size > best.0,'
mutant too-many fields_are_written_by_the_nearest_pattern skeleton.rt 'saturating_add(65_536)' 'saturating_add(1)'
mutant year-width fields_are_written_by_the_nearest_pattern date.rt 'if count == 2 { self.number(year % 100, 2) }' 'if false { String::new() }'
mutant keeps-minutes fields_are_written_by_the_nearest_pattern skeleton.rt '            Field::Minute | Field::Second => true,' '            Field::Second => true,'
mutant asked-width fields_are_written_by_the_nearest_pattern skeleton.rt 'count: if keeps { own.count } else { count }' 'count: own.count'
mutant fraction fields_are_written_by_the_nearest_pattern date.rt '                    2 => value / 10,' '                    2 => value,'
mutant missing-word fields_are_written_by_the_nearest_pattern skeleton.rt 'third.push(Piece::Text(String::from(word)));' ''
mutant date-system the_decimal_sign_is_that_of_the_numbering_system date.rt '            self.system = String::from(system);' ''
mutant sign-of-root the_decimal_sign_is_that_of_the_numbering_system number.rt 'match locale.get(&[&key]).or(shared.text(&key)) {' 'match locale.get(&[&key]) {'
mutant sign-of-latin the_decimal_sign_is_that_of_the_numbering_system number.rt 'None => locale.get(&["symbol/latn/", name]).unwrap_or(""),' 'None => "",'
mutant join-long a_date_and_a_time_are_joined_by_the_width_of_the_month skeleton.rt '{ "full" } else { "long" }' '{ "full" } else { "medium" }'
mutant join-medium a_date_and_a_time_are_joined_by_the_width_of_the_month skeleton.rt 'Some(month) if month.count == 3 => "medium",' 'Some(month) if month.count == 3 => "long",'
mutant hour-letter hours_are_counted_as_asked skeleton.rt '            Field::Month | Field::Weekday | Field::Year => own.letter,' '            Field::Month | Field::Weekday | Field::Year | Field::Hour => own.letter,'
mutant twelve hours_are_counted_as_asked date.rt 'if hour % 12 == 0 { 12 } else { hour % 12 }' 'hour % 12'
mutant noon-half hours_are_counted_as_asked date.rt 'if shown.hour < 12 { "am" }' 'if shown.hour <= 12 { "am" }'
mutant hours-language hours_are_counted_as_asked date.rt 'shared.text(&join(&["hours/", language, "-", region])).or(' 'None.or('
mutant implied-period hours_are_counted_as_asked skeleton.rt '        if is_twelve && !has_period {' '        if false {'
mutant night parts_of_the_day_have_names date.rt 'else { from <= hour || hour < to }' 'else { from <= hour }'
mutant moments parts_of_the_day_have_names date.rt 'if is_whole && hour == from % 24 {' 'if false {'
mutant style-hours whole_styles_are_the_language_s_own date.rt 'let chosen = if is_same { pattern }' 'let chosen = if true { pattern }'
mutant quotes whole_styles_are_the_language_s_own date.rt '                    if is_plain {' '                    if true {'
mutant own-months calendars_have_names_of_their_own date.rt '            Some(name) => Some(name),
            None => self.named(&join(&["month/gregory", context]), letter.count, &month),' '            _ => self.named(&join(&["month/gregory", context]), letter.count, &month),'
mutant gregorian-months calendars_have_names_of_their_own date.rt 'None => self.named(&join(&["month/gregory", context]), letter.count, &month),' 'None => None,'
mutant generic-patterns calendars_have_names_of_their_own skeleton.rt 'self.locale.get(&["date/generic/", name])' 'None'
mutant zone-alias zones_are_named_by_time_place_or_offset zone.rt '.unwrap_or(zone)' '.and(Some(zone)).unwrap_or(zone)'
mutant zone-summer zones_are_named_by_time_place_or_offset zone.rt 'if zone.is_summer { "daylight" }' 'if false { "daylight" }'
mutant zone-from zones_are_named_by_time_place_or_offset zone.rt 'Ok(from) => from <= minute,' 'Ok(_) => true,'
mutant zone-to zones_are_named_by_time_place_or_offset zone.rt 'Ok(to) => minute < to,' 'Ok(_) => true,'
mutant zone-standard zones_are_named_by_time_place_or_offset zone.rt 'if zone.has_summer { None }' 'if true { None }'
mutant offset-behind zones_are_named_by_time_place_or_offset zone.rt 'if seconds >= 0 { ahead }' 'if true { ahead }'
mutant offset-long zones_are_named_by_time_place_or_offset zone.rt 'if width == Width::Long && hour < 10 {' 'if false {'
mutant offset-seconds zones_are_named_by_time_place_or_offset zone.rt '        if second > 0 {' '        if false {'
mutant range-year a_range_of_dates_says_once_what_both_have between.rt '(Field::Month, '\''M'\''), (Field::Year, '\''y'\'')] {
        if let' '(Field::Month, '\''M'\'')] {
        if let'
mutant range-shown a_range_of_dates_says_once_what_both_have between.rt '    if !shows(&whole, differs) && !(differs == Field::Fraction && fraction.is_some()) {' '    if false {'
mutant range-noon a_range_of_dates_says_once_what_both_have between.rt '{ ["a", "B"] }' '{ [hour, hour] }'
mutant range-noon-twenty-four a_range_of_dates_says_once_what_both_have between.rt 'if is_twelve { ["a", "B"] } else { [hour, hour] }' '["a", "B"]'
mutant range-days a_range_of_dates_says_once_what_both_have between.rt '    if !is_time && !time.letters.is_empty() {' '    if false {'
mutant range-sides a_range_of_dates_says_once_what_both_have date.rt 'self.write(&mut out, part(third, fourth), end, Source::End);' 'self.write(&mut out, part(third, fourth), start, Source::End);'
mutant range-month a_range_of_dates_says_once_what_both_have date.rt '    } else if start.month != end.month {
        Some(Field::Month)' '    } else if start.month != end.month {
        Some(Field::Day)'

mutant pattern-again whole_styles_are_the_language_s_own date.rt 'DateFormat::new(locale, shared, calendar, pieces(pattern))' 'DateFormat::new(locale, shared, calendar, Vec::new())'
mutant period-midnight parts_of_the_day_have_names date.rt '            if name == "midnight" {' '            if false {'
mutant period-alone parts_of_the_day_have_names skeleton.rt "if let [Letter { letter: 'B', count }]" "if let [Letter { letter: 'Q', count }]"
mutant range-fraction a_range_of_dates_says_once_what_both_have between.rt '(differs == Field::Fraction && fraction.is_some())' '(false)'
mutant range-fraction-shown a_range_of_dates_says_once_what_both_have between.rt '        skeleton.letters.push(letter);' ''
mutant range-day-own a_range_of_dates_says_once_what_both_have between.rt ' days_of(patterns, pattern))' ' None)'
mutant range-day-end a_range_of_dates_says_once_what_both_have between.rt '    if !own.is_empty() {' '    if false {'
mutant zone-offset-pattern zones_are_named_by_time_place_or_offset skeleton.rt '            _ => -273,' '            _ => -257,'
mutant date-seconds-between fields_are_written_by_the_nearest_pattern skeleton.rt "letters.push(Letter { letter: 's', count: 1 });" ''
mutant number-scientific-word percentages_and_units_have_their_words number.rt 'let left_out: u32 = exponent.try_into().unwrap_or(0);' 'let left_out: u32 = if is_compact { exponent.try_into().unwrap_or(0) } else { 0 };'
mutant number-small-word percentages_and_units_have_their_words number.rt '    if shaped.exponent >= 0 {' '    if true {'
mutant range-ordinal plural_rules_look_at_what_is_written number.rt '            PluralKind::Ordinal => end,' '            PluralKind::Ordinal => plural::select_range(&self.locale, self.plural(kind, start), end),'

# Eras.
mutant first-year years_count_from_an_emperor_or_the_hijra date.rt 'if year == 1 && names_years {' 'if false {'
mutant first-year-calendar years_count_from_an_emperor_or_the_hijra date.rt 'if self.calendar != Calendar::Japanese || !self.locale.is_of("ja") {' 'if !self.locale.is_of("ja") {'
mutant first-year-sign years_count_from_an_emperor_or_the_hijra date.rt '                if text.contains('\''年'\'') {' '                if true {'
mutant old-eras years_count_from_an_emperor_or_the_hijra date.rt 'if name.is_none() && self.calendar == Calendar::Japanese {' 'if false {'
mutant old-eras-others years_count_from_an_emperor_or_the_hijra date.rt 'if name.is_none() && self.calendar == Calendar::Japanese {' 'if name.is_none() {'
mutant islamic-name years_count_from_an_emperor_or_the_hijra date.rt 'Calendar::Islamic => "islamic",' 'Calendar::Islamic => "persian",'
mutant range-eras a_range_from_one_era_to_another_names_them between.rt '            whole = with(&whole, '\''G'\'');' ''
mutant range-eras-month a_range_from_one_era_to_another_names_them between.rt 'whole.letter(Field::Era).is_none() && whole.letter(Field::Year).is_some()' 'whole.letter(Field::Era).is_none()'
mutant range-eras-day a_range_from_one_era_to_another_names_them between.rt '            whole = with(&with(&whole, '\''M'\''), '\''y'\'');' ''
mutant range-eras-hour a_range_from_one_era_to_another_names_them between.rt '            wanted = with(&wanted, '\''G'\'');' ''

# Names.
mutant names-short a_code_has_a_long_and_a_short_name names.rt 'is_short: width != Width::Long' 'is_short: width == Width::Short'
mutant names-long a_code_has_a_long_and_a_short_name names.rt '        if self.is_short {' '        if true {'
mutant names-dialect a_language_is_named_with_its_script_region_and_variants names.rt '        if has_dialects {' '        if true {'
mutant names-whole a_language_is_named_with_its_script_region_and_variants names.rt '(Some(script), Some(region)) => self.named("language", &join(&[tag.language(), "-", script, "-", region])),' '(Some(_), Some(_)) => None,'
mutant names-part a_language_is_named_with_its_script_region_and_variants names.rt '(Some(part), None) | (None, Some(part)) => self.named("language", &join(&[tag.language(), "-", part])),' '(Some(_), None) | (None, Some(_)) => None,'
mutant names-script a_language_is_named_with_its_script_region_and_variants names.rt '                script = None;' ''
mutant names-region a_language_is_named_with_its_script_region_and_variants names.rt '                region = None;' ''
mutant names-root a_language_is_named_with_its_script_region_and_variants names.rt '        if tag.language() == "und" {' '        if false {'
mutant names-variant a_language_is_named_with_its_script_region_and_variants names.rt 'for variant in tag.variants() {' 'for variant in tag.variants().iter().take(0) {'
mutant names-brackets a_language_is_named_with_its_script_region_and_variants names.rt ''\''('\'' if !is_wide => '\''['\'',' ''\''('\'' if !is_wide => '\''('\'','
mutant names-wide a_language_is_named_with_its_script_region_and_variants names.rt 'let is_wide = with.contains('\''（'\'');' 'let is_wide = false;'
mutant names-order a_language_is_named_with_its_script_region_and_variants names.rt 'if a.0.len() < b.0.len() { (a, first) } else { (b, second) }' '(a, first)'
mutant field-short currencies_and_fields_have_names names.rt 'Width::Short => self.get(&["field-short/", field]),' 'Width::Short => None,'
mutant field-narrow currencies_and_fields_have_names names.rt 'Width::Narrow => self.get(&["field-narrow/", field]),' 'Width::Narrow => self.get(&["field-short/", field]),'
mutant field-long currencies_and_fields_have_names names.rt '        own.or(self.get(&["field/", field]))' '        own'
mutant currency-name currencies_and_fields_have_names names.rt 'self.get(&["currency/", code, "/name"])' 'self.get(&["currency/", code, "/one"])'

for name in $only; do
  [[ " ${names[*]} " == *" $name "* ]] || { echo "error: there is no defect $name" >&2; exit 1; }
done

status=0
(cd "$work" && "$root/tools/bazel.sh" test --keep_going --jobs="${JOBS:-4}" --test_output=errors //...) > "$work/build.log" 2>&1 || status=$?
(cd "$work" && "$root/tools/bazel.sh" shutdown)

# fails NAME TEST: whether the test failed on that copy.
fails() {
  grep -E "^FAILED +polyglot::tests::$2(:|$)" "$work/bazel-testlogs/$1/polyglot_test/test.log" > /dev/null
}

# Without a defect every test has to pass, or a failure would say nothing. Bazel's status is 3 when only tests fail.
[ "$status" = 0 ] || [ "$status" = 3 ] || { echo "error: the build ended with $status and not with failed tests: see $work/build.log" >&2; exit 1; }
grep -E '^//unbroken:polyglot_test .*PASSED' "$work/build.log" > /dev/null ||
  { echo "error: the tests do not pass on the code as it is: see $work/build.log" >&2; exit 1; }

missed=0
for i in "${!names[@]}"; do
  if fails "${names[i]}" "${tests[i]}"; then
    echo "found   ${names[i]}: ${tests[i]} fails"
  else
    echo "MISSED  ${names[i]}: ${tests[i]} does not fail"
    missed=1
  fi
done
[ $missed = 0 ] || exit 1
echo "every defect was found: ${#names[@]}"
