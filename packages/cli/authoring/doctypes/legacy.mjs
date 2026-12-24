// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Legacy (unstamped) doc parser. The pre-factory docs are authored as a
 * loose object with no `type` discriminant and validated by shape. Zod is
 * sealed in `./_schema.mjs`; `parseDoc` falls back here when a doc carries no
 * stamped `type`.
 */

import {docSchemas} from './_schema.mjs';
import {formatZodError} from '../_shared/errors.mjs';

/** @typedef {import('./types.js').ComponentDoc} ComponentDoc */
/** @typedef {import('./types.js').HookDoc} HookDoc */
/** @typedef {import('./types.js').ReferenceDoc} ReferenceDoc */

/**
 * Validate an unknown value as a legacy (unstamped) doc, or throw.
 *
 * @param {unknown} input
 * @param {string} [label]
 * @returns {ComponentDoc | HookDoc | ReferenceDoc}
 */
export function parseLegacyDoc(input, label = 'doc') {
  return /** @type {ComponentDoc | HookDoc | ReferenceDoc} */ (
    parseLegacyWith(docSchemas().LegacyDocSchema, input, label)
  );
}

/**
 * Validate an unstamped doc the CLI ships, whose reference sections may hold
 * images. Not exported from `@astryxdesign/cli/authoring`: an integration's
 * docs author no images.
 *
 * @param {unknown} input
 * @param {string} [label]
 * @returns {ComponentDoc | HookDoc | import('./reference/cli-doc.js').CliReferenceDoc}
 */
export function parseCliLegacyDoc(input, label = 'doc') {
  return /** @type {any} */ (
    parseLegacyWith(docSchemas().CliLegacyDocSchema, input, label)
  );
}

/**
 * @param {import('zod').ZodType} schema
 * @param {unknown} input
 * @param {string} label
 * @returns {unknown}
 */
function parseLegacyWith(schema, input, label) {
  const kinds = docSchemas().DocExampleKindsSchema.safeParse(input);
  if (!kinds.success) {
    throw new Error(formatZodError(label, kinds.error));
  }
  const result = /** @type {any} */ (schema).safeParse(input);
  if (!result.success) {
    throw new Error(formatZodError(label, result.error));
  }
  return result.data;
}
