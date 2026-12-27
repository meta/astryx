#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// slice-in-loop (Hermes slice audit): no copy of the rest of a string per iteration.
//
// V8 answers `str.slice(i)` with a view into the string; Hermes copies it. A scanner that slices off the rest of its input
// once per token is linear under Jest and quadratic on a phone (the CodeBlock lexer: a 5,000-line fence mounted in 3 s on
// the iPhone Air simulator). Match at an index instead: a sticky regex (`/…/y` with `lastIndex`), `startsWith(s, i)`,
// `indexOf(s, i)`, or index-based scanning.
//
// Flags `X.slice(i)`, `X.substring(i)`, `X.substr(i)` (and `X.slice(i, X.length)`): a copy that runs to the end of `X`,
//   - inside a loop of the same function (for, for-in, for-of, while, do) when `X` is declared outside that loop and the
//     start changes per iteration (it reads a name the loop assigns or declares, or `X` itself is reassigned in it); or
//   - passed (directly or inside an argument) to a call of the function it sits in, when `X` is one of its parameters
//     (`parse(s.slice(n))`: each level copies the rest again).
// A copy the loop leaves right after (its block then breaks, returns or throws) runs once and is fine.
//   - `X = X.slice(…)` (any range) inside such a loop: the string is copied again on every pass (a tail trimmed one
//     character per pass re-copies the rest each time).
// A literal start (`s.slice(1)`, `s.slice(-2)`) and a two-ended range (`s.slice(start, end)`, a token's own text) are fine.
// Escape: `// slice-ok: <reason>` on the line or the line above (the reason is required); for a statement laid out over
// several lines, anywhere from the line above the statement to its last line (a formatter wraps a long statement and
// leaves the comment where it was), the statement being the one holding the copy (for an if, loop or other compound
// statement, up to the copy's own line: the comment never reaches into its body).
// Known misses (a syntax rule, kept quiet on purpose; review still owns these): a copy in a callback inside a loop (each
// function is checked against its own loops), receivers other than a name or `this.x` (`scan.text.slice(p)`), an end
// held in a variable (`s.slice(p, n)` with `n = s.length`), method or mutual recursion, and quadratic work without a
// copy (`+=` growth, rescans with indexOf or a regex, array splices).
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {docAppPaths} from './docApp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const ts = createRequire(path.join(here, '../package.json'))('typescript');

export const SLICE_IN_LOOP_RULE = 'copies the rest of a string per iteration (Hermes copies a slice: match at an index — sticky regex, startsWith(s, i), indexOf(s, i) — or add // slice-ok: <reason>)';
const COPIERS = new Set(['slice', 'substring', 'substr']);
const ESCAPE = /\/\/\s*slice-ok:\s*[A-Za-z]/;

function isLoop(node) {
  return ts.isForStatement(node) || ts.isForInStatement(node) || ts.isForOfStatement(node) || ts.isWhileStatement(node) || ts.isDoStatement(node);
}

function isFunction(node) {
  return ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node) || ts.isConstructorDeclaration(node) || ts.isGetAccessor(node) || ts.isSetAccessor(node);
}

/** A literal start: `1`, `-2`, `'x'.length`-free constants only. */
function isLiteral(node) {
  if (ts.isParenthesizedExpression(node)) return isLiteral(node.expression);
  if (ts.isNumericLiteral(node)) return true;
  if (ts.isPrefixUnaryExpression(node) && (node.operator === ts.SyntaxKind.MinusToken || node.operator === ts.SyntaxKind.PlusToken)) return isLiteral(node.operand);
  return false;
}

/** Identifier names an expression reads. */
function namesIn(node, into = new Set()) {
  if (ts.isIdentifier(node)) into.add(node.text);
  const own = thisMember(node);
  if (own) into.add(own);
  ts.forEachChild(node, child => {
    // `a.b`: the property name is not a read of `b`.
    if (ts.isPropertyAccessExpression(node) && child === node.name) return;
    namesIn(child, into);
  });
  return into;
}

/** `this.x` as the name `this.x` (a scanner object's position field). */
function thisMember(node) {
  return ts.isPropertyAccessExpression(node) && node.expression.kind === ts.SyntaxKind.ThisKeyword ? `this.${node.name.text}` : undefined;
}

/** The name an assignment target changes: an identifier or `this.x`. */
function targetName(node) {
  return ts.isIdentifier(node) ? node.text : thisMember(node);
}

function bindingNames(name, into) {
  if (ts.isIdentifier(name)) into.add(name.text);
  else for (const element of name.elements ?? []) if (!ts.isOmittedExpression(element)) bindingNames(element.name, into);
}

