// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Static descriptor reader and ignored-entry filter, split from
 *   theme-discovery.mjs so icon-set discovery does not pull doc-compiler/compile.mjs
 *   (and fs/import-url.mjs) into build-dependency graphs.
 *
 * @input Descriptor file paths, source strings, and public authoring type names
 * @output Statically parsed descriptor values, store keys, and directory entry
 *   ignore predicate
 * @position packages/cli/foundation/discovery — static descriptor reader
 */

import * as fs from 'node:fs';
import {
  readStore,
  storedKey,
  STORED_DOCS_FILE,
} from '../doc-compiler/stored-docs.mjs';
import {fileStamp, recordContentRead} from '../fs/read-record.mjs';
import {babelParser} from '../runtime/lazy-dependencies.mjs';

/**
 * Descriptor reads in this process, by path and label, reused while the file
 * keeps its stamp (`fileStamp`).
 * @type {Map<string, {stamp: string, read: {value: Record<string, any>} | {error: unknown}}>}
 */
const descriptorReads = new Map();

/**
 * @param {any} node
 * @returns {any}
 */
function unparenthesized(node) {
  let current = node;
  while (current?.type === 'ParenthesizedExpression') {
    current = current.expression;
  }
  return current;
}

/**
 * Convert one static literal used by ThemeDoc. Theme descriptors intentionally
 * contain data only so synchronous bundled-theme APIs stay synchronous.
 * @param {any} node
 * @param {string} label
 * @returns {string | boolean}
 */
function staticThemeValue(node, label) {
  if (node?.type === 'StringLiteral' || node?.type === 'BooleanLiteral') {
    return node.value;
  }
  throw new Error(
    `${label} must use static string and boolean values in its default export.`,
  );
}

/**
 * Convert one static literal of a data descriptor (an icon definition): a
 * string, a boolean, or an array or plain object of those.
 * @param {any} node
 * @param {string} label
 * @returns {unknown}
 */
function staticDataValue(node, label) {
  if (node?.type === 'StringLiteral' || node?.type === 'BooleanLiteral') {
    return node.value;
  }
  if (node?.type === 'ArrayExpression') {
    return node.elements.map((/** @type {any} */ element) =>
      staticDataValue(unparenthesized(element), label),
    );
  }
  if (node?.type === 'ObjectExpression') {
    return staticObject(node, label, staticDataValue);
  }
  throw new Error(
    `${label} must use static strings, booleans, arrays, and objects in its default export.`,
  );
}

/**
 * A static object literal, every value converted by `convert`.
 * @param {any} object
 * @param {string} label
 * @param {(node: any, label: string) => unknown} convert
 * @returns {Record<string, any>}
 */
