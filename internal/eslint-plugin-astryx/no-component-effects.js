// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file no-component-effects.js
 * @description Reports an Effect (`useEffect`, `useLayoutEffect`,
 * `useInsertionEffect`) in a component file, and an Effect in a hook file that
 * has no reason comment directly above it
 * (`architecture:react-component-runtime` INV2, INV3, INV3a and INV16).
 *
 * - A component file is a Core or Lab source file, not named `use…`, whose
 *   top level defines a component (a PascalCase function, or a `forwardRef`/`memo` call assigned to
 *   one, that returns JSX). An Effect there is always reported: use an event
 *   callback, a ref callback or CSS, or move the work into the hook that
 *   governs the behavior.
 * - In any other file (a hook module), an Effect needs, directly above it:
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
const COMPONENT_NAME = /^[A-Z][A-Za-z0-9]*$/;
// A hook file stays a hook file even when it defines private helper components.
const HOOK_FILE = /^use[A-Z0-9]/;
const HOOK_NAME = /^use[A-Z0-9][A-Za-z0-9]*$/;
const REASON =
  /^Effect: synchronizes\s+\S.*?\.\s+Not a callback, ref callback or CSS because\s+\S/;

function hasJsx(root) {
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    if (!node || typeof node.type !== 'string') continue;
    if (node.type === 'JSXElement' || node.type === 'JSXFragment') return true;
    for (const key of Object.keys(node)) {
      if (key === 'parent') continue;
      const value = node[key];
      if (Array.isArray(value)) stack.push(...value);
      else if (value && typeof value.type === 'string') stack.push(value);
    }
  }
  return false;
}

function unwrap(node) {
  let value = node;
  while (
    value &&
    (value.type === 'TSAsExpression' ||
      value.type === 'TSSatisfiesExpression' ||
      value.type === 'ParenthesizedExpression')
  )
    value = value.expression;
  return value;
}

function isComponentValue(node) {
  const value = unwrap(node);
  if (!value) return false;
  if (
    value.type === 'ArrowFunctionExpression' ||
    value.type === 'FunctionExpression'
  )
    return hasJsx(value.body);
  if (value.type === 'CallExpression')
    return value.arguments.some(isComponentValue);
  return false;
}

/**
 * Whether a program's top level defines a component: a function with a
 * PascalCase name, or a `forwardRef`/`memo` call assigned to one, that returns
 * JSX (a default-exported one included).
 * @param {any} program
 */