/** Names a loop declares or assigns (its header included); nested functions are skipped. */
function namesChangedIn(loop) {
  const changed = new Set();
  const visit = node => {
    if (node !== loop && isFunction(node)) return;
    if (ts.isVariableDeclaration(node)) bindingNames(node.name, changed);
    if (ts.isBinaryExpression(node) && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && node.operatorToken.kind <= ts.SyntaxKind.LastAssignment) {
      const target = targetName(node.left);
      if (target) changed.add(target);
    }
    if ((ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) && (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken)) {
      const target = targetName(node.operand);
      if (target) changed.add(target);
    }
    ts.forEachChild(node, visit);
  };
  visit(loop);
  return changed;
}

/** Names declared inside a loop (a fresh string each iteration is copied once). */
function namesDeclaredIn(loop) {
  const declared = new Set();
  const visit = node => {
    if (node !== loop && isFunction(node)) return;
    if (ts.isVariableDeclaration(node)) bindingNames(node.name, declared);
    ts.forEachChild(node, visit);
  };
  visit(loop);
  return declared;
}

function functionName(fn) {
  if (fn.name && ts.isIdentifier(fn.name)) return fn.name.text;
  const parent = fn.parent;
  if (parent && ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) return parent.name.text;
  return undefined;
}

function callsItself(fn, name) {
  let found = false;
  const visit = node => {
    if (found) return;
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === name) found = true;
    ts.forEachChild(node, visit);
  };
  if (fn.body) visit(fn.body);
  return found;
}

/** The copy's receiver text and start when the call copies to the end of a string-like receiver; otherwise undefined. */
function remainderCopy(call, source) {
  const callee = call.expression;
  if (!ts.isPropertyAccessExpression(callee) || !COPIERS.has(callee.name.text)) return undefined;
  const receiver = callee.expression;
  if (!ts.isIdentifier(receiver) && !(ts.isPropertyAccessExpression(receiver) && receiver.expression.kind === ts.SyntaxKind.ThisKeyword)) return undefined;
  const receiverText = receiver.getText(source);
  const [start, end] = call.arguments;
  if (start === undefined || ts.isSpreadElement(start)) return undefined;
  if (end !== undefined) {
    const toEnd = ts.isPropertyAccessExpression(end) && end.name.text === 'length' && end.expression.getText(source) === receiverText;
    if (!toEnd) return undefined;
  }
  return {receiver, receiverText, start};
}

/** Findings as `<line>: <rule>` for one file's text. */
/** Statements with a body of their own: an escape before one reaches its head, never into its body. */
const COMPOUND = new Set([ts.SyntaxKind.IfStatement, ts.SyntaxKind.ForStatement, ts.SyntaxKind.ForInStatement, ts.SyntaxKind.ForOfStatement, ts.SyntaxKind.WhileStatement, ts.SyntaxKind.DoStatement, ts.SyntaxKind.SwitchStatement, ts.SyntaxKind.TryStatement, ts.SyntaxKind.Block, ts.SyntaxKind.LabeledStatement, ts.SyntaxKind.FunctionDeclaration, ts.SyntaxKind.ClassDeclaration, ts.SyntaxKind.ModuleDeclaration]);

/** The statement that holds `node`: the nearest ancestor that sits in a statement list or is a compound statement's body. */
function statementOf(node) {
  for (let at = node; at && at.parent; at = at.parent) {
    const parent = at.parent;
    if (ts.isBlock(parent) || ts.isSourceFile(parent) || ts.isModuleBlock(parent) || ts.isCaseClause(parent) || ts.isDefaultClause(parent)) return at;
    if ((ts.isIfStatement(parent) && (parent.thenStatement === at || parent.elseStatement === at)) || (isLoop(parent) && parent.statement === at) || (ts.isLabeledStatement(parent) && parent.statement === at)) return at;
  }
  return null;
}

