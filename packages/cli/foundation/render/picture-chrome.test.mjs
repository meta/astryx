// Copyright (c) Meta Platforms, Inc. and affiliates.

import {spawnSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {fileURLToPath} from 'node:url';
import {afterEach, describe, expect, it} from 'vitest';

const SCRIPT = fileURLToPath(new URL('./picture-chrome.mjs', import.meta.url));

/** @type {string[]} */
const dirs = [];
afterEach(() => {
  for (const d of dirs.splice(0)) fs.rmSync(d, {recursive: true, force: true});
});

/**
 * The flags picture-chrome.mjs starts its browser with, read from a stand-in
 * browser that writes them down and stops.
 */
function browserFlags() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-picture-chrome-'));
  dirs.push(dir);
  const argsFile = path.join(dir, 'args.json');
  const fake = path.join(dir, 'chrome');
  fs.writeFileSync(
    fake,
    `#!${process.execPath}\n` +
      `require('node:fs').writeFileSync(${JSON.stringify(argsFile)}, JSON.stringify(process.argv.slice(2)));\n`,
    {mode: 0o755},
  );
  const batch = JSON.stringify([
    {
      html: path.join(dir, 'p.html'),
      png: path.join(dir, 'p.png'),
      mode: 'light',
    },
  ]);
  spawnSync(process.execPath, [SCRIPT, fake, batch], {
    env: {...process.env, TMPDIR: dir},
    timeout: 20_000,
  });
  return /** @type {string[]} */ (
    JSON.parse(fs.readFileSync(argsFile, 'utf8'))
  );
}

describe.skipIf(process.platform === 'win32')("a picture's Chrome", () => {
  it('keeps away from the system keychain and password store', () => {
    const flags = browserFlags();
    expect(flags).toContain('--use-mock-keychain');
    expect(flags).toContain('--password-store=basic');
  });
});
