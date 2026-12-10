// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `template.skeleton` leaf — a layout skeleton (structural tags with
 * spatial annotations) plus the components a resolved template composes.
 *
 * @position api/template/skeleton — derives a compact layout reference from the
 *   resolved match's source, with demo content replaced as a copy replaces it;
 *   the template dispatcher routes `--skeleton` here.
 */

import * as fs from 'node:fs';
import {AstryxError} from '../../error.mjs';
import {ERROR_CODES} from '../../../foundation/response/error-codes.mjs';
import {
  componentsInSource,
  pkgOf,
  replaceTemplateDemos,
} from '../../../foundation/discovery/template-adapter.mjs';
import {
  parseTemplateSource,
  traverseTemplateSource,
} from '../../../foundation/discovery/template-source-tree.mjs';

const STRUCTURAL = new Set([
  'AppShell',
  'Layout',
  'LayoutHeader',
  'LayoutContent',
  'LayoutPanel',
  'LayoutFooter',
  'Card',
  'Section',
  'Grid',
  'GridSpan',
  'List',
  'Table',
  'TabList',
  'Toolbar',
  'SideNav',
  'TopNav',
  'Dialog',
  'FormLayout',
  'Center',
]);

const STACKS = new Set(['VStack', 'HStack', 'Stack']);

const SPATIAL_PROPS = new Set([
  'padding',
  'contentPadding',
  'gap',
  'rowGap',
  'columnGap',
  'columns',
  'direction',
  'hAlign',
  'vAlign',
  'hasDivider',
  'defaultHasDividers',
  'variant',
  'density',
  'role',
  'height',
  'width',
  'maxWidth',
]);

const DIV_STYLE_PROPS = [
  'padding',
  'maxWidth',
  'gap',
  'margin',
  'marginInline',
];

const MAX_LINES = 35;

/**
 * The JSX element name as authored; a member name such as `Foo.Bar` is
 * printed whole.
 * @param {any} name
 * @returns {string}
 */
function elementName(name) {
  if (name.type === 'JSXIdentifier') return name.name;
  if (name.type === 'JSXMemberExpression') {
    return `${elementName(name.object)}.${name.property.name}`;
  }
  return `${name.namespace.name}:${name.name.name}`;
}

/**
 * The declaration each identifier in `file` reads, from the parser's scope:
 * its binding kind (`const`, `param`, `hoisted`, ...) and declaring node.
 * @param {any} file
 * @returns {WeakMap<object, {kind: string, node: any}>}
 */
function referenceBindings(file) {
  /** @type {WeakMap<object, {kind: string, node: any}>} */
  const refs = new WeakMap();
  traverseTemplateSource(file, {
    ReferencedIdentifier(/** @type {any} */ path) {
      if (path.node.type !== 'Identifier') return;
      const binding = path.scope.getBinding(path.node.name);
      if (binding)
        refs.set(path.node, {kind: binding.kind, node: binding.path.node});
    },
  });
  return refs;
}

/** @param {any} node */
const isFunction = node =>
  node?.type === 'ArrowFunctionExpression' ||
  node?.type === 'FunctionExpression' ||
  node?.type === 'FunctionDeclaration';

/**
 * Whether `node` calls a hook, such as `useMemo(...)` or `React.useMemo(...)`.
 * @param {any} node
 */
function isHookCall(node) {
  if (
    node?.type !== 'CallExpression' &&
    node?.type !== 'OptionalCallExpression'
  )
    return false;
  const callee = unwrapExpression(node.callee);
  const name =
    callee?.type === 'MemberExpression' ||
    callee?.type === 'OptionalMemberExpression'
      ? propertyName(callee)
      : callee?.type === 'Identifier'
        ? callee.name
        : '';
  return /^use[A-Z]/.test(name ?? '');
}

/**
 * An expression without the TypeScript assertions and parentheses around it,
 * such as `React.useMemo` in `(React.useMemo as any)` or `React.useMemo!`.
 * @param {any} node
 * @returns {any}
 */
function unwrapExpression(node) {
  let current = node;
  while (
    current?.type === 'TSAsExpression' ||
    current?.type === 'TSSatisfiesExpression' ||
    current?.type === 'TSNonNullExpression' ||
    current?.type === 'TSTypeAssertion' ||
    current?.type === 'ParenthesizedExpression'
  ) {
    current = current.expression;
  }
  return current;
}

