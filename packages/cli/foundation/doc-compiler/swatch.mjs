// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The swatch tag, `{@swatch <token> <mode>}`: a color token's value in
 * one mode, read from the theme the docsite's token pages show.
 *
 * @input Doc text from a section's prose, list items, and table cells.
 * @output The text with each tag shown as its value (or kept as written for a
 *   surface that draws it), each tag's parse, and each problem tag for the
 *   checks.
 * @position Pure: the colors come from swatch-colors.generated.mjs, which
 *   scripts/generate-swatch-colors.mjs writes from Core and the neutral theme.
 */

import {
  SWATCH_COLORS,
  SWATCH_COLOR_PROBLEMS,
} from './swatch-colors.generated.mjs';

/** The modes a tag names. */
export const SWATCH_MODES = /** @type {const} */ (['light', 'dark']);

/** A whole tag: two arguments, a color token and a mode. */
const TAG = /\{@swatch +(--color-[a-z0-9-]+) +(light|dark) *\}/g;

/**
 * Where a tag starts: any text that starts with `{@swatch` is a tag or a
 * malformed one. An escaped `{@@swatch` never matches: the character before
 * the `@` is `{`.
 */
const OPENING = /\{@swatch/g;

/** Code spans, which show tag syntax as written. */
const CODE_SPAN = /(`[^`]*`)/;

/** An escaped tag, `{@@swatch …}`, which shows with one `@` fewer. */
const ESCAPED = /\{@@(@*)swatch/g;

/**
 * The tag grammar and its escape as regular-expression sources, for a surface
 * that draws tags: the docsite builds its renderer on them, so the page and
 * the checks read one grammar. `tag` captures the token and the mode;
 * `escaped` captures the `@`s after the first two.
 */
export const SWATCH_GRAMMAR = Object.freeze({
  tag: TAG.source,
  escaped: ESCAPED.source,
});

/**
 * One parsed tag.
 * @typedef {{token: string, mode: 'light' | 'dark'}} SwatchTag
 */

/**
 * The value of a token in one mode, or why it has none.
 * @param {string} token
 * @param {'light' | 'dark'} mode
 * @returns {{value: string} | {problem: string}}
 */
export function swatchValue(token, mode) {
  const value = SWATCH_COLORS[token]?.[mode === 'dark' ? 1 : 0];
  if (value) return {value};
  const unresolved = SWATCH_COLOR_PROBLEMS[token]?.[mode];
  if (unresolved) {
    return {
      problem: `${token} does not resolve to one color in ${mode} mode (${unresolved})`,
    };
  }
  return {problem: `${token} is not a color token`};
}

/**
 * Each `{@swatch` opening outside code spans, with the whole tag when one
 * starts there.
 * @param {string} text
 * @returns {{at: number, written: string, tag: SwatchTag | null}[]}
 */
function openings(text) {
  /** @type {{at: number, written: string, tag: SwatchTag | null}[]} */
  const found = [];
  let offset = 0;
  for (const part of String(text).split(CODE_SPAN)) {
    if (!part.startsWith('`')) {
      for (const match of part.matchAll(OPENING)) {
        const at = /** @type {number} */ (match.index);
        TAG.lastIndex = at;
        const whole = TAG.exec(part);
        if (whole && whole.index === at) {
          found.push({
            at: offset + at,
            written: whole[0],
            tag: {
              token: whole[1],
              mode: /** @type {'light' | 'dark'} */ (whole[2]),
            },
          });
        } else {
          const end = part.indexOf('}', at);
          const lineEnd = part.indexOf('\n', at);
          const stop =
            end < 0 || (lineEnd >= 0 && lineEnd < end) ? lineEnd : end + 1;
          found.push({
            at: offset + at,
            written: part.slice(at, stop < 0 ? part.length : stop),
            tag: null,
          });
        }
      }
    }
    offset += part.length;
  }
  return found;
}

/**
 * Why a written tag is a problem tag, from what it got wrong.
 * @param {string} written
 * @returns {string}
 */
function malformedReason(written) {
  if (!written.endsWith('}')) {
    return 'This swatch tag never closes, so it prints as written: end it with `}`';
  }
  if (!/^\{@swatch[ }]/.test(written)) {
    return 'A swatch tag needs a space after `{@swatch`: `{@@swatch --color-text-primary light}`';
  }
  const args = written
    .slice('{@swatch'.length, -1)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (args.length !== 2) {
    return `A swatch tag takes exactly two arguments, a color token and a mode: \`{@@swatch --color-text-primary light}\`; this one has ${args.length}`;
  }
  if (!/^--color-[a-z0-9-]+$/.test(args[0])) {
    return `\`${args[0]}\` is not a color token: a swatch tag names a token that starts with \`--color-\``;
  }
  return `\`${args[1]}\` is not a mode: a swatch tag's mode is \`light\` or \`dark\``;
}