export function definesComponent(program) {
  for (const item of program.body) {
    const statement =
      item.type === 'ExportNamedDeclaration' && item.declaration
        ? item.declaration
        : item;
    if (statement.type === 'ExportDefaultDeclaration') {
      const declaration = statement.declaration;
      if (
        declaration.type === 'FunctionDeclaration'
          ? hasJsx(declaration.body)
          : isComponentValue(declaration)
      )
        return true;
    } else if (statement.type === 'FunctionDeclaration') {
      if (
        statement.id &&
        COMPONENT_NAME.test(statement.id.name) &&
        hasJsx(statement.body)
      )
        return true;
    } else if (statement.type === 'VariableDeclaration') {
      for (const declaration of statement.declarations)
        if (
          declaration.id.type === 'Identifier' &&
          COMPONENT_NAME.test(declaration.id.name) &&
          isComponentValue(declaration.init)
        )
          return true;
    }
  }
  return false;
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
    const isAllowed = baselineAllowance(context);
    const sourceCode = context.sourceCode ?? context.getSourceCode();
    const filename = context.filename ?? context.getFilename();
    const componentFile =
      !HOOK_FILE.test(path.basename(filename)) &&
      definesComponent(sourceCode.ast);
    // Local names bound to an Effect hook: an import alias, a destructured
    // property, or a variable whose value is one (a conditional included).
    const aliases = new Map();
    const effectNameOf = node => {
      if (!node) return null;
      if (node.type === 'Identifier')
        return EFFECT_HOOKS.has(node.name)
          ? node.name
          : (aliases.get(node.name) ?? null);
      if (node.type === 'MemberExpression') {
        const key = node.computed
          ? node.property.type === 'Literal'
            ? node.property.value
            : null
          : node.property.name;
        return EFFECT_HOOKS.has(key) ? key : null;
      }
      if (node.type === 'ConditionalExpression')
        return effectNameOf(node.consequent) ?? effectNameOf(node.alternate);
      if (node.type === 'LogicalExpression')
        return effectNameOf(node.left) ?? effectNameOf(node.right);
      if (node.type === 'TSAsExpression') return effectNameOf(node.expression);
      return null;
    };
    for (let changed = true; changed;) {
      changed = false;
      const bind = (local, name) => {
        if (name && !EFFECT_HOOKS.has(local) && aliases.get(local) !== name) {
          aliases.set(local, name);
          changed = true;
        }
      };
      const stack = [sourceCode.ast];
      while (stack.length) {
        const node = stack.pop();
        if (!node || typeof node.type !== 'string') continue;
        if (
          node.type === 'ImportSpecifier' &&
          node.imported.type === 'Identifier' &&
          EFFECT_HOOKS.has(node.imported.name)
        )
          bind(node.local.name, node.imported.name);
        if (node.type === 'VariableDeclarator' && node.init) {
          if (node.id.type === 'Identifier')
            bind(node.id.name, effectNameOf(node.init));
          else if (node.id.type === 'ObjectPattern')
            for (const property of node.id.properties)
              if (
                property.type === 'Property' &&
                property.key.type === 'Identifier' &&
                EFFECT_HOOKS.has(property.key.name) &&
                property.value.type === 'Identifier'
              )
                bind(property.value.name, property.key.name);
        }
        for (const key of Object.keys(node)) {
          if (key === 'parent') continue;
          const value = node[key];
          if (Array.isArray(value)) stack.push(...value);
          else if (value && typeof value.type === 'string') stack.push(value);
        }
      }
    }
    const hasReason = node => {
      let statement = node;
      while (
        statement.parent &&
        statement.parent.type !== 'BlockStatement' &&
        statement.parent.type !== 'Program'
      )
        statement = statement.parent;
      // The comment directly above, a run of line comments joined: no blank
      // line between them or before the statement.
      const comments = sourceCode.getCommentsBefore(statement);
      const run = [];
      let line = statement.loc.start.line;
      for (let i = comments.length - 1; i >= 0; i -= 1) {
        const comment = comments[i];
        if (comment.loc.end.line < line - 1) break;
        if (comment.type === 'Block' && run.length) break;
        run.unshift(comment.value.replace(/^\s*\*+/gm, ''));
        line = comment.loc.start.line;
        if (comment.type === 'Block') break;
      }
      const joined = run.join(' ').replace(/\s+/g, ' ');
      const at = joined.lastIndexOf('Effect:');
      return at !== -1 && REASON.test(joined.slice(at));
    };
    const functionName = fn => {
      if (fn.id && fn.id.type === 'Identifier') return fn.id.name;
      let parent = fn.parent;
      while (
        parent &&
        (parent.type === 'CallExpression' || parent.type === 'TSAsExpression')
      )
        parent = parent.parent;
      return parent &&
        parent.type === 'VariableDeclarator' &&
        parent.id.type === 'Identifier'
        ? parent.id.name
        : null;
    };
    const nearestIsComponent = node => {
      for (let current = node.parent; current; current = current.parent) {
        if (
          current.type !== 'FunctionDeclaration' &&
          current.type !== 'FunctionExpression' &&
          current.type !== 'ArrowFunctionExpression'
        )
          continue;
        const name = functionName(current);
        if (!name) continue;
        if (HOOK_NAME.test(name)) return false;
        if (COMPONENT_NAME.test(name) && hasJsx(current.body)) return true;
      }
      return false;
    };
    return {
      CallExpression(node) {
        const callee = node.callee;
        const name = effectNameOf(callee);
        if (!name || !EFFECT_HOOKS.has(name)) return;
        // In a hook file, an Effect in a private helper component is a
        // component Effect: its nearest enclosing hook or component decides.
        const inComponent = componentFile || nearestIsComponent(node);
        if (!inComponent && hasReason(node)) return;
        const kind = inComponent ? 'component' : 'unreasoned';
        if (isAllowed(`${kind}:${name}`)) return;
        context.report({node: callee, messageId: kind, data: {hook: name}});
      },
    };
  },
};
