// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Every component read prints an import that works in an app: the
 * `**Import:**` line of `astryx component <Name>` names exports of its path,
 * for Core and each integration the docs site installs. The lines compile in
 * memory against package source, each name used as a value.
 *
 * @position packages/cli/test — printed import lines
 */

import {createRequire} from 'node:module';
import * as path from 'node:path';
import {describe, expect, it} from 'vitest';
import {runCli} from '../test-utils/run-cli.mjs';

const REPO = path.resolve(import.meta.dirname, '../../..');
/** The workspace app that installs Core and every integration. */
const APP = path.join(REPO, 'apps/docsite');
const ts = createRequire(path.join(REPO, 'package.json'))('typescript');

const OPTIONS = {
  strict: true,
  jsx: ts.JsxEmit.ReactJSX,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  customConditions: ['source'],
  target: ts.ScriptTarget.ES2022,
  lib: ['lib.es2023.d.ts', 'lib.dom.d.ts'],
  noEmit: true,
  skipLibCheck: true,
  types: [],
};

/** @param {Map<string, string>} files */
function memoryHost(files) {
  const host = ts.createCompilerHost(OPTIONS);
  const {fileExists, readFile, getSourceFile} = host;
  host.fileExists = (/** @type {string} */ f) =>
    files.has(f) || fileExists.call(host, f);
  host.readFile = (/** @type {string} */ f) =>
    files.get(f) ?? readFile.call(host, f);
  host.getSourceFile = (
    /** @type {string} */ f,
    /** @type {any} */ lang,
    /** @type {any} */ ...rest
  ) =>
    files.has(f)
      ? ts.createSourceFile(f, files.get(f), lang)
      : getSourceFile.call(host, f, lang, ...rest);
  return host;
}

describe('component reads', () => {
  it('print an import line whose names the path exports', async () => {
    const list = await runCli(['component', '--list', '--json'], {cwd: APP});
    const names = Object.values(JSON.parse(list.stdout).data.components)
      .flat()
      .map((/** @type {any} */ c) => c.name);
    expect(names.length).toBeGreaterThan(200);
    /** @type {string[]} */
    const missing = [];
    /** @type {Map<string, string>} */
    const files = new Map();
    /** @type {Map<string, string>} */
    const lineOf = new Map();
    /** @type {Map<string, string>} */
    const printed = new Map();
    // A batch read prints each component's read in turn, under its `# Name`.
    for (let k = 0; k < names.length; k += 100) {
      const read = await runCli(['component', ...names.slice(k, k + 100)], {
        cwd: APP,
      });
      expect(read.status, read.stderr).toBe(0);
      let current = null;
      for (const l of read.stdout.split('\n')) {
        if (l.startsWith('# ')) current = l.slice(2).trim();
        const line = l.startsWith('**Import:**')
          ? l.match(/import\s*\{[^}]*\}\s*from\s*'[^']+';/)?.[0]
          : null;
        if (current && line && !printed.has(current))
          printed.set(current, line);
      }
    }
    for (const name of names) {
      const line = printed.get(name);
      if (!line) {
        missing.push(name);
        continue;
      }
      const used = /\{([^}]*)\}/
        .exec(line)[1]
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
      const file = path.join(APP, '__import_line_probes__', `${name}.tsx`);
      files.set(file, `${line}\nexport const used = [${used.join(', ')}];\n`);
      lineOf.set(file, `${name}: ${line}`);
    }
    expect(missing, 'These component reads print no import line.').toEqual([]);
    const program = ts.createProgram(
      [...files.keys()],
      OPTIONS,
      memoryHost(files),
    );
    const broken = [...files.keys()].flatMap(file =>
      program
        .getSemanticDiagnostics(program.getSourceFile(file))
        .map(
          (/** @type {any} */ d) =>
            `${lineOf.get(file)} TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`,
        ),
    );
    expect(broken, 'Fix the import these component reads print.').toEqual([]);
  }, 300_000);
});
