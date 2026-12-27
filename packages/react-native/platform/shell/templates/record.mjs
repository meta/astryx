// Copyright (c) Meta Platforms, Inc. and affiliates.

// The template record (UPSTREAM.json): the digest of every file under platform/shell/templates/{ios,android} as copied
// from React Native's app template. `node record.mjs --check` fails when a template file was edited or added without
// updating the record (the generator edits templates by anchored replacement at run time, never in place); `node
// record.mjs --write` records the files as they are, keeping the package name and version in the record (an adopted
// template bump updates those by hand, with the files).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const RECORD = path.join(here, 'UPSTREAM.json');

function files() {
  const out = [];
  for (const platform of ['ios', 'android']) {
    const walk = (dir, prefix) => {
      for (const entry of fs.readdirSync(dir, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
        const full = path.join(dir, entry.name);
        const relative = `${prefix}/${entry.name}`;
        if (entry.isDirectory()) walk(full, relative);
        else if (entry.name !== '.DS_Store') out.push(relative);
      }
    };
    walk(path.join(here, platform), platform);
  }
  return out.sort();
}

export function recorded() {
  return JSON.parse(fs.readFileSync(RECORD, 'utf8'));
}

export function actual() {
  return files().map(file => {
    const data = fs.readFileSync(path.join(here, file));
    return {path: file, sha256: crypto.createHash('sha256').update(data).digest('hex'), bytes: data.length};
  });
}

/** The differences between the record and the files: [] when current. */
export function problems() {
  const record = recorded();
  const byPath = new Map(record.files.map(entry => [entry.path, entry]));
  const out = [];
  const present = actual();
  for (const entry of present) {
    const known = byPath.get(entry.path);
    if (!known) out.push(`${entry.path}: not in UPSTREAM.json (a template file the record does not know)`);
    else if (known.sha256 !== entry.sha256 || known.bytes !== entry.bytes) out.push(`${entry.path}: differs from UPSTREAM.json (edited; the generator edits templates at run time, never in place)`);
  }
  for (const entry of record.files) if (!present.some(file => file.path === entry.path)) out.push(`${entry.path}: in UPSTREAM.json but missing`);
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const write = process.argv.includes('--write');
  if (write) {
    const record = recorded();
    record.files = actual();
    fs.writeFileSync(RECORD, `${JSON.stringify(record, null, 2)}\n`);
    console.log(`templates/UPSTREAM.json: ${record.files.length} files recorded`);
  } else {
    const found = problems();
    for (const problem of found) console.error(`templates: ${problem}`);
    console.log(found.length ? `templates: ${found.length} problem(s)` : `templates: ${recorded().files.length} files match UPSTREAM.json`);
    process.exit(found.length ? 1 : 0);
  }
}
