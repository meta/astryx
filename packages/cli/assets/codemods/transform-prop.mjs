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
 * cannot tell. The lookup throws inside a `catch` clause with no parameter,
 * which binds nothing, so it then looks the name up from outside the clause.
 * @param {any} path @param {string} name
 * @returns {any}
 */
export function lookupScope(path, name) {
  for (let at = path; at != null; at = at.parent) {
    try {
      return at.scope?.lookup(name) ?? null;
    } catch {
      // Try again from the parent, outside the clause.
    }
  }
  return null;
}

/**
 * Whether a declaration of `name` other than the identifiers in `own`
 * encloses `path`: its block, function, `catch` clause or namespace holds
 * the use. The scope lookup misses some declarations, such as one in a
 * `catch` body whose parameter is a pattern, or a namespace's `import x =`
 * alias, so a proof that a name means one binding also needs this syntax
 * check.
 * @param {any} path @param {string} name @param {Set<any>} own
 * @returns {boolean}
 */
export function declaredBesides(path, name, own) {
  let root = path;
  while (root.parent != null) {
    root = root.parent;
  }
  const use = path.node;
  return declarationsOf(root.node, name).some(
    ({id, holder}) => !own.has(id) && encloses(holder, use),
  );
}

/**
 * Whether `path`'s node holds a declaration of `name` other than the
 * identifiers in `own`. A reference under such a declaration may mean it.
 * @param {any} path @param {string} name @param {Set<any>} own
 * @returns {boolean}
 */
export function declaredWithin(path, name, own) {
  return declarationsOf(path.node, name).some(({id}) => !own.has(id));
}

/** Whether `outer`'s source range holds `node`'s. */
function encloses(/** @type {any} */ outer, /** @type {any} */ node) {
  return (
    typeof outer?.start === 'number' &&
    typeof node?.start === 'number' &&
    outer.start <= node.start &&
    node.end <= outer.end
  );
}

const FUNCTION_SCOPE_TYPES = /Function|Method/;
const BLOCK_SCOPE_TYPES = new Set([...BLOCK_TYPES, 'Program', 'TSModuleBlock']);

/**
 * Each identifier named `name` that `node` or anything inside it declares,
 * with the node whose range the declaration covers: a variable's block (or
 * function, for `var`), a function or class name's block (or the function or
 * class itself, for an expression), a parameter's function, a `catch`
 * parameter's clause, an import's program, or an `import x =` alias's block.
 * @param {any} node @param {string} name
 * @returns {{id: any, holder: any}[]}
 */
function declarationsOf(node, name) {
  /** @type {{id: any, holder: any}[]} */
  const found = [];
  /** @type {any[]} */
  const ancestors = [];
  /** @param {(n: any) => boolean} test */
  const nearest = test => {
    for (let i = ancestors.length - 1; i >= 0; i--) {
      if (test(ancestors[i])) {
        return ancestors[i];
      }
    }
    return null;
  };
  const nearestBlock = () => nearest(n => BLOCK_SCOPE_TYPES.has(n.type));
  const nearestFunction = () =>
    nearest(n => FUNCTION_SCOPE_TYPES.test(n.type) || n.type === 'Program');
  /** @param {any} pattern @param {any} holder */
  const addPattern = (pattern, holder) => {
    if (pattern == null) {
      return;
    }
    switch (pattern.type) {
      case 'Identifier':
        if (pattern.name === name) {
          found.push({id: pattern, holder});
        }
        return;
      case 'ObjectPattern':
        for (const property of pattern.properties) {
          addPattern(
            property.type === 'RestElement'
              ? property.argument
              : property.value,
            holder,
          );
        }
        return;
      case 'ArrayPattern':
        for (const element of pattern.elements) {
          addPattern(element, holder);
        }
        return;
      case 'AssignmentPattern':
        addPattern(pattern.left, holder);
        return;
      case 'RestElement':
        addPattern(pattern.argument, holder);
        return;
      case 'TSParameterProperty':
        addPattern(pattern.parameter, holder);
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
    const parent = ancestors[ancestors.length - 1];
    if (current.type === 'VariableDeclarator') {
      addPattern(
        current.id,
        parent?.kind === 'var' ? nearestFunction() : nearestBlock(),
      );
    } else if (current.type === 'CatchClause') {
      addPattern(current.param, current);
    } else if (IMPORT_SPECIFIERS.has(current.type)) {
      addPattern(current.local, ancestors[0]);
    } else if (current.type === 'TSImportEqualsDeclaration') {
      addPattern(current.id, nearestBlock());
    }
    if (Array.isArray(current.params)) {
      for (const param of current.params) {
        addPattern(param, current);
      }
    }
    if (/Function|Class/.test(current.type) && current.id != null) {
      addPattern(
        current.id,
        /Declaration$/.test(current.type) ? nearestBlock() : current,
      );
    }
    ancestors.push(current);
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
    ancestors.pop();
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
