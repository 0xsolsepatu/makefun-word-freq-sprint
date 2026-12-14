// Fastest Top-10 Word Frequency Sprint in Node.
//
// Reads the single test file in /input and writes the ten most frequent
// lowercase words to the matching file in /output, one "word count" per
// line, count descending and ties in ascending lexicographic (byte) order.
//
// Strategy, tuned for the graded sizes (roughly 0.8-4 MB of text):
//   * one pass over the raw bytes, no string allocation per occurrence;
//   * words of 1-3 letters counted in a flat Int32Array indexed by their
//     base-26 code, with a touched-list so the final scan stays short;
//   * longer words counted in a custom open-addressing hash table keyed by
//     a 33-multiplier hash of the bytes; a probe only counts as a hit after
//     every byte of the stored word is compared equal and the stored word
//     is known to end there, so hash collisions (including engineered
//     ones) can never merge two different words;
//   * the answer is selected by keeping the current best ten and their
//     worst member, comparing tied candidates byte-by-byte against that
//     worst word before allocating any string for them.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inputName = readdirSync('/input').find((f) => f.endsWith('.in'));
const buf = readFileSync('/input/' + inputName);
const n = buf.length;

// Counts for words of length 1, 2 and 3: 26 + 26^2 + 26^3 slots.
const small = new Int32Array(18278);
const touched: number[] = [];

// Hash table for words of length >= 4. counts[idx] === 0 marks an empty
// slot; slots lists the occupied indexes in insertion order. Inputs in
// the graded size range can hold close to 90,000 distinct long words, so
// they start with a table that holds them under the 70% grow threshold
// without a rehash; much larger inputs are long-word texts with few
// distinct words, where the smaller table is cheaper to allocate.
let cap = n >= 700000 && n <= 2000000 ? 131072 : 65536;
let mask = cap - 1;
let starts = new Int32Array(cap);
let counts = new Int32Array(cap);
let hashes = new Int32Array(cap);
let slots = new Int32Array(cap);
let used = 0;

let i = 0;
while (i < n) {
  const b = buf[i];
  if (b < 97 || b > 122) {
    i++;
    continue;
  }
  const s = i;
  // Short words first: peek at the next three bytes so a 1-3 letter word
  // never pays for hashing or probing.
  const b1 = i + 1 < n ? buf[i + 1] : 0;
  if (b1 < 97 || b1 > 122) {
    const k = b - 97;
    if (small[k] === 0) touched.push(k);
    small[k]++;
    i++;
    continue;
  }
  const b2 = i + 2 < n ? buf[i + 2] : 0;
  if (b2 < 97 || b2 > 122) {
    const k = 26 + (b - 97) * 26 + (b1 - 97);
    if (small[k] === 0) touched.push(k);
    small[k]++;
    i += 2;
    continue;
  }
  const b3 = i + 3 < n ? buf[i + 3] : 0;
  if (b3 < 97 || b3 > 122) {
    const k = 702 + ((b - 97) * 26 + (b1 - 97)) * 26 + (b2 - 97);
    if (small[k] === 0) touched.push(k);
    small[k]++;
    i += 3;
    continue;
  }
  // Longer word: hash its bytes while scanning to its end.
  let h = 5381;
  let pos = 0;
  let c = b;
  do {
    h = (Math.imul(h, 33) ^ c) | 0;
    pos++;
    i++;
    c = i < n ? buf[i] : 0;
  } while (c >= 97 && c <= 122);

  let idx = (h ^ (h >>> 15)) & mask;
  for (;;) {
    if (counts[idx] === 0) {
      starts[idx] = s;
      counts[idx] = 1;
      hashes[idx] = h;
      slots[used++] = idx;
      if (used * 10 > cap * 7) {
        // Grow at 70% load, rehashing from the stored hashes.
        const oldStarts = starts;
        const oldCounts = counts;
        const oldHashes = hashes;
        const oldSlots = slots;
        cap <<= 1;
        mask = cap - 1;
        starts = new Int32Array(cap);
        counts = new Int32Array(cap);
        hashes = new Int32Array(cap);
        slots = new Int32Array(cap);
        for (let u = 0; u < used; u++) {
          const j = oldSlots[u];
          let id2 = (oldHashes[j] ^ (oldHashes[j] >>> 15)) & mask;
          while (counts[id2] !== 0) id2 = (id2 + 1) & mask;
          starts[id2] = oldStarts[j];
          counts[id2] = oldCounts[j];
          hashes[id2] = oldHashes[j];
          slots[u] = id2;
        }
      }
      break;
    }
    if (hashes[idx] === h) {
      const st = starts[idx];
      let k = 0;
      let eq = true;
      for (; k < pos; k++) {
        if (buf[st + k] !== buf[s + k]) {
          eq = false;
          break;
        }
      }
      if (eq) {
        // The stored word must also end exactly here, otherwise it is a
        // longer word that merely begins with this one.
        const nb = st + pos < n ? buf[st + pos] : 0;
        if (nb < 97 || nb > 122) {
          counts[idx]++;
          break;
        }
      }
    }
    idx = (idx + 1) & mask;
  }
}

