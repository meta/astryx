// Copyright (c) Meta Platforms, Inc. and affiliates.

'use strict';

/**
 * @file Read a Storybook story file's meta and stories from its source.
 * @input The text of a `*.stories.tsx` file.
 * @output The default-export meta's title, id and tags; the story exports in
 *   file order; the ids Storybook gives a title and a story export; and the
 *   page Storybook builds for the file.
 * @position Used by analyze-pr.js for the report's Storybook links.
 *   a11y-pr-contracts.mjs reads the title and id with its own copy of an
 *   older reader, because CI copies that script with a fixed list of its
 *   imports; story-meta.test.mjs checks that the two agree on this
 *   repository's story files.
 *
 * The reader scans the source as text. It steps over comments and string and
 * template literals (escapes included), so a commented-out meta, a `}` in a
 * comment or an apostrophe in a string does not move it. A quoted string ends
 * at its quote or at the end of its line, as JavaScript requires: an
 * apostrophe in JSX text (`<p>Don't</p>`) then ends at the line's end.
 */

/**
 * The index of the last character of the comment or literal that starts at
 * `i`, or -1 when none starts there.
 * @param {string} text
 * @param {number} i
 * @returns {number}
 */
function literalEnd(text, i) {
  const char = text[i];
  if (char === '/' && text[i + 1] === '/') {
    const end = text.indexOf('\n', i);
    return end === -1 ? text.length - 1 : end - 1;
  }
  if (char === '/' && text[i + 1] === '*') {
    const end = text.indexOf('*/', i + 2);
    return end === -1 ? text.length - 1 : end + 1;
  }
  if (char === "'" || char === '"') {
    for (let j = i + 1; j < text.length; j += 1) {
      if (text[j] === '\\') j += 1;
      else if (text[j] === char) return j;
      else if (text[j] === '\n') return j - 1;
    }
    return text.length - 1;
  }
  if (char === '`') {
    for (let j = i + 1; j < text.length; j += 1) {
      if (text[j] === '\\') j += 1;
      else if (text[j] === '`') return j;
      else if (text[j] === '$' && text[j + 1] === '{') {
        j = codeBlockEnd(text, j + 1);
      }
    }
    return text.length - 1;
  }
  return -1;
}

/**
 * The index of the bracket that closes the one at `open`, stepping over
 * comments and literals.
 * @param {string} text
 * @param {number} open
 * @returns {number}
 */
function codeBlockEnd(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    const end = literalEnd(text, i);
    if (end !== -1) {
      i = end;
      continue;
    }
    if ('{[('.includes(text[i])) depth += 1;
    else if ('}])'.includes(text[i])) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return text.length - 1;
}

/**
 * Which indices of `text` are code, outside every comment and literal: 1 for
 * code, 0 otherwise. One pass, so each search below is a native regular
 * expression whose matches are kept only where they start in code.
 * @param {string} text
 * @returns {Uint8Array}
 */
