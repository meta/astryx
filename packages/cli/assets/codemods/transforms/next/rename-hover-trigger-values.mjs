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
 * object literal passed straight to an imported `useTooltip`,
 * `useHoverCard`, or `useTouchTrigger`. A conditional whose branches are
 * all strings has each branch rewritten. Any other computed value gets a
 * TODO instead, because the codemod cannot see what it holds; the old value
 * keeps working there. So does a spread on such an element or in such an
 * options object, and an options argument that is not an object literal,
 * unless both props are written after the last spread. Built on the
 * shared `transformProp` helper, so it does not follow variables, helpers,
 * wrappers, or types. Comments are the codemod's only report channel
 * (`api.report` is a stub), and each is added once, so a second run changes
 * nothing.
 */

import {
  importedComponents,
  isModuleBinding,
  resolveImportedComponent,
  transformProp,
} from '../../transform-prop.mjs';

export const meta = {
  title: 'Rename the Tooltip and HoverCard trigger values',
  description:
    'Rewrites `focusTrigger="never"` to `focusTrigger="none"` and ' +
    '`touchTrigger="tap"` to `touchTrigger="always"` on Tooltip and ' +
    'HoverCard, and in an object literal passed to useTooltip, ' +
    'useHoverCard or useTouchTrigger. Leaves a TODO on a computed value; ' +
    'the old values still work there.',
  // A file changes only where it imports one of these components or hooks,
  // which writes its name (assets/codemods/run-codemod.mjs). A spread onto
  // one needs its TODO even where the file never names either prop.
  mentions: [
    'Tooltip',
    'HoverCard',
    'useTooltip',
    'useHoverCard',
    'useTouchTrigger',
  ],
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
  ['useTouchTrigger', new Set(['touchTrigger'])],
]);

const SPREAD_TYPES = new Set(['SpreadElement', 'SpreadProperty']);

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

const UNSEEN_TODO =
  ' TODO(astryx upgrade): focusTrigger="never" and touchTrigger="tap" are ' +
  'deprecated; use "none" and "always". Props pass through here that the ' +
  'codemod cannot see, so check them by hand. ';

/**
 * Whether every one of `props` is written by a property after the last
 * spread in `items`, so no spread can supply it.
 * @param {any[]} items JSX attributes or object properties
 * @param {(item: any) => boolean} isSpread
 * @param {(item: any) => string | undefined} nameOf
 * @param {ReadonlySet<string>} props
 */
function propsFollowLastSpread(items, isSpread, nameOf, props) {
  let lastSpread = -1;
  items.forEach((item, index) => {
    if (isSpread(item)) lastSpread = index;
  });
  if (lastSpread === -1) return true;
  const after = new Set(items.slice(lastSpread + 1).map(nameOf));
  return [...props].every(prop => after.has(prop));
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
 * The string literals a value can evaluate to: itself, or each branch of a
 * conditional. `null` when any branch is something else.
 * @param {any} node
 * @returns {any[] | null}
 */
function literalLeaves(node) {
  const literal = stringLiteral(node);
  if (literal) {
    return [literal];
  }
  const value = unwrap(node);
  if (value?.type !== 'ConditionalExpression') {
    return null;
  }
  const consequent = literalLeaves(value.consequent);
  const alternate = literalLeaves(value.alternate);
  return consequent && alternate ? [...consequent, ...alternate] : null;
}

/**
 * Rewrite each old value a node can hold. Returns `null` when the node is
 * computed beyond string branches, and otherwise whether anything changed.
 * The file prints in single quotes.
 * @param {any} node @param {string} prop
 * @returns {boolean | null}
 */
function renameValue(node, prop) {
  const leaves = literalLeaves(node);
  if (leaves == null) {
    return null;
  }
  let changed = false;
  for (const literal of leaves) {
    const to = RENAMES[prop][literal.value];
    if (to !== undefined) {
      literal.value = to;
      delete literal.extra;
      changed = true;
    }
  }
  return changed;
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
      if (value == null || value.type === 'JSXEmptyExpression') {
        return;
      }
      const changed = renameValue(value, name);
      if (changed == null) {
        hasChanges = addComment(j, prop, todo(name)) || hasChanges;
      } else {
        hasChanges = changed || hasChanges;
      }
    },
  );

  const components = importedComponents(root, j, {
    matchesImport: source => IMPORT_RE.test(source),
    components: COMPONENT_PROPS,
  });
  if (components.direct.size > 0 || components.namespaces.size > 0) {
    root.find(j.JSXOpeningElement).forEach((/** @type {any} */ jsxPath) => {
      if (!resolveImportedComponent(jsxPath.node.name, jsxPath, components)) {
        return;
      }
      const attributes = jsxPath.node.attributes ?? [];
      const spread = attributes.find(
        (/** @type {any} */ a) => a.type === 'JSXSpreadAttribute',
      );
      if (
        spread &&
        !propsFollowLastSpread(
          attributes,
          a => a.type === 'JSXSpreadAttribute',
          a => a.name?.name,
          PROPS,
        )
      ) {
        hasChanges = addComment(j, spread, UNSEEN_TODO) || hasChanges;
      }
    });
  }

  const hooks = importedComponents(root, j, {
    matchesImport: source => IMPORT_RE.test(source),
    components: HOOK_PROPS,
  });
  if (hooks.direct.size > 0 || hooks.namespaces.size > 0) {
    root.find(j.CallExpression).forEach((/** @type {any} */ callPath) => {
      const callee = callPath.node.callee;
      /** @type {string | null} */
      let hookName = null;
      if (
        callee.type === 'Identifier' &&
        hooks.direct.has(callee.name) &&
        isModuleBinding(callPath, callee.name)
      ) {
        hookName = hooks.direct.get(callee.name)?.component ?? null;
      } else if (
        callee.type === 'MemberExpression' &&
        callee.object.type === 'Identifier' &&
        callee.property.type === 'Identifier' &&
        HOOK_PROPS.has(callee.property.name) &&
        hooks.namespaces.has(callee.object.name) &&
        isModuleBinding(callPath, callee.object.name)
      ) {
        hookName = callee.property.name;
      }
      if (hookName == null) {
        return;
      }
      const hookProps = HOOK_PROPS.get(hookName) ?? PROPS;
      const argument = callPath.node.arguments[0];
      const options = unwrap(argument);
      if (options == null) {
        return;
      }
      if (options.type !== 'ObjectExpression') {
        hasChanges = addComment(j, argument, UNSEEN_TODO) || hasChanges;
        return;
      }
      const spread = options.properties.find((/** @type {any} */ p) =>
        SPREAD_TYPES.has(p.type),
      );
      if (
        spread &&
        !propsFollowLastSpread(
          options.properties,
          p => SPREAD_TYPES.has(p.type),
          p =>
            p.computed
              ? undefined
              : p.key?.type === 'Identifier'
                ? p.key.name
                : stringLiteral(p.key)?.value,
          hookProps,
        )
      ) {
        hasChanges = addComment(j, spread, UNSEEN_TODO) || hasChanges;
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
        if (!hookProps.has(key)) {
          continue;
        }
        const changed = renameValue(property.value, key);
        if (changed == null) {
          hasChanges = addComment(j, property, todo(key)) || hasChanges;
        } else {
          hasChanges = changed || hasChanges;
        }
      }
    });
  }

  if (!hasChanges) return undefined;
  return root.toSource({quote: 'single'});
}
