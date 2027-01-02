// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Codemod: Migrate tree-mode useTableRowExpansion to the tree plugin
 *
 * useTableRowExpansion is now a detail-panel plugin (renderExpanded). Its old
 * tree mode (child rows that reuse the parent columns) moved to
 * useTableTreeData + useTableTreeState, and useTableRowExpansionState was
 * removed. This codemod rewrites the standard tree pattern:
 *
 *   const {data, expansionConfig} = useTableRowExpansionState({
 *     baseData, getChildren, getRowKey, expandedKeys, setExpandedKeys,
 *   });
 *   const expansion = useTableRowExpansion(expansionConfig);
 *
 * into:
 *
 *   const {visibleData: data, treeConfig} = useTableTreeState({
 *     data: baseData, childrenKey: 'children', idKey: getRowKey,
 *     expandedIds: expandedKeys,
 *     onExpandedIdsChange: ids => setExpandedKeys(new Set(ids)),
 *   });
 *   const expansion = useTableTreeData(treeConfig);
 *
 * Files that use the new detail-panel API (renderExpanded, no
 * useTableRowExpansionState import) are left untouched.
 */

export const meta = {
  title: 'Migrate tree-mode useTableRowExpansion to the tree plugin',
  description:
    'Rewrites the removed useTableRowExpansionState tree pattern to useTableTreeState + useTableTreeData. Detail-panel usage (renderExpanded) is left untouched.',
  pr: '#4612',
};

const IMPORT_SOURCES = new Set([
  '@astryxdesign/core',
  '@astryxdesign/core/Table',
  '@xds/core',
  '@xds/core/Table',
]);

const STATE_CONFIG_KEYS = [
  'baseData',
  'getChildren',
  'getRowKey',
  'getIsItemExpandable',
  'expandedKeys',
  'setExpandedKeys',
];