function codeMask(text) {
  const mask = new Uint8Array(text.length).fill(1);
  // Only these four characters can start a comment or a literal.
  const starts = /[/'"`]/g;
  for (let match; (match = starts.exec(text));) {
    const end = literalEnd(text, match.index);
    if (end === -1) continue;
    mask.fill(0, match.index, end + 1);
    starts.lastIndex = end + 1;
  }
  return mask;
}

/** The first match of a global `pattern` that starts in code, or null. */
function firstInCode(text, mask, pattern) {
  pattern.lastIndex = 0;
  for (let match; (match = pattern.exec(text));) {
    if (mask[match.index]) return match;
  }
  return null;
}

/**
 * The value of the string literal at `i`, or null for any other code. Only
 * an escaped quote or backslash is read as its character. A literal with any
 * other escape (`\u0043`, `\n`) reads as null: the reader does not evaluate
 * escapes, so it reads no value rather than a wrong one.
 */
function stringAt(text, i) {
  const char = text[i];
  if (char !== "'" && char !== '"' && char !== '`') return null;
  const end = literalEnd(text, i);
  if (text[end] !== char || end === i) return null;
  const body = text.slice(i + 1, end);
  if (char === '`' && body.includes('${')) return null;
  if (/\\[^'"`\\]/.test(body.replace(/\\\\/g, ''))) return null;
  return body.replace(/\\(.)/g, '$1');
}

/**
 * The tags of the array literal at `i`, or null when the value is not an
 * array of string literals.
 */
function staticTags(text, i) {
  if (text[i] !== '[') return null;
  const close = codeBlockEnd(text, i);
  const tags = [];
  for (let j = skipSpace(text, i + 1); j < close;) {
    const tag = stringAt(text, j);
    if (tag == null) return null;
    tags.push(tag);
    j = skipSpace(text, literalEnd(text, j) + 1);
    // Anything other than a comma here fails as the next element.
    if (text[j] === ',') j = skipSpace(text, j + 1);
  }
  return tags;
}

/** The first index at or after `i` that is not white space or a comment. */
function skipSpace(text, i) {
  for (let j = i; j < text.length; j += 1) {
    if (/\s/.test(text[j])) continue;
    const end = text[j] === '/' ? literalEnd(text, j) : -1;
    if (end === -1) return j;
    j = end;
  }
  return text.length;
}

/** The index of the `{` that opens the default-export meta, or -1. */
function metaStart(text, mask) {
  const exported = firstInCode(
    text,
    mask,
    /(?<![\w$])export\s+default\s+(\{|[A-Za-z_$][\w$]*)/g,
  );
  if (!exported) return -1;
  if (exported[1] === '{') return exported.index + exported[0].length - 1;
  const declared = firstInCode(
    text,
    mask,
    new RegExp(
      `(?<![\\w$])(?:const|let|var)\\s+${exported[1].replace(/[$]/g, '\\$')}(?![\\w$])[^=;]*=\\s*\\{`,
      'g',
    ),
  );
  return declared ? declared.index + declared[0].length - 1 : -1;
}

/**
 * The `title`, `id` and `tags` of a story file's default-export meta, read
 * at the meta's own depth, so a nested object's or a data row's `title`, and
 * any text in a comment, never count. A field is read only when it is a
 * static value: a string literal for `title` and `id`, and an array of
 * string literals for `tags`, with nothing after it but the field's end. A
 * field that is present but not static (a variable, a template with `${}`,
 * a string with an escape the reader does not evaluate, a spread in the
 * tags, a literal that an expression continues) reads as null and is listed
 * in `dynamic`, so the caller can tell it from an absent field.
 * @param {string} text
 * @param {Uint8Array} [mask] the text's code mask, when already made
 * @returns {{title: string | null, id: string | null, tags: string[] | null,
 *   dynamic: string[]}}
 */
function storyMetaFields(text, mask = codeMask(text)) {
  const meta = {title: null, id: null, tags: null, dynamic: []};
  const seen = new Set();
  const start = metaStart(text, mask);
  if (start === -1) return meta;
  const end = codeBlockEnd(text, start);
  let depth = 0;
  for (let i = start; i <= end; i += 1) {
    if (!mask[i]) continue;
    const char = text[i];
    if ('{[('.includes(char)) depth += 1;
    else if ('}])'.includes(char)) depth -= 1;
    else if (depth === 1 && /[\s{,]/.test(text[i - 1])) {
      const field = /^(title|id|tags)\s*:/.exec(text.slice(i, i + 20));
      if (!field) continue;
      const key = field[1];
      if (seen.has(key)) continue;
      seen.add(key);
      const value = skipSpace(text, i + field[0].length);
      const read =
        key === 'tags' ? staticTags(text, value) : stringAt(text, value);
      // A static field is the literal alone: what follows it must end the
      // field (`'core-' + NAME` and `[...].filter(...)` are expressions).
      const after =
        read == null
          ? -1
          : skipSpace(
              text,
              (key === 'tags'
                ? codeBlockEnd(text, value)
                : literalEnd(text, value)) + 1,
            );
      if (after !== -1 && (text[after] === ',' || after === end))
        meta[key] = read;
      else meta.dynamic.push(key);
    }
  }
  return meta;
}

/**
 * The names of a story file's `export const` stories, in file order. A
 * declaration counts when it starts a line in code: never in a template
 * literal, such as a code sample, or in a comment. This repository's story
 * files declare each story unindented at the start of a line; an indented or
 * same-line declaration is not read.
 * @param {string} text
 * @param {Uint8Array} [mask] the text's code mask, when already made
 * @returns {string[]}
 */
function storyExports(text, mask = codeMask(text)) {
  const names = [];
  for (const story of text.matchAll(/^export\s+const\s+([A-Za-z_$][\w$]*)/gm))
    if (mask[story.index]) names.push(story[1]);
  return names;
}

/**
 * Storybook's id for a title or a meta id, as its own `sanitize` makes it:
 * lower case, each of its listed punctuation and space characters a `-`, and
 * each run of `-` one `-`. Any other character stays, so `Lab/Café` is
 * `lab-café`.
 * @param {string} title
 */
function storyIdOf(title) {
  return title
    .toLowerCase()
    .replace(/[ ’–—―′¿'`~!@#$%^&*()_|+\-=?;:'",.<>{}[\]\\/]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
}

/**
 * Storybook's display name for a story export (`ManyPages` → `Many Pages`),
 * as its `storyNameFromExport` makes it.
 * @param {string} key
 */
function storyNameFromExport(key) {
  return key
    .replace(/_/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\./g, ' ')
    .replace(/([^\n])([A-Z])([a-z])/g, '$1 $2$3')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([a-z])([0-9])/gi, '$1 $2')
    .replace(/([0-9])([a-z])/gi, '$1 $2')
    .replace(
      /(\s|^)(\w)/g,
      (match, space, first) => space + first.toUpperCase(),
    )
    .replace(/ +/g, ' ')
    .trim();
}

/**
 * Storybook's id for one story: the file's id and the story export's name.
 * @param {string} fileId
 * @param {string} key
 */
function storyIdFor(fileId, key) {
  return `${fileId}--${storyIdOf(storyNameFromExport(key))}`;
}

/**
 * A story file's title and the page Storybook builds for it, as a path under
 * its `?path=/`: its docs page (`docs/core-button--docs`) when the meta has
 * the `autodocs` tag, else its first story
 * (`story/lab-pagecontrol--many-pages`). Storybook names the file by its
 * meta's `id`, else its title, sanitized either way. The page is null when
 * the file has no title or no story (Storybook builds no page for a file
 * without a story), and when any meta field is present but not static: the
 * reader cannot tell which page Storybook builds then.
 *
 * Storybook builds the docs page when any story's tags include `autodocs`.
 * A story's tags join the preview's, the meta's and its own, and a story's
 * own `!autodocs` removes the tag. This repository's preview sets no tags and
 * its story files tag the meta, so the reader reads the meta's tags only. It
 * does not read a story's own tags: a story-level `autodocs` still gives the
 * first-story page, and a meta tagged `autodocs` gives the docs page even if
 * every story's own `!autodocs` removes it (no story file here does that).
 * @param {string} text
 * @returns {{title: string | null, page: string | null}}
 */
function storyFile(text) {
  const mask = codeMask(text);
  const {title, id, tags, dynamic} = storyMetaFields(text, mask);
  if (dynamic.length > 0) return {title, page: null};
  const fileId = title == null ? '' : storyIdOf(id ?? title);
  if (!fileId) return {title, page: null};
  const [firstStory] = storyExports(text, mask)
    .map(key => storyIdOf(storyNameFromExport(key)))
    .filter(Boolean);
  if (!firstStory) return {title, page: null};
  if (tags?.includes('autodocs') && !tags.includes('!autodocs'))
    return {title, page: `docs/${fileId}--docs`};
  return {title, page: `story/${fileId}--${firstStory}`};
}

/** The page Storybook builds for a story file (see storyFile). */
function storyPage(text) {
  return storyFile(text).page;
}

module.exports = {
  storyExports,
  storyFile,
  storyIdFor,
  storyIdOf,
  storyMetaFields,
  storyNameFromExport,
  storyPage,
};
