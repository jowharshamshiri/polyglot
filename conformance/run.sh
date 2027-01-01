#!/bin/bash
# Copyright 2026 The polyglot contributors
# SPDX-License-Identifier: Apache-2.0

# Makes polyglot's data files, and compares polyglot with Node.js on every locale of the languages in languages.txt.
#
#   conformance/run.sh           makes the files of CLDR 49.0.0 in conformance/data/files, and compares
#   conformance/run.sh --files   only makes the files
#
# The comparison is made with the data that Node.js has, CLDR 48.2, so that what differs is the code. It needs the `node` of
# Node.js with ICU 78, which record/record.js checks. DATA names a folder for what is downloaded and made, which takes 500 MB; by
# default it is conformance/data, which git leaves alone.

set -euo pipefail
cd "$(dirname "$(realpath "$0")")"
[ $# = 0 ] || [ "$*" = --files ] || { echo "usage: $0 [--files]" >&2; exit 2; }
data=${DATA:-$PWD/data}
mkdir -p "$data"
../tools/bazel.sh build //make //:conformance
./fetch.sh 49.0.0 "$data/cldr-49.0.0"
bazel-bin/make/make "$data/cldr-49.0.0" languages.txt "$data/files"
[ "$*" != --files ] || exit 0

./fetch.sh 48.2.3 "$data/cldr-48.2.3"
bazel-bin/make/make "$data/cldr-48.2.3" languages.txt "$data/files-48.2.3" > /dev/null
work=$(mktemp -d)
trap 'rm -r "$work"' EXIT
node record/tags.js "$data/cldr-48.2.3" > "$work/tags.recorded"
node record/locales.js "$data/cldr-48.2.3" languages.txt > "$work/locales"
split --number=l/4 "$work/locales" "$work/part."
for part in "$work"/part.??; do
  node record/record.js "$part" > "$part.recorded" &
  node record/dates.js "$part" > "$part.dates.recorded" &
  node record/names.js "$data/cldr-48.2.3" "$part" > "$part.names.recorded" &
done
wait
failed=0
for recorded in "$work"/*.recorded; do
  bazel-bin/conformance "$data/files-48.2.3" "$recorded" || failed=1
done
exit $failed
