// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Find imported components, resolve their local names (including aliases and
 * namespace members) at a use site, and yield matching JSX prop paths to a
 * visitor.
 *
 * `transformProp` intentionally stops at the JSX boundary. It does not follow
 * variables, helper calls, object spreads, wrapper components, or types. The
 * resolver it is built on (`importedComponents`, `resolveImportedComponent`,
 * `isModuleBinding`) is exported for transforms that prove other use sites.
 */

/**
 * @typedef {{
 *   matchesImport: (source: string) => boolean,
 *   components: ReadonlyMap<string, ReadonlySet<string>>,
 *   normalizeComponentName?: (name: string) => string,
 * }} ImportOptions
 */

/**
 * @typedef {{
 *   direct: Map<string, {component: string, props: ReadonlySet<string>}>,
 *   namespaces: Set<string>,
 *   normalize: (name: string) => string,
 *   components: ReadonlyMap<string, ReadonlySet<string>>,
 * }} ImportedComponents
 */

/**
 * Local names bound by accepted runtime imports: named, aliased and default
 * component imports, and namespace imports.
 * @param {any} root jscodeshift collection for one source file
 * @param {any} j configured jscodeshift instance
 * @param {ImportOptions} options
 * @returns {ImportedComponents}
 */
export function importedComponents(root, j, options) {
  const normalize = options.normalizeComponentName ?? (name => name);
  /** @type {ImportedComponents['direct']} */
  const direct = new Map();
  /** @type {Set<string>} */
  const namespaces = new Set();

  root.find(j.ImportDeclaration).forEach((/** @type {any} */ importPath) => {
    const source = importPath.node.source.value;
    if (
      importPath.node.importKind === 'type' ||
      typeof source !== 'string' ||
      !options.matchesImport(source)
    ) {
      return;
    }

    const subpathName = normalize(source.split('/').at(-1) ?? '');
    const subpathProps = options.components.get(subpathName);

    for (const specifier of importPath.node.specifiers ?? []) {
      if (specifier.importKind === 'type') continue;

      if (specifier.type === 'ImportSpecifier') {
        const importedName =
          specifier.imported?.name ?? specifier.imported?.value;
        if (typeof importedName !== 'string') continue;
        const component = normalize(importedName);
        const props = options.components.get(component);
        if (!props) continue;
        direct.set(specifier.local?.name ?? importedName, {component, props});
      } else if (specifier.type === 'ImportDefaultSpecifier' && subpathProps) {
        direct.set(specifier.local.name, {
          component: subpathName,
          props: subpathProps,
        });
      } else if (specifier.type === 'ImportNamespaceSpecifier') {
        namespaces.add(specifier.local.name);
      }
    }
  });

  return {direct, namespaces, normalize, components: options.components};
}

/** Statements whose own block holds a `const` or `let` declared in them. */
const BLOCK_TYPES = new Set([
  'BlockStatement',
  // A declaration in a case belongs to the whole switch body.
  'SwitchStatement',
  'StaticBlock',
  'ForStatement',
  'ForInStatement',
  'ForOfStatement',
]);

const IMPORT_SPECIFIERS = new Set([
  'ImportSpecifier',
  'ImportDefaultSpecifier',
  'ImportNamespaceSpecifier',
]);

/**
 * True when `localName` at `path` resolves to a module-scope import that no
 * other binding shadows there. A parameter or local declaration with the
 * same name shadows the import. A `const` in a top-level block or loop joins
 * the module scope beside the import, and shadows it only inside that block.
 * @param {any} path any node path inside the file
 * @param {string} localName
 */
export function isModuleBinding(path, localName) {
  const scope = lookupScope(path, localName);
  if (scope?.path.node.type !== 'Program') {
    return false;
  }
  const bindings = scope.getBindings()[localName] ?? [];
  return (
    bindings.every(
      (/** @type {any} */ binding) =>
        IMPORT_SPECIFIERS.has(binding.parent?.node?.type) ||
        !isInside(path.node, blockOf(binding)),
    ) &&
    !declaredBesides(
      path,
      localName,
      new Set(bindings.map((/** @type {any} */ b) => b.node)),
    )
  );
}

/**
 * The scope that binds `name` at `path`, or null when the scope lookup
 * cannot tell. The lookup throws on some shapes, such as a `catch` clause
 * with no parameter.
 * @param {any} path @param {string} name
 * @returns {any}
 */
export function lookupScope(path, name) {
  try {
    return path.scope?.lookup(name) ?? null;
  } catch {
    return null;
  }
}

/**
 * Whether the top-level statement that holds `path` declares `name` anywhere
 * other than at the identifiers in `own`. The scope lookup misses some
 * declarations, such as one in a `catch` body whose parameter is a pattern,
 * so a proof that a name means one binding also needs this syntax check.
 * @param {any} path @param {string} name @param {Set<any>} own
 * @returns {boolean}
 */
export function declaredBesides(path, name, own) {
  let top = path;
  while (top.parent != null && top.parent.node?.type !== 'Program') {
    top = top.parent;
  }
  return declarationsOf(top.node, name).some(node => !own.has(node));
}