/**
 * The name a key or a member read names when it is written as text: an
 * identifier, a string, a number or a template literal with no expressions.
 * A computed key held in a variable names nothing.
 * @param {any} key
 * @param {boolean} computed
 * @returns {string | null}
 */
function keyName(key, computed) {
  if (!computed && key?.type === 'Identifier') return key.name;
  if (key?.type === 'StringLiteral' || key?.type === 'NumericLiteral')
    return String(key.value);
  if (key?.type === 'TemplateLiteral' && key.expressions.length === 0)
    return key.quasis.map((/** @type {any} */ q) => q.value.cooked).join('');
  return null;
}

/**
 * The property a member read names, as {@link keyName} reads it.
 * @param {any} member
 * @returns {string | null}
 */
function propertyName(member) {
  return keyName(member.property, member.computed);
}

/**
 * What the default export renders: its expression body, or the argument of
 * the last return statement in its own body, so an early return (a loading
 * state) or a return inside an Effect is never read as the page.
 * @param {any} fn
 * @returns {any}
 */
function returnedValue(fn) {
  const body = fn?.body;
  if (!body) return null;
  if (body.type !== 'BlockStatement') return body;
  const returns = body.body.filter(
    (/** @type {any} */ n) => n.type === 'ReturnStatement' && n.argument,
  );
  return returns.at(-1)?.argument ?? null;
}

/**
 * Every value a helper function can return: its expression body, or the
 * argument of each return statement in its body, a `switch` case's
 * included, but not one inside a nested function.
 * @param {any} fn
 * @returns {any[]}
 */
function returnedValues(fn) {
  const body = fn?.body;
  if (!body) return [];
  if (body.type !== 'BlockStatement') return [body];
  /** @type {any[]} */
  const found = [];
  /** @param {any} node */
  const visit = node => {
    if (node == null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (
      isFunction(node) ||
      node.type === 'ObjectMethod' ||
      node.type === 'ClassMethod' ||
      node.type === 'ClassPrivateMethod'
    )
      return;
    if (node.type === 'ReturnStatement') {
      if (node.argument) found.push(node.argument);
      return;
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === 'loc' || key.endsWith('Comments')) continue;
      if (value && typeof value === 'object') visit(value);
    }
  };
  visit(body.body);
  return found;
}

/** The list methods whose callback's result is what the call renders. */
const RENDERING_METHODS = new Set(['map', 'flatMap']);

/**
 * A reader of the JSX an expression renders: an element or fragment, either
 * branch of `?:`, both sides of `||` and `??` and the right side of `&&`, an
 * array's elements and spreads, what a `.map()` or `.flatMap()` callback
 * returns, the JSX any other call's arguments carry, a `const` holding any of
 * these, and what a function the source declares returns when it is called
 * (or passed to `.map()`), each through any TypeScript assertion. Data does
 * not render: a member read, an object, a parameter, a function value and a
 * hook call read as nothing. Each element it
 * returns remembers the helpers expanded to reach it, so a helper that calls
 * itself is expanded once on each path.
 * @param {WeakMap<object, {kind: string, node: any}>} refs
 * @returns {{jsxIn: (node: any, path?: ReadonlySet<object>) => any[], pathOf: (node: any) => ReadonlySet<object>}}
 */