// Select the best ten. bw/bc hold word and count; bs/bl remember where a
// long word sits in the buffer (bs === -1 for short words) so tied
// candidates can be compared against the current worst without allocating.
const bw: string[] = [];
const bc: number[] = [];
const bs: number[] = [];
const bl: number[] = [];
let worst = -1;

function recomputeWorst(): void {
  worst = 0;
  for (let j = 1; j < bc.length; j++) {
    if (bc[j] < bc[worst] || (bc[j] === bc[worst] && bw[j] > bw[worst])) {
      worst = j;
    }
  }
}

for (let t = 0; t < touched.length; t++) {
  const k = touched[t];
  const c = small[k];
  if (bc.length === 10 && c < bc[worst]) continue;
  let w: string;
  if (k < 26) {
    w = String.fromCharCode(97 + k);
  } else if (k < 702) {
    const v = k - 26;
    w = String.fromCharCode(97 + ((v / 26) | 0), 97 + (v % 26));
  } else {
    const v = k - 702;
    w = String.fromCharCode(
      97 + ((v / 676) | 0),
      97 + (((v / 26) | 0) % 26),
      97 + (v % 26),
    );
  }
  if (bc.length < 10) {
    bw.push(w);
    bc.push(c);
    bs.push(-1);
    bl.push(w.length);
    if (bc.length === 10) recomputeWorst();
  } else if (c > bc[worst] || (c === bc[worst] && w < bw[worst])) {
    bw[worst] = w;
    bc[worst] = c;
    bs[worst] = -1;
    bl[worst] = w.length;
    recomputeWorst();
  }
}

for (let u = 0; u < used; u++) {
  const j = slots[u];
  const c = counts[j];
  if (bc.length === 10 && c < bc[worst]) continue;
  const st = starts[j];
  if (bc.length === 10 && c === bc[worst] && bs[worst] >= 0) {
    // Tied with the worst of the ten: the lexicographically smaller word
    // stays. Compare bytes directly; a word that is a prefix of the other
    // comes first.
    const wst = bs[worst];
    const wl = bl[worst];
    let less = false;
    let k = 0;
    for (;;) {
      const cb = st + k < n ? buf[st + k] : 0;
      const cIsLetter = cb >= 97 && cb <= 122;
      if (k >= wl) {
        less = false;
        break;
      }
      if (!cIsLetter) {
        less = true;
        break;
      }
      const wb = buf[wst + k];
      if (cb !== wb) {
        less = cb < wb;
        break;
      }
      k++;
    }
    if (!less) continue;
    let e = st;
    while (e < n && buf[e] >= 97 && buf[e] <= 122) e++;
    bw[worst] = buf.toString('latin1', st, e);
    bc[worst] = c;
    bs[worst] = st;
    bl[worst] = e - st;
    recomputeWorst();
    continue;
  }
  let e = st;
  while (e < n && buf[e] >= 97 && buf[e] <= 122) e++;
  const w = buf.toString('latin1', st, e);
  if (bc.length < 10) {
    bw.push(w);
    bc.push(c);
    bs.push(st);
    bl.push(e - st);
    if (bc.length === 10) recomputeWorst();
  } else if (c > bc[worst] || (c === bc[worst] && w < bw[worst])) {
    bw[worst] = w;
    bc[worst] = c;
    bs[worst] = st;
    bl[worst] = e - st;
    recomputeWorst();
  }
}

const order = bw.map((w, j) => j);
order.sort((a, b2) => bc[b2] - bc[a] || (bw[a] < bw[b2] ? -1 : 1));
const lines = order.map((j) => bw[j] + ' ' + bc[j]);
const answer = lines.length === 0 ? '' : lines.join('\n') + '\n';

const outputPath = '/output/' + String(inputName).replace(/\.in$/, '.out');
try {
  writeFileSync(outputPath, answer);
} catch {
  mkdirSync('/output', { recursive: true });
  writeFileSync(outputPath, answer);
}
