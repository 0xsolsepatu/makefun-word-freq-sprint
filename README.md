# Fastest Top-10 Word Frequency Sprint in Node

[![make.fun bounty](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/0xsolsepatu/makefun-word-freq-sprint/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/0xsolsepatu/makefun-word-freq-sprint/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Entry for the make.fun bounty
[Fastest Top-10 Word Frequency Sprint in Node](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636).

`main.mjs` is the brief-facing entrypoint and `main.ts` (run by Node.js 22
as `node main.ts`, the file make.fun's runtime executes) holds the program;
`node main.mjs` runs exactly the same code. It reads the single test file
in `/input` and writes the ten most frequent lowercase words to the
matching file in `/output`, one `word count` per line: highest count
first, ties in ascending lexicographic order, fewer than ten lines when
fewer than ten distinct words exist.

## How it is fast

- One pass over the raw bytes; no string is allocated per occurrence.
- Words of 1–3 letters are counted in a flat `Int32Array` indexed by
  their base-26 code, with a touched-list for the final scan.
- Longer words go into a custom open-addressing hash table over the
  bytes. A probe counts as a hit only after every byte of the stored
  word compares equal and the stored word ends exactly there, so hash
  collisions can never merge different words.
- The best ten are selected by tracking the current worst member;
  candidates tied with it are compared byte-by-byte before any string
  is allocated for them.

Standard library only, no network, deterministic output.

## License

MIT — see [LICENSE](LICENSE).
