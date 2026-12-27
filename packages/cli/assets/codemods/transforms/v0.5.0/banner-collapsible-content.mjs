// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Codemod: migrate Banner's `defaultIsExpanded` onto `collapsible`
 *
 * Banner's collapse axis used to be a single knob, `defaultIsExpanded`, with
 * the disclosure itself inferred from the presence of `children`. There was no
 * way to have content without a toggle, and no controlled mode. The axis now
 * lives on one `boolean | CollapsibleConfig` prop, per the boolean-or-config
 * convention:
 *
 *   <Banner>{children}</Banner>                     → collapsible, starts closed
 *   <Banner collapsible={{defaultIsOpen: true}}>    → collapsible, starts open
 *   <Banner collapsible={{isOpen, onOpenChange}}>   → controlled
 *   <Banner collapsible={false}>                    → always visible, no toggle
 *
 * The default is unchanged, so a Banner that never mentioned the old prop needs
 * no rewrite at all — this transform is a prop rename and nothing more:
 *
 *   defaultIsExpanded            → collapsible={{defaultIsOpen: true}}
 *   defaultIsExpanded={true}     → collapsible={{defaultIsOpen: true}}
 *   defaultIsExpanded={false}    → (removed — it is the default)
 *   defaultIsExpanded={expr}     → collapsible={{defaultIsOpen: expr}}
 *
 * Only JSX tags that resolve to Core's Banner use this migration.
 * ChatToolCalls and local components can also take `defaultIsExpanded`.
 * In a TypeScript namespace, skip a name that also occurs as an identifier
 * outside JSX tags in a declaration of that namespace.
 *
 * Scope: JSX attributes only. `defaultIsExpanded` inside a props object (a
 * Storybook `args`, a spread built up in a variable) is left alone rather than
 * rewritten on a guess about which component the object is for — removing the
 * prop from the type makes those sites a type error, which is loud enough to
 * find them.
 */

import {transformProp} from '../../transform-prop.mjs';

export const meta = {
  title: "Rename Banner's `defaultIsExpanded` to the `collapsible` config",
  description:
    "Banner's collapse axis is now a single `collapsible?: boolean | " +
    'CollapsibleConfig` prop. Rewrites `defaultIsExpanded` to the equivalent ' +
    'config (`{defaultIsOpen: true}`), and drops ' +
    '`defaultIsExpanded={false}`, which is the default. Banners that never ' +
    'set the prop are untouched — the default is unchanged. Pass ' +
    '`collapsible={false}` for content that is always visible.',
  pr: '#5255',
};

const OLD_PROP = 'defaultIsExpanded';
const NEW_PROP = 'collapsible';
const BANNER = {
  matchesImport: (/** @type {string} */ source) =>
    source === '@astryxdesign/core' || source === '@astryxdesign/core/Banner',
  components: new Map([['Banner', new Set([OLD_PROP])]]),
};

/**
 * @param {import('../../../../authoring/codemod/type').AstryxCodemodFile} file
 * @param {import('../../../../authoring/codemod/type').CodemodTransformApi} api
 * @returns {string | null | undefined}
 */
export default function transformer(file, api) {
  // Cheap bail-out: nothing to rename without the old prop.
  if (!file.source.includes(OLD_PROP)) {
    return undefined;
  }

  const j = api.jscodeshift;
  const root = j(file.source);

  let hasChanges = false;

  /** `collapsible={{defaultIsOpen: <expr>}}` */
  const collapsibleWithDefault = (/** @type {any} */ expression) =>
    j.jsxAttribute(
      j.jsxIdentifier(NEW_PROP),
      j.jsxExpressionContainer(
        j.objectExpression([
          j.objectProperty(j.identifier('defaultIsOpen'), expression),
        ]),
      ),
    );

  transformProp(root, j, BANNER, (propPath, {localName}) => {
    const {name, attributes: attrs} = propPath.parent.node;
    // JSX treats a bare lowercase tag as an intrinsic element.
    if (name.type === 'JSXIdentifier' && /^[a-z]/.test(name.name)) return;

    // TypeScript merges namespace exports across blocks that the scope
    // lookup sees separately.
    for (let at = propPath.parent; at; at = at.parent) {
      if (at.node.type !== 'TSModuleDeclaration') continue;
      const namespace = root.find(j.TSModuleDeclaration, {
        id: {name: at.node.id.name},
      });
      if (
        namespace
          .find(j.Identifier, {type: 'Identifier', name: localName})
          .size()
      ) {
        return;
      }
    }

    // Already migrated by hand, or a spread that may carry either prop:
    // in both cases a rewrite would be guesswork.
    const hasNewProp = attrs.some(
      (/** @type {any} */ a) =>
        a.type === 'JSXAttribute' && a.name?.name === NEW_PROP,
    );
    const hasSpread = attrs.some(
      (/** @type {any} */ a) => a.type === 'JSXSpreadAttribute',
    );
    if (hasNewProp || hasSpread) {
      return;
    }

    const oldIndex = propPath.name;
    const value = propPath.node.value;

    if (value == null) {
      // Bare `defaultIsExpanded` — starts open.
      attrs[oldIndex] = collapsibleWithDefault(j.booleanLiteral(true));
    } else if (value.type === 'JSXExpressionContainer') {
      const expression = value.expression;
      const isBooleanLiteral =
        expression.type === 'BooleanLiteral' ||
        (expression.type === 'Literal' &&
          typeof expression.value === 'boolean');
      if (isBooleanLiteral && expression.value === false) {
        // Starting closed is the default now, so the prop simply goes.
        attrs.splice(oldIndex, 1);
      } else if (isBooleanLiteral) {
        attrs[oldIndex] = collapsibleWithDefault(j.booleanLiteral(true));
      } else {
        // A dynamic default stays dynamic.
        attrs[oldIndex] = collapsibleWithDefault(expression);
      }
    } else {
      // `defaultIsExpanded="something"` is not valid for a boolean prop;
      // leave it for a human rather than inventing a meaning.
      return;
    }

    hasChanges = true;
  });

  return hasChanges ? root.toSource({quote: 'single'}) : undefined;
}
