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
import {fileURLToPath} from 'node:url';

const INDEX = fileURLToPath(new URL('./index.ts', import.meta.url));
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

  it('export parseResponse, isError and assertResponse as callable values', () => {
    const {output, status} = typecheck(CALL_FIXTURE);
    expect(output).toBe('');
    expect(status).toBe(0);
  });
});
