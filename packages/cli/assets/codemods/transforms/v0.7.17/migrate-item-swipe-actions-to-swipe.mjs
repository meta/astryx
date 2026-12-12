// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Codemod: migrate Item and ListItem swipe actions to createSwipe
 *
 * `swipeActions={X}` on `Item` and `ListItem` becomes `swipe={NAME}`, with
 * `const NAME = createSwipe(X)` defined once. `X` is an object literal whose
 * `leading` and `trailing` are array literals of object literals, or a
 * conditional whose branches are such objects or nullish. The definition goes
 * to module scope when every value outside a handler is fixed at import: a
 * literal, a JSX element, an import or a module `const`. It goes into
 * `useMemo` in the enclosing component or hook when they read its props or
 * state. A `useState` or `useReducer` setter and a ref are stable, so they stay
 * out of the dependencies. On a `ListItem`, a handler that compares the row's
 * own `itemKey` value with `===` or `!==` takes `itemKey` from `onActivate`
 * instead. Where it cannot move the options, `createSwipe` stays on the row
 * with a TODO. Each entry
 * with no `id` takes one from its static label, then its handler's name, then
 * its side and place with a TODO. A conditional migrates only when the
 * codemod can read every id in both branches. Its two swipes must then key
 * alike exactly where the deprecated props did. Where those keys match, the
 * places with no id share one id. Otherwise the props stay, with a TODO, as
 * with an entry that spreads, or one entry against none on a side. Rows with
 * the same options in one place share one definition. A
 * `swipeBehavior={B}` joins the options; a static `'reveal'`, the default, is
 * dropped. On a row whose `swipe` is proven set (a call to Core's
 * `createSwipe`, an arrow React `useMemo` whose body is one, a `const` bound
 * to either, or a conditional of those) and that no later spread can unset,
 * the deprecated props do nothing, so they are removed. Core uses them when
 * `swipe` is nullish, so on any other `swipe` they stay, with a TODO. A lone
 * `swipeBehavior` is removed, since Core ignores it without `swipeActions`,
 * unless a spread may bring `swipeActions`: then it stays, with a TODO.
 * The
 * `ItemSwipe*` types stay as they are.
 *
 * It does not follow helpers, wrappers, or types. Where it cannot see every
 * entry, it keeps the old props and leaves a TODO instead of guessing. That
 * covers a name, a property, a computed value, an object with a spread, an
 * entry that is not an object literal, and a row that spreads props it cannot
 * prove free of the deprecated props. Comments are the codemod's only report
 * channel. Each is added once, so a second run changes nothing.
 */

import {
  blockOf,
  declaredBesides,
  misreadDeclaredWithin,
  importedComponents,
  isInside,
  lookupScope,
  resolveImportedComponent,
} from '../../transform-prop.mjs';

export const meta = {
  title: 'Migrate Item and ListItem swipe actions to createSwipe',
  description:
    'Replaces `swipeActions={X}` and `swipeBehavior` on Item and ListItem with ' +
    '`swipe={NAME}`, defining `NAME = createSwipe({...X, swipeBehavior})` ' +
    'once at module scope or in useMemo, with ids named after each label or ' +
    'handler. Keeps the old props with a TODO where it cannot see every entry ' +
    'and where the row spreads props that may carry them.',
};

const CORE_IMPORT_RE = /^@(astryxdesign|xds)\/core(?:\/|$)/;
const SWIPE_SOURCE = '@astryxdesign/core/Swipe';
const OLD_PROPS = new Set(['swipeActions', 'swipeBehavior']);
const COMPONENTS = new Map([
  ['Item', OLD_PROPS],
  ['ListItem', OLD_PROPS],
]);
const VALUE_COMMENT =
  ' TODO(astryx upgrade): swipeActions and swipeBehavior are deprecated ' +
  '(DEP-0017). Pass swipe={createSwipe({leading, trailing, ' +
  'swipeBehavior})} instead, with an id on each action; this swipeActions ' +
  'value does not show every entry as an object literal, so it was left ' +
  'unchanged. ';
export const UNSET_SWIPE_COMMENT =
  ' TODO(astryx upgrade): swipeActions and swipeBehavior are deprecated ' +
  '(DEP-0017). This row sets swipe, but the upgrade cannot prove it is ' +
  'always set, and Core uses these props when swipe is undefined, so they ' +
  'were left unchanged. Remove them once swipe is always set. ';
const SPREAD_COMMENT =
  ' TODO(astryx upgrade): swipeActions and swipeBehavior are deprecated ' +
  '(DEP-0017), and this row spreads props that may carry them, so it was ' +
  'left unchanged. Pass swipe={createSwipe({leading, trailing, ' +
  'swipeBehavior})} by hand. ';

const NAME_COMMENT =
  ' TODO(astryx upgrade): give each action here an id of its own instead ' +
  "of its side and place, such as 'trailing-0': a row keys its swipe on the " +
  'ids (AST-057 DEC-10). ';
const BRANCH_NAME_COMMENT =
  ' TODO(astryx upgrade): give each action here an id of its own instead ' +
  "of its side and place, such as 'leading-0'. Give it the same id at the " +
  'same side and place in both branches of the condition. A row keys its ' +
  'swipe on the ids, and an open row closes when they change (AST-057 ' +
  'DEC-10). ';
const BRANCH_KEY_COMMENT =
  ' TODO(astryx upgrade): swipeActions and swipeBehavior are deprecated ' +
  '(DEP-0017). A row keys its actions by their ids, and an open row closes ' +
  'when the key changes. This codemod migrates a condition only when it can ' +
  'read every id in both branches. The two keys must then stay equal, or ' +
  'apart, as they are now. It could not prove that here, so it left this ' +
  'unchanged: migrate it by hand (AST-057 DEC-10). ';
const PLACE_COMMENT =
  ' TODO(astryx upgrade): define this swipe once, at module scope or in ' +
  'useMemo, and read the row from the itemKey that onActivate receives ' +
  '(AST-057 DEC-10). Its actions read values this codemod cannot move. ';
const ITEM_PLACE_COMMENT =
  ' TODO(astryx upgrade): define this swipe once, at module scope or in ' +
  'useMemo (AST-057 DEC-10). Its actions read values this codemod cannot ' +
  'move, and an Item passes no itemKey to onActivate. So define it where ' +
  'those values live: move the row into a component of its own, or use a ' +
  'ListItem with an itemKey. ';
const SWIPE_PROPS = new Set(['swipe', 'swipeActions', 'swipeBehavior']);
const FUNCTION_TYPES = new Set([
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression',
]);
const SKIPPED_KEYS = new Set([
  'loc',
  'start',
  'end',
  'range',
  'extra',
  'tokens',
  'comments',
  'leadingComments',
  'trailingComments',
  'original',
]);

/** The Core export that proves a swipe set, and React's memo hook. */
const SWIPE_FACTORY = new Map([['createSwipe', new Set()]]);
const MEMO_HOOK = new Map([['useMemo', new Set()]]);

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

/** @param {any} attribute */
function attributeValue(attribute) {
  return attribute.value?.type === 'JSXExpressionContainer'
    ? attribute.value.expression
    : attribute.value;
}

/** The static string of a node, or null. @param {any} node */
function staticString(node) {
  const value = unwrap(node);
  if (
    value != null &&
    (value.type === 'StringLiteral' || value.type === 'Literal') &&
    typeof value.value === 'string'
  ) {
    return value.value;
  }
  if (
    value?.type === 'TemplateLiteral' &&
    value.expressions.length === 0 &&
    value.quasis.length === 1
  ) {
    return value.quasis[0].value.cooked;
  }
  return null;
}

/** @param {any} j @param {any} node @param {string} text */
function addComment(j, node, text) {
  node.comments ??= [];
  if (node.comments.some((/** @type {any} */ c) => c.value === text)) {
    return false;
  }
  node.comments.push(j.commentBlock(text, true, false));
  return true;
}

/**
 * Adds `text` once, and drops each comment of `stale` from the node.
 * @param {any} j @param {any} node @param {string} text
 * @param {readonly string[]} stale
 */
function addCommentReplacing(j, node, text, stale) {
  const before = node.comments?.length ?? 0;
  if (before > 0) {
    node.comments = node.comments.filter(
      (/** @type {any} */ c) => !stale.includes(c.value),
    );
  }
  const isDropped = (node.comments?.length ?? 0) !== before;
  return addComment(j, node, text) || isDropped;
}

/**
 * `preferred`, or `preferred` with a numeric suffix, whichever no binding or
 * reference in the file already uses.
 * @param {any} j @param {any} root @param {string} preferred
 */
function freeName(j, root, preferred) {
  const used = new Set();
  root.find(j.Identifier).forEach((/** @type {any} */ p) => {
    used.add(p.node.name);
  });
  if (!used.has(preferred)) {
    return preferred;
  }
  let n = 2;
  while (used.has(`${preferred}${n}`)) {
    n++;
  }
  return `${preferred}${n}`;
}

/**
 * The value import declaration of `@astryxdesign/core/Swipe` a named
 * specifier can join, adding one after the last import when there is none.
 * @param {any} j @param {any} root
 */
function swipeImport(j, root) {
  const existing = root
    .find(j.ImportDeclaration)
    .filter(
      (/** @type {any} */ p) =>
        p.node.source.value === SWIPE_SOURCE &&
        p.node.importKind !== 'type' &&
        !(p.node.specifiers ?? []).some(
          (/** @type {any} */ s) => s.type === 'ImportNamespaceSpecifier',
        ),
    );
  if (existing.size() > 0) {
    return existing.get().node;
  }
  const declaration = j.importDeclaration([], j.stringLiteral(SWIPE_SOURCE));
  const imports = root.find(j.ImportDeclaration);
  if (imports.size() > 0) {
    imports.at(imports.size() - 1).insertAfter(declaration);
  } else {
    root.get().node.program.body.unshift(declaration);
  }
  return declaration;
}

/**
 * The local name `createSwipe` is imported under, adding the import
 * when the file has none.
 * @param {any} j @param {any} root
 */
