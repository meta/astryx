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
const MODULE = 'packages/core/src/utils/interactionModality.ts';
const REASON =
  '// Effect: synchronizes the document title. Not a callback, ref callback or CSS because the title lives outside React.';

ruleTester.run('no-component-effects', rule, {
  valid: [
    // A hook's Effect with its reason directly above it, on one line or two.
    {
      filename: HOOK,
      code: `export function useDocumentTitle(title) {\n  ${REASON}\n  useEffect(() => { document.title = title; }, [title]);\n}`,
    },
    {
      filename: MODULE,
      code: 'export function useInteractionModality() {\n  // Effect: synchronizes the document title. Not a callback, ref\n  // callback or CSS because the title lives outside React.\n  useEffect(() => {});\n}',
    },
    // A hook file that defines a private helper component is still a hook file.
    {
      filename: 'packages/core/src/Layer/useLayer.tsx',
      code: `function Slot() {\n  return <div />;\n}\nexport function useLayer() {\n  ${REASON}\n  useEffect(() => {});\n  return Slot;\n}`,
    },
    // A comment, a string, an import or a type name is not an Effect call.
    {
      filename: COMPONENT,
      code: "import {useEffect} from 'react';\n// useEffect(() => {}) is not used\nconst note = 'useEffect()';\ntype Hook = typeof useEffect;",
    },
    // A baselined Effect in a component file stays allowed, once per entry.
    {
      filename: COMPONENT,
      code: 'function Button() { useEffect(() => {}); return <button />; }',
      options: [
        {baseline: {[COMPONENT]: ['component:useEffect']}, root: process.cwd()},
      ],
    },
  ],
  invalid: [
    // An Effect in a component file, even with a reason comment.
    {
      filename: COMPONENT,
      code: `export const Button = forwardRef(function Button(props, ref) {\n  ${REASON}\n  React.useLayoutEffect(() => {});\n  return <button ref={ref} />;\n});`,
      errors: [{messageId: 'component', data: {hook: 'useLayoutEffect'}}],
    },
    // Core's wrapper, and a call through an import alias, count.
    {
      filename: COMPONENT,
      code: "import {useEffect as useMount} from 'react';\nfunction Button() { useIsomorphicLayoutEffect(() => {}); useMount(() => {}); return <button />; }",
      errors: [
        {messageId: 'component', data: {hook: 'useIsomorphicLayoutEffect'}},
        {messageId: 'component', data: {hook: 'useEffect'}},
      ],
    },
    // An Effect in a hook file's private helper component is a component Effect.
    {
      filename: 'packages/core/src/Table/useTableRowExpansion.tsx',
      code: `function PanelDividerModeWatch() {\n  ${REASON}\n  useEffect(() => {});\n  return <div />;\n}\nexport function useTableRowExpansion() {\n  return PanelDividerModeWatch;\n}`,
      errors: [{messageId: 'component', data: {hook: 'useEffect'}}],
    },
    // A local forwarder counts.
    {
      filename: COMPONENT,
      code: "const useIso = typeof window !== 'undefined' ? useLayoutEffect : useEffect;\nconst {useEffect: sync} = React;\nfunction Button() { useIso(() => {}); sync(() => {}); React['useEffect'](() => {}); return <button />; }",
      errors: [
        {messageId: 'component', data: {hook: 'useLayoutEffect'}},
        {messageId: 'component', data: {hook: 'useEffect'}},
        {messageId: 'component', data: {hook: 'useEffect'}},
      ],
    },
    // A file whose PascalCase function returns no JSX is not a component
    // file, so its Effect needs a reason instead.
    {
      filename: 'packages/core/src/Card/Slot.tsx',
      code: 'export function Slot() { useEffect(() => {}); return null; }',
      errors: [{messageId: 'unreasoned', data: {hook: 'useEffect'}}],
    },
    // A hook's Effect without its reason, with half of one, or with a blank
    // line between.
    {
      filename: HOOK,
      code: 'export function useDocumentTitle() {\n  // Effect: synchronizes the title.\n  useInsertionEffect(() => {});\n}',
      errors: [{messageId: 'unreasoned', data: {hook: 'useInsertionEffect'}}],
    },
    {
      filename: MODULE,
      code: `export function useInteractionModality() {\n  ${REASON}\n\n  useEffect(() => {});\n}`,
      errors: [{messageId: 'unreasoned', data: {hook: 'useEffect'}}],
    },
    // One baselined entry allows one Effect; the next one is reported.
    {
      filename: COMPONENT,
      code: 'function Button() { useEffect(() => {}); useEffect(() => {}); return <button />; }',
      options: [
        {baseline: {[COMPONENT]: ['component:useEffect']}, root: process.cwd()},
      ],
      errors: [{messageId: 'component', data: {hook: 'useEffect'}}],
    },
  ],
});
