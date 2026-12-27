// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Reference/topic doc parser (stamped `type: 'generic'`). The rich type
 * is {@link ReferenceDoc}; the stamped discriminant value stays `'generic'`.
 * Zod is sealed in `../_schema.mjs`; consumers call `parseReference` or `parseDoc`.
 */

import {docSchemas} from '../_schema.mjs';
import {formatZodError} from '../../_shared/errors.mjs';

/** @typedef {import('../types.js').ReferenceDoc} ReferenceDoc */

/**
 * Validate an unknown value as a stamped reference/topic doc, or throw.
 *
 * @param {unknown} input
 * @param {string} [label]
 * @returns {ReferenceDoc}
 */
export function parseReference(input, label = 'reference doc') {
  return parseWith(docSchemas().GenericDocKindSchema, input, label);
}

/**
 * Validate a reference doc the CLI ships, whose sections may hold images. Not
 * exported from `@astryxdesign/cli/authoring`: an integration's docs author no
 * images.
 *
 * @param {unknown} input
 * @param {string} [label]
 * @returns {import('./cli-doc.js').CliReferenceDoc}
 */
export function parseCliReference(input, label = 'reference doc') {
  return /** @type {any} */ (
    parseWith(docSchemas().CliGenericDocKindSchema, input, label)
  );
}

/**
 * @param {import('zod').ZodType} schema
 * @param {unknown} input
 * @param {string} label
 * @returns {ReferenceDoc}
 */
function parseWith(schema, input, label) {
  const result = /** @type {any} */ (schema).safeParse(input);
  if (!result.success) {
    throw new Error(formatZodError(label, result.error));
  }
  const doc = result.data;
  return /** @type {ReferenceDoc} */ ({
    ...doc,
    title: doc.title ?? doc.displayName ?? doc.name,
    description: doc.description ?? '',
    sections: doc.sections ?? [],
  });
}
