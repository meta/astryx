// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Compile-time guards for the `swatches` option of `docs()`. Never
 * executed: `tsc` (checkJs + strict, via tsconfig.strict.json) proves that a
 * read with or without the option gets the same response type, and that
 * `typeof docs` returns the released response union. If the option changes a
 * response type, the type check fails.
 */

import {docs} from './docs.mjs';

/**
 * @template {true} T
 * @typedef {T} Expect
 */
/**
 * @template A, B
 * @typedef {import('../../authoring/_shared/contract.js').Equal<A, B>} Equal
 */
/**
 * The response union `docs()` returned before the option existed.
 * @typedef {import('./docs.type.mjs').DocsListResponse |
 *   import('./docs.type.mjs').DocsIndexResponse |
 *   import('./docs.type.mjs').DocsDetailResponse |
 *   import('./docs.type.mjs').DocsDetailSectionResponse |
 *   import('./docs.type.mjs').DocsNodeResponse |
 *   import('./docs.type.mjs').DocsSkillsResponse |
 *   import('./docs.type.mjs').DocsSkillResponse} ReleasedDocsResponse
 */

/**
 * @param {boolean} flag
 * @returns {Promise<void>}
 */
export async function __docsSwatchesTypeGuards(flag) {
  const _omitted = await docs('chart-colors');
  const _kept = await docs('chart-colors', undefined, {swatches: true});
  const _variable = await docs('chart-colors', undefined, {swatches: flag});

  /** @type {Expect<Equal<typeof _omitted, ReleasedDocsResponse>>} */
  const omittedIsReleased = true;
  /** @type {Expect<Equal<typeof _kept, ReleasedDocsResponse>>} */
  const keptIsReleased = true;
  /** @type {Expect<Equal<typeof _variable, ReleasedDocsResponse>>} */
  const variableIsReleased = true;
  /** @type {Expect<Equal<Awaited<ReturnType<typeof docs>>, ReleasedDocsResponse>>} */
  const typeofReturnIsReleased = true;
  /** @type {Expect<Equal<Parameters<typeof docs>[0], string | undefined>>} */
  const typeofTopicIsOptional = true;
  /** @type {Parameters<typeof docs>} */
  const noArguments = [];
  void [
    omittedIsReleased,
    keptIsReleased,
    variableIsReleased,
    typeofReturnIsReleased,
    typeofTopicIsOptional,
    noArguments,
  ];
}
