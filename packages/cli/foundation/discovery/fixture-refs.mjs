// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The scanner for Astryx template fixture references.
 *
 * @input Template source code, and a function that names the replacement for
 *   each reference.
 * @output The source with the references replaced, and the replaced count.
 * @position Used by the template adapter (./template-adapter.mjs), which puts
 *   placeholders in a copy, and by the docsite's template image loader, which
 *   points references at its image optimizer. Keep its imports static and
 *   few: the docsite's Webpack cache parses every module the loader imports.
 */

import * as path from 'node:path';
import {babelParser} from '../runtime/lazy-dependencies.mjs';

/**
 * Extensions that need a video-safe placeholder rather than the image data
 * URI (see stripTemplateAssetRefs). There's no equivalent self-contained
 * inline placeholder for video: unlike an SVG data URI, a `<video src>`
 * needs actual encoded media, and hand-authoring a valid tiny MP4/WebM
 * blob isn't something we can do reliably here — an unverifiable, possibly
 * still-broken binary would just trade one silent failure for another.
 * Rather than mis-render image data as video (the original bug) or guess at
 * binary bytes, video sources are stripped to an empty string so the
 * scaffolded example is honest about needing the builder to supply their
 * own file, instead of silently pointing at something that can't play.
 *
 * @type {Set<string>}
 */
const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'ogv', 'm4v']);

const IMAGE_EXTENSIONS = new Set([
  'svg',
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'avif',
  'ico',
]);

/**
 * First path segment of every Astryx template fixture. Template demo imagery
 * is self-hosted under the docsite's `/template-assets/*` dir (committed there,
 * mirrored into the sandbox preview by scripts/sync-templates.js), so those
 * paths only resolve inside the Astryx docsite/sandbox and are replaced on
 * scaffold. Only a root-relative URL whose first segment this is counts: the
 * same text inside a third-party URL or a product path is left untouched.
 */
const FIXTURE_SEGMENT = 'template-assets';

/** Characters that end a URL token in template source, besides whitespace. */
const TOKEN_DELIMITERS = new Set([
  "'",
  '"',
  '`',
  '(',
  ')',
  '<',
  '>',
  '{',
  '}',
  '[',
  ']',
  '\\',
  '|',
  '^',
]);

/** The closing delimiter each opening delimiter must pair with. */
const CLOSING_DELIMITERS = new Map([
  ["'", "'"],
  ['"', '"'],
  ['`', '`'],
  ['(', ')'],
]);
const CLOSERS = new Set(CLOSING_DELIMITERS.values());

/** A URL with a scheme: absolute, so never a fixture reference. */
const ABSOLUTE_URL = /^[a-z][a-z\d+.-]*:/iu;

/** What may lead up to the fixture segment inside a relative product path. */
const RELATIVE_PATH_PREFIX = /^[\w.~%@/-]+$/u;

/** Punctuation that ends a sentence or list item after a path in text. */
const PROSE_PUNCTUATION = new Set(['.', ',', ';', ':', '!', '?']);

