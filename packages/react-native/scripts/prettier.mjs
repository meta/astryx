// Copyright (c) Meta Platforms, Inc. and affiliates.

// The repository's Prettier, for the package's generators and checks. Generated TypeScript and Markdown is written as
// this Prettier formats it, so the files the generators write are the files a Prettier check accepts, and `--check`
// compares them byte for byte. The settings are the repository's own (the `.prettierrc.json` Prettier finds for each
// file, or the package's own for a file outside any folder that has them); the version is the package's pinned
// development dependency.
//
//   formatSources([{file, text}]) -> string[]   each text as Prettier formats it at its file (other kinds unchanged)
//   formatSource(file, text) -> string          one text
//   FORMATTED                                   the extensions Prettier formats here: .ts, .tsx, .md
//
// Prettier's API is asynchronous; the generators are synchronous, so one child process formats a whole batch.

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORKER = path.join(HERE, 'prettier-worker.mjs');

/** The file extensions Prettier formats in this package (the open repository's Prettier check covers the same). */
export const FORMATTED = /\.(ts|tsx|md)$/;

/** Each entry's text as Prettier formats it at its file; a file Prettier does not format here comes back unchanged. */
export function formatSources(entries) {
  const indexes = [];
  const batch = [];
  entries.forEach((entry, index) => {
    if (FORMATTED.test(entry.file)) {
      indexes.push(index);
      batch.push({file: path.resolve(entry.file), text: entry.text});
    }
  });
  const out = entries.map(entry => entry.text);
  if (!batch.length) return out;
  // The batch goes through a scratch folder of its own: a large batch on a pipe can stall the child's read.
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-prettier-'));
  let formatted;
  try {
    const input = path.join(scratch, 'in.json');
    const output = path.join(scratch, 'out.json');
    fs.writeFileSync(input, JSON.stringify(batch));
    const result = spawnSync(process.execPath, [WORKER, input, output], {encoding: 'utf8'});
    if (result.status !== 0) throw new Error(`prettier: ${(result.stderr || result.error?.message || 'the formatter failed').trim()}`);
    formatted = JSON.parse(fs.readFileSync(output, 'utf8'));
  } finally {
    fs.rmSync(scratch, {recursive: true, force: true});
  }
  indexes.forEach((index, i) => {
    out[index] = formatted[i];
  });
  return out;
}

/** One text as Prettier formats it at `file`. */
export function formatSource(file, text) {
  return formatSources([{file, text}])[0];
}
