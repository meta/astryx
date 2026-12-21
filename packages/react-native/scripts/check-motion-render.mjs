#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Motion values stay out of render. An Animated node is a UI-thread value; React render is pure. Three rules, each with
// its own allowlist (scripts/motion-<rule>-allowlist.json). Run by `npm run check:motion-render`, a step of `check:source`.
//
//   motion-render-read   in render: `x.__getValue()`, `x._value`, or `x.addListener(`. On the native
//                        driver a value's JavaScript reading moves only while a listener is attached, so a render read
//                        can be stale; the React Compiler can also keep a render's read across renders. A subscription
//                        made in render leaks under Strict Mode and concurrent rendering, whatever it subscribes to.
//   motion-render-create in render: `new Animated.Value|ValueXY|Color(` outside a lazy initializer (`if (r.current ===
//                        null) r.current = new …`, `r.current ??= new …`, a useMemo / useState / useReducer
//                        initializer). A bare creation resets
//                        the value (and its animation) on every render; `useRef(new …)` builds and drops one per render.
//                        Use React Native's useAnimatedValue / useAnimatedValueXY, or a lazy initializer.
//   motion-layout-slot   an animated value this file makes (new Animated.*, useAnimatedValue, Animated math or
//                        interpolate: bound by `const` directly, through a useMemo / useState initializer or a lazily
//                        set ref) in a style key that React Native 0.88's native driver does not animate
//                        (Libraries/Animated/NativeAnimatedAllowlist.js, with its feature flags at their defaults):
//                        width, height, margin, padding, position, flex, border widths, font metrics and the rest. The
//                        native driver logs "Style property '<key>' is not supported by native animated module"; the JS
//                        driver runs layout on the JS thread every frame. Inside `transform`, a key outside the
//                        supported transforms. The style of an `Animated.*` element or a createAnimatedComponent one
//                        made in this file: object literals in the prop, and `const` object literals of the same file
//                        it names (by scope). Not seen: a value from props or another module's hook, an animated
//                        component made in another module, a spread (`{...pos.getLayout()}`) or a style a call returns.
//
// Render is the body of a component or hook (a Capitalized function, a `memo` or `forwardRef` callback taking its
// variable's name, a `use…` hook, or a class's `render()` method) together with the callbacks that run during it:
// `useMemo` / `useState` / `useReducer` initializers, array iteration (`.map(…)`, `Array.from(x, fn)`) and
// immediately invoked functions. Creation in a `useMemo` / `useState` / `useReducer` initializer is a lazy initializer
// and passes. An effect, an event handler or a callback a hook keeps (`useCallback`) runs later: code in it passes.
//
// An allowlist entry names a file (or one declaration of it: `within`, with `block` describing it for the reader) and a
// one-sentence reason a reviewer accepted. Entries never name line numbers. An entry whose file (or declaration) no
// longer has a hit of its rule fails, so the list stays true. Failures name file:line, the rule and the fix.
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';

const here = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(here, '..');

export const RULES = [
  'motion-render-read',
  'motion-render-create',
  'motion-layout-slot',
];
export const allowlistPath = rule =>
  path.join(PACKAGE_ROOT, 'scripts', `${rule}-allowlist.json`);

const SCOPE_ROOTS = ['src', 'platform/src'];
const FILES = /\.(ts|tsx|js|jsx)$/;
const SKIP =
  /(\.test\.|\.typecheck\.|\.contract\.|\.fixtures?\.|__tests__|\/examples?\/|\.examples?\.|\.generated\.|\.d\.ts$)/;

// React Native 0.88 Libraries/Animated/NativeAnimatedAllowlist.js with its feature flags at their defaults
// (useSharedAnimatedBackend and shouldUseAnimatedObjectForTransform off). check-motion-render.test.mjs compares these
// with the installed file.
export const SUPPORTED_STYLES = new Set([
  'backgroundColor',
  'borderBottomColor',
  'borderColor',
  'borderEndColor',
  'borderLeftColor',
  'borderRightColor',
  'borderStartColor',
  'borderTopColor',
  'color',
  'tintColor',
  'borderBottomEndRadius',
  'borderBottomLeftRadius',
  'borderBottomRightRadius',
  'borderBottomStartRadius',
  'borderEndEndRadius',
  'borderEndStartRadius',
  'borderRadius',
  'borderTopEndRadius',
  'borderTopLeftRadius',
  'borderTopRightRadius',
  'borderTopStartRadius',
  'borderStartEndRadius',
  'borderStartStartRadius',
  'elevation',
  'opacity',
  'filter',
  'transform',
  'zIndex',
  'shadowOpacity',
  'shadowRadius',
  'scaleX',
  'scaleY',
  'translateX',
  'translateY',
]);
export const SUPPORTED_TRANSFORMS = new Set([
  'translateX',
  'translateY',
  'scale',
  'scaleX',
  'scaleY',
  'rotate',
  'rotateX',
  'rotateY',
  'rotateZ',
  'perspective',
  'skewX',
  'skewY',
]);

