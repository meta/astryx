// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The published `@astryxdesign/cli/json` types: the envelope types carry
 * `apiVersion`, the field every `--json` envelope has, and the consumer
 * functions are callable values. Type-checks a consumer fixture for each.
 */

import {describe, it, expect} from 'vitest';
import {spawnSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';

const INDEX = fileURLToPath(new URL('./index.ts', import.meta.url));
const BASE = fileURLToPath(
  new URL('../../foundation/response/base.d.ts', import.meta.url),
);
const TSC = createRequire(import.meta.url).resolve('typescript/bin/tsc');

const FIXTURE = `
import type {
  assertResponse,
  CLIError,
  CLIUnsupportedError,
  parseResponse,
} from ${JSON.stringify(INDEX)};

declare const error: CLIError;
declare const unsupported: CLIUnsupportedError;
declare const parsed: Exclude<ReturnType<typeof parseResponse>, CLIError | CLIUnsupportedError>;
declare const asserted: ReturnType<typeof assertResponse<'manifest'>>;

export const versions: number[] = [
  error.apiVersion,
  unsupported.apiVersion,
  parsed.apiVersion,
  asserted.apiVersion,
];
`;

const CALL_FIXTURE = `
import {assertResponse, isError, parseResponse} from ${JSON.stringify(INDEX)};

declare const raw: string;

const result = parseResponse(raw);
export const message: string | undefined = isError(result)
  ? result.error
  : undefined;
export const version: number = assertResponse(raw, 'manifest').apiVersion;
`;

const FUNCTION_DOCS = ['parseResponse', 'isError', 'assertResponse'];

/**
 * The declaration `base.d.ts` gives a function, on one line: the name, type
 * parameters, parameters and return type, without `export function`.
 * @param {string} name
 */
function declaredSignature(name) {
  const source = fs.readFileSync(BASE, 'utf-8');
  const match = source.match(
    new RegExp(`export function ${name}\\b([\\s\\S]*?);\\n`),
  );
  if (!match) throw new Error(`base.d.ts declares no ${name}`);
  return (name + match[1])
    .replace(/\s+/g, ' ')
    .replace(/\( /g, '(')
    .replace(/,? \)/g, ')');
}

/** @param {string} name */
async function loadFunctionDoc(name) {
  const url = pathToFileURL(
    fileURLToPath(new URL(`./${name}.doc.mjs`, import.meta.url)),
  ).href;
  return (await import(url)).doc;
}

/**
 * One fixture module per function doc example: the example's own imports
 * stay at the top, pointed at the types entry, and its body runs in a block
 * with the three functions in scope.
 * @param {string} code
 */
function exampleFixture(code) {
  const lines = code.split('\n');
  const imports = lines
    .filter(l => l.startsWith('import '))
    .map(l => l.replace(`'@astryxdesign/cli/json'`, JSON.stringify(INDEX)));
  const body = lines.filter(l => !l.startsWith('import ')).join('\n');
  return `import {assertResponse, isError, parseResponse} from ${JSON.stringify(INDEX)};
${imports.join('\n')}

declare const stdout: string;
declare function suggest(suggestions: unknown[]): void;

export function example() {
${body}
}
`;
}

/** Type-checks a consumer fixture under strict settings; returns tsc's output and exit status. */
function typecheck(fixture) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-envelope-types-'));
  try {
    fs.writeFileSync(path.join(dir, 'fixture.ts'), fixture);
    fs.writeFileSync(
      path.join(dir, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'bundler',
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          allowImportingTsExtensions: true,
          // index.ts re-exports JSDoc types from .type.mjs files; read them
          // from source, as tsconfig.json-api.json does, not from generated
          // declarations that exist only after a build.
          allowJs: true,
          types: [],
        },
        files: ['fixture.ts'],
      }),
    );
    const res = spawnSync(process.execPath, [TSC, '-p', dir], {
      encoding: 'utf-8',
      timeout: 60_000,
    });
    return {output: res.stdout + res.stderr, status: res.status};
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

describe('@astryxdesign/cli/json envelope types', () => {
  it('declare apiVersion on the success and error envelopes', () => {
    const {output, status} = typecheck(FIXTURE);
    expect(output).toBe('');
    expect(status).toBe(0);
  });

  it.each(FUNCTION_DOCS)(
    "%s's doc prints the signature the types entry declares",
    async name => {
      const doc = await loadFunctionDoc(name);
      expect(doc.signature).toBe(declaredSignature(name));
    },
  );

  it.each(FUNCTION_DOCS)(
    "%s's doc examples type-check against the types entry",
    async name => {
      const doc = await loadFunctionDoc(name);
      expect(doc.examples.length).toBeGreaterThan(0);
      for (const example of doc.examples) {
        const {output, status} = typecheck(exampleFixture(example.code));
        expect(output, example.label).toBe('');
        expect(status).toBe(0);
      }
    },
  );

  it('export parseResponse, isError and assertResponse as callable values', () => {
    const {output, status} = typecheck(CALL_FIXTURE);
    expect(output).toBe('');
    expect(status).toBe(0);
  });
});
