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
import {parseTemplateSource} from '../../../foundation/discovery/template-source-tree.mjs';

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

/** @param {any} node */
const isJsx = node =>
  node?.type === 'JSXElement' || node?.type === 'JSXFragment';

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

const SKIPPED_KEYS = new Set([
  'loc',
  'leadingComments',
  'trailingComments',
  'innerComments',
]);

/** Initializers a name can stand for in the skeleton: JSX, or a choice of it. */
const JSX_HOLDERS = new Set([
  'JSXElement',
  'JSXFragment',
  'ConditionalExpression',
  'LogicalExpression',
]);

/**
 * A reader of the outermost JSX nodes inside an expression, such as the
 * element a `.map()` callback or a `cond && <X />` returns. A name bound by a
 * `const` to JSX, such as `const sideNav = <SideNav />`, reads as that JSX.
 * @param {Map<string, any>} bindings `const` initializers by name
 * @returns {(node: any) => any[]}
 */
function jsxReader(bindings) {
  /** @type {Set<string>} */
  const following = new Set();
  /**
   * @param {any} node
   * @returns {any[]}
   */
  const jsxIn = node => {
    if (node == null || typeof node !== 'object') return [];
    if (Array.isArray(node)) return node.flatMap(jsxIn);
    if (isJsx(node)) return [node];
    if (node.type === 'Identifier') {
      const init = bindings.get(node.name);
      if (!init || following.has(node.name)) return [];
      following.add(node.name);
      const found = jsxIn(init);
      following.delete(node.name);
      return found;
    }
    if (node.type === 'MemberExpression' && !node.computed) {
      return jsxIn(node.object);
    }
    /** @type {any[]} */
    const found = [];
    for (const [key, value] of Object.entries(node)) {
      if (SKIPPED_KEYS.has(key)) continue;
      if (key === 'key' && node.type === 'ObjectProperty' && !node.computed)
        continue;
      if (value && typeof value === 'object') found.push(...jsxIn(value));
    }
    return found;
  };
  return jsxIn;
}

/**
 * The `const` names in `statements` bound to JSX, with their initializers.
 * @param {any[]} statements
 * @param {Map<string, any>} into
 */
function collectJsxBindings(statements, into) {
  for (const statement of statements) {
    const node =
      statement.type === 'ExportNamedDeclaration'
        ? statement.declaration
        : statement;
    if (node?.type !== 'VariableDeclaration' || node.kind !== 'const') continue;
    for (const declarator of node.declarations) {
      if (
        declarator.id.type === 'Identifier' &&
        JSX_HOLDERS.has(declarator.init?.type)
      ) {
        into.set(declarator.id.name, declarator.init);
      }
    }
  }
}

/**
 * The function that `export default` names: a declaration, or an identifier
 * bound to a function or arrow function in the module.
 * @param {any} program
 * @returns {any}
 */
function defaultExportFunction(program) {
  const exported = program.body.find(
    (/** @type {any} */ n) => n.type === 'ExportDefaultDeclaration',
  )?.declaration;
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
      if (found) return found.init;
    }
  }
  return null;
}

/**
 * The JSX the default export renders: the argument of the last return
 * statement in its own body, so a return inside an Effect or a callback is
 * never read as the page.
 * @param {any} fn
 * @param {Map<string, any>} bindings module `const` initializers; the
 *   function's own are added
 * @returns {{roots: any[], jsxIn: (node: any) => any[]}}
 */
function renderedJsx(fn, bindings) {
  const body = fn?.type === 'CallExpression' ? fn.arguments[0]?.body : fn?.body;
  if (body?.type === 'BlockStatement') collectJsxBindings(body.body, bindings);
  const jsxIn = jsxReader(bindings);
  if (!body) return {roots: [], jsxIn};
  if (body.type !== 'BlockStatement') return {roots: jsxIn(body), jsxIn};
  const returns = body.body.filter(
    (/** @type {any} */ n) => n.type === 'ReturnStatement' && n.argument,
  );
  return {roots: jsxIn(returns.at(-1)?.argument), jsxIn};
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
  const object = style?.value?.expression;
  if (object?.type !== 'ObjectExpression') return [];
  return object.properties
    .filter(
      (/** @type {any} */ p) =>
        p.type === 'ObjectProperty' &&
        DIV_STYLE_PROPS.some(name =>
          (p.key.name ?? p.key.value ?? '').startsWith(name),
        ),
    )
    .map(
      (/** @type {any} */ p) =>
        `${p.key.name ?? p.key.value}: ${source.slice(p.value.start, p.value.end)}`,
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
  /** @type {Map<string, any>} */
  const bindings = new Map();
  collectJsxBindings(file.program.body, bindings);
  const {roots, jsxIn} = renderedJsx(
    defaultExportFunction(file.program),
    bindings,
  );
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

  /** @param {any[]} children */
  const childJsx = children =>
    children.flatMap((/** @type {any} */ c) =>
      isJsx(c)
        ? [c]
        : c.type === 'JSXExpressionContainer'
          ? jsxIn(c.expression)
          : [],
    );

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
          a.type === 'JSXAttribute' && a.value ? jsxIn(a.value) : [],
      );
      if (slotNodes.some(holdsLayout)) return true;
    }
    return childJsx(node.children).some(holdsLayout);
  };

  /** @param {any} node @param {number} depth */
  const walk = (node, depth) => {
    if (full) return;
    if (node.type === 'JSXFragment') {
      for (const child of childJsx(node.children)) walk(child, depth);
      return;
    }
    const opening = node.openingElement;
    const authored = elementName(opening.name);
    const children = childJsx(node.children);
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
      const expression = attr.value?.expression;
      const slotJsx = expression
        ? jsxIn(expression)
        : isJsx(attr.value)
          ? [attr.value]
          : [];
      if (slotJsx.length > 0 && !SPATIAL_PROPS.has(name)) {
        slots.push({name, nodes: slotJsx});
      } else if (SPATIAL_PROPS.has(name)) {
        props.push(source.slice(attr.start, attr.end).replace(/\s+/g, ' '));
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