/** The installed react-native's allowlist source (for the drift test). */
export function installedAllowlistSource() {
  const require = createRequire(path.join(PACKAGE_ROOT, 'package.json'));
  const root = path.dirname(require.resolve('react-native/package.json'));
  return fs.readFileSync(
    path.join(root, 'Libraries', 'Animated', 'NativeAnimatedAllowlist.js'),
    'utf8',
  );
}

const FIX = {
  'motion-render-read':
    "read the value where it is used (an effect, a callback, an Animated listener set up in an effect), never in render; on the native driver read it natively (stopAnimation's callback)",
  'motion-render-create':
    "use React Native's useAnimatedValue / useAnimatedValueXY, or a lazy initializer (useState(() => new …), or `if (ref.current === null) ref.current = new …`)",
  'motion-layout-slot':
    'animate a transform (translate, scale) or opacity instead; a layout change that must follow motion goes to a native host',
};

const isFunction = node =>
  ts.isFunctionDeclaration(node) ||
  ts.isFunctionExpression(node) ||
  ts.isArrowFunction(node) ||
  ts.isMethodDeclaration(node) ||
  ts.isGetAccessorDeclaration(node) ||
  ts.isSetAccessorDeclaration(node) ||
  ts.isConstructorDeclaration(node);

function functionName(fn) {
  if (
    (ts.isFunctionDeclaration(fn) ||
      ts.isFunctionExpression(fn) ||
      ts.isMethodDeclaration(fn)) &&
    fn.name &&
    ts.isIdentifier(fn.name)
  )
    return fn.name.text;
  let parent = fn.parent;
  // memo(fn), forwardRef(fn), React.memo(React.forwardRef(fn)): the variable the call is assigned to names it.
  while (parent && ts.isCallExpression(parent)) parent = parent.parent;
  if (
    parent &&
    ts.isVariableDeclaration(parent) &&
    ts.isIdentifier(parent.name)
  )
    return parent.name.text;
  if (parent && ts.isPropertyAssignment(parent) && ts.isIdentifier(parent.name))
    return parent.name.text;
  return null;
}

/** `export default function () {…}`, `export default () => …`, `export default memo(() => …)`: an unnamed component. */
function isDefaultExport(fn) {
  if (ts.isFunctionDeclaration(fn))
    return (fn.modifiers ?? []).some(
      m => m.kind === ts.SyntaxKind.DefaultKeyword,
    );
  let parent = fn.parent;
  while (
    parent &&
    (ts.isCallExpression(parent) || ts.isParenthesizedExpression(parent))
  )
    parent = parent.parent;
  return Boolean(parent && ts.isExportAssignment(parent));
}

function isRenderFunction(fn) {
  const name = functionName(fn);
  if (ts.isMethodDeclaration(fn))
    return name === 'render' && ts.isClassLike(fn.parent);
  if (name === null) return isDefaultExport(fn);
  return /^[A-Z]/.test(name) || /^use[A-Z0-9]/.test(name);
}

// Callbacks that run during render, as part of it: `useMemo` / `useState` / `useReducer` initializers, array
// iteration (`.map(…)` and the like, `Array.from(x, fn)`), and an immediately invoked function. Creation is allowed in
// the first group, which runs once and keeps its result (a lazy initializer); a read or a subscription is not.
const RENDER_ONCE_HOOKS = /^(React\.)?(useMemo|useState|useReducer)$/;
const RENDER_ITERATION =
  /^(map|forEach|filter|flatMap|reduce|reduceRight|some|every|find|findIndex|findLast|findLastIndex)$/;

