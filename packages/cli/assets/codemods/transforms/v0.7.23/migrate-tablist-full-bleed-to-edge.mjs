// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Codemod: migrate TabList isFullBleed to edge
 *
 * `isFullBleed` on an imported `TabList` becomes `edge="bleed"`, the value it
 * already resolves to. TabList resolves
 * `edge ?? (isFullBleed === true ? 'bleed' : 'padded')`, so `edge` wins only
 * when it has a value. `isFullBleed={false}` is the default and goes away. The
 * deprecated prop is removed beside an `edge` string that no later spread can
 * override; beside a computed `edge`, which may be undefined at runtime, it
 * gets a TODO instead.
 *
 * Built on the shared `transformProp` helper, so it does not follow
 * variables, helpers, wrappers, or types. Where a TabList writes
 * `isFullBleed` but the codemod cannot prove the result, it keeps the old
 * prop and leaves a TODO instead of guessing: on a dynamic value, and
 * wherever the TabList also spreads props. A spread before the old prop may
 * carry an `edge` that wins today and that a new `edge` would override; one
 * after it may override either prop. A spread onto a TabList that never
 * writes `isFullBleed` is not evidence of use, so it stays unchanged
 * (`spec:AST-040` FR1). ScrollableArea's own `isFullBleed` is not deprecated
 * and stays. Comments are the codemod's only report channel (`api.report` is
 * a stub), and each is added once, so a second run changes nothing. The
 * release that removes the prop runs the same rewrite with its own TODO text
 * (`createTabListFullBleedTransformer`).
 */

import {transformProp} from '../../transform-prop.mjs';

export const meta = {
  title: 'Migrate TabList isFullBleed to edge',
  description:
    'Renames `isFullBleed` to `edge="bleed"` on TabList, removes ' +
    '`isFullBleed={false}`, and drops `isFullBleed` beside an `edge` ' +
    'string. Keeps the old prop with a TODO where `edge` is computed or a ' +
    'later spread may override it, on a dynamic value, and where the ' +
    'TabList also spreads props; the deprecated prop still works there.',
  // A file can change only through a JSX `isFullBleed` prop, so a file whose
  // text never says `isFullBleed` is left as it is
  // (assets/codemods/run-codemod.mjs).
  mentions: ['isFullBleed'],
};

const OLD_NAME = 'isFullBleed';
const NEW_NAME = 'edge';
const CORE_IMPORT_RE = /^@(astryxdesign|xds)\/core(?:\/|$)/;

const COMPONENT_PROPS = new Map([['TabList', new Set([OLD_NAME])]]);

/**
 * The TODO text for each site the rewrite cannot prove, and the earlier TODO
 * texts that each of them replaces.
 * @typedef {{dynamic: string, bothSet: string, spread: string, replaces?: string[]}} FullBleedTodos
 */

/** @type {FullBleedTodos} */
export const DEPRECATION_TODOS = {
  dynamic:
    ' TODO(astryx upgrade): isFullBleed is deprecated. Replace it with ' +
    'edge="bleed" where it is true, by hand; this value is computed. ',
  bothSet:
    ' TODO(astryx upgrade): isFullBleed is deprecated. edge is also set ' +
    'here, but it may be undefined, and then isFullBleed still applies. Make ' +
    'edge default to "bleed" where isFullBleed is true, then remove ' +
    'isFullBleed. ',
  spread:
    ' TODO(astryx upgrade): isFullBleed is deprecated, but this TabList also ' +
    'spreads props that may set edge, so it was left unchanged. Replace ' +
    'isFullBleed with edge="bleed" by hand, after checking which edge the ' +
    'spread passes. ',
};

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
function isStringLiteral(node) {
  const value = unwrap(node);
  return (
    value != null &&
    (value.type === 'StringLiteral' || value.type === 'Literal') &&
    typeof value.value === 'string'
  );
}

/**
 * The boolean an attribute's value is known to be: `true` for a bare
 * `isFullBleed` or `isFullBleed={true}`, `false` for `isFullBleed={false}`,
 * and `null` for anything computed.
 * @param {any} attribute
 * @returns {boolean | null}
 */
function knownBoolean(attribute) {
  if (attribute.value == null) {
    return true;
  }
  if (attribute.value.type !== 'JSXExpressionContainer') {
    return null;
  }
  const value = unwrap(attribute.value.expression);
  if (
    value != null &&
    (value.type === 'BooleanLiteral' || value.type === 'Literal') &&
    typeof value.value === 'boolean'
  ) {
    return value.value;
  }
  return null;
}

