// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file score-ledger-snapshot.mjs
 * @description Reads parts of the wiki ledger into the snapshot that
 *   generate-score-ledger.mjs inlines as a typed literal.
 * @input A part of the parsed wiki ledger.
 * @output The part the snapshot can carry, and a record of each item it
 *   skipped: where the item was, the item, and why.
 * @position Imported by generate-score-ledger.mjs. score-ledger-snapshot.test.mjs
 *   pins each case.
 *
 *   The ledger is wiki content that no pull request reviews. This module reads
 *   its rows, each row's section ids and each section's blocks. There, an item
 *   that repairs without loss is repaired, and any other item that the
 *   snapshot cannot carry is skipped and recorded, so the generated file shows
 *   it. Other fields keep the shape the wiki wrote; a wrong shape fails
 *   typecheck.
 */

/**
 * @typedef {object} SkippedItem
 * @property {string} where the row and the place in it, e.g.
 *   `Button: sections.behavior.blocks[0]`
 * @property {string} item the item as the wiki wrote it, as JSON
 * @property {string} reason why the snapshot cannot carry it
 */

const isObject = value =>
  value != null && typeof value === 'object' && !Array.isArray(value);

/** The optional string fields of `LedgerBlock` in the generated file. */
const OPTIONAL_BLOCK_STRINGS = ['section', 'evidence', 'severity', 'fix'];

/**
 * Whether an object has the field types `LedgerBlock` declares. A key that
 * `LedgerBlock` does not declare is not checked here: it still fails
 * typecheck, so a new ledger field is seen.
 * @param {Record<string, unknown>} block an object from the ledger
 * @returns {boolean} true when the generated file can carry it as a BLOCK
 */
function isLedgerBlock(block) {
  return (
    typeof block.id === 'string' &&
    typeof block.summary === 'string' &&
    (block.issue === null || typeof block.issue === 'number') &&
    OPTIONAL_BLOCK_STRINGS.every(
      key => !(key in block) || typeof block[key] === 'string',
    )
  );
}

/**
 * Reads one section's `blocks`. They are BLOCK objects, the shape of the
 * entry's `blocks.open`. A bare id string is repaired from the entry's BLOCK
 * with that id. An object whose fields do not have the types `LedgerBlock`
 * declares is skipped, and so is any other item; `skip` records each one.
 * @param {unknown} blocks the section's `blocks`, as the wiki wrote them
 * @param {unknown[]} openBlocks the entry's `blocks.open`
 * @param {string} where the section's `blocks`, e.g.
 *   `Button: sections.behavior.blocks`
 * @param {(skipped: SkippedItem) => void} skip records a skipped item
 * @returns {object[]} the section's BLOCKs that the snapshot can carry
 */
export function readSectionBlocks(blocks, openBlocks, where, skip) {
  if (!Array.isArray(blocks)) {
    skip({where, item: JSON.stringify(blocks), reason: 'not a list of BLOCKs'});
    return [];
  }
  const read = [];
  blocks.forEach((item, index) => {
    const at = `${where}[${index}]`;
    if (typeof item === 'string') {
      const match = openBlocks.find(
        block => isObject(block) && block.id === item,
      );
      if (match && isLedgerBlock(match)) read.push(match);
      else {
        skip({
          where: at,
          item: JSON.stringify(item),
          reason: match
            ? 'the BLOCK with this id in blocks.open is not a valid BLOCK'
            : 'blocks.open lists no BLOCK with this id',
        });
      }
    } else if (isObject(item)) {
      if (isLedgerBlock(item)) read.push(item);
      else {
        skip({
          where: at,
          item: JSON.stringify(item),
          reason:
            'not a valid BLOCK: id and summary must be strings, issue a number or null',
        });
      }
    } else {
      skip({where: at, item: JSON.stringify(item), reason: 'not a BLOCK'});
    }
  });
  return read;
}

/**
 * Keeps the ledger's rows that are objects with a string `component`. Any
 * other row, such as `null` or a row whose `component` is an object, is
 * skipped, and `skip` records it. So is a `components` that is not a list,
 * which leaves no rows.
 * @param {unknown} components the ledger's `components`
 * @param {(skipped: SkippedItem) => void} skip records a skipped item
 * @returns {object[]} the rows that the snapshot can read
 */
export function readRows(components, skip) {
  if (!Array.isArray(components)) {
    skip({
      where: 'components',
      item: String(JSON.stringify(components)),
      reason: 'not a list of rows',
    });
    return [];
  }
  return components.filter((row, index) => {
    if (!isObject(row)) {
      skip({
        where: `components[${index}]`,
        item: JSON.stringify(row),
        reason: 'not a ledger row',
      });
      return false;
    }
    // Every message names a row by its component, so a row without a string
    // one would turn the message itself into a throw.
    if (typeof row.component !== 'string') {
      skip({
        where: `components[${index}].component`,
        item: String(JSON.stringify(row.component)),
        reason: 'not a string',
      });
      return false;
    }
    return true;
  });
}

/**
 * A row's sections as `[id, section]` pairs. The id `__proto__` is skipped,
 * and `skip` records it: assigning it sets an object's prototype instead of a
 * key, and the generated file could not carry it as one either.
 * @param {Record<string, unknown>} sections the row's `sections`
 * @param {string} where the sections' place, for the record
 * @param {(skipped: SkippedItem) => void} skip records a skipped item
 * @returns {[string, unknown][]} the sections the snapshot can carry
 */
export function readSectionIds(sections, where, skip) {
  return Object.entries(sections).filter(([id, section]) => {
    if (id !== '__proto__') return true;
    skip({
      where: `${where}.__proto__`,
      item: String(JSON.stringify(section)),
      reason: 'not a key the snapshot can carry',
    });
    return false;
  });
}