/** `from`, `import` or `require` right before a quoted module specifier. */
const MODULE_SPECIFIER_LEAD = /(?:^|[^\w$])(?:from|import|require)\s*\(?$/u;

/**
 * One Astryx template fixture reference in template source.
 * @typedef {object} FixtureRef
 * @property {string} reference - The whole reference, query and fragment
 *   included.
 * @property {'image' | 'video'} kind - What the suffix of its last path
 *   segment names.
 * @property {boolean} isValue - Whether the reference is a whole quoted or
 *   `url()` value. False for a mention in text.
 */

/**
 * Replace each Astryx template fixture reference with what `map` returns for
 * it. This is the one scanner for fixture references: a copy replaces them
 * with placeholders (`replaceDemoMedia` in ./template-adapter.mjs), and the
 * docsite's preview build points them at its image optimizer. It finds and
 * refuses references as `stripTemplateAssetRefs` in ./template-adapter.mjs
 * describes.
 *
 * @param {string} source - Template source code.
 * @param {(ref: FixtureRef) => string | null} map - The replacement text, or
 *   null to keep the reference as written.
 * @returns {{source: string, replaced: number}} `replaced` counts the
 *   references that `map` replaced.
 */
export function mapFixtureRefs(source, map) {
  const needle = `/${FIXTURE_SEGMENT}`;
  let output = '';
  let copied = 0;
  let replaced = 0;
  /** @type {Array<[number, number]> | undefined} */
  let comments;
  let at = source.indexOf(needle);
  while (at !== -1) {
    let start = at;
    while (start > 0 && !isTokenDelimiter(source[start - 1])) start--;
    let end = at + needle.length;
    while (end < source.length && !isTokenDelimiter(source[end])) end++;
    /** @type {{text: string, end: number} | null} */
    let edit;
    try {
      edit = fixtureEdit(source, start, at, end, map);
    } catch (err) {
      comments ??= commentRanges(source);
      if (!comments.some(([from, to]) => from <= at && at < to)) throw err;
      edit = null;
    }
    if (edit) {
      output += source.slice(copied, start) + edit.text;
      copied = edit.end;
      replaced += 1;
    }
    at = source.indexOf(needle, end);
  }
  return {source: output + source.slice(copied), replaced};
}

/** @param {string | undefined} char */
function isTokenDelimiter(char) {
  return char === undefined || /\s/u.test(char) || TOKEN_DELIMITERS.has(char);
}

/**
 * Whitespace, the source edge, or a tag bracket: what bounds a word of text.
 * @param {string | undefined} char
 */
function isTextDelimiter(char) {
  return char === undefined || /\s/u.test(char) || char === '<' || char === '>';
}

/**
 * The path segments of a root-relative URL under FIXTURE_SEGMENT, or null.
 * @param {string} reference
 * @returns {string[] | null}
 */
function fixtureSegments(reference) {
  if (!reference.startsWith('/') || reference.startsWith('//')) return null;
  const segments = new URL(reference, 'http://template.invalid').pathname.split(
    '/',
  );
  return segments[1] === FIXTURE_SEGMENT ? segments : null;
}

/**
 * The replacement for the fixture reference in the URL token [start, end),
 * which contains FIXTURE_SEGMENT's path at `at`; null when the token is not a
 * fixture reference, is a prose mention, or `map` keeps it.
 * @param {string} source
 * @param {number} start
 * @param {number} at
 * @param {number} end
 * @param {(ref: FixtureRef) => string | null} map
 * @returns {{text: string, end: number} | null}
 */
function fixtureEdit(source, start, at, end, map) {
  const token = source.slice(start, end);
  if (ABSOLUTE_URL.test(token)) return null;
  if (!token.startsWith('/')) {
    if (!fixtureSegments(source.slice(at, end))) return null;
    if (
      source[start - 1] !== '\\' &&
      RELATIVE_PATH_PREFIX.test(source.slice(start, at))
    ) {
      return null;
    }
    throw unsafeFixtureReference(
      source,
      at,
      'it is joined to text the copy cannot parse',
    );
  }

  const before = source[start - 1];
  const after = source[end];
  if (after === '{' && token.endsWith('$')) {
    if (!fixtureSegments(token.slice(0, -1))) return null;
    throw unsafeFixtureReference(
      source,
      at,
      'it is built by a template-literal interpolation',
    );
  }
  const quoted =
    before !== undefined && CLOSING_DELIMITERS.get(before) === after;
  const escapedQuoted =
    (before === "'" || before === '"') &&
    source[start - 2] === '\\' &&
    after === '\\' &&
    source[end + 1] === before;
  const whole = quoted || escapedQuoted;
  let referenceEnd = end;
  if (!whole) {
    while (
      referenceEnd > at &&
      PROSE_PUNCTUATION.has(source[referenceEnd - 1])
    ) {
      referenceEnd--;
    }
  }
  const segments = fixtureSegments(source.slice(start, referenceEnd));
  if (!segments) return null;

  const inText =
    (isTextDelimiter(before) || CLOSING_DELIMITERS.has(before)) &&
    (isTextDelimiter(after) || CLOSERS.has(after)) &&
    (isTextDelimiter(before) || isTextDelimiter(after));
  if (!whole && !inText) {
    throw unsafeFixtureReference(
      source,
      at,
      'it is not a whole quoted, url(), or text value',
    );
  }
  if (quoted && before !== '(') {
    const use = expressionUse(source, start - 1, end);
    if (use) throw unsafeFixtureReference(source, at, use);
  }

  const ext = path.posix
    .extname(segments[segments.length - 1])
    .slice(1)
    .toLowerCase();
  /** @type {FixtureRef['kind'] | null} */
  let kind = null;
  if (VIDEO_EXTENSIONS.has(ext)) kind = 'video';
  else if (IMAGE_EXTENSIONS.has(ext)) kind = 'image';
  if (kind) {
    const text = map({
      reference: source.slice(start, referenceEnd),
      kind,
      isValue: whole,
    });
    return text === null ? null : {text, end: referenceEnd};
  }
  if (whole || ext) {
    throw new Error(
      `Unrecognized template asset format ${ext || '(none)'} for ${displayReference(source, at)}`,
    );
  }
  return null;
}

/**
 * Why the string quoted at `open` and `close` cannot be replaced on its own,
 * or null when it is a plain value.
 * @param {string} source
 * @param {number} open
 * @param {number} close
 * @returns {string | null}
 */
function expressionUse(source, open, close) {
  let prev = open - 1;
  while (prev >= 0 && /\s/u.test(source[prev])) prev--;
  let next = close + 1;
  while (next < source.length && /\s/u.test(source[next])) next++;
  if (
    source[prev] === '+' ||
    (source[prev] === '=' && source[prev - 1] === '+') ||
    source[next] === '+'
  ) {
    return 'the string is concatenated with another value';
  }
  if (source[next] === '.' && /[A-Za-z_$]/u.test(source[next + 1] ?? '')) {
    return 'a method is called on the string';
  }
  if (
    MODULE_SPECIFIER_LEAD.test(source.slice(Math.max(0, prev - 16), prev + 1))
  ) {
    return 'it is imported as a module';
  }
  return null;
}

/**
 * The [start, end) range of every comment in `source`, or none when it does
 * not parse as TSX.
 * @param {string} source
 * @returns {Array<[number, number]>}
 */
function commentRanges(source) {
  try {
    const {comments} = babelParser().parse(source, {
      sourceType: 'module',
      plugins: ['jsx', 'typescript'],
    });
    return (comments ?? []).map(
      comment =>
        /** @type {[number, number]} */ ([
          comment.start ?? 0,
          comment.end ?? 0,
        ]),
    );
  } catch {
    return [];
  }
}

/**
 * The fixture path at `at`, up to the next whitespace, quote, or tag bracket.
 * @param {string} source
 * @param {number} at
 */
function displayReference(source, at) {
  let end = at;
  while (end < source.length && !/[\s'"`<>]/u.test(source[end])) end++;
  return source.slice(at, end);
}

/**
 * @param {string} source
 * @param {number} at
 * @param {string} reason
 */
function unsafeFixtureReference(source, at, reason) {
  return new Error(
    `Template asset reference ${displayReference(source, at)} cannot be replaced safely: ${reason}. Use the complete path as one static string.`,
  );
}
