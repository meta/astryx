// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file no-component-effects.js
 * @description Reports an Effect (`useEffect`, `useLayoutEffect`,
 * `useInsertionEffect`) in a component file, and an Effect in a hook file that
 * has no reason comment directly above it
 * (`architecture:react-component-runtime` INV2, INV3, INV3a and INV16).
 *
 * - A component file is any shipped source file that is not a hook file. An
 *   Effect there is always reported: use an event callback, a ref callback or
 *   CSS, or move the work into the hook that governs the behavior.
 * - A hook file is a `use<Name>` module that owns one behavior. An Effect there
 *   needs, directly above it:
 *   `// Effect: synchronizes <external system>. Not a callback, ref callback or CSS because <reason>.`
 *
 * Options: `{baseline: {[repoRelativeFile]: string[]}, root: string}`. The
 * baseline lists the Effects that already existed when the rule arrived, one
 * entry per Effect (`'component:<hook>'` or `'unreasoned:<hook>'`), so only a
 * new one is reported. The list only shrinks.
 */

import path from 'node:path';
import {baselineAllowance} from './rule-baseline.mjs';

/**
 * Where the repo config turns the rule on: shipped Core and Lab source, the
 * packages the record applies to.
 */
export const scope = {
  files: ['packages/{core,lab}/src/**/*.{ts,tsx,mts,cts,js,jsx,mjs}'],
  ignores: [
    '**/*.test.*',
    '**/*.spec.*',
    '**/*.stories.*',
    '**/*.testing.*',
    '**/*.render-testing.*',
    '**/__tests__/**',
    '**/__fixtures__/**',
    '**/dist/**',
  ],
};

export const EFFECT_HOOKS = new Set([
  'useEffect',
  'useLayoutEffect',
  'useInsertionEffect',
  // Core's wrapper, which only forwards to useLayoutEffect or useEffect.
  'useIsomorphicLayoutEffect',
]);
const HOOK_FILE = /^use[A-Z0-9][A-Za-z0-9]*\.(?:[cm]?[jt]sx?)$/;
const REASON =
  /^\s*Effect: synchronizes\s+\S.*?\.\s+Not a callback, ref callback or CSS because\s+\S/;

/** @param {string} filename */
export function isHookFile(filename) {
  return HOOK_FILE.test(path.basename(filename));
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow Effects in component files, and require a reason comment above each Effect in a hook file',
    },
    schema: [
      {
        type: 'object',
        properties: {
          baseline: {
            type: 'object',
            additionalProperties: {type: 'array', items: {type: 'string'}},
          },
          root: {type: 'string'},
        },
        additionalProperties: false,
      },
    ],
    messages: {
      component:
        "'component:{{hook}}': an Effect in a component file. Use an event callback, a ref callback or CSS, or move the work into the hook that governs the behavior (architecture:react-component-runtime INV2, INV3, INV16).",
      unreasoned:
        "'unreasoned:{{hook}}': an Effect in a hook needs its reason directly above it: // Effect: synchronizes <external system>. Not a callback, ref callback or CSS because <reason>. (architecture:react-component-runtime INV3a)",
    },
  },
  create(context) {
    const filename = context.filename ?? context.getFilename();
    const hookFile = isHookFile(filename);
    const isAllowed = baselineAllowance(context);
    const sourceCode = context.sourceCode ?? context.getSourceCode();
    const hasReason = node => {
      let statement = node;
      while (
        statement.parent &&
        statement.parent.type !== 'BlockStatement' &&
        statement.parent.type !== 'Program'
      )
        statement = statement.parent;
      return sourceCode
        .getCommentsBefore(statement)
        .some(comment => REASON.test(comment.value));
    };
    return {
      CallExpression(node) {
        const callee = node.callee;
        const name =
          callee.type === 'Identifier'
            ? callee.name
            : callee.type === 'MemberExpression' &&
                !callee.computed &&
                callee.property.type === 'Identifier'
              ? callee.property.name
              : null;
        if (!name || !EFFECT_HOOKS.has(name)) return;
        if (hookFile && hasReason(node)) return;
        const kind = hookFile ? 'unreasoned' : 'component';
        if (isAllowed(`${kind}:${name}`)) return;
        context.report({node: callee, messageId: kind, data: {hook: name}});
      },
    };
  },
};