function jsxReader(refs) {
  /** @type {ReadonlySet<object>} */
  const NONE = new Set();
  /** @type {WeakMap<object, ReadonlySet<object>>} */
  const paths = new WeakMap();
  /** @param {any} node */
  const pathOf = node => paths.get(node) ?? NONE;
  /**
   * The function a name refers to, when the source declares it.
   * @param {any} node
   */
  const declaredFunction = node => {
    const binding = node?.type === 'Identifier' ? refs.get(node) : null;
    if (!binding) return null;
    if (binding.node.type === 'FunctionDeclaration') return binding.node;
    const init = unwrapExpression(binding.node.init);
    if (
      binding.kind === 'const' &&
      binding.node.type === 'VariableDeclarator' &&
      isFunction(init)
    )
      return init;
    return null;
  };
  /**
   * @param {any} fn
   * @param {ReadonlySet<object>} path
   * @returns {any[]}
   */
  const expand = (fn, path) => {
    if (path.has(fn)) return [];
    const inner = new Set(path).add(fn);
    return returnedValues(fn).flatMap(value => jsxIn(value, inner));
  };
  /**
   * @param {any} node
   * @param {ReadonlySet<object>} [path]
   * @returns {any[]}
   */
  const jsxIn = (node, path = NONE) => {
    if (node == null || typeof node !== 'object') return [];
    switch (node.type) {
      case 'JSXElement':
      case 'JSXFragment':
        paths.set(node, path);
        return [node];
      case 'JSXExpressionContainer':
      case 'ParenthesizedExpression':
      case 'TSAsExpression':
      case 'TSSatisfiesExpression':
      case 'TSNonNullExpression':
        return jsxIn(node.expression, path);
      case 'ConditionalExpression':
        return [
          ...jsxIn(node.consequent, path),
          ...jsxIn(node.alternate, path),
        ];
      case 'LogicalExpression':
        return node.operator === '&&'
          ? jsxIn(node.right, path)
          : [...jsxIn(node.left, path), ...jsxIn(node.right, path)];
      case 'ArrayExpression':
        return node.elements.flatMap((/** @type {any} */ e) => jsxIn(e, path));
      case 'SpreadElement':
        return jsxIn(node.argument, path);
      case 'Identifier': {
        const binding = refs.get(node);
        const declarator = binding?.node;
        if (
          binding?.kind !== 'const' ||
          declarator?.type !== 'VariableDeclarator' ||
          declarator.id.type !== 'Identifier' ||
          isFunction(declarator.init) ||
          isHookCall(declarator.init) ||
          path.has(declarator)
        ) {
          return [];
        }
        return jsxIn(declarator.init, new Set(path).add(declarator));
      }
      case 'CallExpression':
      case 'OptionalCallExpression': {
        const callee = unwrapExpression(node.callee);
        const method =
          callee.type === 'MemberExpression' ||
          callee.type === 'OptionalMemberExpression'
            ? propertyName(callee)
            : null;
        if (method != null && RENDERING_METHODS.has(method)) {
          const callback = unwrapExpression(node.arguments[0]);
          if (isFunction(callback)) {
            return returnedValues(callback).flatMap(value =>
              jsxIn(value, path),
            );
          }
          const fn = declaredFunction(callback);
          return fn ? expand(fn, path) : [];
        }
        if (isHookCall(node)) return [];
        const fn = declaredFunction(callee);
        if (fn) return expand(fn, path);
        // Any other call, such as `Array.from(items, item => <Row />)` or
        // `layer.render(<Card />)`, renders the JSX its arguments carry.
        return node.arguments.flatMap((/** @type {any} */ written) => {
          const arg = unwrapExpression(written);
          return isFunction(arg)
            ? returnedValues(arg).flatMap(value => jsxIn(value, path))
            : jsxIn(arg, path);
        });
      }
      default:
        return [];
    }
  };
  return {jsxIn, pathOf};
}

/**
 * The function that `export default` names: a declaration, or an identifier
 * bound to a function or arrow function in the module.
 * @param {any} program
 * @returns {any}
 */
function defaultExportFunction(program) {
  /** @type {any} */
  let exported = program.body.find(
    (/** @type {any} */ n) => n.type === 'ExportDefaultDeclaration',
  )?.declaration;
  // `export {Page as default}` names the page by its local name.
  if (!exported) {
    const specifier = program.body
      .filter((/** @type {any} */ n) => n.type === 'ExportNamedDeclaration')
      .flatMap((/** @type {any} */ n) => n.specifiers ?? [])
      .find(
        (/** @type {any} */ sp) =>
          (sp.exported?.name ?? sp.exported?.value) === 'default',
      );
    exported = specifier?.local ?? null;
  }
  exported = unwrapExpression(exported);
  if (!exported) return null;
  if (exported.type !== 'Identifier') return exported;
  for (const statement of program.body) {
    const node =
      statement.type === 'ExportNamedDeclaration'
        ? statement.declaration
        : statement;
    if (node?.type === 'FunctionDeclaration' && node.id?.name === exported.name)
      return node;
    if (node?.type === 'VariableDeclaration') {
      const found = node.declarations.find(
        (/** @type {any} */ d) => d.id?.name === exported.name,
      );
      if (found) return unwrapExpression(found.init);
    }
  }
  return null;
}

/**
 * Whether any JSX element or fragment sits in `node`.
 * @param {any} node
 * @returns {boolean}
 */
