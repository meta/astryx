// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Markdown/internal/groups.ts
 * @input The parsed top-level blocks of a Markdown document (internal/parse.ts)
 * @output Contiguous groups of those blocks for the windowed rendering (internal/windowed.tsx): each group is a slice
 *   `[start, end)` of the block array, with its text weight (characters of inline text, for the height estimate)
 * @position Pure functions, no React. A group draws exactly the blocks the whole document draws, with the same
 *   composition, so a cut can never split a list, a fence, a quote or a table: the cuts are between top-level blocks,
 *   which the parser already separated. The targets below are tuning constants for how much is composed at once, not
 *   limits: a group that reaches them closes at the next block boundary, and every block is in some group.
 */
import type {BlockNode} from './parse';
import type {InlineNode} from './inline';
import {isImageParagraph} from './render';

/** A group closes once it holds this many top-level blocks (at the next boundary the cut rules allow). */
export const WINDOW_GROUP_TARGET_BLOCKS = 24;
/** Or once its inline text reaches this many characters, so a few very long blocks still make several groups. */
export const WINDOW_GROUP_TARGET_CHARS = 6000;
/** After the target, a cut waits this many blocks at most for a boundary where a selectable run ends anyway. */
export const WINDOW_GROUP_CUT_LOOKAHEAD = 4;

export interface BlockGroup {
  /** First block of the group (an index into the document's top-level blocks). */
  readonly start: number;
  /** One past the last block. */
  readonly end: number;
  /** Characters of inline text in the group (code and table cells included), the input of the height estimate. */
  readonly weight: number;
}

function inlineWeight(nodes: readonly InlineNode[]): number {
  let total = 0;
  for (const node of nodes) {
    switch (node.type) {
      case 'text':
      case 'code':
        total += node.value.length;
        break;
      case 'image':
        total += node.alt.length;
        break;
      case 'strong':
      case 'emphasis':
      case 'delete':
      case 'link':
        total += inlineWeight(node.children);
        break;
      default:
        total += 1;
        break;
    }
  }
  return total;
}

/** The characters of text a block draws (a rough measure of its height at a given width). */
export function blockWeight(node: BlockNode): number {
  switch (node.type) {
    case 'heading':
    case 'paragraph':
      return inlineWeight(node.children);
    case 'code':
      return node.value.length;
    case 'html':
      return node.value.length;
    case 'blockquote':
      return node.children.reduce((sum, child) => sum + blockWeight(child), 0);
    case 'list':
      return node.items.reduce(
        (sum, item) =>
          sum +
          item.children.reduce((inner, child) => inner + blockWeight(child), 0),
        0,
      );
    case 'table':
      return (
        node.header.reduce((sum, cell) => sum + inlineWeight(cell), 0) +
        node.rows.reduce(
          (sum, row) =>
            sum + row.reduce((inner, cell) => inner + inlineWeight(cell), 0),
          0,
        )
      );
    default:
      return 0;
  }
}

/**
 * Whether a cut right before block `index` ends a selectable run anyway: the block, or the one before it, is not prose
 * (code, table, divider, block image, HTML, a list with task boxes), so a selection could not have crossed there.
 */
function endsRun(blocks: readonly BlockNode[], index: number): boolean {
  const isProseBoundary = (node: BlockNode | undefined) =>
    node === undefined || !isProse(node);
  return isProseBoundary(blocks[index]) || isProseBoundary(blocks[index - 1]);
}

/** The prose kinds a selectable run joins (internal/selectable.tsx `isSelectableProse`, without the list check). */
function isProse(node: BlockNode): boolean {
  switch (node.type) {
    case 'heading':
    case 'html':
      return true;
    case 'paragraph':
      return !isImageParagraph(node);
    case 'list':
      return node.items.every(item => item.checked === null);
    default:
      return false;
  }
}

/**
 * The document's blocks cut into groups. A group closes at the first block boundary after it reaches
 * `targetBlocks` blocks or `targetChars` characters of inline text, preferring, within `WINDOW_GROUP_CUT_LOOKAHEAD`
 * more blocks, a boundary where a selectable run ends anyway, then a boundary before a heading (a section start), else
 * the next boundary. One group for a document under the targets.
 */
export function groupBlocks(
  blocks: readonly BlockNode[],
  targetBlocks: number = WINDOW_GROUP_TARGET_BLOCKS,
  targetChars: number = WINDOW_GROUP_TARGET_CHARS,
): BlockGroup[] {
  const groups: BlockGroup[] = [];
  const count = blocks.length;
  if (count === 0) {
    return groups;
  }
  const weights = blocks.map(blockWeight);
  let start = 0;
  let weight = 0;
  for (let index = 0; index < count; index++) {
    weight += weights[index]!;
    const held = index + 1 - start;
    const isLast = index + 1 === count;
    if (isLast) {
      break;
    }
    if (held < targetBlocks && weight < targetChars) {
      continue;
    }
    // The target is reached: look a little ahead for a boundary that costs a selection nothing.
    let cut = index + 1;
    let found = false;
    for (
      let ahead = 0;
      ahead <= WINDOW_GROUP_CUT_LOOKAHEAD && index + 1 + ahead < count;
      ahead++
    ) {
      const candidate = index + 1 + ahead;
      if (endsRun(blocks, candidate)) {
        cut = candidate;
        found = true;
        break;
      }
    }
    if (!found) {
      for (
        let ahead = 0;
        ahead <= WINDOW_GROUP_CUT_LOOKAHEAD && index + 1 + ahead < count;
        ahead++
      ) {
        const candidate = index + 1 + ahead;
        if (blocks[candidate]!.type === 'heading') {
          cut = candidate;
          break;
        }
      }
    }
    // The blocks up to the cut belong to this group (their weight too).
    let groupWeight = weight;
    for (let k = index + 1; k < cut; k++) {
      groupWeight += weights[k]!;
    }
    groups.push({start, end: cut, weight: groupWeight});
    start = cut;
    weight = 0;
    index = cut - 1;
  }
  const last = groups[groups.length - 1];
  const from = last === undefined ? 0 : last.end;
  if (from < count) {
    let rest = 0;
    for (let k = from; k < count; k++) {
      rest += weights[k]!;
    }
    groups.push({start: from, end: count, weight: rest});
  }
  return groups;
}

/** The group holding block `index`, by binary search (-1 when out of range). */
export function groupOfBlock(
  groups: readonly BlockGroup[],
  index: number,
): number {
  let low = 0;
  let high = groups.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const group = groups[mid]!;
    if (index < group.start) {
      high = mid - 1;
    } else if (index >= group.end) {
      low = mid + 1;
    } else {
      return mid;
    }
  }
  return -1;
}