function staticObject(object, label, convert) {
  /** @type {Record<string, any>} */
  const value = {};
  for (const property of object.properties) {
    if (property.type !== 'ObjectProperty' || property.computed) {
      throw new Error(`${label} must contain only static object properties.`);
    }
    const key =
      property.key.type === 'Identifier'
        ? property.key.name
        : property.key.type === 'StringLiteral'
          ? property.key.value
          : null;
    if (key === null) {
      throw new Error(`${label} has an invalid property name.`);
    }
    if (Object.hasOwn(value, key)) {
      throw new Error(`${label} declares "${key}" more than once.`);
    }
    // Defined, not assigned, so `__proto__` stays a key the parser rejects.
    Object.defineProperty(value, key, {
      value: convert(unparenthesized(property.value), label),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return value;
}

/**
 * The static value a typed descriptor default-exports, read from its source
 * without executing it. Throws when the file is not one static object typed
 * with `typeName` from `@astryxdesign/cli/authoring`. Theme and icon-set
 * descriptors share this reader.
 * @param {string} docPath
 * @param {string} label
 * @param {string} typeName the public authoring type, such as `ThemeDoc`
 * @param {{data?: boolean}} [options] `data`: also accept arrays and plain
 *   objects of static values (icon definitions)
 * @returns {Record<string, any>}
 */
export function readStaticDescriptorValue(
  docPath,
  label,
  typeName,
  {data = false} = {},
) {
  // A kept read still counts as a read of the file, so a kept catalog sees an
  // edit to it.
  recordContentRead(docPath);
  const stamp = fileStamp(docPath);
  // An absent path throws the error a stat gives.
  if (stamp === '-') fs.statSync(docPath);
  const key = `${docPath}\0${label}\0${typeName}\0${data}`;
  let cached = descriptorReads.get(key);
  if (cached?.stamp !== stamp) {
    /** @type {{value: Record<string, any>} | {error: unknown}} */
    let read;
    try {
      const source = fs.readFileSync(docPath, 'utf-8');
      // A descriptor Astryx ships was read at publish, by the hash of its
      // text (scripts/generate-stored-docs.mjs): the same text reads the
      // same value without parsing. Any other text, or a store that cannot
      // be read, is parsed.
      let stored;
      try {
        stored = readStore(STORED_DOCS_FILE).get(
          descriptorStoreKey(source, typeName, data),
        );
      } catch {
        stored = undefined;
      }
      read = {
        value:
          stored != null && typeof stored === 'object'
            ? stored
            : readDescriptorSource(source, label, typeName, data),
      };
    } catch (error) {
      read = {error};
    }
    cached = {stamp, read};
    // A file that appeared after its stamp is not kept: the entry would
    // outlive its removal.
    if (stamp !== '-') descriptorReads.set(key, cached);
  }
  if ('error' in cached.read) throw cached.read.error;
  return data ? structuredClone(cached.read.value) : {...cached.read.value};
}

/**
 * The typed descriptors read statically, each with whether plain data is
 * accepted: what scripts/generate-stored-docs.mjs reads at publish.
 * @type {ReadonlyArray<[string, boolean]>}
 */
export const STATIC_DESCRIPTOR_TYPES = [
  ['ThemeDoc', false],
  ['IconSetDoc', false],
  ['IconDefinitionDoc', true],
];

/**
 * Where a descriptor's statically read value is stored at publish: by the
 * hash of its text, the type it is read as, and whether plain data counts.
 * @param {string} source
 * @param {string} typeName
 * @param {boolean} data
 * @returns {string}
 */
export function descriptorStoreKey(source, typeName, data) {
  return `descriptor:${typeName}:${data ? 'data' : 'object'}:${storedKey(source)}`;
}

/**
 * The static value a descriptor's source default-exports (see
 * {@link readStaticDescriptorValue}); throws when it is not one.
 * @param {string} source
 * @param {string} label
 * @param {string} typeName
 * @param {boolean} [data]
 * @returns {Record<string, any>}
 */
export function readDescriptorSource(source, label, typeName, data = false) {
  /** @type {any} */
  let ast;
  try {
    ast = babelParser().parse(source, {
      sourceType: 'module',
      tokens: true,
      createParenthesizedExpressions: true,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${label} could not be parsed: ${message}`, {cause: error});
  }

  const statements = ast.program.body;
  const defaults = statements.filter(
    (/** @type {any} */ statement) =>
      statement.type === 'ExportDefaultDeclaration',
  );
  const unsupported = statements.filter(
    (/** @type {any} */ statement) =>
      statement.type !== 'ExportDefaultDeclaration' &&
      statement.type !== 'EmptyStatement',
  );
  if (unsupported.length > 0 || ast.program.directives.length > 0) {
    throw new Error(
      `${label} must contain only its static default-exported ${typeName} object.`,
    );
  }
  const object =
    defaults.length === 1 && unparenthesized(defaults[0].declaration);
  if (object?.type !== 'ObjectExpression') {
    throw new Error(
      `${label} must default-export one static ${typeName} object.`,
    );
  }
  if (!declaresDocType(ast, defaults[0], typeName)) {
    throw new Error(
      `${label} must declare its public ${typeName} type from @astryxdesign/cli/authoring.`,
    );
  }

  return staticObject(object, label, data ? staticDataValue : staticThemeValue);
}

/**
 * `import('@astryxdesign/cli/authoring').<typeName>`, without whitespace.
 * @param {string} typeName
 */
const authoringTypeRe = typeName =>
  new RegExp(
    String.raw`^import\((['"])@astryxdesign\/cli\/authoring\1\)\.${typeName}$`,
    'u',
  );

/** @param {any} comment */
function isJsdoc(comment) {
  return comment.type === 'CommentBlock' && comment.value.startsWith('*');
}

/** @param {string} ch */
const isSpace = ch => ch === ' ' || ch === '\t';

/**
 * The tags of one JSDoc comment, found the way TypeScript's JSDoc scanner
 * finds them: an `@` starts a tag at the start of a line (after the margin
 * `*`), or after a space and before a non-space, never inside a backtick span
 * of a tag's text. Each tag's text runs to the next tag, margins removed.
 * @param {string} value the comment's body, as Babel gives it
 * @returns {{name: string, text: string}[]}
 */
function jsdocTags(value) {
  const body = value.slice(1);
  /** @type {number[]} */
  const starts = [];
  let lineStart = true;
  let sawAsterisk = true;
  let inTag = false;
  let backticks = false;
  for (let index = 0; index < body.length; index++) {
    const ch = body[index];
    if (ch === '\n' || ch === '\r') {
      lineStart = true;
      sawAsterisk = false;
      backticks = false;
      continue;
    }
    if (lineStart) {
      if (isSpace(ch)) continue;
      if (ch === '*' && !sawAsterisk) {
        sawAsterisk = true;
        continue;
      }
      lineStart = false;
      if (ch === '@') {
        starts.push(index);
        inTag = true;
        continue;
      }
    }
    if (ch === '`' && inTag) {
      backticks = !backticks;
    } else if (
      ch === '@' &&
      !backticks &&
      isSpace(body[index - 1] ?? '') &&
      !/\s/u.test(body[index + 1] ?? ' ')
    ) {
      starts.push(index);
      inTag = true;
      backticks = false;
    }
  }
  return starts.map((start, position) => {
    const raw = body.slice(start + 1, starts[position + 1] ?? body.length);
    const name = /^[\w$]*/u.exec(raw)?.[0] ?? '';
    const text = raw.slice(name.length).replace(/(\r?\n)[ \t]*\*?/gu, '$1');
    return {name, text};
  });
}

/**
 * @param {string} text
 * @returns {{type: string, rest: string} | null}
 */
function bracedType(text) {
  const open = text.search(/\S/u);
  if (open === -1 || text[open] !== '{') return null;
  let depth = 0;
  /** @type {string | null} */
  let quote = null;
  for (let index = open; index < text.length; index++) {
    const ch = text[index];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}' && --depth === 0) {
      return {
        type: text.slice(open + 1, index).replace(/\s+/gu, ''),
        rest: text.slice(index + 1),
      };
    }
  }
  return null;
}

/**
 * @param {string} type
 * @param {string} operator
 */
function splitType(type, operator) {
  /** @type {string[]} */
  const parts = [];
  let depth = 0;
  /** @type {string | null} */
  let quote = null;
  let last = 0;
  for (let index = 0; index < type.length; index++) {
    const ch = type[index];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
    } else if ('([{<'.includes(ch)) {
      depth++;
    } else if (')]}>'.includes(ch)) {
      depth--;
    } else if (ch === operator && depth === 0) {
      parts.push(type.slice(last, index));
      last = index + 1;
    }
  }
  parts.push(type.slice(last));
  return parts;
}

/** @param {string} type */
function wrappedInParens(type) {
  if (!type.startsWith('(') || !type.endsWith(')')) return false;
  let depth = 0;
  for (let index = 0; index < type.length; index++) {
    if (type[index] === '(') depth++;
    else if (type[index] === ')' && --depth === 0) {
      return index === type.length - 1;
    }
  }
  return false;
}

/**
 * Whether a JSDoc type, whitespace removed, checks an object literal exactly
 * as `typeName` does: the type or one of its aliases, optionally
 * parenthesized, marked `!`, `?` or `=`, joined with `null` or `undefined`, or
 * intersected with `{}`.
 * @param {string} type
 * @param {Map<string, string>} aliases alias name to the type it names
 * @param {string} typeName
 * @param {Set<string>} [seen]
 * @returns {boolean}
 */
function isDocType(type, aliases, typeName, seen = new Set()) {
  let current = type;
  for (;;) {
    if (/^[!?]/u.test(current)) current = current.slice(1);
    else if (current.endsWith('=')) current = current.slice(0, -1);
    else if (wrappedInParens(current)) current = current.slice(1, -1);
    else break;
  }
  const members = splitType(current, '|').filter(
    member => member !== 'null' && member !== 'undefined',
  );
  if (members.length !== 1) return false;
  if (members[0] !== current) {
    return isDocType(members[0], aliases, typeName, seen);
  }
  const parts = splitType(current, '&').filter(part => part !== '{}');
  if (parts.length !== 1) return false;
  if (parts[0] !== current) return isDocType(parts[0], aliases, typeName, seen);
  if (authoringTypeRe(typeName).test(current)) return true;
  const named = aliases.get(current);
  if (named === undefined || seen.has(current)) return false;
  seen.add(current);
  return isDocType(named, aliases, typeName, seen);
}

const AUTHORING = String.raw`(['"])@astryxdesign\/cli\/authoring\2`;

/**
 * The type names the file's JSDoc binds with `@typedef` or `@import`, from any
 * JSDoc comment in the module, as TypeScript reads them.
 * @param {any[]} comments
 * @param {string} typeName
 * @returns {Map<string, string>}
 */
function jsdocAliases(comments, typeName) {
  /** @type {Map<string, string>} */
  const aliases = new Map();
  const theme = `import('@astryxdesign/cli/authoring').${typeName}`;
  for (const comment of comments.filter(isJsdoc)) {
    for (const tag of jsdocTags(comment.value)) {
      if (tag.name === 'typedef') {
        const typed = bracedType(tag.text);
        const name = typed && /^\s*([$A-Z_a-z][$\w]*)/u.exec(typed.rest)?.[1];
        if (typed && name) aliases.set(name, typed.type);
      } else if (tag.name === 'import') {
        const named = new RegExp(
          String.raw`^\s*\{([^{}]*)\}\s*from\s*${AUTHORING}`,
          'u',
        ).exec(tag.text);
        for (const specifier of named?.[1].split(',') ?? []) {
          const match = new RegExp(
            String.raw`^\s*(?:type\s+)?${typeName}(?:\s+as\s+([$A-Z_a-z][$\w]*))?\s*$`,
            'u',
          ).exec(specifier);
          if (match) aliases.set(match[1] ?? typeName, theme);
        }
        const namespace = new RegExp(
          String.raw`^\s*\*\s*as\s+([$A-Z_a-z][$\w]*)\s+from\s*${AUTHORING}`,
          'u',
        ).exec(tag.text)?.[1];
        if (namespace) aliases.set(`${namespace}.${typeName}`, theme);
      }
    }
  }
  return aliases;
}

/**
 * Whether the JSDoc TypeScript reads for the default export types it as the
 * public `typeName` (such as ThemeDoc): `@type` in the last JSDoc comment between the previous
 * token and `export`, or `@type` or `@satisfies` in the last one between the
 * previous token and the opening parenthesis of a JSDoc cast of the object.
 * Line comments, strings, code spans, and JSDoc anywhere else never type it.
 * @param {any} ast parsed with tokens and parenthesized expressions
 * @param {any} exportDefault
 * @param {string} typeName
 */
function declaresDocType(ast, exportDefault, typeName) {
  const tokens = ast.tokens.filter(
    (/** @type {any} */ token) => typeof token.type !== 'string',
  );
  const comments = ast.comments ?? [];
  /** @param {number} start */
  const jsdocBefore = start => {
    const after =
      tokens.filter((/** @type {any} */ token) => token.end <= start).at(-1)
        ?.end ?? 0;
    return comments
      .filter(
        (/** @type {any} */ comment) =>
          isJsdoc(comment) && comment.start >= after && comment.end <= start,
      )
      .at(-1);
  };
  /** @type {Array<{comment: any, tags: string[]}>} */
  const attached = [
    {comment: jsdocBefore(exportDefault.start), tags: ['type']},
  ];
  for (
    let node = exportDefault.declaration;
    node.type === 'ParenthesizedExpression';
    node = node.expression
  ) {
    attached.push({
      comment: jsdocBefore(node.start),
      tags: ['type', 'satisfies'],
    });
  }
  const aliases = jsdocAliases(comments, typeName);
  return attached.some(({comment, tags}) => {
    if (!comment) return false;
    const found = jsdocTags(comment.value);
    return tags.some(name => {
      const tag = found.find(candidate => candidate.name === name);
      const typed = tag && bracedType(tag.text);
      return typed != null && isDocType(typed.type, aliases, typeName);
    });
  });
}

/**
 * Whether an entry at any depth of a themes root is outside every theme: a dot
 * entry, or a name npm never publishes (npm-packlist's defaults).
 * @param {string} name
 */
export function isIgnoredThemeEntry(name) {
  return (
    name.startsWith('.') ||
    name === 'node_modules' ||
    name === 'CVS' ||
    name === 'npm-debug.log' ||
    name.endsWith('.orig')
  );
}