/**
 * Every problem tag in a text a tag can sit in: malformed, naming a token
 * that is not a color token, or one whose value does not resolve to one
 * color. Code spans and escaped tags are not read.
 * @param {string} text
 * @returns {{written: string, problem: string}[]}
 */
export function swatchProblemsIn(text) {
  return openings(text).flatMap(({written, tag}) => {
    if (tag == null) return [{written, problem: malformedReason(written)}];
    const found = swatchValue(tag.token, tag.mode);
    return 'problem' in found ? [{written, problem: found.problem}] : [];
  });
}

/**
 * Every tag in a text a tag can sit in, as written and parsed, valid or not.
 * @param {string} text
 * @returns {{written: string, tag: SwatchTag | null}[]}
 */
export function swatchTagsIn(text) {
  return openings(text).map(({written, tag}) => ({written, tag}));
}

/**
 * Text where a tag can sit, as a read shows it. Without `keep`, each tag is
 * its value and each escaped tag shows with one `@` fewer. With `keep`, the
 * text stays as written for a surface that draws the tags. A problem tag
 * shows as written either way. Code spans show tag syntax as written, an
 * escaped tag included.
 * @param {unknown} text
 * @param {{keep?: boolean}} [options]
 * @returns {any}
 */
export function renderSwatches(text, {keep = false} = {}) {
  if (typeof text !== 'string' || !text.includes('swatch')) return text;
  return text
    .split(CODE_SPAN)
    .map(part => {
      if (part.startsWith('`')) return unescapeSwatches(part);
      if (keep) return part;
      const rendered = part.replace(TAG, (whole, token, mode) => {
        const found = swatchValue(token, mode);
        return 'value' in found ? found.value : whole;
      });
      return unescapeSwatches(rendered);
    })
    .join('');
}

/**
 * Text where a tag is literal, such as a heading or a code block: each
 * escaped tag shows with one `@` fewer, and nothing renders.
 * @param {unknown} text
 * @returns {any}
 */
export function unescapeSwatches(text) {
  if (typeof text !== 'string' || !text.includes('{@@')) return text;
  return text.replace(ESCAPED, (_, more) => `{@${more}swatch`);
}

/**
 * A list item that carries an image: its `text` holds what the item says.
 * @param {unknown} item
 * @returns {item is {text: string}}
 */
function isTextItem(item) {
  return (
    item != null &&
    typeof item === 'object' &&
    typeof (/** @type {{text?: unknown}} */ (item).text) === 'string'
  );
}

/**
 * A section's content blocks as a read shows them: each tag in prose, a
 * list item (the text of an item with an image included), a table cell, or
 * an image's caption becomes its value, unless `keep` leaves them for a
 * surface that draws them. Headings, code, and an image's alt are literal
 * for a tag.
 * @param {any[]} blocks
 * @param {{keep?: boolean}} [options]
 * @returns {any[]}
 */
export function swatchesInBlocks(blocks, options = {}) {
  /** @param {unknown} text */
  const render = text => renderSwatches(text, options);
  return blocks.map(block => {
    switch (block?.type) {
      case 'prose':
        return {...block, text: render(block.text)};
      case 'list':
        return {
          ...block,
          items: (block.items ?? []).map((/** @type {unknown} */ item) =>
            isTextItem(item)
              ? {...item, text: render(item.text)}
              : render(item),
          ),
        };
      case 'image':
        return block.caption == null
          ? block
          : {...block, caption: render(block.caption)};
      case 'table':
        return {
          ...block,
          headers: (block.headers ?? []).map(render),
          rows: (block.rows ?? []).map((/** @type {unknown[]} */ row) =>
            row.map(render),
          ),
        };
      default:
        return block;
    }
  });
}

/**
 * Each text in a doc's sections that a swatch tag can sit in: a prose
 * block's text, a list item (the text of an item with an image included), a
 * table cell, and an image's caption, with the title of the section that
 * holds it. Translations are read the same way.
 * @param {any} doc a reference doc or a translation of one
 * @returns {{text: string, section: string | null}[]}
 */
export function swatchTexts(doc) {
  /** @type {{text: string, section: string | null}[]} */
  const out = [];
  for (const section of Array.isArray(doc?.sections) ? doc.sections : []) {
    // A translation's section names the doc section it translates.
    const named = section?.section ?? section?.title;
    const title = typeof named === 'string' ? named : null;
    /** @param {unknown} text */
    const add = text => {
      if (typeof text === 'string') out.push({text, section: title});
    };
    for (const block of Array.isArray(section?.content)
      ? section.content
      : []) {
      if (block?.type === 'prose') add(block.text);
      else if (block?.type === 'image') add(block.caption);
      else if (block?.type === 'list') {
        for (const item of block.items ?? []) {
          add(isTextItem(item) ? item.text : item);
        }
      } else if (block?.type === 'table') {
        for (const cell of block.headers ?? []) add(cell);
        for (const row of block.rows ?? []) for (const cell of row) add(cell);
      }
    }
  }
  return out;
}
