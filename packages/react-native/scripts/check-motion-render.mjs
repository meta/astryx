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
//   motion-layout-slot   an animated value in a style key that React Native 0.88's native driver does not animate
//                        (Libraries/Animated/NativeAnimatedAllowlist.js, with its feature flags at their defaults):
//                        width, height, margin, padding, position, flex, border widths, font metrics and the rest. The
//                        native driver logs "Style property '<key>' is not supported by native animated module"; the JS
//                        driver runs layout on the JS thread every frame. Inside `transform`, a key outside the
//                        supported transforms. The style of an `Animated.*` element or a createAnimatedComponent one:
//                        object literals in the prop, and `const` object literals of the same file it names.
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

function isRenderFunction(fn) {
  const name = functionName(fn);
  if (ts.isMethodDeclaration(fn))
    return name === 'render' && ts.isClassLike(fn.parent);
  return name !== null && (/^[A-Z]/.test(name) || /^use[A-Z0-9]/.test(name));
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
    if (isRenderFunction(parent)) return {owner: functionName(parent), once};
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
  const escaped = assign.left
    .getText(sf)
    .replace(/\s+/g, '')
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const guard = new RegExp(
    `(^|[^\\w.$!=])(${escaped}===?(null|undefined)|(null|undefined)===?${escaped}|!${escaped})($|[^\\w.$=])`,
  );
  let child = assign;
  for (
    let parent = assign.parent;
    parent && !isFunction(parent);
    child = parent, parent = parent.parent
  ) {
    if (
      ts.isIfStatement(parent) &&
      parent.thenStatement === child &&
      guard.test(parent.expression.getText(sf).replace(/\s+/g, ''))
    )
      return true;
  }
  return false;
}

/** Names the file binds to an animated node: `const x = <animated expression>` or `const x = useRef(<animated>).current`. */
function animatedNamesOf(sf) {
  const names = new Set();
  const visit = node => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer
    ) {
      let init = node.initializer;
      if (
        ts.isPropertyAccessExpression(init) &&
        init.name.text === 'current' &&
        ts.isCallExpression(init.expression) &&
        init.expression.arguments.length === 1
      )
        init = init.expression.arguments[0];
      if (isAnimatedExpression(init, sf, names)) names.add(node.name.text);
    }
    ts.forEachChild(node, visit);
  };
  // Twice, so `const b = a.interpolate(…)` after `const a = useAnimatedValue(0)` and its reverse order both count.
  visit(sf);
  visit(sf);
  return names;
}

function isAnimatedExpression(expression, sf, names) {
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
    } else if (ts.isIdentifier(node) && names.has(node.text)) found = true;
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
  const animatedNames = animatedNamesOf(sf);
  const animatedComponents = new Set();
  const constObjects = new Map();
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
      if (ts.isObjectLiteralExpression(node.initializer))
        constObjects.set(node.name.text, node.initializer);
    }
    ts.forEachChild(node, collect);
  };
  collect(sf);

  const styleObjects = (expression, out, seen) => {
    if (!expression) return out;
    if (ts.isObjectLiteralExpression(expression)) out.push(expression);
    else if (
      ts.isIdentifier(expression) &&
      constObjects.has(expression.text) &&
      !seen.has(expression.text)
    ) {
      seen.add(expression.text);
      out.push(constObjects.get(expression.text));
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
                    isAnimatedExpression(entry.initializer, sf, animatedNames)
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
              isAnimatedExpression(value, sf, animatedNames)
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
    `check-motion-render: ${result.scanned} files, ${result.hits.length} allowed hit(s), no motion value read, subscribed or created in render, none in a layout style key\n`,
  );
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main(process.argv.slice(2));
