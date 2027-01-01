# Working on polyglot

| Folder | Holds |
|---|---|
| `rack.toml.wstemplate` | The can's name, toolchain, description and needs. Each commit writes `rack.toml` from it, with the commit's version: change this file, not `rack.toml` |
| `rack.toml` | The can's manifest. `rack lock` writes `MODULE.bazel` and `BUILD.bazel` from it |
| `src/`, `specs/`, `proofs/` | The can's source, what its contracts say, and their proofs |
| `conformance/` | The program that makes the data files from Unicode CLDR, and the comparison with ICU. Its `README.md` says what differs and why |
| `limits/` | A crate that proves that it only allocates, and calls every public function of polyglot |
| `tools/` | `bazel.sh`, which builds those programs from this repository, and `mutants.sh`, which breaks the can in many places and checks that a test finds each defect |

You need rack, the project tool of RattleRack, and its toolchain 0.33.440. Before a change is done:

```sh
rack lock && rack test        # every proof, and the tests
conformance/run.sh            # the data files, and ICU's answers
(cd limits && ../tools/bazel.sh build //:limits)   # callers can prove their limits
tools/mutants.sh /tmp/polyglot-mutants             # the tests find defects
```

The can holds the first three rows, `README.md`, `LICENSE` and `NOTICE`: `rack can list` shows what is in it.

## How a number goes through

| Module | What it does |
|---|---|
| `table`, `shared`, `language` | The form of the files, and the texts of a locale, or of the locale before it where it has none |
| `decimal` | Reads a number and rounds it |
| `plural` | The digits as they are written, and the rules that look at them |
| `pattern` | What stands before and after the digits in a pattern |
| `number` | Shortens and rounds the number, and puts it together from the inside: digits, exponent, affixes, unit |
| `skeleton`, `date`, `zone` | The nearest pattern for the fields of a date, as ICU finds it; the date by that pattern; the names of time zones |
| `between` | The pattern for a range of dates |
| `part` | The list of parts, with spaces and marks of direction made literals |

## Move to another version of CLDR

1. In `conformance/fetch.sh`, add the version with the SHA-256 of both archives.
2. Change the version in `conformance/run.sh`, `README.md`, `src/lib.rt`, `src/tests.rt` and `NOTICE`.
3. Run the four checks above. `make/` stops at a key that it does not know: decide whether polyglot needs it.
