// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CI gate: every hook and function doc names the parameters, required
 * flags and returns of the export it documents (see ./doc-signatures.mjs).
 */

import {describe, expect, it} from 'vitest';
import {signatureFindings} from './doc-signatures.mjs';

/**
 * Known differences, each matched by doc, kind and the start of its detail,
 * with why it stays. A listed difference that goes away needs no change here.
 */
const KNOWN = [
  {
    file: 'packages/cli/api/icon/iconNewDefinition.doc.mjs',
    issue: 'required',
    detail: "'options.description':",
    why: 'the command refuses a call without it, which the options type declares optional',
  },
  {
    file: 'packages/cli/api/icon/iconNewDefinition.doc.mjs',
    issue: 'required',
    detail: "'options.words':",
    why: 'the command refuses a call without it, which the options type declares optional',
  },
  ...['assertResponse', 'isError', 'parseResponse'].map(name => ({
    file: `packages/cli/api/json/${name}.doc.mjs`,
    issue: 'unresolved',
    detail: `'${name}' cannot be used as a value`,
    why: 'the ./json types entry exports the function as a type only',
  })),
];

describe('hook and function docs', () => {
  it('match the signature of the export they document', async () => {
    const {docs, findings} = await signatureFindings();
    expect(docs).toBeGreaterThan(150);
    const unexpected = findings
      .filter(
        f =>
          !KNOWN.some(
            k =>
              k.file === f.file &&
              k.issue === f.issue &&
              f.detail.startsWith(k.detail),
          ),
      )
      .map(f => `${f.file} ${f.name} ${f.issue}: ${f.detail}`);
    expect(
      unexpected,
      'Fix these docs (or the signature) so they agree.',
    ).toEqual([]);
  }, 120_000);
});
