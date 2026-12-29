import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";

// CSV column count: for each input line, report how many fields it holds
// under the brief's scanner. A comma counts only while outside a
// double-quoted section; a double-quote toggles the section, except that
// inside a section a doubled double-quote consumes both and stays
// inside. Only bytes 0x22 (") and 0x2C (,) mean anything, so the scan
// works on raw bytes: multi-byte UTF-8, BOM, NUL and control characters
// (including U+2028/U+2029, which Python's splitlines would split on)
// never disturb a line. Lines end at LF only. Single pass over the whole
// file, one function, no per-line re-scanning.

const inputDirectory = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDirectory = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const inputFileName = readdirSync(inputDirectory).find((name) => name.endsWith(".in"));
if (!inputFileName) throw new Error("no .in file in " + inputDirectory);
const inputBytes = readFileSync(`${inputDirectory}/${inputFileName}`);
const outputPath = `${outputDirectory}/${inputFileName.slice(0, -3)}.out`;

const LF = 10;
const QUOTE = 34;
const COMMA = 44;
const results: string[] = [];
let fields = 1; // fields in the current line: commas outside quotes + 1
let inQuotes = false;
let lineHasBytes = false; // any byte since the last LF (for EOF handling)

function flushLine() {
  results.push(String(fields));
  fields = 1;
  inQuotes = false;
  lineHasBytes = false;
}

for (let i = 0; i < inputBytes.length; i++) {
  // Fast-forward over runs of inert bytes (anything but LF, quote or
  // comma): they only mark the line as non-empty. Equivalent to the
  // byte-by-byte scan, just fewer iterations on inert-heavy files.
  while (i < inputBytes.length) {
    const b = inputBytes[i];
    if (b === LF || b === QUOTE || b === COMMA) break;
    i++;
  }
  if (i >= inputBytes.length) break;
  const byte = inputBytes[i];
  if (byte === LF) {
    flushLine();
    continue;
  }
  lineHasBytes = true;
  if (byte === QUOTE) {
    if (inQuotes && i + 1 < inputBytes.length && inputBytes[i + 1] === QUOTE) {
      i++; // doubled quote inside a section: consume both, stay inside
    } else {
      inQuotes = !inQuotes;
    }
  } else if (byte === COMMA && !inQuotes) {
    fields++;
  }
}
// A file ends with an LF, so a trailing LF flushes the last line and
// starts no further one. Only a final segment without its LF (not in
// the spec) still needs flushing. Note lineHasBytes is set only by
// non-LF bytes, so a file of only LFs (all empty lines) flushes once
// per LF and nothing extra at EOF.
if (lineHasBytes) flushLine();

mkdirSync(outputDirectory, { recursive: true });
writeFileSync(outputPath, results.length > 0 ? results.join("\n") + "\n" : "");