export function sliceInLoopFindings(text, fileName = 'file.ts') {
  const source = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, /x$/.test(fileName) ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const lines = text.split('\n');
  const findings = [];
  const lineAt = position => source.getLineAndCharacterOfPosition(position).line;
  const escaped = call => {
    const line = lineAt(call.getStart(source));
    if (ESCAPE.test(lines[line] ?? '') || ESCAPE.test(lines[line - 1] ?? '')) return true;
    const statement = statementOf(call);
    if (!statement) return false;
    const from = lineAt(statement.getStart(source)) - 1;
    const to = COMPOUND.has(statement.kind) ? lineAt(call.getEnd()) : lineAt(statement.getEnd());
    for (let at = Math.max(from, 0); at <= to; at++) if (ESCAPE.test(lines[at] ?? '')) return true;
    return false;
  };
  const visit = node => {
    if (ts.isCallExpression(node)) {
      const line = lineAt(node.getStart(source));
      const copy = remainderCopy(node, source);
      if (copy && !isLiteral(copy.start)) {
        if (!escaped(node) && (inQuadraticLoop(node, copy) || inRecursion(node, copy))) findings.push(`${line + 1}: ${SLICE_IN_LOOP_RULE}`);
      } else if (!escaped(node) && recopiedInLoop(node)) {
        findings.push(`${line + 1}: ${SLICE_IN_LOOP_RULE}`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
}

/** A `continue` in the statement that is not inside a nested loop or function. */
function containsContinue(statement) {
  let found = false;
  const visit = node => {
    if (found || isFunction(node) || (node !== statement && isLoop(node))) return;
    if (ts.isContinueStatement(node)) found = true;
    else ts.forEachChild(node, visit);
  };
  visit(statement);
  return found;
}

/** True when, on the way up from `call` to `loop`, a block leaves the loop right after the statement holding the call. */
function leavesLoopAfter(call, loop) {
  let inSwitch = false;
  for (let node = call; node && node !== loop; node = node.parent) {
    if (ts.isReturnStatement(node) || ts.isThrowStatement(node)) return true;
    const parent = node.parent;
    if (parent && ts.isSwitchStatement(parent)) inSwitch = true;
    const statements = parent && (ts.isBlock(parent) || ts.isCaseClause(parent) || ts.isDefaultClause(parent)) ? parent.statements : undefined;
    if (!statements) continue;
    const after = statements.slice(statements.indexOf(node) + 1);
    // A `continue` after the copy goes round again: that path copies once per pass.
    if (after.some(containsContinue)) return false;
    if (after.some(statement => ts.isReturnStatement(statement) || ts.isThrowStatement(statement) || (ts.isBreakStatement(statement) && !statement.label && !inSwitch))) return true;
  }
  return false;
}

function inQuadraticLoop(call, copy) {
  const receiverName = targetName(copy.receiver);
  for (let node = call.parent; node && !isFunction(node); node = node.parent) {
    if (!isLoop(node) || leavesLoopAfter(call, node)) continue;
    if (receiverName !== undefined && namesDeclaredIn(node).has(receiverName)) continue;
    const changed = namesChangedIn(node);
    const starts = namesIn(copy.start);
    if ([...starts].some(name => changed.has(name)) || (receiverName !== undefined && changed.has(receiverName))) return true;
  }
  return false;
}

/** `X = X.slice(…)` inside a loop of the same function that `X` is declared outside of. */
function recopiedInLoop(call) {
  const callee = call.expression;
  if (!ts.isPropertyAccessExpression(callee) || !COPIERS.has(callee.name.text) || !ts.isIdentifier(callee.expression)) return false;
  const assignment = call.parent;
  if (!assignment || !ts.isBinaryExpression(assignment) || assignment.operatorToken.kind !== ts.SyntaxKind.EqualsToken || assignment.right !== call) return false;
  if (!ts.isIdentifier(assignment.left) || assignment.left.text !== callee.expression.text) return false;
  const name = callee.expression.text;
  for (let node = assignment.parent; node && !isFunction(node); node = node.parent) {
    if (isLoop(node) && !namesDeclaredIn(node).has(name) && !leavesLoopAfter(call, node)) return true;
  }
  return false;
}

function inRecursion(call, copy) {
  if (!ts.isIdentifier(copy.receiver)) return false;
  let fn = call.parent;
  while (fn && !isFunction(fn)) fn = fn.parent;
  if (!fn) return false;
  const name = functionName(fn);
  if (name === undefined || !callsItself(fn, name)) return false;
  const params = new Set();
  for (const parameter of fn.parameters) bindingNames(parameter.name, params);
  if (!params.has(copy.receiver.text)) return false;
  // The copy must feed the recursive call: an argument of it, or inside one.
  for (let node = call; node && node !== fn; node = node.parent) {
    const parent = node.parent;
    if (parent && ts.isCallExpression(parent) && ts.isIdentifier(parent.expression) && parent.expression.text === name && parent.arguments.includes(node)) return true;
  }
  return false;
}

/** The library, platform and app sources the rule reads (repository-relative). */
export const SLICE_IN_LOOP_SOURCES = ['packages/react-native/src', 'packages/react-native/platform/src', ...docAppPaths('src')];

function walk(directory, visit) {
  if (!fs.existsSync(directory)) return;
  for (const entry of fs.readdirSync(directory, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'ios' || entry.name === 'android') continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(full, visit);
    else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name) && !/\.test\.[jt]sx?$/.test(entry.name)) visit(full);
  }
}

/** Findings as `<path>:<line>: <rule>` under `roots` (directories relative to `repoRoot`); tests and native folders skipped. */
export function checkSliceInLoop(repoRoot, roots = SLICE_IN_LOOP_SOURCES) {
  const findings = [];
  for (const root of roots) {
    walk(path.join(repoRoot, root), file => {
      if (file.split(path.sep).includes('__tests__')) return;
      const relative = path.relative(repoRoot, file).split(path.sep).join('/');
      for (const finding of sliceInLoopFindings(fs.readFileSync(file, 'utf8'), file)) findings.push(`${relative}:${finding}`);
    });
  }
  return findings;
}