/** How a function runs: 'once' (a useMemo / useState / useReducer initializer), 'inline' (iteration, IIFE), or null. */
function renderCallbackKind(fn, sf) {
  let parent = fn.parent;
  let callee = fn;
  while (parent && ts.isParenthesizedExpression(parent)) {
    callee = parent;
    parent = parent.parent;
  }
  if (!parent || !ts.isCallExpression(parent)) return null;
  if (parent.expression === callee) return 'inline';
  if (!parent.arguments.includes(fn)) return null;
  const name = parent.expression.getText(sf);
  if (RENDER_ONCE_HOOKS.test(name)) return 'once';
  if (
    ts.isPropertyAccessExpression(parent.expression) &&
    RENDER_ITERATION.test(parent.expression.name.text)
  )
    return 'inline';
  if (name === 'Array.from' && parent.arguments[1] === fn) return 'inline';
  return null;
}

/**
 * The component or hook whose render runs `node` (directly in its body, or through a callback that runs during render,
 * renderCallbackKind), with whether such a callback is a lazy initializer (`once`); null when `node` runs later (an
 * effect, an event handler, a callback a hook keeps) or outside a component.
 */
function renderOwnerOf(node, sf) {
  let once = false;
  let parent = node.parent;
  for (;;) {
    while (parent && !isFunction(parent)) parent = parent.parent;
    if (!parent) return null;
    if (isRenderFunction(parent))
      return {owner: functionName(parent) ?? 'the default export', once};
    const kind = renderCallbackKind(parent, sf);
    if (kind === null) return null;
    if (kind === 'once') once = true;
    parent = parent.parent;
  }
}

const ANIMATED_NEW = /^Animated\.(Value|ValueXY|Color)$/;
const ANIMATED_MATH =
  /^Animated\.(add|subtract|multiply|divide|modulo|diffClamp)$/;
const ANIMATED_HOOKS = /^(useAnimatedValue|useAnimatedValueXY)$/;

/**
 * A lazy initializer of a ref: `if (r.current === null) r.current = new …` (`== null`, `=== undefined`, `!r.current`;
 * the assignment in the then-branch), or `r.current ??= new …`.
 */
function isLazyInit(node, sf) {
  const assign = node.parent;
  if (!assign || !ts.isBinaryExpression(assign) || assign.right !== node)
    return false;
  if (
    !ts.isPropertyAccessExpression(assign.left) ||
    assign.left.name.text !== 'current'
  )
    return false;
  if (assign.operatorToken.kind === ts.SyntaxKind.QuestionQuestionEqualsToken)
    return true;
  if (assign.operatorToken.kind !== ts.SyntaxKind.EqualsToken) return false;
  const target = assign.left.getText(sf).replace(/\s+/g, '');
  let child = assign;
  for (
    let parent = assign.parent;
    parent && !isFunction(parent);
    child = parent, parent = parent.parent
  ) {
    if (
      ts.isIfStatement(parent) &&
      parent.thenStatement === child &&
      isNullGuard(parent.expression, target, sf)
    )
      return true;
  }
  return false;
}

const stripParens = expression => {
  while (ts.isParenthesizedExpression(expression))
    expression = expression.expression;
  return expression;
};
const isNullish = (expression, sf) => {
  const e = stripParens(expression);
  return (
    e.kind === ts.SyntaxKind.NullKeyword ||
    (ts.isIdentifier(e) && e.text === 'undefined') ||
    e.getText(sf) === 'void 0'
  );
};

/** A condition that holds only when `target` is null or undefined: `target === null` (`==`, `undefined`), `!target`, or a `&&` chain holding one. */
function isNullGuard(condition, target, sf) {
  const e = stripParens(condition);
  const same = node =>
    stripParens(node).getText(sf).replace(/\s+/g, '') === target;
  if (ts.isBinaryExpression(e)) {
    const op = e.operatorToken.kind;
    if (op === ts.SyntaxKind.AmpersandAmpersandToken)
      return (
        isNullGuard(e.left, target, sf) || isNullGuard(e.right, target, sf)
      );
    if (
      op === ts.SyntaxKind.EqualsEqualsEqualsToken ||
      op === ts.SyntaxKind.EqualsEqualsToken
    )
      return (
        (same(e.left) && isNullish(e.right, sf)) ||
        (same(e.right) && isNullish(e.left, sf))
      );
    return false;
  }
  return (
    ts.isPrefixUnaryExpression(e) &&
    e.operator === ts.SyntaxKind.ExclamationToken &&
    same(e.operand)
  );
}