function ensureCreateImport(j, root) {
  let local = null;
  root
    .find(j.ImportDeclaration)
    .filter(
      (/** @type {any} */ p) =>
        CORE_IMPORT_RE.test(p.node.source.value) &&
        p.node.importKind !== 'type',
    )
    .forEach((/** @type {any} */ p) => {
      for (const specifier of p.node.specifiers ?? []) {
        if (
          specifier.type === 'ImportSpecifier' &&
          specifier.importKind !== 'type' &&
          specifier.imported.name === 'createSwipe'
        ) {
          local = specifier.local?.name ?? 'createSwipe';
        }
      }
    });
  if (local != null) {
    return local;
  }
  const name = freeName(j, root, 'createSwipe');
  swipeImport(j, root).specifiers.push(
    name === 'createSwipe'
      ? j.importSpecifier(j.identifier('createSwipe'))
      : j.importSpecifier(j.identifier('createSwipe'), j.identifier(name)),
  );
  return name;
}

/**
 * The options `swipeActions={value}` and `swipeBehavior` give: the value
 * itself, or an object with the behavior merged in.
 * @param {any} j @param {any} value @param {any} behavior
 */
function optionsOf(j, value, behavior) {
  if (behavior == null) {
    return value;
  }
  const property = j.objectProperty(j.identifier('swipeBehavior'), behavior);
  const object = unwrap(value);
  object.properties = object.properties.filter(
    (/** @type {any} */ p) =>
      !(
        (p.type === 'ObjectProperty' || p.type === 'Property') &&
        !p.computed &&
        (p.key?.name ?? p.key?.value) === 'swipeBehavior'
      ),
  );
  object.properties.push(property);
  return object;
}

/** A property's own name, or null for a computed key or a spread. */
function keyOf(/** @type {any} */ property) {
  if (
    (property.type !== 'ObjectProperty' && property.type !== 'Property') ||
    property.computed
  ) {
    return null;
  }
  return property.key?.name ?? property.key?.value ?? null;
}

/**
 * The entries of an inline swipeActions object, by side. Null when it hides
 * one: a spread, a side that is no array literal, or an entry that is no
 * object literal.
 * @param {any} object
 */
function visibleEntries(object) {
  /** @type {Array<[string, any[]]>} */
  const sides = [];
  for (const property of object.properties) {
    const key = keyOf(property);
    if (key == null) {
      return null;
    }
    if (key !== 'leading' && key !== 'trailing') {
      continue;
    }
    const array = unwrap(property.value);
    if (
      array?.type !== 'ArrayExpression' ||
      array.elements.some(
        (/** @type {any} */ e) => unwrap(e)?.type !== 'ObjectExpression',
      )
    ) {
      return null;
    }
    sides.push([key, array.elements.map(unwrap)]);
  }
  return sides;
}

/** Whether a node is `undefined` or `null`. @param {any} node */
function isNullish(node) {
  const value = unwrap(node);
  return (
    (value?.type === 'Identifier' && value.name === 'undefined') ||
    value?.type === 'NullLiteral' ||
    (value?.type === 'Literal' && value.value === null)
  );
}

/**
 * The object literals a swipeActions value gives, each with its entries by
 * side: the value itself, or each branch of a conditional that is not
 * nullish. Null when any of them hides an entry.
 * @param {any} value
 * @returns {Array<{object: any, sides: Array<[string, any[]]>, replace: ((expression: any) => void) | null}> | null}
 */
function swipeObjects(value) {
  const node = unwrap(value);
  if (node?.type === 'ObjectExpression') {
    const sides = visibleEntries(node);
    return sides == null ? null : [{object: node, sides, replace: null}];
  }
  if (node?.type !== 'ConditionalExpression') {
    return null;
  }
  const objects = [];
  for (const branch of ['consequent', 'alternate']) {
    const branchNode = unwrap(node[branch]);
    if (isNullish(branchNode)) {
      continue;
    }
    const sides =
      branchNode?.type === 'ObjectExpression'
        ? visibleEntries(branchNode)
        : null;
    if (sides == null) {
      return null;
    }
    objects.push({
      object: branchNode,
      sides,
      replace: (/** @type {any} */ expression) => {
        node[branch] = expression;
      },
    });
  }
  return objects.length === 0 ? null : objects;
}

/** A kebab-case id from text, or null when none fits. @param {string} text */
function slug(text) {
  const id = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return /^[a-z]/.test(id) ? id : null;
}

/**
 * An id from a handler: its name, or the name of the one function it calls,
 * without a `handle` or `on` prefix. Null when it names nothing.
 * @param {any} node
 */
function handlerId(node) {
  let callee = unwrap(node);
  if (
    callee?.type === 'ArrowFunctionExpression' ||
    callee?.type === 'FunctionExpression'
  ) {
    let body = callee.body;
    if (body?.type === 'BlockStatement') {
      if (
        body.body.length !== 1 ||
        body.body[0].type !== 'ExpressionStatement'
      ) {
        return null;
      }
      body = body.body[0].expression;
    }
    body = unwrap(body);
    if (body?.type !== 'CallExpression') {
      return null;
    }
    callee = unwrap(body.callee);
  }
  const name =
    callee?.type === 'Identifier'
      ? callee.name
      : (callee?.type === 'MemberExpression' ||
            callee?.type === 'OptionalMemberExpression') &&
          !callee.computed &&
          callee.property?.type === 'Identifier'
        ? callee.property.name
        : null;
  if (name == null) {
    return null;
  }
  const verb = name.replace(/^(?:handle|on)(?=[A-Z])/, '');
  return slug(verb.replace(/([a-z0-9])([A-Z])/g, '$1 $2'));
}

/** An entry's `id` property, or undefined. @param {any} entry */
function idPropertyOf(entry) {
  return entry.properties.find((/** @type {any} */ p) => keyOf(p) === 'id');
}

/**
 * The id an entry's label gives, else the one its handler gives, or null.
 * @param {any} entry @param {'label' | 'onActivate'} from
 */
function derivedId(entry, from) {
  const value = entry.properties.find(
    (/** @type {any} */ p) => keyOf(p) === from,
  )?.value;
  if (from === 'onActivate') {
    return handlerId(value);
  }
  const label = staticString(value);
  return label == null ? null : slug(label);
}

/**
 * A side's entries, as the deprecated props give them to the swipe layer:
 * its array, or none. A later property of the same name wins, as in JS.
 * @param {Array<[string, any[]]>} sides @param {string} name
 * @returns {any[]}
 */
function sideEntries(sides, name) {
  let entries = /** @type {any[]} */ ([]);
  for (const [key, list] of sides) {
    if (key === name) {
      entries = list;
    }
  }
  return entries;
}

/**
 * The id an entry gives when the codemod can read it: the entry's `id` text,
 * or '' with no `id`. Undefined when it cannot be sure: an entry with a
 * spread, a computed key, a method or accessor, or two `id`s. So is one whose
 * `id` is not a non-empty string literal.
 * @param {any} entry
 * @returns {string | undefined}
 */
function readableId(entry) {
  let id = '';
  let ids = 0;
  for (const property of entry.properties) {
    const key = keyOf(property);
    if (key == null || property.kind === 'get' || property.kind === 'set') {
      return undefined;
    }
    if (key === 'id') {
      ids++;
      id = staticString(property.value) ?? '';
      if (ids > 1 || id === '') {
        return undefined;
      }
    }
  }
  return id;
}

/**
 * The key a row compares when its swipe changes, as `idsKeyOf` in
 * `SwipeActionsLayer.tsx` builds it. Item renders that layer for the
 * deprecated props too, with their `leading` and `trailing`, or `[]`. Each
 * entry gives its id, or '' with none, and each side joins them. `assigned`
 * gives the ids a plan writes. Undefined when an entry's id is unreadable
 * (`readableId`).
 * @param {Array<[string, any[]]>} sides @param {Map<any, string>} [assigned]
 * @returns {string | undefined}
 */
function branchKey(sides, assigned = new Map()) {
  const parts = [];
  for (const side of ['leading', 'trailing']) {
    const ids = [];
    for (const entry of sideEntries(sides, side)) {
      const id = assigned.get(entry) ?? readableId(entry);
      if (id === undefined) {
        return undefined;
      }
      ids.push(id);
    }
    parts.push(ids.join('\u0000'));
  }
  return parts.join('\u0001');
}

/**
 * The ids the entries of both branches set.
 * @param {Array<{sides: Array<[string, any[]]>}>} objects
 */
function literalIds(objects) {
  const ids = new Set();
  for (const {sides} of objects) {
    for (const [, entries] of sides) {
      for (const entry of entries) {
        const id = readableId(entry);
        if (id) {
          ids.add(id);
        }
      }
    }
  }
  return ids;
}

/**
 * The ids a conditional's two branches share at each place with no id in
 * both, where a side has as many entries in both. It is their label's when
 * the labels give the same one, else their handler's, else their side and
 * place.
 * @param {Array<{sides: Array<[string, any[]]>}>} objects
 * @param {Set<string>} reserved
 * @returns {Map<any, {id: string, positional: boolean}>}
 */
function sharedIds(objects, reserved) {
  /** @type {Map<any, {id: string, positional: boolean}>} */
  const shared = new Map();
  const [first, second] = objects;
  const taken = new Set(reserved);
  for (const side of ['leading', 'trailing']) {
    const entries = sideEntries(first.sides, side);
    const others = sideEntries(second.sides, side);
    if (entries.length !== others.length) {
      continue;
    }
    entries.forEach((entry, index) => {
      const other = others[index];
      if (idPropertyOf(entry) != null || idPropertyOf(other) != null) {
        return;
      }
      const same = (/** @type {'label' | 'onActivate'} */ from) => {
        const id = derivedId(entry, from);
        return id != null && id === derivedId(other, from) ? id : null;
      };
      const common = same('label') ?? same('onActivate');
      const id = common ?? `${side}-${index}`;
      let unique = id;
      for (let n = 2; taken.has(unique); n++) {
        unique = `${id}-${n}`;
      }
      taken.add(unique);
      const assigned = {id: unique, positional: common == null};
      shared.set(entry, assigned);
      shared.set(other, assigned);
    });
  }
  return shared;
}

/**
 * @typedef {{
 *   ids: Array<string | null>,
 *   positional: boolean,
 *   branchPositional: boolean,
 *   assigned: Array<[any, string]>,
 * }} IdPlan
 */

/**
 * The id each entry with no `id` takes: from its static label, then from its
 * handler, then from its side and place. `createSwipe` needs an `id` on every
 * action, and the ids stay unique in the swipe. An entry in `shared` takes
 * the id its conditional's branches share (`sharedIds`); `branchPositional`
 * says one of those is its side and place. No id it plans is in
 * `reserved`. It writes nothing (`applyIds`).
 * @param {Array<[string, any[]]>} sides
 * @param {Map<any, {id: string, positional: boolean}>} [shared]
 * @param {Set<string>} [reserved]
 * @returns {IdPlan}
 */
