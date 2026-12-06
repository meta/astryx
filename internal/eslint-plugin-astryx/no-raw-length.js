// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file no-raw-length.js
 * @description Disallow raw lengths (`px`, `rem`, `em` literals, and bare
 * numbers on length properties) in StyleX styles of component source.
 *
 * A theme can resize every token a component reads. It cannot reach inside a
 * literal. A size written into a component is the size every theme gets, and
 * a length that copies another component's size (`20px` because the checkbox
 * is 20px) drifts as soon as a theme changes that size.
 *
 * Bad:
 *   marginBlock: 'min(0px, calc((1lh - 20px) / 2))'
 *   height: '1.25rem'
 *   width: 24
 *
 * Good:
 *   height: sizeVars['--size-sm']
 *   gap: spacingVars['--spacing-2']
 *   const ROW = stylex.defineConsts({...}) in a `.stylex.ts` file
 *
 * SCOPE. The rule reads string and template literals, and number literals on
 * length properties, inside `stylex.create()` and `stylex.keyframes()`
 * arguments. It allows `0`, `1px` and a bare `1` (a hairline), a value inside
 * `stylex.defineConsts()` or `stylex.defineVars()` (that is where a named
 * value is declared), and the theme layer, tests and stories, as
 * `no-raw-color` does. With a baseline, the rule allows each file's existing
 * literals, counted.
 */

import path from 'node:path';
import {baselineAllowance} from './rule-baseline.mjs';

const THEME_LAYER = [
  /(^|\/)packages\/themes\//,
  /(^|\/)src\/theme\//,
  /(^|\/)templates\/[^/]*\/?themes?\//,
];
const NON_SHIPPING_FILE = /\.(test|spec|stories|doc|sandbox)\./;
const TEST_DIRECTORIES = new Set(['__tests__', '__mocks__']);

/** The files the rule reads: component source in Core and Lab. */
export const scope = {
  files: ['packages/{core,lab}/src/**/*.{ts,tsx}'],
  ignores: [
    '**/*.test.*',
    '**/*.spec.*',
    '**/*.stories.*',
    '**/*.testing.*',
    '**/__tests__/**',
    'packages/*/src/theme/**',
  ],
};

function isExemptFile(filename) {
  if (!filename || filename === '<input>' || filename === '<text>') {
    return false;
  }
  const normalized = filename.split(path.sep).join('/');
  const segments = normalized.split('/');
  const basename = segments.pop() ?? '';
  if (NON_SHIPPING_FILE.test(basename)) {
    return true;
  }
  if (segments.some(segment => TEST_DIRECTORIES.has(segment))) {
    return true;
  }
  return THEME_LAYER.some(pattern => pattern.test(normalized));
}

const LENGTH = /(?<![\w.-])(\d*\.?\d+)(px|rem|em)\b/g;

/** The raw lengths in a piece of style text, without `0` and `1px`. */
export function rawLengths(text) {
  const found = [];
  LENGTH.lastIndex = 0;
  let match;
  while ((match = LENGTH.exec(text)) !== null) {
    const value = Number(match[1]);
    if (value === 0 || (match[2] === 'px' && value === 1)) {
      continue;
    }
    found.push(match[0]);
  }
  return found;
}

/** Properties whose bare numbers StyleX writes as pixels. */
const LENGTH_PROPERTY =
  /^(width|height|(min|max)(Width|Height)|(min|max)(Inline|Block)Size|(inline|block)Size|(margin|padding|inset|scrollMargin|scrollPadding)(Top|Right|Bottom|Left|Inline|Block|InlineStart|InlineEnd|BlockStart|BlockEnd)?|top|right|bottom|left|gap|rowGap|columnGap|borderRadius|border(Top|Right|Bottom|Left)?Width|outlineWidth|outlineOffset|fontSize|letterSpacing|flexBasis|translate)$/;

function stylexCall(node) {
  for (let current = node.parent; current; current = current.parent) {
    if (
      current.type === 'CallExpression' &&
      current.callee?.type === 'MemberExpression' &&
      current.callee.object?.name === 'stylex'
    ) {
      return current.callee.property?.name ?? null;
    }
  }
  return null;
}

function isStyleValue(node) {
  const call = stylexCall(node);
  return call === 'create' || call === 'keyframes';
}

function propertyName(node) {
  const parent = node.parent;
  if (
    parent?.type === 'Property' &&
    parent.value === node &&
    !parent.computed
  ) {
    return parent.key?.name ?? parent.key?.value ?? null;
  }
  return null;
}

const rule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow raw lengths in StyleX styles of component source; a size a ' +
        'theme cannot reach is the same size in every theme',
      category: 'Best Practices',
      recommended: true,
    },
    messages: {
      rawLength:
        '`{{entry}}`: a raw length in a component style. A theme can resize ' +
        'every token this component reads, but not a literal, and a length ' +
        "copied from another component's size drifts when a theme changes " +
        'that size. Read a size or spacing token, derive the value from one in ' +
        '`calc()`, or name it in `stylex.defineConsts()`.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          root: {type: 'string'},
          baseline: {type: 'object'},
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    if (isExemptFile(context.filename)) {
      return {};
    }
    const isAllowed = baselineAllowance(context);
    function reportAll(node, text) {
      for (const entry of rawLengths(text)) {
        if (!isAllowed(entry)) {
          context.report({node, messageId: 'rawLength', data: {entry}});
        }
      }
    }
    return {
      Literal(node) {
        if (!isStyleValue(node)) {
          return;
        }
        if (typeof node.value === 'string') {
          reportAll(node, node.value);
        } else if (
          typeof node.value === 'number' &&
          node.value !== 0 &&
          node.value !== 1 &&
          LENGTH_PROPERTY.test(propertyName(node) ?? '')
        ) {
          const entry = `${node.value}`;
          if (!isAllowed(entry)) {
            context.report({node, messageId: 'rawLength', data: {entry}});
          }
        }
      },
      TemplateLiteral(node) {
        if (isStyleValue(node)) {
          reportAll(node, node.quasis.map(quasi => quasi.value.raw).join(' '));
        }
      },
    };
  },
};

export default rule;