function containsJsx(node) {
  if (node == null || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some(containsJsx);
  if (node.type === 'JSXElement' || node.type === 'JSXFragment') return true;
  return Object.entries(node).some(
    ([key, value]) =>
      key !== 'loc' &&
      !key.endsWith('Comments') &&
      value &&
      typeof value === 'object' &&
      containsJsx(value),
  );
}

/**
 * The function a `memo(...)` or `forwardRef(...)` default export wraps, such
 * as `memo(() => <Card />)`; any other call wraps no page.
 * @param {any} node
 * @returns {any}
 */
function wrappedPage(node) {
  if (
    node?.type !== 'CallExpression' &&
    node?.type !== 'OptionalCallExpression'
  )
    return null;
  const callee = unwrapExpression(node.callee);
  const name =
    callee?.type === 'MemberExpression' ||
    callee?.type === 'OptionalMemberExpression'
      ? propertyName(callee)
      : callee?.name;
  if (name !== 'memo' && name !== 'forwardRef') return null;
  const inner = unwrapExpression(node.arguments[0]);
  return isFunction(inner) ? inner : wrappedPage(inner);
}

/**
 * The JSX the default export renders: what the last return statement in its
 * own body returns, so a return inside an Effect or a callback is never read
 * as the page.
 * @param {any} fn
 * @param {(node: any) => any[]} jsxIn
 * @returns {any[]}
 */
function renderedJsx(fn, jsxIn) {
  const page = wrappedPage(fn) ?? fn;
  const last = returnedValue(page);
  // A page that ends in `if`/`else` or `switch` has no top-level return;
  // then every return it makes is the page.
  return last == null
    ? returnedValues(page).flatMap(value => jsxIn(value))
    : jsxIn(last);
}

/**
 * The layout values a raw element's inline style sets, such as
 * `padding: 16, maxWidth: 960`.
 * @param {any} opening
 * @param {string} source
 * @returns {string[]}
 */
function divStyle(opening, source) {
  const style = opening.attributes.find(
    (/** @type {any} */ a) =>
      a.type === 'JSXAttribute' && a.name.name === 'style',
  );
  const object = unwrapExpression(style?.value?.expression);
  if (object?.type !== 'ObjectExpression') return [];
  return object.properties
    .filter(
      (/** @type {any} */ p) =>
        p.type === 'ObjectProperty' &&
        DIV_STYLE_PROPS.some(name =>
          (keyName(p.key, p.computed) ?? '').startsWith(name),
        ),
    )
    .map(
      (/** @type {any} */ p) =>
        `${keyName(p.key, p.computed)}: ${source.slice(p.value.start, p.value.end).replace(/\s+/g, ' ')}`,
    );
}

/**
 * Outline the JSX the default export renders: each component with its own
 * layout props, a JSX-valued prop as a slot comment, and its children nested
 * below it.
 * @param {string} source
 * @returns {string}
 */
function extractSkeleton(source) {
  /** @type {any} */
  let file;
  try {
    file = parseTemplateSource(source, {errorRecovery: true});
  } catch {
    return '';
  }
  /** @type {WeakMap<object, {kind: string, node: any}>} */
  let refs;
  try {
    refs = referenceBindings(file);
  } catch {
    refs = new WeakMap();
  }
  const {jsxIn, pathOf} = jsxReader(refs);
  const roots = renderedJsx(defaultExportFunction(file.program), jsxIn);
  /** @type {string[]} */
  const out = [];
  let full = false;

  /** @param {string} line @param {number} depth */
  const emit = (line, depth) => {
    if (full) return;
    if (out.length >= MAX_LINES) {
      out.push('  '.repeat(depth) + '...');
      full = true;
      return;
    }
    out.push('  '.repeat(depth) + line);
  };

  /**
   * The elements a parent's children render, on the parent's path.
   * @param {any} parent
   */
  const childJsx = parent =>
    parent.children.flatMap((/** @type {any} */ c) => jsxIn(c, pathOf(parent)));

  /**
   * Whether a layout component (a structural one or a stack) sits at or below
   * `node`. A component that holds none prints as one line.
   * @param {any} node
   * @returns {boolean}
   */
  const holdsLayout = node => {
    if (node.type === 'JSXElement') {
      const name = elementName(node.openingElement.name).replace(
        /^XDS(?=[A-Z])/,
        '',
      );
      if (STRUCTURAL.has(name) || STACKS.has(name)) return true;
      const slotNodes = node.openingElement.attributes.flatMap(
        (/** @type {any} */ a) =>
          a.type === 'JSXAttribute' && a.value
            ? jsxIn(a.value, pathOf(node))
            : [],
      );
      if (slotNodes.some(holdsLayout)) return true;
    }
    return childJsx(node).some(holdsLayout);
  };

  /** @param {any} node @param {number} depth */
  const walk = (node, depth) => {
    if (full) return;
    if (node.type === 'JSXFragment') {
      for (const child of childJsx(node)) walk(child, depth);
      return;
    }
    const opening = node.openingElement;
    const authored = elementName(opening.name);
    const children = childJsx(node);
    if (!/^[A-Z]/.test(authored)) {
      const style = divStyle(opening, source);
      if (style.length > 0)
        emit(`/* ${authored}: ${style.join(', ')} */`, depth);
      for (const child of children) walk(child, depth);
      return;
    }
    const comp = authored.replace(/^XDS(?=[A-Z])/, '');
    /** @type {string[]} */
    const props = [];
    /** @type {Array<{name: string, nodes: any[]}>} */
    const slots = [];
    for (const attr of opening.attributes) {
      if (attr.type !== 'JSXAttribute') continue;
      const name = attr.name.type === 'JSXIdentifier' ? attr.name.name : '';
      const slotJsx = jsxIn(attr.value, pathOf(node));
      if (slotJsx.length > 0) {
        slots.push({name, nodes: slotJsx});
      } else if (SPATIAL_PROPS.has(name)) {
        // A value that holds JSX the outline does not read (a cell renderer
        // in a column list) prints as `name={…}`, so a tag stays one line.
        props.push(
          containsJsx(attr.value)
            ? `${name}={…}`
            : source.slice(attr.start, attr.end).replace(/\s+/g, ' '),
        );
      }
    }
    const propStr = props.length > 0 ? ' ' + props.join(' ') : '';
    const nested = [...slots.flatMap(slot => slot.nodes), ...children];
    const opens =
      nested.length > 0 &&
      (STRUCTURAL.has(comp) || STACKS.has(comp) || nested.some(holdsLayout));
    if (!opens) {
      emit(`<${comp}${propStr} />`, depth);
      return;
    }
    emit(`<${comp}${propStr}>`, depth);
    for (const slot of slots) {
      emit(`/* ${slot.name}: */`, depth + 1);
      for (const child of slot.nodes) walk(child, depth + 1);
    }
    if (slots.length > 0 && children.length > 0) {
      emit('/* children: */', depth + 1);
    }
    for (const child of children) walk(child, depth + 1);
    emit(`</${comp}>`, depth);
  };

  for (const root of roots) walk(root, 0);
  return out.join('\n');
}

/**
 * Build the `template.skeleton` envelope for an already-resolved template.
 * `match` may be undefined when `--skeleton` is run without a name — the same
 * "specify a template name" error the dispatcher's resolution would surface.
 * @param {import('../../../foundation/discovery/template-adapter.mjs').DiscoveredTemplate | undefined} match
 * @param {import('../../../foundation/discovery/template-adapter.mjs').DiscoveredTemplate[]} templates
 * @returns {import('../template.type.mjs').TemplateSkeletonResponse}
 */
export function templateSkeleton(match, templates) {
  if (!match) {
    throw new AstryxError(
      'Specify a template name for --skeleton',
      templates.map(t => ({name: t.dirName, reason: `${t.type} template`})),
      ERROR_CODES.ERR_UNKNOWN_TEMPLATE,
    );
  }
  if (!fs.existsSync(match.filePath)) {
    throw new AstryxError(
      `No source file found for template "${match.dirName}"`,
      undefined,
      ERROR_CODES.ERR_NO_SOURCE,
    );
  }
  // The skeleton outlines the source that template.show returns, so it never
  // names demo content that a copy replaces.
  const {source} = replaceTemplateDemos(
    fs.readFileSync(match.filePath, 'utf-8'),
  );
  return {
    type: 'template.skeleton',
    package: pkgOf(match),
    data: {
      template: match.dirName,
      description: match.description,
      components: componentsInSource(source),
      skeleton: extractSkeleton(source),
      isReady: match.isReady !== false,
    },
  };
}