function planIds(sides, shared = new Map(), reserved = new Set()) {
  const taken = new Set(reserved);
  for (const [, entries] of sides) {
    for (const entry of entries) {
      const id = idPropertyOf(entry);
      if (id != null && staticString(id.value) != null) {
        taken.add(staticString(id.value));
      }
      const preset = shared.get(entry);
      if (preset != null) {
        taken.add(preset.id);
      }
    }
  }
  /** @type {Array<string | null>} */
  const ids = [];
  /** @type {Array<[any, string]>} */
  const assigned = [];
  let positional = false;
  let branchPositional = false;
  for (const [side, entries] of sides) {
    entries.forEach((entry, index) => {
      const existing = idPropertyOf(entry);
      if (existing != null) {
        ids.push(staticString(existing.value));
        return;
      }
      const preset = shared.get(entry);
      if (preset != null) {
        positional ||= preset.positional;
        branchPositional ||= preset.positional;
        ids.push(preset.id);
        assigned.push([entry, preset.id]);
        return;
      }
      let id = derivedId(entry, 'label') ?? derivedId(entry, 'onActivate');
      if (id == null) {
        positional = true;
        id = `${side}-${index}`;
      }
      let unique = id;
      for (let n = 2; taken.has(unique); n++) {
        unique = `${id}-${n}`;
      }
      taken.add(unique);
      ids.push(unique);
      assigned.push([entry, unique]);
    });
  }
  return {ids, positional, branchPositional, assigned};
}

/**
 * Writes a plan's ids into its entries (`planIds`), and returns the plan.
 * @param {any} j @param {IdPlan} plan
 */
function applyIds(j, plan) {
  for (const [entry, id] of plan.assigned) {
    entry.properties.unshift(
      j.objectProperty(j.identifier('id'), j.stringLiteral(id)),
    );
  }
  return plan;
}

/**
 * Gives each entry with no `id` one (`planIds`), and returns the plan.
 * @param {any} j @param {Array<[string, any[]]>} sides
 */
function entryIds(j, sides) {
  return applyIds(j, planIds(sides));
}

/**
 * The ids each branch of a conditional takes, planned before any is written.
 * A condition migrates only when the codemod can read every id in both
 * branches. The planned ids must then keep the two keys alike exactly where
 * the deprecated props did (`branchKey`). That check is the only gate. Where
 * the keys match, the places with no id share ids. Else each branch takes its
 * own, and none matches an id either branch sets. Null when the check fails.
 * @param {Array<{sides: Array<[string, any[]]>}>} objects
 * @returns {IdPlan[] | null}
 */
function branchPlans(objects) {
  const before = objects.map(({sides}) => branchKey(sides));
  if (before.some(key => key === undefined)) {
    return null;
  }
  const alike = before[0] === before[1];
  const reserved = literalIds(objects);
  const shared = alike ? sharedIds(objects, reserved) : new Map();
  const plans = objects.map(({sides}) => planIds(sides, shared, reserved));
  const after = objects.map(({sides}, index) =>
    branchKey(sides, new Map(plans[index].assigned)),
  );
  return (after[0] === after[1]) === alike ? plans : null;
}

/**
 * The name for a swipe: its ids in camelCase, or `rowSwipe` when they are
 * many, positional, or not static.
 * @param {Array<string | null>} ids @param {boolean} positional
 */
function swipeName(ids, positional) {
  if (positional || ids.length === 0 || ids.length > 3) {
    return 'rowSwipe';
  }
  const words = [];
  for (const id of ids) {
    if (id == null || !/^[a-z][a-z0-9-]*$/.test(id)) {
      return 'rowSwipe';
    }
    words.push(...id.split('-').filter(Boolean));
  }
  return (
    words
      .map((word, index) =>
        index === 0 ? word : word[0].toUpperCase() + word.slice(1),
      )
      .join('') + 'Swipe'
  );
}

/**
 * Whether an identifier reads a variable. A property key, a member name, and
 * a binding do not.
 * @param {any} path
 */
function isReference(path) {
  const node = path.node;
  const parentPath = path.parent;
  const parent = parentPath?.node;
  if (parent == null) {
    return true;
  }
  switch (parent.type) {
    case 'MemberExpression':
    case 'OptionalMemberExpression':
      return parent.object === node || parent.computed === true;
    case 'ObjectProperty':
    case 'Property':
      if (parentPath.parent?.node?.type === 'ObjectPattern') {
        return false;
      }
      return parent.computed === true || parent.value === node;
    case 'ObjectMethod':
    case 'ClassMethod':
    case 'ClassPrivateMethod':
    case 'ClassProperty':
    case 'ClassPrivateProperty':
      return (
        (parent.computed === true && parent.key === node) ||
        parent.value === node
      );
    case 'VariableDeclarator':
      return parent.init === node;
    case 'FunctionDeclaration':
    case 'FunctionExpression':
    case 'ArrowFunctionExpression':
      return parent.body === node;
    case 'ClassDeclaration':
    case 'ClassExpression':
      return parent.superClass === node;
    case 'AssignmentPattern':
      return parent.right === node;
    case 'ArrayPattern':
    case 'ObjectPattern':
    case 'RestElement':
    case 'LabeledStatement':
    case 'BreakStatement':
    case 'ContinueStatement':
    case 'ImportSpecifier':
    case 'ImportDefaultSpecifier':
    case 'ImportNamespaceSpecifier':
    case 'ExportSpecifier':
    case 'CatchClause':
      return false;
    default:
      return true;
  }
}

/** Whether a path sits in a type, up to `stop`. @param {any} path @param {any} stop */
function inType(path, stop) {
  for (let p = path.parent; p != null && p.node !== stop; p = p.parent) {
    const type = p.node.type;
    if (
      (type.startsWith('TS') && !TYPE_WRAPPERS.has(type)) ||
      type === 'TypeAnnotation'
    ) {
      return true;
    }
  }
  return false;
}

/** Whether a function between a path and `stop` gives it its own `this`. */
function hasOwnThis(/** @type {any} */ path, /** @type {any} */ stop) {
  for (let p = path.parent; p != null && p.node !== stop; p = p.parent) {
    const type = p.node.type;
    if (
      type === 'FunctionExpression' ||
      type === 'FunctionDeclaration' ||
      type === 'ObjectMethod' ||
      type === 'ClassMethod' ||
      type === 'ClassPrivateMethod'
    ) {
      return true;
    }
  }
  return false;
}

/** The statement of `body` that holds a path, or null. @param {any[]} body @param {any} path */
function statementIn(body, path) {
  for (let p = path; p != null; p = p.parentPath) {
    if (body.includes(p.node)) {
      return p.node;
    }
  }
  return null;
}

/**
 * The statement of `body` that holds a row. A body this codemod wrapped in a
 * block holds the row in a new `return`, which the row's path predates, so
 * the row is then found by its node.
 * @param {any} j @param {any[]} body @param {any} path
 */
function statementHolding(j, body, path) {
  return (
    statementIn(body, path) ??
    body.find(
      (/** @type {any} */ statement) =>
        j(statement)
          .find(j.Node)
          .filter((/** @type {any} */ p) => p.node === path.node)
          .size() > 0,
    ) ??
    null
  );
}

/** Nodes that run code where they are evaluated. */
const RUNS_CODE = new Set([
  'CallExpression',
  'OptionalCallExpression',
  'NewExpression',
  'TaggedTemplateExpression',
  'AwaitExpression',
  'YieldExpression',
  'AssignmentExpression',
  'UpdateExpression',
  'ImportExpression',
  'MemberExpression',
  'OptionalMemberExpression',
]);

/** Globals whose value never changes. */
const FIXED_GLOBALS = new Set(['undefined', 'NaN', 'Infinity']);

/**
 * Whether `path` lies inside an entry's `onActivate` function in `object`.
 * It is the only code in a swipe's options that runs when an action fires.
 * Any other function there, such as a `map` callback that builds a label,
 * runs at render.
 * @param {any} path @param {any} object
 */