/**
 * The value of a JSX attribute: the string of `edge="bleed"`, or the
 * expression inside `edge={...}`.
 * @param {any} attribute
 */
function attributeValue(attribute) {
  return attribute.value?.type === 'JSXExpressionContainer'
    ? attribute.value.expression
    : attribute.value;
}

/**
 * Attach a comment to a node once, so re-running the codemod adds nothing.
 * A comment whose text `replaces` lists is removed first.
 * @param {any} j @param {any} node @param {string} text
 * @param {string[]} [replaces]
 */
function addComment(j, node, text, replaces = []) {
  const comments = node.comments ?? [];
  node.comments = comments.filter(
    (/** @type {any} */ c) => !replaces.includes(c.value),
  );
  const removed = node.comments.length !== comments.length;
  if (node.comments.some((/** @type {any} */ c) => c.value === text)) {
    return removed;
  }
  node.comments.push(j.commentBlock(text, true, false));
  return true;
}

/** @param {any} attributes */
function firstSpread(attributes) {
  return attributes.find(
    (/** @type {any} */ attribute) => attribute.type === 'JSXSpreadAttribute',
  );
}

/**
 * The rewrite, with `todos` as the text of each TODO it leaves.
 * @param {FullBleedTodos} todos
 */
export function createTabListFullBleedTransformer(todos) {
  /**
   * @param {import('../../../../authoring/codemod/type').AstryxCodemodFile} file
   * @param {import('../../../../authoring/codemod/type').CodemodTransformApi} api
   * @returns {string | null | undefined}
   */
  function transformer(file, api) {
    return transformWith(todos, file, api);
  }
  return transformer;
}

export default createTabListFullBleedTransformer(DEPRECATION_TODOS);

/**
 * @param {FullBleedTodos} todos
 * @param {import('../../../../authoring/codemod/type').AstryxCodemodFile} file
 * @param {import('../../../../authoring/codemod/type').CodemodTransformApi} api
 * @returns {string | null | undefined}
 */
function transformWith(todos, file, api) {
  const j = api.jscodeshift;
  const root = j(file.source);
  let hasChanges = false;

  transformProp(
    root,
    j,
    {
      matchesImport: source => CORE_IMPORT_RE.test(source),
      components: COMPONENT_PROPS,
    },
    propPath => {
      const opening = propPath.parent?.node;
      const attributes = opening?.attributes ?? [];
      const prop = propPath.node;
      const removeProp = () => {
        opening.attributes = attributes.filter(
          (/** @type {any} */ attribute) => attribute !== prop,
        );
        hasChanges = true;
      };
      const edgeIndex = attributes.findIndex(
        (/** @type {any} */ attribute) =>
          attribute.type === 'JSXAttribute' &&
          attribute.name?.name === NEW_NAME,
      );
      if (edgeIndex !== -1) {
        // `edge` wins only when it has a value. A string that no later
        // spread can override always does, so the old prop is inert and
        // removing it changes nothing. A computed `edge` may be undefined,
        // and then the old prop still decides.
        const isProven =
          isStringLiteral(attributeValue(attributes[edgeIndex])) &&
          !attributes
            .slice(edgeIndex + 1)
            .some(
              (/** @type {any} */ attribute) =>
                attribute.type === 'JSXSpreadAttribute',
            );
        if (isProven) {
          removeProp();
        } else {
          hasChanges =
            addComment(j, prop, todos.bothSet, todos.replaces) || hasChanges;
        }
        return;
      }
      // With a spread on the element the rename cannot be proven: a spread
      // before the old prop may carry an `edge` that wins today and that a
      // new `edge` would override, and one after it may override either
      // prop. The old prop keeps working, so it stays, with a TODO.
      if (firstSpread(attributes)) {
        hasChanges =
          addComment(j, prop, todos.spread, todos.replaces) || hasChanges;
        return;
      }
      const value = knownBoolean(prop);
      if (value === true) {
        prop.name.name = NEW_NAME;
        prop.value = j.stringLiteral('bleed');
        hasChanges = true;
      } else if (value === false) {
        // `false` is the default, `padded`, so the prop goes.
        removeProp();
      } else {
        hasChanges =
          addComment(j, prop, todos.dynamic, todos.replaces) || hasChanges;
      }
    },
  );

  if (!hasChanges) return undefined;
  return root.toSource({quote: 'single'});
}
