// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file parseDoc as every reader outside the themes root has always seen it.
 *
 * @input Any authored doc value and a label for messages.
 * @output The parsed doc, or the parser's error.
 * @position The public `parseDoc` also accepts theme descriptors. Component,
 *   hook, self-doc, and topic readers never did: to them a theme descriptor is
 *   an unsupported type, with the message they have always printed.
 */

import {parseDoc} from '../../authoring/doctypes/parse.mjs';
import {parseCliReference} from '../../authoring/doctypes/reference/parse.mjs';
import {parseCliLegacyDoc} from '../../authoring/doctypes/legacy.mjs';
import {keptParse, storedParse} from './stored-docs.mjs';
import {
  IMAGE_IN_INTEGRATION_DOC,
  docHasImages,
} from '../discovery/doc-images.mjs';

/**
 * @param {unknown} input
 * @param {string} [label]
 * @param {{cli?: boolean}} [options] `cli`: the doc is one the CLI ships, so a
 *   reference doc's sections may hold images, stamped or not
 * @returns {any}
 */
export function parseReadableDoc(input, label = 'doc', {cli = false} = {}) {
  const type =
    input && typeof input === 'object' && 'type' in input
      ? /** @type {{type?: unknown}} */ (input).type
      : undefined;
  if (type === 'theme') {
    throw new Error(`${label} has unsupported type ${JSON.stringify(type)}.`);
  }
  // A doc Astryx ships was parsed at publish (scripts/generate-stored-docs.mjs):
  // its stored parse is what parsing it gives. Another stored doc's parse is
  // kept for the user once it is made.
  return (
    storedParse(input) ??
    keptParse(input, () => parseFresh(input, label, {cli}))
  );
}

/**
 * The parse `parseReadableDoc` gives, made now: never read from the stored or
 * kept parses. For a check that compares a stored parse with a fresh one, or
 * that parses every shipped doc as its readers do.
 * @param {unknown} input
 * @param {string} [label]
 * @param {{cli?: boolean}} [options] `cli`: the doc is one the CLI ships
 * @returns {any}
 */
export function parseFresh(input, label = 'doc', {cli = false} = {}) {
  const type =
    input && typeof input === 'object' && 'type' in input
      ? /** @type {{type?: unknown}} */ (input).type
      : undefined;
  if (type === 'theme') {
    throw new Error(`${label} has unsupported type ${JSON.stringify(type)}.`);
  }
  if (cli && type === 'generic') return parseCliReference(input, label);
  if (cli && type === undefined) return parseCliLegacyDoc(input, label);
  return parseOutsideCli(input, label);
}

/**
 * parseDoc, naming why a doc outside the CLI fails when it authors an image,
 * instead of the schema's message about an unknown block.
 * @param {unknown} input
 * @param {string} label
 * @returns {any}
 */
function parseOutsideCli(input, label) {
  try {
    return parseDoc(input, label);
  } catch (error) {
    if (docHasImages(input)) {
      throw new Error(`${label}: ${IMAGE_IN_INTEGRATION_DOC}`, {cause: error});
    }
    throw error;
  }
}
