// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file entrypoint-guard.test.mjs
 * @input Uses vitest, node:child_process, node:fs, node:os, node:path, node:url,
 *   this repository's tracked source files
 * @output Guard that a script decides "am I the entrypoint?" by comparing two
 *   file URLs, never by prefixing `process.argv[1]` with `file://`; and that a
 *   script under scripts/, .github/scripts/ or internal/ resolves
 *   `process.argv[1]` to its real path before it compares
 * @position Tooling; `process.argv[1]` is a filesystem path and
 *   `import.meta.url` is a percent-encoded URL, so the concatenation only matches
 *   in a checkout whose whole path uses characters a URL leaves alone. Node also
 *   gives `import.meta.url` as the module's real path, so a script started
 *   through a symlinked directory fails a comparison that does not resolve links.
 *   Either way the guarded block is dead: the script runs, prints nothing and
 *   exits 0.
 */

import {execFileSync, spawnSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {describe, it, expect, afterEach} from 'vitest';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

/**
 * Folders whose scripts run from a checkout path that can hold a symbolic link.
 * Each guard stays self-contained: workflows check out and tests copy single
 * scripts, so a shared guard module would not be there to import.
 */
const GUARDED_ROOTS = ['scripts/', '.github/scripts/', 'internal/'];

/**
 * `import.meta.url === \`file://${process.argv[1]}\`` and its string-concatenation
 * twin. Written as a pattern over source text, never used as a guard: a scan needs
 * the broken comparison somewhere as data, and `trackedSources()` skips every test
 * file — this one included.
 */
const NAIVE_ENTRYPOINT_GUARD =
  /import\.meta\.url\s*===\s*(?:`file:\/\/\$\{process\.argv\[1\]\}`|'file:\/\/'\s*\+\s*process\.argv\[1\])/;

const tempDirs = [];
afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

/**
 * Tracked runnable sources, excluding test files. A guard lives in a `.ts`
 * entrypoint as readily as in an `.mjs` one — `internal/vibe-tests/setup-test/`
 * has both — so the scan covers every extension a command runs from.
 */
function trackedSources() {
  const listing = execFileSync('git', ['ls-files', '-z'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return listing
    .split('\0')
    .filter(Boolean)
    .filter(file => /\.[mc]?[jt]s$/.test(file))
    .filter(file => !/\.test\.[mc]?[jt]s$/.test(file))
    .filter(file => fs.existsSync(path.join(REPO_ROOT, file)));
}

describe('entrypoint guard', () => {
  it('never builds a file URL by appending the argv path to a prefix', () => {
    const offenders = [];
    for (const file of trackedSources()) {
      const source = fs.readFileSync(path.join(REPO_ROOT, file), 'utf8');
      const lines = source.split('\n');
      for (let index = 0; index < lines.length; index++) {
        if (NAIVE_ENTRYPOINT_GUARD.test(lines[index])) {
          offenders.push(`${file}:${index + 1}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('resolves the argv path to its real path in every guard', () => {
    // A guard reads `process.argv[1]` and `import.meta.url` (or
    // `import.meta.filename`) within a few lines of each other.
    const offenders = [];
    for (const file of trackedSources()) {
      if (!GUARDED_ROOTS.some(root => file.startsWith(root))) {
        continue;
      }
      const lines = fs
        .readFileSync(path.join(REPO_ROOT, file), 'utf8')
        .split('\n');
      for (let index = 0; index < lines.length; index++) {
        if (!lines[index].includes('process.argv[1]')) {
          continue;
        }
        const nearby = lines
          .slice(Math.max(0, index - 2), index + 3)
          .join('\n');
        if (!/import\.meta\.(?:url|filename)/.test(nearby)) {
          continue;
        }
        // The real-path call throws for an argv that is not a file (a Vitest
        // config, `node -e`), so it needs an existence check or a `try`.
        const guarded =
          nearby.includes('existsSync(process.argv[1])') ||
          lines
            .slice(Math.max(0, index - 4), index)
            .some(line => /\btry\s*\{/.test(line));
        if (!nearby.includes('realpathSync(process.argv[1]') || !guarded) {
          offenders.push(`${file}:${index + 1}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('runs a script started through a symlinked directory', () => {
    const dir = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), 'entrypoint-symlink-')),
    );
    tempDirs.push(dir);
    const realDir = path.join(dir, 'real');
    const linkDir = path.join(dir, 'link');
    fs.mkdirSync(realDir);
    fs.symlinkSync(realDir, linkDir, 'dir');
    fs.writeFileSync(
      path.join(realDir, 'cli.mjs'),
      [
        "import {existsSync, realpathSync} from 'node:fs';",
        "import * as path from 'node:path';",
        "import {fileURLToPath, pathToFileURL} from 'node:url';",
        'const result = {',
        '  realPathComparison: Boolean(',
        '    process.argv[1] &&',
        '      existsSync(process.argv[1]) &&',
        '      realpathSync(process.argv[1]) === fileURLToPath(import.meta.url),',
        '  ),',
        '  urlComparison:',
        '    import.meta.url === pathToFileURL(process.argv[1]).href,',
        '  pathComparison:',
        '    path.resolve(process.argv[1]) === fileURLToPath(import.meta.url),',
        '};',
        'export default result;',
        'if (result.realPathComparison) {',
        '  process.stdout.write(JSON.stringify(result));',
        '}',
      ].join('\n'),
    );
    fs.writeFileSync(
      path.join(realDir, 'importer.mjs'),
      [
        "import result from './cli.mjs';",
        'process.stdout.write(',
        '  JSON.stringify({realPathComparison: result.realPathComparison}),',
        ');',
      ].join('\n'),
    );

    const direct = spawnSync(
      process.execPath,
      [path.join(linkDir, 'cli.mjs')],
      {
        encoding: 'utf8',
      },
    );
    const imported = spawnSync(
      process.execPath,
      [path.join(linkDir, 'importer.mjs')],
      {encoding: 'utf8'},
    );

    expect(direct.status).toBe(0);
    expect(JSON.parse(direct.stdout)).toEqual({
      realPathComparison: true,
      urlComparison: false,
      pathComparison: false,
    });
    expect(imported.status).toBe(0);
    expect(JSON.parse(imported.stdout)).toEqual({realPathComparison: false});
  });

  it('fires the URL-to-URL comparison where the concatenation does not', () => {
    // The trigger is a checkout path containing a character a file URL
    // percent-encodes. A temp directory supplies it whatever the machine
    // holding this checkout is called.
    const dir = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), 'entrypoint guard-')),
    );
    tempDirs.push(dir);
    const moduleFile = path.join(dir, 'cli.mjs');
    fs.writeFileSync(
      moduleFile,
      [
        "import {pathToFileURL} from 'node:url';",
        'const concatenation =',
        "  import.meta.url === 'file://' + process.argv[1];",
        'const urlComparison =',
        '  process.argv[1] &&',
        '  import.meta.url === pathToFileURL(process.argv[1]).href;',
        'process.stdout.write(JSON.stringify({concatenation, urlComparison}));',
      ].join('\n'),
    );

    const result = spawnSync(process.execPath, [moduleFile], {
      encoding: 'utf8',
    });

    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({
      concatenation: false,
      urlComparison: true,
    });
  });
});