/** The expression a lazy initializer function returns: `() => expr`, or the `return expr` statements of its body. */
function returnedExpressions(fn) {
  if (!fn || !(ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)))
    return [];
  if (!ts.isBlock(fn.body)) return [fn.body];
  const out = [];
  const visit = node => {
    if (ts.isReturnStatement(node) && node.expression)
      out.push(node.expression);
    if (!isFunction(node)) ts.forEachChild(node, visit);
  };
  ts.forEachChild(fn.body, visit);
  return out;
}

/**
 * Resolves an identifier to the declaration it names in this file (a `const` / `let` / `var` binding, an array or
 * object binding's element, or a parameter), by its scopes: so two functions that each bind `top` are told apart.
 */
function makeResolver(sf) {
  const scopes = new Map();
  const declare = (scope, name, decl) => {
    if (!scopes.has(scope)) scopes.set(scope, new Map());
    scopes.get(scope).set(name, decl);
  };
  const isScope = node =>
    ts.isBlock(node) ||
    ts.isSourceFile(node) ||
    isFunction(node) ||
    ts.isForStatement(node) ||
    ts.isForOfStatement(node) ||
    ts.isForInStatement(node) ||
    ts.isCaseBlock(node);
  const scopeOf = node => {
    let parent = node.parent;
    while (parent && !isScope(parent)) parent = parent.parent;
    return parent;
  };
  const bindNames = (name, decl, scope) => {
    if (ts.isIdentifier(name)) declare(scope, name.text, decl);
    else if (ts.isArrayBindingPattern(name) || ts.isObjectBindingPattern(name))
      for (const element of name.elements)
        if (ts.isBindingElement(element))
          bindNames(element.name, element, scope);
  };
  const visit = node => {
    if (ts.isVariableDeclaration(node))
      bindNames(node.name, node, scopeOf(node));
    else if (ts.isParameter(node)) bindNames(node.name, node, node.parent);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return identifier => {
    for (let node = identifier.parent; node; node = node.parent) {
      const found = scopes.get(node)?.get(identifier.text);
      if (found) return found;
    }
    return null;
  };
}

/**
 * The declarations in this file bound to an animated node, and the refs whose `.current` holds one: `const x =
 * <animated expression>`, `const x = useRef(<animated>).current`, `const x = useMemo(() => <animated>, …)`, `const [x] =
 * useState(() => <animated>)`, and a ref `r` with `r.current = <animated>` (a lazy initializer) or `const r =
 * useRef(<animated>)`. Values from props or from another module's hooks are not seen.
 */
function animatedNamesOf(sf) {
  const ctx = {names: new Set(), refs: new Set(), resolve: makeResolver(sf)};
  const lazyHook = /^(React\.)?(useMemo|useState)$/;
  const visit = node => {
    if (ts.isVariableDeclaration(node) && node.initializer) {
      let init = stripParens(node.initializer);
      if (
        ts.isPropertyAccessExpression(init) &&
        init.name.text === 'current' &&
        ts.isCallExpression(init.expression) &&
        init.expression.arguments.length === 1
      )
        init = init.expression.arguments[0];
      let animated = isAnimatedExpression(init, sf, ctx);
      if (
        !animated &&
        ts.isCallExpression(init) &&
        lazyHook.test(init.expression.getText(sf))
      ) {
        const first = init.arguments[0];
        animated = (
          first && isFunction(first)
            ? returnedExpressions(first)
            : first
              ? [first]
              : []
        ).some(e => isAnimatedExpression(e, sf, ctx));
      }
      if (animated) {
        if (ts.isIdentifier(node.name)) ctx.names.add(node);
        else if (
          ts.isArrayBindingPattern(node.name) &&
          node.name.elements[0] &&
          ts.isBindingElement(node.name.elements[0])
        )
          ctx.names.add(node.name.elements[0]);
      }
      if (
        ts.isIdentifier(node.name) &&
        ts.isCallExpression(init) &&
        /^(React\.)?useRef$/.test(init.expression.getText(sf)) &&
        init.arguments[0] &&
        isAnimatedExpression(init.arguments[0], sf, ctx)
      )
        ctx.refs.add(node);
    }
    if (
      ts.isBinaryExpression(node) &&
      (node.operatorToken.kind === ts.SyntaxKind.EqualsToken ||
        node.operatorToken.kind ===
          ts.SyntaxKind.QuestionQuestionEqualsToken) &&
      ts.isPropertyAccessExpression(node.left) &&
      node.left.name.text === 'current' &&
      ts.isIdentifier(node.left.expression) &&
      isAnimatedExpression(node.right, sf, ctx)
    ) {
      const decl = ctx.resolve(node.left.expression);
      if (decl) ctx.refs.add(decl);
    }
    ts.forEachChild(node, visit);
  };
  // Twice, so a name bound after its use (`const b = a.interpolate(…)` above `const a = …`) counts too.
  visit(sf);
  visit(sf);
  return ctx;
}

/** Whether an identifier reads a variable: not a property name (`a.name`), an object key (`{name: …}`) or a label. */
function isReference(identifier) {
  const parent = identifier.parent;
  if (!parent) return true;
  if (ts.isPropertyAccessExpression(parent) && parent.name === identifier)
    return false;
  if (
    (ts.isPropertyAssignment(parent) ||
      ts.isMethodDeclaration(parent) ||
      ts.isPropertyDeclaration(parent) ||
      ts.isGetAccessorDeclaration(parent) ||
      ts.isSetAccessorDeclaration(parent)) &&
    parent.name === identifier
  )
    return false;
  if (ts.isBindingElement(parent) && parent.propertyName === identifier)
    return false;
  if (
    (ts.isLabeledStatement(parent) || ts.isBreakOrContinueStatement(parent)) &&
    parent.label === identifier
  )
    return false;
  if (ts.isJsxAttribute(parent) && parent.name === identifier) return false;
  return true;
}

const NO_NAMES = {names: new Set(), refs: new Set(), resolve: () => null};

function isAnimatedExpression(expression, sf, ctx = NO_NAMES) {
  let found = false;
  const visit = node => {
    if (found) return;
    if (
      ts.isNewExpression(node) &&
      ANIMATED_NEW.test(node.expression.getText(sf))
    )
      found = true;
    else if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(sf);
      if (ANIMATED_MATH.test(callee) || ANIMATED_HOOKS.test(callee))
        found = true;
      else if (
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'interpolate'
      )
        found = true;
    } else if (
      ts.isIdentifier(node) &&
      isReference(node) &&
      ctx.names.has(ctx.resolve(node))
    )
      found = true;
    else if (
      ts.isPropertyAccessExpression(node) &&
      node.name.text === 'current' &&
      ts.isIdentifier(node.expression) &&
      ctx.refs.has(ctx.resolve(node.expression))
    )
      found = true;
    if (!found && !isFunction(node)) ts.forEachChild(node, visit);
  };
  visit(expression);
  return found;
}