function inActivate(path, object) {
  for (let q = path.parent; q != null && q.node !== object; q = q.parent) {
    const node = q.node;
    if (node.type === 'ObjectMethod') {
      if (keyOf(node) === 'onActivate') {
        return true;
      }
      continue;
    }
    const property = q.parent?.node;
    if (
      FUNCTION_TYPES.has(node.type) &&
      (property?.type === 'ObjectProperty' || property?.type === 'Property') &&
      property.value === node &&
      keyOf(property) === 'onActivate'
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Whether a swipe's options hold only values that stay the same where its
 * definition goes. At module scope (`owner` null), each value outside a
 * handler is a literal, a JSX element, or a name bound by an import, a module
 * `const`, or a function or class declaration. In `useMemo` in `owner`, the
 * owner's locals count too, since each becomes a dependency, and so does a
 * call or a property read on one, such as `t('archive')` with a `t` from
 * `useTranslation()`. A ref or a setter stays out of the dependencies, so a
 * read or call on one does not count. Any other call, construction, property
 * read or global
 * such as `window` runs or reads at render, so a definition would freeze it:
 * at module scope once, at import; in `useMemo` until a dependency changes.
 * Only an entry's `onActivate` is a handler: its body runs when the action
 * fires, so it may read anything.
 * @param {any} j @param {any} objectPath @param {Set<any>} created @param {any} owner
 */
function fixedWhereDefined(j, objectPath, created, owner = null) {
  const object = objectPath.node;
  const inHandler = (/** @type {any} */ p) => inActivate(p, object);
  let fixed = true;
  /** Whether a member read reads a namespace import, which never changes. */
  const readsNamespace = (/** @type {any} */ p) => {
    let node = p.node;
    while (
      (node.type === 'MemberExpression' ||
        node.type === 'OptionalMemberExpression') &&
      !node.computed
    ) {
      node = unwrap(node.object);
    }
    if (node?.type !== 'Identifier') {
      return false;
    }
    const bindings = lookupScope(p, node.name)?.getBindings()[node.name] ?? [];
    return (
      bindings.length > 0 &&
      bindings.every(
        (/** @type {any} */ b) =>
          b.parent?.node?.type === 'ImportNamespaceSpecifier',
      )
    );
  };
  /** Whether a name is one of the owner's locals: a dependency of its memo. */
  const ownerLocal = (/** @type {any} */ p, /** @type {string} */ name) =>
    owner != null && lookupScope(p, name)?.path.node === owner;
  /**
   * Whether an owner's local can change between renders, so its memo
   * depends on it. A ref or a setter is stable and stays out of the
   * dependencies: a ref's `current` read at render would freeze.
   */
  const changingLocal = (/** @type {any} */ p, /** @type {string} */ name) =>
    ownerLocal(p, name) && !isStable(lookupScope(p, name), name);
  /** Whether a name is bound inside the options, as a callback's parameter. */
  const ownBinding = (/** @type {any} */ p, /** @type {string} */ name) => {
    const scope = lookupScope(p, name);
    return scope != null && isInside(scope.path.node, object);
  };
  /** The identifier a chain of member reads and calls starts from, or null. */
  const chainStart = (/** @type {any} */ node) => {
    let current = unwrap(node);
    while (
      current?.type === 'MemberExpression' ||
      current?.type === 'OptionalMemberExpression' ||
      current?.type === 'CallExpression' ||
      current?.type === 'OptionalCallExpression'
    ) {
      current = unwrap(
        current.type === 'CallExpression' ||
          current.type === 'OptionalCallExpression'
          ? current.callee
          : current.object,
      );
    }
    return current?.type === 'Identifier' ? current : null;
  };
  j(objectPath)
    .find(j.Node)
    .forEach((/** @type {any} */ p) => {
      if (!fixed || created.has(p.node) || inHandler(p) || inType(p, object)) {
        return;
      }
      if (RUNS_CODE.has(p.node.type)) {
        const isRead =
          p.node.type === 'MemberExpression' ||
          p.node.type === 'OptionalMemberExpression';
        const isCall =
          p.node.type === 'CallExpression' ||
          p.node.type === 'OptionalCallExpression';
        const start = isRead || isCall ? chainStart(p.node) : null;
        fixed =
          (isRead && readsNamespace(p)) ||
          (start != null &&
            (ownBinding(p, start.name) || changingLocal(p, start.name)));
        return;
      }
      if (p.node.type !== 'Identifier' || !isReference(p)) {
        return;
      }
      if (ownerLocal(p, p.node.name) || ownBinding(p, p.node.name)) {
        return;
      }
      const scope = lookupScope(p, p.node.name);
      if (scope == null) {
        fixed = FIXED_GLOBALS.has(p.node.name);
        return;
      }
      fixed = (scope.getBindings()[p.node.name] ?? []).every(
        (/** @type {any} */ binding) => {
          const declarator = binding.parent?.node;
          const statement = binding.parent?.parent?.node;
          return (
            declarator?.type === 'ImportSpecifier' ||
            declarator?.type === 'ImportDefaultSpecifier' ||
            declarator?.type === 'ImportNamespaceSpecifier' ||
            declarator?.type === 'FunctionDeclaration' ||
            declarator?.type === 'ClassDeclaration' ||
            (declarator?.type === 'VariableDeclarator' &&
              declarator.id === binding.node &&
              statement?.type === 'VariableDeclaration' &&
              statement.kind === 'const')
          );
        },
      );
    });
  return fixed;
}

/**
 * Whether a statement returns from its function.
 * @param {any} node
 * @returns {boolean}
 */
function returns(node) {
  if (node == null || typeof node !== 'object') {
    return false;
  }
  if (Array.isArray(node)) {
    return node.some(returns);
  }
  if (node.type === 'ReturnStatement') {
    return true;
  }
  if (
    FUNCTION_TYPES.has(node.type) ||
    node.type === 'ObjectMethod' ||
    node.type === 'ClassMethod' ||
    node.type === 'ClassDeclaration' ||
    node.type === 'ClassExpression'
  ) {
    return false;
  }
  return Object.keys(node).some(
    key =>
      !SKIPPED_KEYS.has(key) &&
      node[key] != null &&
      typeof node[key] === 'object' &&
      returns(node[key]),
  );
}

/**
 * Whether a call wraps `fn` as a component: `memo(fn)` or `forwardRef(fn)`,
 * named or on a namespace, with `fn` as its first argument. A callback of any
 * other call, such as `rows.map(…)` or `useCallback(…)`, is not a component.
 * @param {any} call @param {any} fn
 */
function wrapsComponent(call, fn) {
  const callee = unwrap(call.callee);
  const name =
    callee?.type === 'Identifier'
      ? callee.name
      : callee?.type === 'MemberExpression' && !callee.computed
        ? callee.property?.name
        : null;
  return (
    (name === 'memo' || name === 'forwardRef') &&
    unwrap(call.arguments?.[0]) === fn
  );
}

/** A function's name, or the name of the variable it is assigned to. */
function functionName(/** @type {any} */ path) {
  if (path.node.id?.name) {
    return path.node.id.name;
  }
  let node = path.node;
  let parent = path.parent;
  while (
    parent?.node.type === 'CallExpression' &&
    wrapsComponent(parent.node, node)
  ) {
    node = parent.node;
    parent = parent.parent;
  }
  return parent?.node.type === 'VariableDeclarator' &&
    parent.node.id?.type === 'Identifier'
    ? parent.node.id.name
    : null;
}

/** Whether a call is one of the named React hooks. @param {any} node @param {string[]} names */
function isHookCall(node, names) {
  const call = unwrap(node);
  if (call?.type !== 'CallExpression') {
    return false;
  }
  const callee = unwrap(call.callee);
  const name =
    callee?.type === 'Identifier'
      ? callee.name
      : callee?.type === 'MemberExpression' && !callee.computed
        ? callee.property?.name
        : null;
  return names.includes(name);
}

/**
 * Whether a binding never changes between renders: a `useState` or
 * `useReducer` setter, or a `useRef` result.
 * @param {any} scope @param {string} name
 */
function isStable(scope, name) {
  const bindings = scope.getBindings()[name] ?? [];
  return (
    bindings.length > 0 &&
    bindings.every((/** @type {any} */ binding) => {
      const parent = binding.parent?.node;
      if (parent?.type === 'ArrayPattern') {
        const declarator = binding.parent.parent?.node;
        return (
          parent.elements[1] === binding.node &&
          declarator?.type === 'VariableDeclarator' &&
          isHookCall(declarator.init, ['useState', 'useReducer'])
        );
      }
      return (
        parent?.type === 'VariableDeclarator' &&
        parent.id === binding.node &&
        isHookCall(parent.init, ['useRef'])
      );
    })
  );
}

/**
 * Where a swipe's options can be built once: at module scope when they read
 * only module bindings declared before the row's statement, or in `useMemo` in
 * the component or hook whose bindings they read. Either way, they hold only
 * values that stay the same there (`fixedWhereDefined`). Null when neither
 * works: a `this`, a binding of an inner function such as a map callback, or
 * a value read at render. Null too for a binding written after its
 * declaration, or declared after the row's statement or after an early
 * return. Null too for a binding the options read at render that code writes
 * through or hands on.
 * @param {any} j @param {any} root @param {any} rowPath @param {any} objectPath @param {Set<any>} created @param {Set<any>} swipeOptions
 * @returns {{kind: 'module', after: any} | {kind: 'memo', owner: any, deps: string[], after: any} | null}
 */
function placementOf(j, root, rowPath, objectPath, created, swipeOptions) {
  const object = objectPath.node;
  let movable = true;
  j(objectPath)
    .find(j.ThisExpression)
    .forEach((/** @type {any} */ p) => {
      movable = movable && hasOwnThis(p, object);
    });
  /** @type {Array<{name: string, scope: any, inHandler: boolean}>} */
  const outer = [];
  const read = (/** @type {any} */ p) => {
    if (created.has(p.node) || !isReference(p) || inType(p, object)) {
      return;
    }
    if (p.node.name === 'arguments') {
      movable = false;
      return;
    }
    const scope = lookupScope(p, p.node.name);
    if (scope != null && !isInside(scope.path.node, object)) {
      outer.push({
        name: p.node.name,
        scope,
        inHandler: inActivate(p, object),
      });
    }
  };
  j(objectPath).find(j.Identifier).forEach(read);
  j(objectPath)
    .find(j.JSXIdentifier)
    .forEach((/** @type {any} */ p) => {
      const parent = p.parent?.node;
      if (
        ((parent?.type === 'JSXOpeningElement' ||
          parent?.type === 'JSXClosingElement') &&
          parent.name === p.node &&
          /^[A-Z_$]/.test(p.node.name)) ||
        (parent?.type === 'JSXMemberExpression' && parent.object === p.node)
      ) {
        read(p);
      }
    });
  if (!movable) {
    return null;
  }
  // A binding written after its declaration can hold another value at each
  // row, or by the time the row renders, where a definition keeps one. So can
  // one the options read at render that code writes through or hands on. A
  // handler reads its bindings when its action fires.
  const changes = new Map();
  for (const r of outer) {
    const through = !r.inHandler;
    const key = `${r.name}\u0000${through}`;
    if (!changes.has(key)) {
      changes.set(
        key,
        reassigned(j, r.scope, r.name, through, swipeOptions, created),
      );
    }
    if (changes.get(key)) {
      return null;
    }
  }
  const local = outer.filter(r => r.scope.path.node.type !== 'Program');
  if (local.length === 0) {
    const body = root.get().node.program.body;
    const row = statementIn(body, rowPath);
    // A handler reads a module binding only when its action fires, so only
    // reads outside one decide how early the definition can run.
    let lastDependency = -1;
    for (const {name, scope, inHandler} of outer) {
      for (const binding of scope.getBindings()[name] ?? []) {
        const declared = statementIn(body, binding);
        const hoisted =
          declared?.type === 'ImportDeclaration' ||
          declared?.type === 'FunctionDeclaration' ||
          declared?.declaration?.type === 'FunctionDeclaration';
        if (
          declared == null ||
          (!hoisted && body.indexOf(declared) >= body.indexOf(row))
        ) {
          return null;
        }
        if (!hoisted && !inHandler) {
          lastDependency = Math.max(lastDependency, body.indexOf(declared));
        }
      }
    }
    if (row == null || !fixedWhereDefined(j, objectPath, created)) {
      return null;
    }
    const after = afterFor(row, body, lastDependency);
    if (
      after !== undefined &&
      reachedAbove(j, body, indexFor(body, after, body.indexOf(row), true), row)
    ) {
      return null;
    }
    return {kind: 'module', after};
  }
  const owner = local[0].scope.path;
  const fn = owner.node;
  const name = FUNCTION_TYPES.has(fn.type) ? functionName(owner) : null;
  if (
    name == null ||
    !/^(?:[A-Z]|use[A-Z0-9])/.test(name) ||
    local.some(r => r.scope.path.node !== fn)
  ) {
    return null;
  }
  const isParam = (/** @type {string} */ name) =>
    (owner.scope.getBindings()[name] ?? []).every((/** @type {any} */ b) =>
      fn.params.some((/** @type {any} */ param) => isInside(b.node, param)),
    );
  const statements = fn.body.type === 'BlockStatement' ? fn.body.body : null;
  const row =
    statements == null ? null : statementHolding(j, statements, rowPath);
  let lastDependency = -1;
  if (statements != null) {
    const index = statements.indexOf(row);
    if (row == null || statements.slice(0, index).some(returns)) {
      return null;
    }
    for (const r of local) {
      if (isParam(r.name)) {
        continue;
      }
      for (const binding of owner.scope.getBindings()[r.name] ?? []) {
        const declared = statementIn(statements, binding);
        if (declared == null || statements.indexOf(declared) >= index) {
          return null;
        }
        lastDependency = Math.max(lastDependency, statements.indexOf(declared));
      }
    }
  } else if (!local.every(r => isParam(r.name))) {
    return null;
  }
  /** @type {string[]} */
  const deps = [];
  for (const r of local) {
    if (!deps.includes(r.name) && !isStable(owner.scope, r.name)) {
      deps.push(r.name);
    }
  }
  if (!fixedWhereDefined(j, objectPath, created, fn)) {
    return null;
  }
  // `useMemo` reads its dependencies when it runs, handler reads included.
  const after =
    statements == null ? undefined : afterFor(row, statements, lastDependency);
  if (
    after !== undefined &&
    reachedAbove(
      j,
      statements,
      indexFor(statements, after, statements.indexOf(row), false),
      row,
    )
  ) {
    return null;
  }
  return {kind: 'memo', owner: fn, deps, after};
}

/**
 * Whether code in `body` above `index` can call the hoisted function that
 * `row` declares before a definition placed at `index` runs. A statement
 * there names it, or names a function declaration whose body names it, and
 * so on.
 * @param {any} j @param {any[]} body @param {number} index @param {any} row
 */
function reachedAbove(j, body, index, row) {
  const declared = (/** @type {any} */ statement) =>
    statement.type === 'FunctionDeclaration'
      ? statement
      : statement.declaration?.type === 'FunctionDeclaration'
        ? statement.declaration
        : null;
  const name = declared(row)?.id?.name;
  if (name == null) {
    return false;
  }
  const callers = new Set([name]);
  const names = (/** @type {any} */ node) =>
    j(node)
      .find(j.Node)
      .filter(
        (/** @type {any} */ p) =>
          (p.node.type === 'JSXIdentifier' ||
            (p.node.type === 'Identifier' && isReference(p))) &&
          callers.has(p.node.name),
      )
      .size() > 0;
  for (let grew = true; grew;) {
    grew = false;
    for (const statement of body) {
      const fn = declared(statement);
      if (fn?.id != null && !callers.has(fn.id.name) && names(fn.body)) {
        callers.add(fn.id.name);
        grew = true;
      }
    }
  }
  return body.slice(0, index).some(names);
}

/**
 * Whether a binding takes another value after its declaration. Something
 * writes it (`written`), or it is declared more than once. With `through`, a
 * write through it counts too, and so does handing it on (`escapes`). A node
 * in `created` is the codemod's own and counts for nothing.
 * @param {any} j @param {any} scope @param {string} name @param {boolean} through @param {Set<any>} options @param {Set<any>} created
 */
function reassigned(j, scope, name, through, options, created) {
  if (
    (scope.getBindings()[name] ?? []).length > 1 ||
    redeclaredInside(scope, name)
  ) {
    return true;
  }
  return (
    j(scope.path)
      .find(j.Identifier, {name})
      .filter(
        (/** @type {any} */ p) =>
          !created.has(p.node) &&
          // A reference whose scope the lookup cannot tell may be a write.
          (lookupScope(p, name) ?? scope).path.node === scope.path.node &&
          written(p, through, options),
      )
      .size() > 0
  );
}

/**
 * Whether an identifier is written. A write is the target of an assignment,
 * an update, or a `for…in` or `for…of` loop, directly or inside a
 * destructuring pattern. With `through`, a write through it counts too. It
 * assigns, updates or deletes a property read from it, or calls a method read
 * from it. Handing on it or a property read from it counts as well
 * (`escapes`).
 * @param {any} path @param {boolean} through @param {Set<any>} options
 */
function written(path, through, options) {
  let child = path;
  let parent = path.parent;
  // A property read from it, such as `labels.remove` or `words.push`, through
  // any TypeScript wrapper. A choice between values, such as
  // `(isAlt ? labels : other).remove`, may still yield it.
  let member = false;
  while (parent != null) {
    const node = parent.node;
    const reads =
      through &&
      (node.type === 'MemberExpression' ||
        node.type === 'OptionalMemberExpression') &&
      node.object === child.node;
    const wraps =
      (node.type === 'TSNonNullExpression' ||
        node.type === 'TSAsExpression' ||
        node.type === 'TSSatisfiesExpression' ||
        node.type === 'TSTypeAssertion' ||
        node.type === 'ParenthesizedExpression') &&
      node.expression === child.node;
    const chooses =
      through &&
      ((node.type === 'ConditionalExpression' && node.test !== child.node) ||
        node.type === 'LogicalExpression' ||
        (node.type === 'SequenceExpression' &&
          node.expressions.at(-1) === child.node));
    if (!reads && !wraps && !chooses) {
      break;
    }
    member = member || reads;
    child = parent;
    parent = parent.parent;
  }
  const called = parent?.node;
  if (
    member &&
    (((called?.type === 'CallExpression' ||
      called?.type === 'OptionalCallExpression') &&
      called.callee === child.node) ||
      (called?.type === 'UnaryExpression' &&
        called.operator === 'delete' &&
        called.argument === child.node))
  ) {
    return true;
  }
  if (through && escapes(child, options)) {
    return true;
  }
  while (parent != null) {
    const node = parent.node;
    const nests =
      node.type === 'ArrayPattern' ||
      node.type === 'ObjectPattern' ||
      node.type === 'RestElement' ||
      (node.type === 'AssignmentPattern' && node.left === child.node) ||
      ((node.type === 'ObjectProperty' || node.type === 'Property') &&
        node.value === child.node &&
        parent.parent?.node?.type === 'ObjectPattern');
    if (!nests) {
      break;
    }
    child = parent;
    parent = parent.parent;
  }
  const node = parent?.node;
  return (
    (node?.type === 'AssignmentExpression' && node.left === child.node) ||
    node?.type === 'UpdateExpression' ||
    ((node?.type === 'ForInStatement' || node?.type === 'ForOfStatement') &&
      node.left === child.node)
  );
}

/**
 * Whether a value read here is handed on, so that code can change it under
 * another name. A call or `new` that takes it counts anywhere. Outside every
 * row's options (`options`), so does a binding that takes it as an alias. So
 * do an object or array that stores it, and a return that yields it.
 * @param {any} path @param {Set<any>} options
 */
function escapes(path, options) {
  let child = path;
  let parent = path.parent;
  // A choice between values may still yield this one.
  while (parent != null) {
    const node = parent.node;
    const chooses =
      (node.type === 'ConditionalExpression' && node.test !== child.node) ||
      node.type === 'LogicalExpression' ||
      (node.type === 'SequenceExpression' &&
        node.expressions.at(-1) === child.node) ||
      ((node.type === 'TSNonNullExpression' ||
        node.type === 'TSAsExpression' ||
        node.type === 'TSSatisfiesExpression' ||
        node.type === 'TSTypeAssertion' ||
        node.type === 'ParenthesizedExpression') &&
        node.expression === child.node);
    if (!chooses) {
      break;
    }
    child = parent;
    parent = parent.parent;
  }
  const node = parent?.node;
  if (node == null) {
    return false;
  }
  if (
    (node.type === 'CallExpression' ||
      node.type === 'OptionalCallExpression' ||
      node.type === 'NewExpression') &&
    node.arguments.includes(child.node)
  ) {
    return true;
  }
  // A value stored in a row's options is that row's own. The codemod moves
  // those objects and merges into them, so their identity decides.
  for (let q = parent; q != null; q = q.parent) {
    if (options.has(q.node)) {
      return false;
    }
  }
  return (
    (node.type === 'VariableDeclarator' && node.init === child.node) ||
    (node.type === 'AssignmentExpression' && node.right === child.node) ||
    ((node.type === 'ObjectProperty' || node.type === 'Property') &&
      node.value === child.node &&
      parent.parent?.node?.type === 'ObjectExpression') ||
    (node.type === 'ArrayExpression' && !dependencyList(parent)) ||
    node.type === 'SpreadElement' ||
    node.type === 'ReturnStatement' ||
    (node.type === 'ArrowFunctionExpression' && node.body === child.node)
  );
}

/** Where each React hook takes its dependency list. */
const DEPENDENCY_ARGUMENT = new Map([
  ['useCallback', 1],
  ['useEffect', 1],
  ['useImperativeHandle', 2],
  ['useInsertionEffect', 1],
  ['useLayoutEffect', 1],
  ['useMemo', 1],
]);

/**
 * Whether an array is a React hook's dependency list. The hook only compares
 * the values in it, so it hands none of them on.
 * @param {any} path
 */
function dependencyList(path) {
  const call = path.parent?.node;
  if (call?.type !== 'CallExpression') {
    return false;
  }
  const callee = call.callee;
  const name =
    callee.type === 'Identifier'
      ? callee.name
      : callee.type === 'MemberExpression' && !callee.computed
        ? callee.property.name
        : null;
  const index = DEPENDENCY_ARGUMENT.get(name);
  return index != null && call.arguments[index] === path.node;
}

/**
 * Where a definition goes when the row's statement is a hoisted function
 * declaration: code above it may call it before a `const` placed just before
 * it initializes. So the definition goes right after the last statement that
 * declares a binding it reads when it runs, or at the top (after the imports)
 * when it reads none. When code above that point can still reach the
 * function, `placementOf` keeps `createSwipe` on the row. Undefined
 * otherwise: the definition goes just before the row's statement.
 * @param {any} row @param {any[]} body @param {number} lastDependency
 * @returns {any}
 */
function afterFor(row, body, lastDependency) {
  const hoisted =
    row?.type === 'FunctionDeclaration' ||
    ((row?.type === 'ExportNamedDeclaration' ||
      row?.type === 'ExportDefaultDeclaration') &&
      row.declaration?.type === 'FunctionDeclaration');
  if (!hoisted) {
    return undefined;
  }
  return lastDependency >= 0 ? body[lastDependency] : null;
}

/**
 * The index in `body` a definition goes to: `before`, the row statement's
 * index, unless `afterFor` gave a point (`after`): right after that
 * statement, or at the top, after the imports at module scope.
 * @param {any[]} body @param {any} after @param {number} before @param {boolean} isModule
 */
function indexFor(body, after, before, isModule) {
  if (after === undefined) {
    return before;
  }
  if (after != null) {
    return body.indexOf(after) + 1;
  }
  let afterImports = 0;
  if (isModule) {
    body.forEach((statement, i) => {
      if (statement.type === 'ImportDeclaration') {
        afterImports = i + 1;
      }
    });
  }
  return afterImports;
}

/**
 * Where a swipe's definition goes: the statement list and its index, at
 * module scope or at the top level of the owner's body. Null for an owner
 * whose body is an expression, which `insertDefinition` wraps in a block.
 * @param {any} j @param {any} root @param {any} placement @param {any} rowPath
 * @returns {{body: any[], index: number} | null}
 */
function insertionPoint(j, root, placement, rowPath) {
  if (placement.kind === 'module') {
    const body = root.get().node.program.body;
    const before = body.indexOf(statementIn(body, rowPath));
    return {body, index: indexFor(body, placement.after, before, true)};
  }
  if (placement.owner.body.type !== 'BlockStatement') {
    return null;
  }
  const body = placement.owner.body.body;
  const row = statementHolding(j, body, rowPath);
  const before = row == null ? body.length - 1 : body.indexOf(row);
  return {body, index: indexFor(body, placement.after, before, false)};
}

/**
 * Inserts a swipe's definition where `insertionPoint` says.
 * @param {any} j @param {any} root @param {any} placement @param {any} rowPath @param {any} declaration
 */
function insertDefinition(j, root, placement, rowPath, declaration) {
  const point = insertionPoint(j, root, placement, rowPath);
  if (point == null) {
    const owner = placement.owner;
    owner.body = j.blockStatement([declaration, j.returnStatement(owner.body)]);
    return;
  }
  point.body.splice(point.index, 0, declaration);
}

/**
 * The expression `useMemo` is called by, adding it to a `react` import when
 * the file has none.
 * @param {any} j @param {any} root
 */
function ensureUseMemo(j, root) {
  /** @type {string | null} */
  let local = null;
  /** @type {any} */
  let named = null;
  /** @type {string | null} */
  let namespace = null;
  root
    .find(j.ImportDeclaration)
    .filter(
      (/** @type {any} */ p) =>
        p.node.source.value === 'react' && p.node.importKind !== 'type',
    )
    .forEach((/** @type {any} */ p) => {
      for (const specifier of p.node.specifiers ?? []) {
        if (specifier.type === 'ImportSpecifier') {
          if (specifier.importKind === 'type') {
            continue;
          }
          named ??= p.node;
          if (
            (specifier.imported.name ?? specifier.imported.value) === 'useMemo'
          ) {
            local = specifier.local?.name ?? 'useMemo';
          }
        } else {
          namespace ??= specifier.local.name;
        }
      }
    });
  if (local != null) {
    return j.identifier(local);
  }
  if (named == null && namespace != null) {
    return j.memberExpression(j.identifier(namespace), j.identifier('useMemo'));
  }
  const name = freeName(j, root, 'useMemo');
  const specifier =
    name === 'useMemo'
      ? j.importSpecifier(j.identifier('useMemo'))
      : j.importSpecifier(j.identifier('useMemo'), j.identifier(name));
  if (named != null) {
    named.specifiers.push(specifier);
  } else {
    const declaration = j.importDeclaration(
      [specifier],
      j.stringLiteral('react'),
    );
    const imports = root.find(j.ImportDeclaration);
    if (imports.size() > 0) {
      imports.at(imports.size() - 1).insertAfter(declaration);
    } else {
      root.get().node.program.body.unshift(declaration);
    }
  }
  return j.identifier(name);
}

/**
 * Whether a spread provably carries no swipe prop: it spreads a `const` bound
 * to such an object literal, declared in a block that holds the spread, or
 * what a one-parameter `map` callback over an array literal takes when every
 * element gives it one. Every other use of the name must be another spread
 * or a property read that is not called, written or deleted, so no other
 * code can reach the object, and no scope inside may declare the name again.
 * @param {any} spread @param {any} rowPath @param {any} j
 * @param {Set<any>} created
 */
function carriesNoSwipeProps(spread, rowPath, j, created) {
  const argument = unwrap(spread.argument);
  if (argument?.type !== 'Identifier') {
    return false;
  }
  const {name} = argument;
  const bindings = lookupScope(rowPath, name)?.getBindings()[name] ?? [];
  if (bindings.length !== 1) {
    return false;
  }
  const [binding] = bindings;
  const onlySpreadsAndReads = () =>
    bindingProof(created, binding, 'onlySpreadOrRead', () =>
      onlySpreadOrRead(j, binding, name, created),
    );
  const declarator = binding.parent?.node;
  if (declarator?.type !== 'VariableDeclarator') {
    return mappedValuesHaveNoSwipeKey(j, binding) && onlySpreadsAndReads();
  }
  return (
    declarator.id === binding.node &&
    binding.parent.parent?.node?.kind === 'const' &&
    isInside(spread, blockOf(binding.parent.parent)) &&
    !bindingProof(created, binding, 'isExported', () =>
      isExported(j, binding, name),
    ) &&
    onlySpreadsAndReads() &&
    !bindingProof(created, binding, 'reassigned', () =>
      reassigned(j, binding.scope, name, true, new Set(), created),
    ) &&
    hasNoSwipeKey(declarator.init)
  );
}

/**
 * Proofs that read a binding's whole scope, kept per run and per binding, so
 * a file with many rows that spread one binding walks its scope once. A kept
 * answer that lets a row through stays right for the run: the nodes the
 * codemod adds are in `created` and count for nothing, and it adds no write
 * or use of a file binding. A kept refusal can only be stricter than a fresh
 * one.
 * @type {WeakMap<Set<any>, WeakMap<any, Map<string, boolean>>>}
 */
const bindingProofs = new WeakMap();

/**
 * The proof `kind` for `binding` in the run that `created` belongs to,
 * computed once.
 * @param {Set<any>} created @param {any} binding @param {string} kind
 * @param {() => boolean} prove
 * @returns {boolean}
 */
function bindingProof(created, binding, kind, prove) {
  let byBinding = bindingProofs.get(created);
  if (byBinding == null) {
    byBinding = new WeakMap();
    bindingProofs.set(created, byBinding);
  }
  let proofs = byBinding.get(binding.node);
  if (proofs == null) {
    proofs = new Map();
    byBinding.set(binding.node, proofs);
  }
  let proof = proofs.get(kind);
  if (proof == null) {
    proof = prove();
    proofs.set(kind, proof);
  }
  return proof;
}

/**
 * Whether the expression at `path` is a swipe that is always set: a call to
 * `createSwipe` imported from Core, an arrow `useMemo` imported from React
 * whose body is one, a `const` bound to either, or a conditional whose
 * branches both are. Each name resolves in the scope where it appears. Core
 * falls back to the deprecated props when `swipe` is nullish, so anything
 * else (`undefined`, a prop, a helper call) is not proven set.
 * @param {any} path
 * @param {{factories: any, memos: any}} proof the file's `createSwipe` and
 *   `useMemo` imports, as `importedComponents` reads them
 * @param {number} [depth]
 * @returns {boolean}
 */
function isSetSwipe(path, proof, depth = 0) {
  let current = path;
  while (current?.node != null && TYPE_WRAPPERS.has(current.node.type)) {
    current = current.get('expression');
  }
  const value = current?.node;
  if (value == null || depth > 4) {
    return false;
  }
  if (value.type === 'ConditionalExpression') {
    return (
      isSetSwipe(current.get('consequent'), proof, depth + 1) &&
      isSetSwipe(current.get('alternate'), proof, depth + 1)
    );
  }
  if (value.type === 'CallExpression') {
    if (resolveImportedComponent(value.callee, current, proof.factories)) {
      return true;
    }
    if (resolveImportedComponent(value.callee, current, proof.memos)) {
      const factory = current.get('arguments', 0);
      return (
        factory.node?.type === 'ArrowFunctionExpression' &&
        factory.node.body.type !== 'BlockStatement' &&
        isSetSwipe(factory.get('body'), proof, depth + 1)
      );
    }
    return false;
  }
  if (value.type === 'Identifier') {
    const bindings =
      lookupScope(current, value.name)?.getBindings()[value.name] ?? [];
    if (
      bindings.length !== 1 ||
      declaredBesides(current, value.name, new Set([bindings[0].node]))
    ) {
      return false;
    }
    const declarator = bindings[0].parent;
    return (
      declarator?.node?.type === 'VariableDeclarator' &&
      declarator.node.id === bindings[0].node &&
      declarator.parent?.node?.kind === 'const' &&
      isInside(value, blockOf(declarator.parent)) &&
      isSetSwipe(declarator.get('init'), proof, depth + 1)
    );
  }
  return false;
}

/**
 * Whether every reference to `binding` is a JSX spread argument or a property
 * read that is not called, written or deleted. Any other use hands the object
 * to code that may add `swipe` or `swipeActions` to it.
 * @param {any} j @param {any} binding @param {string} name
 * @param {Set<any>} created
 * @returns {boolean}
 */
function onlySpreadOrRead(j, binding, name, created) {
  const scope = binding.scope;
  if (redeclaredInside(scope, name)) {
    return false;
  }
  return (
    j(scope.path)
      .find(j.Identifier, {name})
      .filter((/** @type {any} */ p) => {
        if (p.node === binding.node || created.has(p.node)) {
          return false;
        }
        const owner = lookupScope(p, name);
        // A reference whose scope the lookup cannot tell counts as a use.
        if (owner != null && owner.path.node !== scope.path.node) {
          return false;
        }
        const parent = p.parent?.node;
        // A property name or an object key, not a reference.
        if (
          ((parent?.type === 'MemberExpression' ||
            parent?.type === 'OptionalMemberExpression') &&
            parent.property === p.node &&
            !parent.computed) ||
          ((parent?.type === 'ObjectProperty' || parent?.type === 'Property') &&
            parent.key === p.node &&
            parent.value !== p.node &&
            !parent.computed)
        ) {
          return false;
        }
        return !isSpreadOrRead(p);
      })
      .size() === 0
  );
}

/**
 * Whether a declaration of `name` that the scope lookup puts in the wrong
 * scope sits inside `scope`, other than the binding itself. A reference under
 * it may mean that name, and the lookup cannot tell, so no proof can tell the
 * references apart: it refuses. A declaration the lookup scopes correctly,
 * such as a parameter of the same name, changes nothing.
 * @param {any} scope @param {string} name
 * @returns {boolean}
 */
function redeclaredInside(scope, name) {
  const own = new Set(
    (scope.getBindings()[name] ?? []).map((/** @type {any} */ b) => b.node),
  );
  return misreadDeclaredWithin(scope.path, name, own);
}

/**
 * Whether the reference at `path` is a JSX spread argument, through any
 * TypeScript wrapper, or the object of a property read that is not called,
 * written or deleted.
 * @param {any} path
 * @returns {boolean}
 */
function isSpreadOrRead(path) {
  let child = path;
  while (TYPE_WRAPPERS.has(child.parent?.node?.type)) {
    child = child.parent;
  }
  const parent = child.parent?.node;
  if (parent?.type === 'JSXSpreadAttribute') {
    return parent.argument === child.node;
  }
  if (
    (parent?.type !== 'MemberExpression' &&
      parent?.type !== 'OptionalMemberExpression') ||
    parent.object !== child.node
  ) {
    return false;
  }
  let member = child.parent;
  while (TYPE_WRAPPERS.has(member.parent?.node?.type)) {
    member = member.parent;
  }
  const use = member.parent?.node;
  switch (use?.type) {
    case 'CallExpression':
    case 'OptionalCallExpression':
    case 'NewExpression':
      return use.callee !== member.node;
    case 'TaggedTemplateExpression':
      return use.tag !== member.node;
    case 'AssignmentExpression':
      return use.left !== member.node;
    case 'UpdateExpression':
      return false;
    case 'UnaryExpression':
      return use.operator !== 'delete';
    case 'ForInStatement':
    case 'ForOfStatement':
      return use.left !== member.node;
    // A destructuring target is a write.
    case 'ArrayPattern':
    case 'RestElement':
      return false;
    case 'AssignmentPattern':
      return use.left !== member.node;
    case 'ObjectProperty':
    case 'Property':
      return (
        member.parent.parent?.node?.type !== 'ObjectPattern' ||
        use.value !== member.node
      );
    default:
      return true;
  }
}

/**
 * Whether a module-scope binding is exported, so another module can write
 * through it: `export const`, `export {name}` or `export default name`.
 * @param {any} j @param {any} binding @param {string} name
 * @returns {boolean}
 */
function isExported(j, binding, name) {
  const scope = binding.scope;
  if (scope?.path.node.type !== 'Program') {
    return false;
  }
  if (binding.parent?.parent?.parent?.node?.type === 'ExportNamedDeclaration') {
    return true;
  }
  const program = j(scope.path);
  return (
    program
      .find(j.ExportSpecifier)
      .filter(
        (/** @type {any} */ p) =>
          p.parent.node.source == null && p.node.local?.name === name,
      )
      .size() > 0 ||
    program
      .find(j.ExportDefaultDeclaration)
      .filter(
        (/** @type {any} */ p) =>
          p.node.declaration?.type === 'Identifier' &&
          p.node.declaration.name === name,
      )
      .size() > 0
  );
}

/**
 * Whether a node is an object literal of plain properties and methods, none
 * of them a swipe key. A getter or setter runs when the object is read or
 * spread and can add a swipe prop, and a `__proto__` key brings another
 * object's properties, so neither counts.
 * @param {any} node
 */
function hasNoSwipeKey(node) {
  const object = unwrap(node);
  return (
    object?.type === 'ObjectExpression' &&
    object.properties.every((/** @type {any} */ p) => {
      const isPlain =
        ((p.type === 'ObjectProperty' || p.type === 'Property') &&
          (p.kind == null || p.kind === 'init')) ||
        (p.type === 'ObjectMethod' && p.kind === 'method');
      const key =
        isPlain && !p.computed ? (p.key?.name ?? p.key?.value ?? null) : null;
      return key != null && key !== '__proto__' && !SWIPE_PROPS.has(key);
    })
  );
}

/**
 * Whether a `map` callback's only parameter, or one place in its array
 * pattern, is such an object literal in every element of the array literal it
 * maps. A second parameter or `arguments` would reach the same element by
 * another name.
 * @param {any} j @param {any} binding
 */
function mappedValuesHaveNoSwipeKey(j, binding) {
  const pattern = binding.parent?.node;
  const place =
    pattern?.type === 'ArrayPattern'
      ? pattern.elements.indexOf(binding.node)
      : -1;
  const param = place >= 0 ? binding.parent : binding;
  const callback = param.parent?.node;
  const call = param.parent?.parent?.node;
  const callee = call?.callee;
  const array = unwrap(callee?.object);
  if (
    !['ArrowFunctionExpression', 'FunctionExpression'].includes(
      callback?.type,
    ) ||
    callback.params.length !== 1 ||
    callback.params[0] !== param.node ||
    j(param.parent).find(j.Identifier, {name: 'arguments'}).size() > 0 ||
    call?.type !== 'CallExpression' ||
    call.arguments[0] !== callback ||
    callee?.type !== 'MemberExpression' ||
    callee.computed ||
    callee.property?.name !== 'map' ||
    array?.type !== 'ArrayExpression'
  ) {
    return false;
  }
  return array.elements.every((/** @type {any} */ element) => {
    if (place < 0) {
      return hasNoSwipeKey(element);
    }
    const entry = unwrap(element);
    return (
      entry?.type === 'ArrayExpression' && hasNoSwipeKey(entry.elements[place])
    );
  });
}

/**
 * The identifier or member chain `a.b.c` a node is, unwrapped, or null.
 * @param {any} node
 * @returns {any}
 */
function chain(node) {
  const value = unwrap(node);
  if (value?.type === 'Identifier') {
    return value;
  }
  return value?.type === 'MemberExpression' &&
    !value.computed &&
    value.property?.type === 'Identifier' &&
    chain(value.object) != null
    ? value
    : null;
}

/**
 * Whether two chains name the same path.
 * @param {any} a @param {any} b
 * @returns {boolean}
 */
function sameChain(a, b) {
  const left = chain(a);
  const right = chain(b);
  if (left?.type === 'Identifier' || right?.type === 'Identifier') {
    return left?.type === right?.type && left?.name === right?.name;
  }
  return (
    left != null &&
    right != null &&
    left.property.name === right.property.name &&
    sameChain(left.object, right.object)
  );
}

/** The identifier a chain starts from. @param {any} node */
function chainRoot(node) {
  let value = chain(node);
  while (value?.type === 'MemberExpression') {
    value = chain(value.object);
  }
  return value;
}

/**
 * Makes each handler that takes nothing and compares the row's own `itemKey`
 * value with `===` or `!==` take `itemKey` from `onActivate` instead. A
 * `ListItem` passes its `itemKey` to `onActivate`, so the swipe no longer
 * closes over the row.
 * @param {any} j @param {any} rowPath @param {any} objectPath
 * @param {Array<[string, any[]]>} sides @param {any} keyAttribute @param {Set<any>} created
 */
function readItemKey(j, rowPath, objectPath, sides, keyAttribute, created) {
  const key = chain(attributeValue(keyAttribute));
  const keyRoot = chainRoot(key);
  const keyScope = keyRoot == null ? null : lookupScope(rowPath, keyRoot.name);
  if (keyScope == null || keyScope.path.node.type === 'Program') {
    return;
  }
  for (const [, entries] of sides) {
    for (const entry of entries) {
      const handler = unwrap(
        entry.properties.find(
          (/** @type {any} */ p) => keyOf(p) === 'onActivate',
        )?.value,
      );
      if (
        (handler?.type !== 'ArrowFunctionExpression' &&
          handler?.type !== 'FunctionExpression') ||
        handler.params.length > 0
      ) {
        continue;
      }
      const handlerPath = j(objectPath)
        .find(j.Node)
        .filter((/** @type {any} */ p) => p.node === handler)
        .paths()[0];
      if (
        handlerPath == null ||
        j(handlerPath).find(j.Identifier, {name: 'itemKey'}).size() > 0
      ) {
        continue;
      }
      const reads = j(handlerPath)
        .find(key.type === 'Identifier' ? j.Identifier : j.MemberExpression)
        .filter(
          (/** @type {any} */ p) =>
            sameChain(p.node, key) &&
            (key.type !== 'Identifier' || isReference(p)) &&
            lookupScope(p, keyRoot.name)?.path.node === keyScope.path.node,
        )
        .paths();
      if (reads.length === 0) {
        continue;
      }
      // `itemKey` is `string | number | undefined`. Compared with `===` or
      // `!==` it type-checks wherever the row's own key did; passed on, as in
      // `remove(itemKey)`, it can fail where the key's own type passed. So a
      // handler that reads the key any other way keeps its closure, and the
      // row keeps `createSwipe` with a TODO.
      const compared = reads.every((/** @type {any} */ p) => {
        const parent = p.parent?.node;
        return (
          parent?.type === 'BinaryExpression' &&
          (parent.operator === '===' || parent.operator === '!==')
        );
      });
      if (!compared) {
        continue;
      }
      for (const p of reads) {
        const replacement = j.identifier('itemKey');
        created.add(replacement);
        p.replace(replacement);
      }
      // A parsed pattern keeps its one-line source when printed.
      const pattern = j('({itemKey}) => {}')
        .find(j.ArrowFunctionExpression)
        .get().node.params[0];
      created.add(pattern.properties[0].key).add(pattern.properties[0].value);
      handler.params = [pattern];
    }
  }
}

/** A key for a node's shape that ignores source positions. @param {any} node */
function shapeOf(node) {
  return JSON.stringify(node, (key, value) =>
    SKIPPED_KEYS.has(key) ? undefined : value,
  );
}

/**
 * @param {import('../../../../authoring/codemod/type').AstryxCodemodFile} file
 * @param {import('../../../../authoring/codemod/type').CodemodTransformApi} api
 * @returns {string | null | undefined}
 */
export default function transformer(file, api) {
  return transformSwipeActions(file, api, {
    unsetSwipeComment: UNSET_SWIPE_COMMENT,
    staleComments: [],
  });
}

/**
 * The transform with the TODO it leaves on a row whose `swipe` may be unset.
 * The release that removes the props runs it with its own wording, and drops
 * the comments in `staleComments` from that row's `swipe`.
 * @param {import('../../../../authoring/codemod/type').AstryxCodemodFile} file
 * @param {import('../../../../authoring/codemod/type').CodemodTransformApi} api
 * @param {{unsetSwipeComment: string, staleComments: readonly string[]}} comments
 * @returns {string | null | undefined}
 */
export function transformSwipeActions(file, api, comments) {
  const j = api.jscodeshift;
  const root = j(file.source);
  let hasChanges = false;
  /** @type {Array<() => void>} */
  const rewrites = [];
  /** Nodes this codemod made, which read nothing from the file. */
  const created = new Set();
  /** The local name of `createSwipe`, found or imported at the first rewrite. */
  let createLocal = null;
  /**
   * Every object a row's `swipeActions` holds. A value stored in one is that
   * row's own, not one handed on.
   */
  const swipeOptions = new Set();
  root
    .find(j.JSXAttribute, {name: {name: 'swipeActions'}})
    .forEach((/** @type {any} */ p) => {
      const collect = (/** @type {any} */ node) => {
        const value = unwrap(node);
        if (value?.type === 'ObjectExpression') {
          swipeOptions.add(value);
        } else if (value?.type === 'ConditionalExpression') {
          collect(value.consequent);
          collect(value.alternate);
        } else if (value?.type === 'LogicalExpression') {
          collect(value.left);
          collect(value.right);
        }
      };
      collect(p.node.value?.expression);
    });
  /** @type {Map<string, string>} */
  const definitions = new Map();
  /** Each definition's declaration, by the name it defines. */
  /** @type {Map<string, any>} */
  const definitionNodes = new Map();
  /** @type {Map<any, string>} */
  const owners = new Map();
  const ownerKey = (/** @type {any} */ placement) => {
    if (placement.kind === 'module') {
      return 'module';
    }
    if (!owners.has(placement.owner)) {
      owners.set(placement.owner, `owner-${owners.size}`);
    }
    return owners.get(placement.owner);
  };

  const imports = importedComponents(root, j, {
    matchesImport: source => CORE_IMPORT_RE.test(source),
    components: COMPONENTS,
  });
  const proof = {
    factories: importedComponents(root, j, {
      matchesImport: source => CORE_IMPORT_RE.test(source),
      components: SWIPE_FACTORY,
    }),
    memos: importedComponents(root, j, {
      matchesImport: source => source === 'react',
      components: MEMO_HOOK,
    }),
  };
  if (imports.direct.size > 0 || imports.namespaces.size > 0) {
    root.find(j.JSXOpeningElement).forEach((/** @type {any} */ rowPath) => {
      const resolved = resolveImportedComponent(
        rowPath.node.name,
        rowPath,
        imports,
      );
      if (!resolved) {
        return;
      }
      const opening = rowPath.node;
      const attributes = opening.attributes ?? [];
      const named = (/** @type {string} */ name) =>
        attributes.find(
          (/** @type {any} */ a) =>
            a.type === 'JSXAttribute' && a.name?.name === name,
        );
      const actions = named('swipeActions');
      const behavior = named('swipeBehavior');
      const swipe = named('swipe');
      // JSX keeps the last of a repeated attribute.
      const isSwipeRepeated =
        attributes.filter(
          (/** @type {any} */ a) =>
            a.type === 'JSXAttribute' && a.name?.name === 'swipe',
        ).length > 1;
      const spreads = attributes.filter(
        (/** @type {any} */ a) => a.type === 'JSXSpreadAttribute',
      );
      if (swipe != null) {
        const swipeIndex = attributes.indexOf(swipe);
        const swipeValue = rowPath.get('attributes', swipeIndex, 'value');
        // A later spread can set `swipe` to undefined: its value wins.
        const isUnsetLater = attributes
          .slice(swipeIndex + 1)
          .some(
            (/** @type {any} */ a) =>
              a.type === 'JSXSpreadAttribute' &&
              !carriesNoSwipeProps(a, rowPath, j, created),
          );
        const isSet =
          !isSwipeRepeated &&
          swipe.value?.type === 'JSXExpressionContainer' &&
          isSetSwipe(swipeValue.get('expression'), proof);
        if (actions != null && (isUnsetLater || !isSet)) {
          // Core uses `swipeActions` when `swipe` is nullish, and this one
          // may be, so they stay.
          hasChanges =
            addCommentReplacing(
              j,
              swipe,
              comments.unsetSwipeComment,
              comments.staleComments,
            ) || hasChanges;
          return;
        }
        // A spread may bring `swipeActions`, which then use this
        // `swipeBehavior` while `swipe` is nullish.
        if (
          actions == null &&
          behavior != null &&
          spreads.some(
            (/** @type {any} */ s) =>
              !carriesNoSwipeProps(s, rowPath, j, created),
          )
        ) {
          hasChanges = addComment(j, behavior, SPREAD_COMMENT) || hasChanges;
          return;
        }
        // `swipe` wins at run time: the deprecated props do nothing here.
        if (actions != null || behavior != null) {
          rewrites.push(() => {
            opening.attributes = opening.attributes.filter(
              (/** @type {any} */ a) => a !== actions && a !== behavior,
            );
          });
        }
        return;
      }
      if (
        spreads.some(
          (/** @type {any} */ s) =>
            !carriesNoSwipeProps(s, rowPath, j, created),
        )
      ) {
        hasChanges =
          addComment(j, actions ?? behavior ?? spreads[0], SPREAD_COMMENT) ||
          hasChanges;
        return;
      }
      if (actions == null) {
        // A lone swipeBehavior does nothing without swipe actions.
        if (behavior != null) {
          rewrites.push(() => {
            opening.attributes = opening.attributes.filter(
              (/** @type {any} */ a) => a !== behavior,
            );
          });
        }
        return;
      }
      const value = attributeValue(actions);
      const objects = swipeObjects(value);
      if (objects == null) {
        hasChanges = addComment(j, actions, VALUE_COMMENT) || hasChanges;
        return;
      }
      // A condition's swipes key alike exactly where the deprecated props
      // did, or the props stay (`branchPlans`).
      const plans = objects.length === 2 ? branchPlans(objects) : undefined;
      if (plans === null) {
        hasChanges = addComment(j, actions, BRANCH_KEY_COMMENT) || hasChanges;
        return;
      }
      const behaviorValue = behavior == null ? null : attributeValue(behavior);
      const behaviorText =
        behaviorValue == null ? null : staticString(behaviorValue);
      const keyAttribute =
        resolved.component === 'ListItem' ? named('itemKey') : null;
      const placeComment =
        resolved.component === 'ListItem' ? PLACE_COMMENT : ITEM_PLACE_COMMENT;
      rewrites.push(() => {
        // Every rewrite uses one import, so the file is searched once.
        createLocal ??= ensureCreateImport(j, root);
        const create = createLocal;
        let expression = unwrap(value);
        for (const [index, {object, sides, replace}] of objects.entries()) {
          const objectPath = j(rowPath)
            .find(j.ObjectExpression)
            .filter((/** @type {any} */ p) => p.node === object)
            .paths()[0];
          if (keyAttribute != null) {
            readItemKey(j, rowPath, objectPath, sides, keyAttribute, created);
          }
          const {ids, positional, branchPositional} =
            plans == null ? entryIds(j, sides) : applyIds(j, plans[index]);
          const nameComment = branchPositional
            ? BRANCH_NAME_COMMENT
            : NAME_COMMENT;
          if (behaviorValue != null && behaviorText !== 'reveal') {
            optionsOf(
              j,
              object,
              behaviorText == null
                ? behaviorValue
                : j.stringLiteral(behaviorText),
            );
          }
          const placement = placementOf(
            j,
            root,
            rowPath,
            objectPath,
            created,
            swipeOptions,
          );
          let replacement;
          if (placement == null) {
            replacement = j.callExpression(j.identifier(create), [object]);
            addComment(j, actions, placeComment);
            if (positional) {
              addComment(j, actions, nameComment);
            }
          } else {
            const key = `${ownerKey(placement)}\u0000${shapeOf(object)}`;
            let name = definitions.get(key);
            // A hoisted row's definition must run before any call to it, so
            // it reuses one only where that one already sits early enough.
            if (name != null && placement.after !== undefined) {
              const point = insertionPoint(j, root, placement, rowPath);
              const at = point?.body.indexOf(definitionNodes.get(name)) ?? -1;
              if (point == null || at === -1 || at > point.index) {
                name = undefined;
              }
            }
            if (name == null) {
              name = freeName(j, root, swipeName(ids, positional));
              const call = j.callExpression(j.identifier(create), [object]);
              const declaration = j.variableDeclaration('const', [
                j.variableDeclarator(
                  j.identifier(name),
                  placement.kind === 'module'
                    ? call
                    : j.callExpression(ensureUseMemo(j, root), [
                        j.arrowFunctionExpression([], call),
                        j.arrayExpression(
                          placement.deps.map(dep => {
                            const dependency = j.identifier(dep);
                            created.add(dependency);
                            return dependency;
                          }),
                        ),
                      ]),
                ),
              ]);
              if (positional) {
                addComment(j, declaration, nameComment);
              }
              insertDefinition(j, root, placement, rowPath, declaration);
              definitionNodes.set(name, declaration);
              definitions.set(key, name);
            }
            replacement = j.identifier(name);
          }
          if (replace == null) {
            expression = replacement;
          } else {
            replace(replacement);
          }
        }
        actions.name = j.jsxIdentifier('swipe');
        actions.value = j.jsxExpressionContainer(expression);
        opening.attributes = opening.attributes.filter(
          (/** @type {any} */ a) => a !== behavior,
        );
      });
    });
  }

  for (const rewrite of rewrites) {
    rewrite();
    hasChanges = true;
  }
  if (!hasChanges) return undefined;
  return root.toSource({quote: 'single'});
}