/**
 * The identifiers named `name` that `node` or anything inside it declares:
 * a variable, a function or class name, a parameter of any function or
 * method, a `catch` parameter, or an import.
 * @param {any} node @param {string} name
 * @returns {any[]}
 */
function declarationsOf(node, name) {
  /** @type {any[]} */
  const found = [];
  /** @param {any} pattern */
  const addPattern = pattern => {
    if (pattern == null) {
      return;
    }
    switch (pattern.type) {
      case 'Identifier':
        if (pattern.name === name) {
          found.push(pattern);
        }
        return;
      case 'ObjectPattern':
        for (const property of pattern.properties) {
          addPattern(
            property.type === 'RestElement'
              ? property.argument
              : property.value,
          );
        }
        return;
      case 'ArrayPattern':
        pattern.elements.forEach(addPattern);
        return;
      case 'AssignmentPattern':
        addPattern(pattern.left);
        return;
      case 'RestElement':
        addPattern(pattern.argument);
        return;
      case 'TSParameterProperty':
        addPattern(pattern.parameter);
        return;
      default:
        return;
    }
  };
  /** @param {any} current */
  const visit = current => {
    if (current == null || typeof current.type !== 'string') {
      return;
    }
    if (current.type === 'VariableDeclarator') {
      addPattern(current.id);
    } else if (current.type === 'CatchClause') {
      addPattern(current.param);
    } else if (IMPORT_SPECIFIERS.has(current.type)) {
      addPattern(current.local);
    }
    if (Array.isArray(current.params)) {
      current.params.forEach(addPattern);
    }
    if (/Function|Class/.test(current.type)) {
      addPattern(current.id);
    }
    for (const key of Object.keys(current)) {
      if (key === 'loc' || key === 'comments' || key === 'tokens') {
        continue;
      }
      const value = current[key];
      if (Array.isArray(value)) {
        value.forEach(visit);
      } else if (value != null && typeof value.type === 'string') {
        visit(value);
      }
    }
  };
  visit(node);
  return found;
}

/**
 * The block that holds a binding's declaration, or the program.
 * @param {any} binding
 */
export function blockOf(binding) {
  let current = binding.parent;
  while (current != null && current.node?.type !== 'Program') {
    if (BLOCK_TYPES.has(current.node?.type)) {
      return current.node;
    }
    current = current.parent;
  }
  return current?.node;
}

/**
 * Whether `node` lies inside `outer` in the source. A node the transform
 * created has no position and lies inside nothing.
 * @param {any} node @param {any} outer
 */
export function isInside(node, outer) {
  return (
    typeof node?.start === 'number' &&
    typeof outer?.start === 'number' &&
    node.start >= outer.start &&
    node.end <= outer.end
  );
}

/**
 * Resolve a component reference (`Card`, `Lib.Card`, or their JSX forms) to
 * the imported component it names at `scopePath`, or null.
 * @param {any} nameNode Identifier, JSXIdentifier, MemberExpression, or JSXMemberExpression
 * @param {any} scopePath the path whose scope the reference is evaluated in
 * @param {ImportedComponents} imports
 * @returns {{component: string, props: ReadonlySet<string>, localName: string} | null}
 */
export function resolveImportedComponent(nameNode, scopePath, imports) {
  let localName;
  let binding;
  if (nameNode?.type === 'JSXIdentifier' || nameNode?.type === 'Identifier') {
    localName = nameNode.name;
    binding = imports.direct.get(localName);
  } else if (
    (nameNode?.type === 'JSXMemberExpression' ||
      (nameNode?.type === 'MemberExpression' && !nameNode.computed)) &&
    (nameNode.object?.type === 'JSXIdentifier' ||
      nameNode.object?.type === 'Identifier') &&
    (nameNode.property?.type === 'JSXIdentifier' ||
      nameNode.property?.type === 'Identifier') &&
    imports.namespaces.has(nameNode.object.name)
  ) {
    localName = nameNode.object.name;
    const component = imports.normalize(nameNode.property.name);
    const props = imports.components.get(component);
    if (props) binding = {component, props};
  }
  if (!binding || !isModuleBinding(scopePath, localName)) return null;
  return {...binding, localName};
}

/**
 * @param {any} root jscodeshift collection for one source file
 * @param {any} j configured jscodeshift instance
 * @param {ImportOptions} options
 * @param {(propPath: any, context: {component: string, localName: string}) => void} visit
 */
export function transformProp(root, j, options, visit) {
  const imports = importedComponents(root, j, options);
  if (imports.direct.size === 0 && imports.namespaces.size === 0) return;

  root.find(j.JSXOpeningElement).forEach((/** @type {any} */ jsxPath) => {
    // Only JSX tags whose root binding resolves to Program are usages of the
    // import discovered above.
    const resolved = resolveImportedComponent(
      jsxPath.node.name,
      jsxPath,
      imports,
    );
    if (!resolved) return;
    const {component, props, localName} = resolved;

    for (let index = 0; index < jsxPath.node.attributes.length; index++) {
      const attribute = jsxPath.node.attributes[index];
      if (
        attribute.type !== 'JSXAttribute' ||
        attribute.name?.type !== 'JSXIdentifier' ||
        !props.has(attribute.name.name)
      ) {
        continue;
      }
      visit(jsxPath.get('attributes', index), {component, localName});
    }
  });
}