const TYPE_WRAPPERS = new Set([
  'TSAsExpression',
  'TSSatisfiesExpression',
  'TSTypeAssertion',
  'TSNonNullExpression',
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

/**
 * The property a `getChildren` accessor reads, or null when it does more than
 * read one property of its row.
 * @param {any} accessor
 * @returns {string | null}
 */
function childrenKeyOf(accessor) {
  const fn = unwrap(accessor);
  const param = fn?.params?.[0];
  if (!param) return null;

  let result = fn.body;
  if (result.type === 'BlockStatement') {
    if (result.body.length !== 1) return null;
    if (result.body[0].type !== 'ReturnStatement') return null;
    result = result.body[0].argument;
  }
  result = unwrap(result);
  if (result?.type === 'LogicalExpression') {
    const fallback = unwrap(result.right);
    if (result.operator === '&&') return null;
    if (fallback.type !== 'ArrayExpression' || fallback.elements.length > 0) {
      return null;
    }
    result = unwrap(result.left);
  }

  // item => item.files
  if (
    result?.type === 'MemberExpression' ||
    result?.type === 'OptionalMemberExpression'
  ) {
    const row = unwrap(result.object);
    if (param.type !== 'Identifier' || row.type !== 'Identifier') return null;
    if (row.name !== param.name) return null;
    if (!result.computed) return result.property.name ?? null;
    return result.property.type === 'StringLiteral'
      ? result.property.value
      : null;
  }

  // ({files}) => files
  if (result?.type === 'Identifier' && param.type === 'ObjectPattern') {
    const read = param.properties.find(
      (/** @type {any} */ p) =>
        !p.computed &&
        p.key?.type === 'Identifier' &&
        p.value?.type === 'Identifier' &&
        p.value.name === result.name,
    );
    return read?.key.name ?? null;
  }
  return null;
}

/** @param {any} node */
function isPlainProperty(node) {
  return (
    (node.type === 'ObjectProperty' || node.type === 'Property') &&
    !node.computed &&
    node.key.type === 'Identifier'
  );
}

/**
 * True when `declarator` destructures the state hook's result by name alone, so
 * its keys can be renamed where they are.
 * @param {any} declarator
 * @param {string | null} stateLocal
 */
function isPlainResult(declarator, stateLocal) {
  return (
    declarator.type === 'VariableDeclarator' &&
    declarator.init?.callee?.name === stateLocal &&
    declarator.id.type === 'ObjectPattern' &&
    declarator.id.properties.every(isPlainProperty)
  );
}

/**
 * True when `expansionConfig` appears anywhere other than in a plain result or
 * as the plugin call's argument, the two places this codemod renames.
 * @param {any} j
 * @param {any} root
 * @param {string | null} stateLocal
 * @param {string | null} pluginLocal
 */
function hasOtherConfigUses(j, root, stateLocal, pluginLocal) {
  return root
    .find(j.Identifier, {name: 'expansionConfig'})
    .some((/** @type {any} */ path) => {
      const parent = path.parent.node;
      if (parent.type === 'ObjectProperty' || parent.type === 'Property') {
        return !isPlainResult(path.parent.parent.parent.node, stateLocal);
      }
      if (
        parent.type === 'MemberExpression' &&
        parent.property === path.node &&
        !parent.computed
      ) {
        return false;
      }
      return !(
        parent.type === 'CallExpression' && parent.callee.name === pluginLocal
      );
    });
}

/**
 * An arrow function that takes `keys` from one object and returns `body`.
 * @param {any} j
 * @param {string[]} keys
 * @param {any} body
 */
function pickInto(j, keys, body) {
  const properties = keys.map(key => {
    const property = j.objectProperty(j.identifier(key), j.identifier(key));
    property.shorthand = true;
    return property;
  });
  return j.arrowFunctionExpression([j.objectPattern(properties)], body);
}

/**
 * The value of an object property, with a method written as a function.
 * @param {any} j
 * @param {any} property
 */
function valueOf(j, property) {
  if (property.type !== 'ObjectMethod') return property.value;
  return j.functionExpression(null, property.params, property.body);
}

/**
 * @param {any} j
 * @param {string} source
 */
function parseExpression(j, source) {
  return j(`(${source});`).find(j.ExpressionStatement).get().node.expression;
}

/**
 * A fresh copy of an expression, so it can appear twice in the output.
 * @param {any} j
 * @param {any} node
 */
function copyOf(j, node) {
  return parseExpression(j, j(node).toSource());
}

/**
 * `rows` with a `childRows` getter on every row that calls `getChildren`. The
 * getter is lazy because the data can be cyclic. A row `isExpandable` rejects
 * gets no children, since the removed hook never called `getChildren` for it.
 * @param {any} j
 * @param {any} rows
 * @param {any} getChildren
 * @param {{isTypeScript: boolean, fresh: (name: string) => string}} context
 * @param {any} [isExpandable]
 */
function withChildRows(
  j,
  rows,
  getChildren,
  {isTypeScript, fresh},
  isExpandable,
) {
  const row = j.identifier(fresh('row'));
  const mapper = j.identifier(fresh('withChildRows'));
  const childRows = j.identifier(fresh('childRows'));

  const fn = unwrap(getChildren);
  const isWrappedCallback =
    fn.type === 'CallExpression' &&
    (fn.callee.name ?? fn.callee.property?.name) === 'useCallback';
  const accessor = isWrappedCallback ? fn.arguments[0] : getChildren;
  // Any other expression, such as a hook call, must run once in render and not
  // each time the getter runs.
  const runsInRender = ![
    'ArrowFunctionExpression',
    'FunctionExpression',
    'Identifier',
    'MemberExpression',
  ].includes(unwrap(accessor).type);
  const accessorParam = j.identifier(fresh('getChildRows'));

  // A function written in place is called in place, so TypeScript types its
  // parameter from the row. It is a copy: the original stays on the config as
  // isItemExpandable. Any other expression runs once in render.
  const guardFn = isExpandable == null ? null : unwrap(isExpandable);
  const guardSource =
    guardFn?.type === 'CallExpression' &&
    (guardFn.callee.name ?? guardFn.callee.property?.name) === 'useCallback'
      ? guardFn.arguments[0]
      : guardFn;
  const guardInPlace =
    guardSource != null &&
    ['ArrowFunctionExpression', 'FunctionExpression'].includes(
      unwrap(guardSource).type,
    );
  const guardsInRender =
    guardSource != null &&
    !guardInPlace &&
    !['Identifier', 'MemberExpression'].includes(unwrap(guardSource).type);
  const guardParam = j.identifier(fresh('isRowExpandable'));

  const children = j.callExpression(
    j.memberExpression(
      j.callExpression(runsInRender ? accessorParam : accessor, [row]),
      j.identifier('map'),
    ),
    [mapper],
  );

  const getter = j.objectMethod(
    'get',
    childRows,
    [],
    j.blockStatement([
      j.returnStatement(
        guardSource == null
          ? children
          : j.conditionalExpression(
              guardInPlace
                ? j.unaryExpression(
                    '!',
                    j.callExpression(copyOf(j, guardSource), [row]),
                  )
                : j.logicalExpression(
                    '&&',
                    guardsInRender ? guardParam : guardSource,
                    j.unaryExpression(
                      '!',
                      j.callExpression(
                        guardsInRender ? guardParam : guardSource,
                        [row],
                      ),
                    ),
                  ),
              j.arrayExpression([]),
              children,
            ),
      ),
    ]),
  );
  const mapperFn = j.functionExpression(
    mapper,
    [row],
    j.blockStatement([
      j.returnStatement(j.objectExpression([j.spreadElement(row), getter])),
    ]),
  );
  if (isTypeScript) {
    mapperFn.returnType = j.tsTypeAnnotation(j.tsTypeQuery(row));
  }
  const data = j.callExpression(j.memberExpression(rows, j.identifier('map')), [
    mapperFn,
  ]);
  const params = [];
  const args = [];
  if (runsInRender) {
    params.push(accessorParam);
    args.push(accessor);
  }
  if (guardsInRender) {
    params.push(guardParam);
    args.push(isExpandable);
  }
  return {
    childrenKey: childRows.name,
    data:
      params.length > 0
        ? j.callExpression(j.arrowFunctionExpression(params, data), args)
        : data,
  };
}

/**
 * The useTableTreeState config for a useTableRowExpansionState config.
 * @param {any} j
 * @param {any} config
 * @param {{isTypeScript: boolean, fresh: (name: string) => string, outerGuard?: any}} context
 * @returns {any}
 */
function migrateConfig(j, config, context) {
  const isLiteral = config.type === 'ObjectExpression';
  const members = isLiteral ? config.properties : [];
  const firstNamed = members.findIndex(
    (/** @type {any} */ p) => p.type !== 'SpreadElement',
  );
  const spreads = firstNamed === -1 ? members : members.slice(0, firstNamed);
  const named = firstNamed === -1 ? [] : members.slice(firstNamed);
  const isReadable =
    isLiteral &&
    named.every(
      (/** @type {any} */ p) =>
        isPlainProperty(p) || (p.type === 'ObjectMethod' && !p.computed),
    );
  if (!isReadable || spreads.length > 0) {
    // Named keys stay in the literal, where TypeScript infers the parameters of
    // their functions. An adapter takes the rest from the opaque part. It also
    // takes baseData and getChildren when one is needed to migrate the other.
    // A named getIsItemExpandable stays in the literal; the child-row getter
    // in the adapter gets a copy of it.
    const accessor = named.find(
      (/** @type {any} */ p) => p.key?.name === 'getChildren',
    );
    const needsPair =
      !isReadable || !accessor || childrenKeyOf(valueOf(j, accessor)) === null;
    const isAdapted = (/** @type {any} */ p) =>
      needsPair && ['baseData', 'getChildren'].includes(p.key.name);
    const adapted = isReadable ? named.filter(isAdapted) : [];
    const kept = isReadable
      ? named.filter((/** @type {any} */ p) => !isAdapted(p))
      : [];

    const namedKeys = [...adapted, ...kept].map(p => p.key.name);
    const picked = STATE_CONFIG_KEYS.filter(key => !namedKeys.includes(key));
    const source = isReadable ? [...spreads] : [j.spreadElement(config)];
    if (picked.includes('getIsItemExpandable')) {
      // The one optional key: reading it off a type without it is an error. A
      // spread, unlike a property, may repeat a key the config already has. In
      // TypeScript the key needs a function type, or the getter can't call it.
      const fallback = context.isTypeScript
        ? '{} as {getIsItemExpandable?: (row: unknown) => boolean}'
        : '{getIsItemExpandable: undefined}';
      source.unshift(j.spreadElement(parseExpression(j, fallback)));
    }
    const namedGuard = kept.find(
      (/** @type {any} */ p) => p.key.name === 'getIsItemExpandable',
    );
    const adapter = j.callExpression(
      pickInto(
        j,
        picked,
        migrateConfig(
          j,
          j.objectExpression([
            ...picked.map(key =>
              j.objectProperty(j.identifier(key), j.identifier(key)),
            ),
            ...adapted,
          ]),
          namedGuard
            ? {...context, outerGuard: valueOf(j, namedGuard)}
            : context,
        ),
      ),
      [j.objectExpression(source)],
    );
    if (kept.length === 0) return adapter;
    return j.objectExpression([
      j.spreadElement(adapter),
      ...migrateConfig(j, j.objectExpression(kept), context).properties,
    ]);
  }

  const getChildren = config.properties.find(
    (/** @type {any} */ p) => p.key.name === 'getChildren',
  );
  const childrenKey = getChildren
    ? childrenKeyOf(valueOf(j, getChildren))
    : 'children';

  const properties = [];
  for (const property of config.properties) {
    const value = valueOf(j, property);
    /** @param {string} key @param {any} next */
    const add = (key, next) => {
      const added = j.objectProperty(j.identifier(key), next);
      added.comments = property.comments;
      properties.push(added);
    };
    switch (property.key.name) {
      case 'baseData':
        if (childrenKey === null) {
          const isExpandable = config.properties.find(
            (/** @type {any} */ p) => p.key.name === 'getIsItemExpandable',
          );
          const rows = withChildRows(
            j,
            value,
            valueOf(j, getChildren),
            context,
            isExpandable
              ? valueOf(j, isExpandable)
              : (context.outerGuard ?? null),
          );
          add('data', rows.data);
          properties.push(
            j.objectProperty(
              j.identifier('childrenKey'),
              j.stringLiteral(rows.childrenKey),
            ),
          );
        } else {
          add('data', value);
        }
        break;
      case 'getChildren':
        if (childrenKey !== null) {
          add('childrenKey', j.stringLiteral(childrenKey));
        }
        break;
      case 'getRowKey':
        add('idKey', value);
        break;
      case 'getIsItemExpandable':
        add('isItemExpandable', value);
        break;
      case 'expandedKeys':
        add('expandedIds', value);
        break;
      case 'setExpandedKeys': {
        const ids = j.identifier(context.fresh('ids'));
        add(
          'onExpandedIdsChange',
          j.arrowFunctionExpression(
            [ids],
            j.callExpression(value, [
              j.newExpression(j.identifier('Set'), [ids]),
            ]),
          ),
        );
        break;
      }
      default:
        properties.push(property);
    }
  }
  return j.objectExpression(properties);
}

/**
 * @param {import('../../../../authoring/codemod/type').AstryxCodemodFile} file
 * @param {import('../../../../authoring/codemod/type').CodemodTransformApi} api
 * @returns {string | null | undefined}
 */
export default function transformer(file, api) {
  const j = api.jscodeshift;
  const root = j(file.source);

  // Only act on files importing the removed state hook. Detail-panel-only
  // usage (useTableRowExpansion alone) is the new API and must be left alone.
  /** @type {string | null} */
  let stateLocal = null;
  /** @type {string | null} */
  let pluginLocal = null;
  /** @type {any[]} */
  const importPaths = [];
  root.find(j.ImportDeclaration).forEach((/** @type {any} */ path) => {
    if (!IMPORT_SOURCES.has(path.node.source.value)) return;
    for (const spec of path.node.specifiers ?? []) {
      if (spec.type !== 'ImportSpecifier') continue;
      if (spec.imported.name === 'useTableRowExpansionState') {
        stateLocal = spec.local?.name ?? spec.imported.name;
        importPaths.push(path);
      }
      if (spec.imported.name === 'useTableRowExpansion') {
        pluginLocal = spec.local?.name ?? spec.imported.name;
      }
    }
  });
  if (!stateLocal) return undefined;

  let hasChanges = false;
  const keepConfigName = hasOtherConfigUses(j, root, stateLocal, pluginLocal);

  const usedNames = new Set(
    root
      .find(j.Identifier)
      .nodes()
      .map((/** @type {any} */ node) => node.name),
  );
  const context = {
    isTypeScript: /\.[cm]?tsx?$/.test(file.path),
    fresh: (/** @type {string} */ name) => {
      let candidate = name;
      for (let n = 2; usedNames.has(candidate); n++) candidate = `${name}${n}`;
      return candidate;
    },
  };

  // --- 1. Rewrite the state hook call, its config, and its result ---
  root
    .find(j.CallExpression, {callee: {name: stateLocal}})
    .forEach((/** @type {any} */ path) => {
      const config = path.node.arguments[0];
      if (!config) return;
      const declarator = path.parent.node;
      const treeState = j.callExpression(j.identifier('useTableTreeState'), [
        migrateConfig(j, config, context),
      ]);
      // Both hooks take the row type as their first type argument.
      treeState.typeParameters = path.node.typeParameters;
      hasChanges = true;

      if (!isPlainResult(declarator, stateLocal)) {
        path.replace(
          j.callExpression(
            pickInto(
              j,
              ['visibleData', 'treeConfig'],
              j.objectExpression([
                j.objectProperty(
                  j.identifier('data'),
                  j.identifier('visibleData'),
                ),
                j.objectProperty(
                  j.identifier('expansionConfig'),
                  j.identifier('treeConfig'),
                ),
              ]),
            ),
            [treeState],
          ),
        );
        return;
      }

      path.replace(treeState);
      for (const p of declarator.id.properties) {
        if (p.key.name === 'data') {
          // {data} -> {visibleData: data}
          p.key = j.identifier('visibleData');
          p.shorthand = false;
        } else if (p.key.name === 'expansionConfig') {
          // {expansionConfig} -> {treeConfig}, and an alias keeps its name.
          const renamesLocal =
            !keepConfigName && p.value.name === 'expansionConfig';
          p.key = j.identifier('treeConfig');
          p.shorthand = renamesLocal;
          if (renamesLocal) p.value = j.identifier('treeConfig');
        }
      }
    });

  // --- 2. Swap the plugin call: useTableRowExpansion(cfg) -> useTableTreeData(cfg) ---
  let keepsDetailPanel = false;
  if (pluginLocal) {
    root
      .find(j.CallExpression, {callee: {name: pluginLocal}})
      .forEach((/** @type {any} */ path) => {
        // Rename the argument identifier expansionConfig -> treeConfig.
        const a = path.node.arguments[0];
        if (
          a?.type === 'ObjectExpression' &&
          a.properties.some(
            (/** @type {any} */ p) => p.key?.name === 'renderExpanded',
          )
        ) {
          keepsDetailPanel = true;
          return;
        }
        if (
          !keepConfigName &&
          a?.type === 'Identifier' &&
          a.name === 'expansionConfig'
        ) {
          path.node.arguments[0] = j.identifier('treeConfig');
        }
        path.node.callee = j.identifier('useTableTreeData');
        hasChanges = true;
      });
  }

  if (!hasChanges) return undefined;

  // --- 3. Fix imports: drop the removed hooks, add the tree hooks ---
  for (const path of importPaths) {
    const specs = path.node.specifiers.filter(
      (/** @type {any} */ s) =>
        !(
          s.type === 'ImportSpecifier' &&
          (s.imported.name === 'useTableRowExpansionState' ||
            (s.imported.name === 'useTableRowExpansion' && !keepsDetailPanel))
        ),
    );
    const existing = new Set(
      specs.map((/** @type {any} */ s) => s.imported?.name),
    );
    if (!existing.has('useTableTreeState')) {
      specs.push(j.importSpecifier(j.identifier('useTableTreeState')));
    }
    if (!existing.has('useTableTreeData')) {
      specs.push(j.importSpecifier(j.identifier('useTableTreeData')));
    }
    path.node.specifiers = specs;
  }

  return root.toSource({quote: 'single'});
}
