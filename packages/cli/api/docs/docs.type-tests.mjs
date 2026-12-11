// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Compile-time guards for the `images` option of `docs()`. Never
 * executed: `tsc` (checkJs + strict, via tsconfig.strict.json) proves which
 * response type each call shape gets, so a program that never asks for images
 * sees only the released types. If an overload picks another type, the type
 * check fails.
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
/** @typedef {import('./docs.type.mjs').DocsResponse} DocsResponse */
/** @typedef {import('./docs.type.mjs').DocsOptions} DocsOptions */
/** @typedef {import('./docs.type.mjs').DocsResponseWithImages} DocsResponseWithImages */
/** @typedef {import('./docs.type.mjs').DocsImageBlock} DocsImageBlock */
/** @typedef {import('./docs.type.mjs').DocsContentBlockWithImages} DocsContentBlockWithImages */
/** @typedef {import('@astryxdesign/cli/authoring').ReferenceContentBlock} ReferenceContentBlock */

/**
 * @param {boolean} flag
 * @param {{images?: boolean}} maybe
 * @param {boolean | undefined} flagOrUnset
 * @returns {Promise<void>}
 */
export async function __docsImagesTypeGuards(flag, maybe, flagOrUnset) {
  const _omitted = await docs('pics-guide');
  const _literalFalse = await docs('pics-guide', undefined, {images: false});
  const _literalTrue = await docs('pics-guide', undefined, {images: true});
  const _variable = await docs('pics-guide', undefined, {images: flag});
  const _optional = await docs('pics-guide', undefined, {...maybe});
  const _flagOrUnset = await docs('pics-guide', undefined, {
    images: flagOrUnset,
  });

  /** @type {Expect<Equal<typeof _omitted, DocsResponse>>} */
  const omittedIsReleased = true;
  /** @type {Expect<Equal<typeof _literalFalse, DocsResponse>>} */
  const falseIsReleased = true;
  /** @type {Expect<Equal<typeof _literalTrue, DocsResponseWithImages>>} */
  const trueKeepsImages = true;
  /** @type {Expect<Equal<typeof _variable, DocsResponse | DocsResponseWithImages>>} */
  const variableIsEither = true;
  /** @type {Expect<Equal<typeof _optional, DocsResponse | DocsResponseWithImages>>} */
  const optionalIsEither = true;
  /** @type {Expect<Equal<typeof _flagOrUnset, DocsResponse | DocsResponseWithImages>>} */
  const flagOrUnsetIsEither = true;
  /** @type {Expect<Equal<Extract<DocsContentBlockWithImages, {type: 'image'}>, DocsImageBlock>>} */
  const imagesAreBlocks = true;
  /** @type {Expect<Equal<Awaited<ReturnType<typeof docs>>, DocsResponse>>} */
  const typeofReturnIsReleased = true;
  /** @type {Expect<Equal<Parameters<typeof docs>[0], string | undefined>>} */
  const typeofTopicIsOptional = true;
  /** @type {Expect<Equal<Parameters<typeof docs>[2], DocsOptions | undefined>>} */
  const typeofOptionsAreReleased = true;
  /** @type {Parameters<typeof docs>} */
  const noArguments = [];
  void [
    omittedIsReleased,
    falseIsReleased,
    trueKeepsImages,
    variableIsEither,
    optionalIsEither,
    flagOrUnsetIsEither,
    imagesAreBlocks,
    typeofReturnIsReleased,
    typeofTopicIsOptional,
    typeofOptionsAreReleased,
    noArguments,
  ];
}

/**
 * A reader written against the released block union still covers every
 * member: the union gains no image block.
 * @param {ReferenceContentBlock} block
 * @returns {string}
 */
export function __releasedUnionStaysExhaustive(block) {
  switch (block.type) {
    case 'prose':
    case 'heading':
      return block.text;
    case 'code':
      return block.code;
    case 'table':
      return block.headers.join(' ');
    case 'list':
      return block.items.join(' ');
    case 'token-ref':
      return block.topic;
    default: {
      /** @type {never} */
      const unreachable = block;
      return unreachable;
    }
  }
}