const keyOf = (property, sf) => {
  if (!property.name) return null;
  if (
    ts.isIdentifier(property.name) ||
    ts.isStringLiteral(property.name) ||
    ts.isNumericLiteral(property.name)
  )
    return property.name.text;
  return property.name.getText(sf);
};

/** Hits in one file's source: [{rule, line, detail, node}]. */
export function hitsIn(source, fileName = 'file.tsx') {
  const sf = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    true,
    /\.(tsx|jsx)$/.test(fileName) ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const hits = [];
  const line = node =>
    sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
  const animated = animatedNamesOf(sf);
  const animatedComponents = new Set();
  const constObjectOf = identifier => {
    const decl = animated.resolve(identifier);
    return decl &&
      ts.isVariableDeclaration(decl) &&
      decl.initializer &&
      ts.isObjectLiteralExpression(stripParens(decl.initializer))
      ? stripParens(decl.initializer)
      : null;
  };
  const collect = node => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer
    ) {
      if (
        ts.isCallExpression(node.initializer) &&
        /^Animated\.createAnimatedComponent$/.test(
          node.initializer.expression.getText(sf),
        )
      )
        animatedComponents.add(node.name.text);
    }
    ts.forEachChild(node, collect);
  };
  collect(sf);

  const styleObjects = (expression, out, seen) => {
    if (!expression) return out;
    if (ts.isObjectLiteralExpression(expression)) out.push(expression);
    else if (
      ts.isIdentifier(expression) &&
      constObjectOf(expression) &&
      !seen.has(constObjectOf(expression))
    ) {
      seen.add(constObjectOf(expression));
      out.push(constObjectOf(expression));
    } else if (ts.isArrayLiteralExpression(expression))
      expression.elements.forEach(element => styleObjects(element, out, seen));
    else if (ts.isConditionalExpression(expression)) {
      styleObjects(expression.whenTrue, out, seen);
      styleObjects(expression.whenFalse, out, seen);
    } else if (ts.isBinaryExpression(expression)) {
      styleObjects(expression.left, out, seen);
      styleObjects(expression.right, out, seen);
    } else if (
      ts.isParenthesizedExpression(expression) ||
      ts.isAsExpression(expression) ||
      ts.isSatisfiesExpression?.(expression) ||
      ts.isNonNullExpression(expression)
    )
      styleObjects(expression.expression, out, seen);
    else if (ts.isJsxExpression(expression))
      styleObjects(expression.expression, out, seen);
    return out;
  };

  const visit = node => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression)
    ) {
      const method = node.expression.name.text;
      if (method === '__getValue' || method === 'addListener') {
        const render = renderOwnerOf(node, sf);
        if (render)
          hits.push({
            rule: 'motion-render-read',
            line: line(node),
            detail: `${render.owner} calls ${node.expression.expression.getText(sf)}.${method}(…) in render`,
            node,
          });
      }
    }
    if (
      ts.isPropertyAccessExpression(node) &&
      node.name.text === '_value' &&
      !(ts.isCallExpression(node.parent) && node.parent.expression === node)
    ) {
      const render = renderOwnerOf(node, sf);
      if (render)
        hits.push({
          rule: 'motion-render-read',
          line: line(node),
          detail: `${render.owner} reads ${node.getText(sf)} in render`,
          node,
        });
    }
    if (
      ts.isNewExpression(node) &&
      ANIMATED_NEW.test(node.expression.getText(sf))
    ) {
      const render = renderOwnerOf(node, sf);
      if (render && !render.once && !isLazyInit(node, sf))
        hits.push({
          rule: 'motion-render-create',
          line: line(node),
          detail: `${render.owner} creates new ${node.expression.getText(sf)}(…) in render`,
          node,
        });
    }
    if (
      ts.isJsxAttribute(node) &&
      node.name.getText(sf) === 'style' &&
      node.initializer
    ) {
      const tag = node.parent.parent.tagName.getText(sf);
      if (/^Animated\.[A-Z]/.test(tag) || animatedComponents.has(tag)) {
        for (const object of styleObjects(node.initializer, [], new Set())) {
          for (const property of object.properties) {
            if (
              !ts.isPropertyAssignment(property) &&
              !ts.isShorthandPropertyAssignment(property)
            )
              continue;
            const key = keyOf(property, sf);
            const value = ts.isPropertyAssignment(property)
              ? property.initializer
              : property.name;
            if (key === 'transform') {
              if (!ts.isArrayLiteralExpression(value)) continue;
              for (const element of value.elements) {
                if (!ts.isObjectLiteralExpression(element)) continue;
                for (const entry of element.properties) {
                  if (!ts.isPropertyAssignment(entry)) continue;
                  const transform = keyOf(entry, sf);
                  if (
                    !SUPPORTED_TRANSFORMS.has(transform) &&
                    isAnimatedExpression(entry.initializer, sf, animated)
                  )
                    hits.push({
                      rule: 'motion-layout-slot',
                      line: line(entry),
                      detail: `<${tag}> animates transform ${transform}, which the native driver does not animate`,
                      node: entry,
                    });
                }
              }
            } else if (
              key !== null &&
              !SUPPORTED_STYLES.has(key) &&
              isAnimatedExpression(value, sf, animated)
            ) {
              hits.push({
                rule: 'motion-layout-slot',
                line: line(property),
                detail: `<${tag}> animates style ${key}, which the native driver does not animate`,
                node: property,
              });
            }
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return {hits, sf};
}

/** The names of the declarations (`const`/`let`/`var`, `function`, class methods) around `node`. */
function enclosingDeclarations(node) {
  const names = new Set();
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (
      (ts.isVariableDeclaration(parent) ||
        ts.isFunctionDeclaration(parent) ||
        ts.isMethodDeclaration(parent) ||
        ts.isClassDeclaration(parent)) &&
      parent.name &&
      ts.isIdentifier(parent.name)
    )
      names.add(parent.name.text);
  }
  return names;
}

function walk(dir, out) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') walk(full, out);
    } else if (
      FILES.test(entry.name) &&
      !SKIP.test(full.split(path.sep).join('/'))
    )
      out.push(full);
  }
  return out;
}

