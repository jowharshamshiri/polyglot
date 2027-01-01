#!/bin/bash
# Copyright 2026 The polyglot contributors
# SPDX-License-Identifier: Apache-2.0

# Puts the files of a version of Unicode CLDR that make/ reads in FOLDER, for the languages of languages.txt:
#
#   conformance/fetch.sh VERSION FOLDER
#
# VERSION is 49.0.0, which polyglot's data is made from, or 48.2.3, which Node.js has, for the comparison with it.
# The two archives, about 115 MB together, are checked against their SHA-256 and not kept.

set -euo pipefail
[ $# = 2 ] || { echo "usage: $0 VERSION FOLDER" >&2; exit 2; }
case $1 in
  49.0.0) json=3b1f5d684d29c541d3acf91fe834b3fe36ae0f34775e3ee50e93558bf14ca174 short=49
    common=78403d8d6fb1fed6e208bf9001bf5be00bb5abfd9f8110dae062bf49309d6a89 ;;
  48.2.3) json=d580253a99baea84f7fc361b91a73023f2268331a1671244cf8180b4e008e0e4 short=48.2
    common=d2844f9dbf6124d11a7b047f5381a467902d82a673be3d658f4c0791ffa0b83b ;;
  *) echo "error: $1 is no version that this script knows" >&2; exit 2 ;;
esac
version=$1
here=$(dirname "$(realpath "$0")")
mkdir -p "$2"
cd "$2"
stamp=$(sha256sum "$here/languages.txt" "$here/fetch.sh" | sha256sum)
[ ! -f complete ] || [ "$(cat complete)" != "$stamp" ] || exit 0
rm -f complete

# fetch SHA256 FILE ADDRESS: CLDR_ARCHIVES names a folder that may have FILE already.
fetch() {
  if [ -n "${CLDR_ARCHIVES:-}" ] && [ -f "$CLDR_ARCHIVES/$2" ]; then
    ln -sf "$(realpath "$CLDR_ARCHIVES/$2")" "$2"
  else
    curl --fail --silent --show-error --location --output "$2" "$3"
  fi
  echo "$1  $2" | sha256sum --check --quiet
}

fetch "$json" "cldr-$version-json-full.zip" \
  "https://github.com/unicode-org/cldr-json/releases/download/$version/cldr-$version-json-full.zip"
fetch "$common" "cldr-common-$short.zip" "https://www.unicode.org/Public/cldr/$short/cldr-common-$short.zip"

languages=$(paste -sd '|' "$here/languages.txt")
mapfile -t files < <(unzip -Z1 "cldr-$version-json-full.zip" | grep -E "^(cldr-core/.*|cldr-bcp47/bcp47/.*|cldr-(numbers|units|dates|misc|cal-persian|cal-buddhist|cal-roc|cal-japanese|cal-islamic|localenames)-full/main/($languages)(-[A-Za-z0-9]+)*/(numbers|currencies|units|dateFields|listPatterns|ca-[a-z]+|timeZoneNames|territories|languages|scripts|variants|localeDisplayNames))\\.json$")
unzip -q -o "cldr-$version-json-full.zip" "${files[@]}"
# The JSON has the signs of a language's own numbering systems alone, and the XML those of others too.
mapfile -t files < <(unzip -Z1 "cldr-common-$short.zip" | grep -E "^common/main/(root|($languages)(_[A-Za-z0-9]+)*)\\.xml$")
unzip -q -o "cldr-common-$short.zip" "${files[@]}"
rm "cldr-$version-json-full.zip" "cldr-common-$short.zip"
echo "$stamp" > complete
