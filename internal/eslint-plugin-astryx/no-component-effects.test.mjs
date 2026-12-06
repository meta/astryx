// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file no-component-effects.test.mjs
 */

import {RuleTester} from 'eslint';
import tseslint from 'typescript-eslint';
import rule from './no-component-effects.js';

const ruleTester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    ecmaVersion: 2022,
    sourceType: 'module',
    parserOptions: {ecmaFeatures: {jsx: true}},
  },
});

const COMPONENT = 'packages/core/src/Button/Button.tsx';
const HOOK = 'packages/core/src/hooks/useDocumentTitle.ts';
const REASON =
  '// Effect: synchronizes the document title. Not a callback, ref callback or CSS because the title lives outside React.';

ruleTester.run('no-component-effects', rule, {
  valid: [
    // A hook's Effect with its reason directly above it.
    {
      filename: HOOK,
      code: `export function useDocumentTitle(title) {\n  ${REASON}\n  useEffect(() => { document.title = title; }, [title]);\n}`,
    },
    // A comment, a string, an import or a type name is not an Effect call.
    {
      filename: COMPONENT,
      code: "import {useEffect} from 'react';\n// useEffect(() => {}) is not used\nconst note = 'useEffect()';\ntype Hook = typeof useEffect;",
    },
    // A baselined Effect in a component file stays allowed, once per entry.
    {
      filename: COMPONENT,
      code: 'function Button() { useEffect(() => {}); return null; }',
      options: [
        {baseline: {[COMPONENT]: ['component:useEffect']}, root: process.cwd()},
      ],
    },
  ],
  invalid: [
    // An Effect in a component file, even with a reason comment.
    {
      filename: COMPONENT,
      code: `function Button() {\n  ${REASON}\n  React.useLayoutEffect(() => {});\n  return null;\n}`,
      errors: [{messageId: 'component', data: {hook: 'useLayoutEffect'}}],
    },
    // Core's useIsomorphicLayoutEffect wrapper counts as an Effect.
    {
      filename: COMPONENT,
      code: 'function Button() { useIsomorphicLayoutEffect(() => {}); return null; }',
      errors: [
        {messageId: 'component', data: {hook: 'useIsomorphicLayoutEffect'}},
      ],
    },
    // A hook's Effect without its reason, or with half of one.
    {
      filename: HOOK,
      code: 'export function useDocumentTitle() {\n  // Effect: synchronizes the title.\n  useInsertionEffect(() => {});\n}',
      errors: [{messageId: 'unreasoned', data: {hook: 'useInsertionEffect'}}],
    },
    // One baselined entry allows one Effect; the next one is reported.
    {
      filename: COMPONENT,
      code: 'function Button() { useEffect(() => {}); useEffect(() => {}); return null; }',
      options: [
        {baseline: {[COMPONENT]: ['component:useEffect']}, root: process.cwd()},
      ],
      errors: [{messageId: 'component', data: {hook: 'useEffect'}}],
    },
  ],
});