export function readAllowlist(rule, file = allowlistPath(rule)) {
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  const entries = Array.isArray(parsed.entries) ? parsed.entries : [];
  const problems = [];
  const name = path.basename(file);
  for (const entry of entries) {
    if (typeof entry.path !== 'string' || entry.path.length === 0)
      problems.push(`${name}: an entry has no "path"`);
    if (entry.lines !== undefined)
      problems.push(
        `${name}: "${entry.path}" "lines" is not a key: name the declaration the hits sit in with "within"`,
      );
    if (
      entry.within !== undefined &&
      !(
        typeof entry.within === 'string' &&
        /^[A-Za-z_$][\w$]*$/.test(entry.within)
      )
    )
      problems.push(
        `${name}: "${entry.path}" "within" must be the name of a declaration in the file`,
      );
    if (entry.block !== undefined && entry.within === undefined)
      problems.push(
        `${name}: "${entry.path}" "block" describes a declaration: name it with "within"`,
      );
    if (
      typeof entry.reason !== 'string' ||
      entry.reason.trim().split(/\s+/).length < 6 ||
      !/[.!]$/.test(entry.reason.trim())
    )
      problems.push(
        `${name}: "${entry.path}" needs a one-sentence reason (at least six words, ending in a full stop)`,
      );
  }
  return {entries, problems};
}

