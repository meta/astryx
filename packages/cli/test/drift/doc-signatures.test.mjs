// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CI gate: every hook and function doc names the parameters, required
 * flags and returns of the export it documents (see ./doc-signatures.mjs).
 */

import {describe, expect, it} from 'vitest';
import {signatureFindings} from './doc-signatures.mjs';

/**
 * Known differences, each with why it stays. A listed difference that goes
 * away needs no change here.
 */
const KNOWN = {
  'packages/cli/api/icon/iconNewDefinition.doc.mjs required':
    'the command refuses a call without description and words, which the options type declares optional',
  'packages/cli/api/json/assertResponse.doc.mjs unresolved':
    'the ./json types entry exports the function as a type only',
  'packages/cli/api/json/isError.doc.mjs unresolved':
    'the ./json types entry exports the function as a type only',
  'packages/cli/api/json/parseResponse.doc.mjs unresolved':
    'the ./json types entry exports the function as a type only',
};

describe('hook and function docs', () => {
  it('match the signature of the export they document', async () => {
    const {docs, findings} = await signatureFindings();
    expect(docs).toBeGreaterThan(150);
    const unexpected = findings
      .filter(f => !Object.hasOwn(KNOWN, `${f.file} ${f.issue}`))
      .map(f => `${f.file} ${f.name} ${f.issue}: ${f.detail}`);
    expect(
      unexpected,
      'Fix these docs (or the signature) so they agree.',
    ).toEqual([]);
  }, 120_000);
});
