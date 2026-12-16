// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Codemod: rename the hover-layer trigger values
 *
 * Tooltip's and HoverCard's trigger props now share one set of values:
 * `focusTrigger="never"` is `focusTrigger="none"`, and `touchTrigger="tap"`
 * is `touchTrigger="always"`. The old values still work as deprecated
 * aliases, so this codemod only moves code to the new names before the
 * aliases go.
 *
 * It rewrites a string value of either prop on an imported `Tooltip` or
 * `HoverCard` (Astryx Core or Astryx React Native), and the same keys in an
 * object literal passed straight to an imported `useTooltip` or
 * `useHoverCard`. A computed value gets a TODO instead, because the codemod
 * cannot see what it holds; the old value keeps working there. Built on the
 * shared `transformProp` helper, so it does not follow variables, helpers,
 * wrappers, or types. Comments are the codemod's only report channel
 * (`api.report` is a stub), and each is added once, so a second run changes
 * nothing.
 */

import {
  importedComponents,
  isModuleBinding,
  transformProp,
} from '../../transform-prop.mjs';

export const meta = {
  title: 'Rename the Tooltip and HoverCard trigger values',
  description:
    'Rewrites `focusTrigger="never"` to `focusTrigger="none"` and ' +
    '`touchTrigger="tap"` to `touchTrigger="always"` on Tooltip and ' +
    'HoverCard, and in an object literal passed to useTooltip or ' +
    'useHoverCard. Leaves a TODO on a computed value; the old values still ' +
    'work there.',
  // A file can change only through one of these two props, so a file whose
  // text says neither is left as it is (assets/codemods/run-codemod.mjs).
  mentions: ['focusTrigger', 'touchTrigger'],
};

/** @type {Record<string, Record<string, string>>} */
const RENAMES = {
  focusTrigger: {never: 'none'},
  touchTrigger: {tap: 'always'},
};
const PROPS = new Set(Object.keys(RENAMES));
const IMPORT_RE = /^@(astryxdesign|xds)\/(core|react-native)(?:\/|$)/;

const COMPONENT_PROPS = new Map([
  ['Tooltip', PROPS],
  ['HoverCard', PROPS],
]);
const HOOK_PROPS = new Map([
  ['useTooltip', PROPS],
  ['useHoverCard', PROPS],
]);

const TYPE_WRAPPERS = new Set([
  'TSAsExpression',
  'TSSatisfiesExpression',
  'TSTypeAssertion',
  'TSNonNullExpression',
  'TypeCastExpression',
  'ParenthesizedExpression',
]);

/** @param {any} node */
function unwrap(node) {
  let current = node;
  while (current && TYPE_WRAPPERS.has(current.type)) {
    current = current.expression;
  }
  return current;
}

/** @param {any} node */
function stringLiteral(node) {
  const value = unwrap(node);
  return value != null &&
    (value.type === 'StringLiteral' || value.type === 'Literal') &&
    typeof value.value === 'string'
    ? value
    : null;
}

/** @param {string} prop */
function todo(prop) {
  const [from, to] = Object.entries(RENAMES[prop])[0];
  return (
    ` TODO(astryx upgrade): ${prop}="${from}" is deprecated; use ` +
    `${prop}="${to}". This value is computed, so check it by hand. `
  );
}

/**
 * Attach a comment to a node once, so re-running the codemod adds nothing.
 * @param {any} j @param {any} node @param {string} text
 */
function addComment(j, node, text) {
  node.comments ??= [];
  if (node.comments.some((/** @type {any} */ c) => c.value === text)) {
    return false;
  }
  node.comments.push(j.commentBlock(text, true, false));
  return true;
}

/**
 * Rename a literal value node in place. Returns whether it changed.
 * @param {any} literal @param {string} prop
 */
function renameLiteral(literal, prop) {
  const to = RENAMES[prop][literal.value];
  if (to === undefined) {
    return false;
  }
  literal.value = to;
  if (literal.extra) {
    const quote = String(literal.extra.raw ?? "'").charAt(0);
    literal.extra = {
      ...literal.extra,
      rawValue: to,
      raw: `${quote}${to}${quote}`,
    };
  }
  return true;
}

/**
 * @param {import('../../../../authoring/codemod/type').AstryxCodemodFile} file
 * @param {import('../../../../authoring/codemod/type').CodemodTransformApi} api
 * @returns {string | null | undefined}
 */
export default function transformer(file, api) {
  const j = api.jscodeshift;
  const root = j(file.source);
  let hasChanges = false;

  transformProp(
    root,
    j,
    {
      matchesImport: source => IMPORT_RE.test(source),
      components: COMPONENT_PROPS,
    },
    propPath => {
      const prop = propPath.node;
      const name = prop.name.name;
      const value =
        prop.value?.type === 'JSXExpressionContainer'
          ? prop.value.expression
          : prop.value;
      const literal = stringLiteral(value);
      if (literal) {
        hasChanges = renameLiteral(literal, name) || hasChanges;
        return;
      }
      if (value != null && value.type !== 'JSXEmptyExpression') {
        hasChanges = addComment(j, prop, todo(name)) || hasChanges;
      }
    },
  );

  const hooks = importedComponents(root, j, {
    matchesImport: source => IMPORT_RE.test(source),
    components: HOOK_PROPS,
  });
  if (hooks.direct.size > 0 || hooks.namespaces.size > 0) {
    root.find(j.CallExpression).forEach((/** @type {any} */ callPath) => {
      const callee = callPath.node.callee;
      let isHook = false;
      if (callee.type === 'Identifier') {
        isHook =
          hooks.direct.has(callee.name) &&
          isModuleBinding(callPath, callee.name);
      } else if (
        callee.type === 'MemberExpression' &&
        callee.object.type === 'Identifier' &&
        callee.property.type === 'Identifier' &&
        HOOK_PROPS.has(callee.property.name)
      ) {
        isHook =
          hooks.namespaces.has(callee.object.name) &&
          isModuleBinding(callPath, callee.object.name);
      }
      const options = unwrap(callPath.node.arguments[0]);
      if (!isHook || options?.type !== 'ObjectExpression') {
        return;
      }
      for (const property of options.properties) {
        if (
          (property.type !== 'ObjectProperty' &&
            property.type !== 'Property') ||
          property.computed
        ) {
          continue;
        }
        const key =
          property.key.type === 'Identifier'
            ? property.key.name
            : stringLiteral(property.key)?.value;
        if (!PROPS.has(key)) {
          continue;
        }
        const literal = stringLiteral(property.value);
        if (literal) {
          hasChanges = renameLiteral(literal, key) || hasChanges;
        } else {
          hasChanges = addComment(j, property, todo(key)) || hasChanges;
        }
      }
    });
  }

  if (!hasChanges) return undefined;
  return root.toSource({quote: 'single'});
}