/**
 * Checks src/** and platform/src/** under `root`. `allowlists` maps each rule to {entries, problems} (read from the
 * repository when absent). Returns {failures: string[], scanned: number, hits: [{path, rule, line, detail}]}.
 */
export function check({root = PACKAGE_ROOT, allowlists} = {}) {
  const lists = Object.fromEntries(
    RULES.map(rule => [rule, allowlists?.[rule] ?? readAllowlist(rule)]),
  );
  const failures = RULES.flatMap(rule => lists[rule].problems ?? []);
  const entries = RULES.flatMap(rule =>
    lists[rule].entries
      .filter(
        entry =>
          typeof entry.path === 'string' &&
          entry.lines === undefined &&
          (entry.within === undefined ||
            (typeof entry.within === 'string' &&
              /^[A-Za-z_$][\w$]*$/.test(entry.within))),
      )
      .map(entry => ({...entry, rule, used: false})),
  );
  const all = [];
  const files = [];
  for (const dir of SCOPE_ROOTS) walk(path.join(root, dir), files);
  for (const file of files.sort()) {
    const relative = path.relative(root, file).split(path.sep).join('/');
    const {hits} = hitsIn(fs.readFileSync(file, 'utf8'), file);
    for (const hit of hits) {
      all.push({
        path: relative,
        rule: hit.rule,
        line: hit.line,
        detail: hit.detail,
      });
      const declarations = enclosingDeclarations(hit.node);
      const entry = entries.find(
        item =>
          item.rule === hit.rule &&
          item.path === relative &&
          (item.within === undefined || declarations.has(item.within)),
      );
      if (entry) {
        entry.used = true;
        continue;
      }
      failures.push(
        `${relative}:${hit.line}: ${hit.rule} — ${hit.detail}. Fix: ${FIX[hit.rule]}; a true exception goes in scripts/${hit.rule}-allowlist.json with its reason.`,
      );
    }
  }
  for (const entry of entries) {
    if (entry.used) continue;
    const where = entry.within
      ? `"${entry.path}" (within ${entry.within}${entry.block ? `: ${entry.block}` : ''})`
      : `"${entry.path}"`;
    failures.push(
      `scripts/${entry.rule}-allowlist.json: ${where} no longer has a ${entry.rule} hit${entry.within ? ' there' : ''} (or is gone) — remove the entry.`,
    );
  }
  return {failures, scanned: files.length, hits: all};
}

function main(argv) {
  const result = check();
  if (argv.includes('--list'))
    for (const hit of result.hits)
      process.stdout.write(
        `${hit.path}:${hit.line}: ${hit.rule} — ${hit.detail}\n`,
      );
  if (result.failures.length) {
    for (const failure of result.failures) process.stderr.write(`${failure}\n`);
    process.stderr.write(
      `check-motion-render: ${result.failures.length} problem(s) in ${result.scanned} files\n`,
    );
    process.exit(1);
  }
  process.stdout.write(
    `check-motion-render: ${result.scanned} files, ${result.hits.length} allowed hit(s): no Animated read, subscription or new value in render; no same-file animated value in a layout key of the styles it reads\n`,
  );
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main(process.argv.slice(2));
