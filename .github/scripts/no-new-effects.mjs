// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file No new Effects (architecture:react-component-runtime INV3, INV3a): a
 *   pull request may not add a `useEffect`, `useLayoutEffect`,
 *   `useInsertionEffect` or `useIsomorphicLayoutEffect` call to a component
 *   (a component file, a hook file's helper component, or code outside any
 *   hook); an Effect it adds in a hook needs its reason comment directly above
 *   it; and a hook that held no Effect at the merge base must be on the
 *   record's approved-hook list before it gains one.
 * @input `--base <sha>` (the merge base) and `--head <sha>` in a Git checkout
 *   that has both; `--record <file>` (the base's react-component-runtime
 *   record) and `--record-main <file>` (the same record at main's tip), whose
 *   approved hooks together form the list; `--summary`; `--out` (a JSON record
 *   of the flagged sites); `--typescript <dir>` (where to resolve the parser
 *   from).
 * @output Exit 1 when a flagged site does not pass; `::error::` annotations and
 *   a summary list each flagged site.
 * @position ci.yml `no-new-effects`, run from the base's checkout. A pull
 *   request that leaves the workflow unchanged cannot change the check or the
 *   approved list that judge it: the list comes from the base and from main's
 *   tip, never from the head. Main's tip is read because a release branch is
 *   cut from an older commit and can lack an approval main already has.
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

/**
 * The rules, in one place, so a decision can change them without a rewrite.
 * - `effectHooks`: the calls that count as Effects, Core's
 *   `useIsomorphicLayoutEffect` wrapper included, called by name, through an
 *   import alias, or as a property (`React.useEffect`).
 * - `packages`: the packages the record applies to (its `applies_to`).
 * - `componentName` / `hookFile`: a component file is a source file that is
 *   not a hook file (its name does not start with `use`) and whose top level
 *   defines a component: a function with a `componentName` name, an anonymous
 *   default-exported function, or a `forwardRef`/`memo` call assigned to one, that renders JSX, `createElement`
 *   or `createPortal`, or that a JSX tag in the file renders. It takes no
 *   new Effect. A hook file stays a hook file even when it defines private
 *   helper components.
 * - `hookName`: an Effect belongs to the nearest enclosing function with this
 *   kind of name, its hook. An Effect added in a hook needs a reason comment,
 *   and a hook that held no Effect at the merge base (a new hook, or a hook
 *   renamed to a new name, included) must be on the record's approved-hook
 *   list first, in any file.
 * - `reason` / `reasonFormat`: the comment directly above an added Effect
 *   outside a component file (INV3a), wrapped over several lines or not.
 * - `approvedHooks`: the record sentence that lists the approved hooks.
 */
export const RULES = {
  effectHooks: [
    'useEffect',
    'useLayoutEffect',
    'useInsertionEffect',
    'useIsomorphicLayoutEffect',
  ],
  packages: ['core', 'lab'],
  componentName: /^[A-Z][A-Za-z0-9]*$/,
  hookFile: /^use[A-Z0-9]/,
  hookName: /^use[A-Z0-9][A-Za-z0-9]*$/,
  reason:
    /Effect: synchronizes\s+\S[^]*?\.\s+Not a callback, ref callback or CSS because\s+\S/,
  reasonFormat:
    '`// Effect: synchronizes <external system>. Not a callback, ref callback or CSS because <reason>.`',
  approvedHooks: /Approved\s+governing\s+hooks:\s*([^]*?)\.(?:\s|$)/,
};

const SOURCE_FILE = new RegExp(
  `^packages/(?:${RULES.packages.join('|')})/src/.+\\.(?:[cm]?[jt]sx?)$`,
);
const EXCLUDED = [/\.test\./, /(^|\/)__tests__\//, /\.stories\./, /\.spec\./];

/** @param {string} file */
export function isCheckedFile(file) {
  return (
    SOURCE_FILE.test(file) && !EXCLUDED.some(pattern => pattern.test(file))
  );
}

/**
 * The hooks the record approves to hold Effects: the `useX` names its
 * "Approved governing hooks:" sentence lists ("none" lists none).
 * @param {string} record the record's text
 * @returns {Set<string>}
 */
export function approvedHooks(record) {
  const sentence = RULES.approvedHooks.exec(record ?? '')?.[1] ?? '';
  return new Set(
    [...sentence.matchAll(/`(use[A-Z0-9][A-Za-z0-9]*)`/g)].map(
      match => match[1],
    ),
  );
}

/**
 * Whether a source file defines a component, and its Effect calls. A call
 * counts when its callee is an Effect hook's name, a local name an import
 * binds to one, or a property of that name (`React.useEffect`). Comments,
 * strings and type names are not calls. Each call names its owner, the
 * nearest enclosing hook, and says whether its reason comment sits directly
 * above it.
 * @param {any} ts the TypeScript module
 * @param {string} file
 * @param {string} text
 */
export function analyze(ts, file, text) {
  const ext = path.extname(file).toLowerCase();
  const kind =
    ext === '.tsx'
      ? ts.ScriptKind.TSX
      : ext === '.ts' || ext === '.mts' || ext === '.cts'
        ? ts.ScriptKind.TS
        : ext === '.jsx'
          ? ts.ScriptKind.JSX
          : ts.ScriptKind.JS;
  const source = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    kind,
  );

  // A component renders: JSX, React.createElement or createPortal. A
  // component-named function that a JSX tag in this file renders counts too
  // (a helper that returns null, such as a watcher).
  const jsxTags = new Set();
  const collectTags = node => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))
      if (ts.isIdentifier(node.tagName)) jsxTags.add(node.tagName.text);
    ts.forEachChild(node, collectTags);
  };
  collectTags(source);
  const hasJsx = root => {
    let found = false;
    const walk = node => {
      if (found) return;
      const callee = ts.isCallExpression(node) ? node.expression : null;
      const calleeName =
        callee && ts.isIdentifier(callee)
          ? callee.text
          : callee && ts.isPropertyAccessExpression(callee)
            ? callee.name.text
            : null;
      if (
        ts.isJsxElement(node) ||
        ts.isJsxSelfClosingElement(node) ||
        ts.isJsxFragment(node) ||
        calleeName === 'createElement' ||
        calleeName === 'createPortal'
      ) {
        found = true;
        return;
      }
      ts.forEachChild(node, walk);
    };
    walk(root);
    return found;
  };
  const unwrap = node => {
    while (
      node &&
      (ts.isParenthesizedExpression(node) ||
        ts.isAsExpression(node) ||
        (typeof ts.isSatisfiesExpression === 'function' &&
          ts.isSatisfiesExpression(node)))
    )
      node = node.expression;
    return node;
  };
  const isComponentValue = node => {
    const value = unwrap(node);
    if (!value) return false;
    if (ts.isArrowFunction(value) || ts.isFunctionExpression(value))
      return hasJsx(value);
    if (ts.isCallExpression(value))
      return value.arguments.some(isComponentValue);
    return false;
  };
  // A function value, through wrapper calls such as forwardRef or memo.
  const holdsFunction = node => {
    const value = unwrap(node);
    if (!value) return false;
    if (ts.isArrowFunction(value) || ts.isFunctionExpression(value))
      return true;
    if (ts.isCallExpression(value)) return value.arguments.some(holdsFunction);
    return false;
  };
  let component = false;
  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement)) {
      const named =
        statement.name && RULES.componentName.test(statement.name.text);
      if (named && jsxTags.has(statement.name.text)) component = true;
      if ((named || !statement.name) && hasJsx(statement)) component = true;
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (
          ts.isIdentifier(declaration.name) &&
          RULES.componentName.test(declaration.name.text) &&
          (isComponentValue(declaration.initializer) ||
            (jsxTags.has(declaration.name.text) &&
              holdsFunction(declaration.initializer)))
        )
          component = true;
      }
    } else if (ts.isExportAssignment(statement)) {
      if (isComponentValue(statement.expression)) component = true;
    }
  }

  // Local names bound to an Effect hook: an import alias, a destructured
  // property (`const {useEffect: sync} = React`), or a variable whose value is
  // one (`const sync = React.useEffect`, `const useIso = cond ? useLayoutEffect
  // : useEffect`). Resolved until nothing changes, so a chain resolves too.
  const aliases = new Map();
  const effectNameOf = node => {
    const value =
      node &&
      (ts.isParenthesizedExpression(node) || ts.isAsExpression(node)
        ? node.expression
        : node);
    if (!value) return null;
    if (ts.isIdentifier(value))
      return RULES.effectHooks.includes(value.text)
        ? value.text
        : (aliases.get(value.text) ?? null);
    if (ts.isPropertyAccessExpression(value))
      return RULES.effectHooks.includes(value.name.text)
        ? value.name.text
        : null;
    if (
      ts.isElementAccessExpression(value) &&
      ts.isStringLiteralLike(value.argumentExpression)
    )
      return RULES.effectHooks.includes(value.argumentExpression.text)
        ? value.argumentExpression.text
        : null;
    if (ts.isConditionalExpression(value))
      return effectNameOf(value.whenTrue) ?? effectNameOf(value.whenFalse);
    if (ts.isBinaryExpression(value))
      return effectNameOf(value.left) ?? effectNameOf(value.right);
    return null;
  };
  for (let changed = true; changed;) {
    changed = false;
    const bind = (local, name) => {
      if (
        name &&
        !RULES.effectHooks.includes(local) &&
        aliases.get(local) !== name
      ) {
        aliases.set(local, name);
        changed = true;
      }
    };
    const scan = node => {
      if (ts.isImportDeclaration(node)) {
        const bindings = node.importClause?.namedBindings;
        if (bindings && ts.isNamedImports(bindings))
          for (const element of bindings.elements) {
            const imported = (element.propertyName ?? element.name).text;
            if (RULES.effectHooks.includes(imported))
              bind(element.name.text, imported);
          }
      } else if (ts.isVariableDeclaration(node) && node.initializer) {
        if (ts.isIdentifier(node.name))
          bind(node.name.text, effectNameOf(node.initializer));
        else if (ts.isObjectBindingPattern(node.name))
          for (const element of node.name.elements) {
            const key = element.propertyName ?? element.name;
            if (
              ts.isIdentifier(key) &&
              ts.isIdentifier(element.name) &&
              RULES.effectHooks.includes(key.text)
            )
              bind(element.name.text, key.text);
          }
      }
      ts.forEachChild(node, scan);
    };
    scan(source);
  }

  const reasonAbove = node => {
    let statement = node;
    while (
      statement.parent &&
      !ts.isBlock(statement.parent) &&
      !ts.isSourceFile(statement.parent)
    )
      statement = statement.parent;
    const ranges = ts.getLeadingCommentRanges(text, statement.pos) ?? [];
    // The comment directly above: no blank line before the statement, and a
    // run of line comments with no blank line between them reads as one.
    const blank = gap => /\n[ \t]*\r?\n/.test(gap);
    let end = statement.getStart(source);
    const run = [];
    for (let i = ranges.length - 1; i >= 0; i -= 1) {
      const range = ranges[i];
      if (blank(text.slice(range.end, end))) break;
      const block = text.slice(range.pos, range.pos + 2) === '/*';
      if (block && run.length) break;
      run.unshift(text.slice(range.pos, range.end));
      end = range.pos;
      if (block) break;
    }
    const joined = run
      .map(comment =>
        comment
          .replace(/^\/\*+|\*+\/$/g, '')
          .replace(/^\s*(?:\/\/|\*)\s?/gm, '')
          .trim(),
      )
      .join(' ')
      .replace(/\s+/g, ' ');
    const at = joined.lastIndexOf('Effect:');
    return at !== -1 && RULES.reason.test(joined.slice(at));
  };

  const calls = [];
  // owner: the nearest enclosing hook. inComponent: the nearest enclosing hook
  // or component is a component (a component-named function that returns
  // JSX), such as a helper component a hook file defines. declared: the name a
  // variable gives the function it is initialized with, through wrapper calls
  // and type casts.
  const visit = (node, owner, inComponent, declared) => {
    if (
      ts.isFunctionDeclaration(node) ||
      ts.isFunctionExpression(node) ||
      ts.isArrowFunction(node) ||
      ts.isMethodDeclaration(node)
    ) {
      const name =
        node.name && ts.isIdentifier(node.name) ? node.name.text : declared;
      const isHook = Boolean(name && RULES.hookName.test(name));
      const isComponent = Boolean(
        name &&
        RULES.componentName.test(name) &&
        (hasJsx(node) || jsxTags.has(name)),
      );
      ts.forEachChild(node, child =>
        visit(
          child,
          isHook ? name : owner,
          isHook ? false : isComponent ? true : inComponent,
          undefined,
        ),
      );
      return;
    }
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer
    ) {
      visit(node.initializer, owner, inComponent, node.name.text);
      return;
    }
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const name = ts.isIdentifier(callee)
        ? (aliases.get(callee.text) ?? callee.text)
        : effectNameOf(callee);
      if (name && RULES.effectHooks.includes(name))
        calls.push({
          hook: name,
          line:
            source.getLineAndCharacterOfPosition(callee.getStart(source)).line +
            1,
          owner: owner ?? null,
          inComponent: Boolean(inComponent),
          reason: reasonAbove(node),
          text: node.getText(source).replace(/\s+/g, ' '),
        });
    }
    const wraps =
      ts.isCallExpression(node) ||
      ts.isParenthesizedExpression(node) ||
      ts.isAsExpression(node) ||
      (typeof ts.isSatisfiesExpression === 'function' &&
        ts.isSatisfiesExpression(node));
    ts.forEachChild(node, child =>
      visit(child, owner, inComponent, wraps ? declared : undefined),
    );
  };
  visit(source, undefined, false, undefined);
  return {
    component: component && !RULES.hookFile.test(path.basename(file)),
    calls,
  };
}

/** The Effect calls in one source text (see {@link analyze}). */
export const effectCalls = (ts, file, text) => analyze(ts, file, text).calls;

/** Whether a source file's top level defines a component (see {@link analyze}). */
export const isComponentSource = (ts, file, text) =>
  analyze(ts, file, text).component;

const git = (cwd, args) =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  });

const show = (cwd, rev, file) => {
  try {
    return git(cwd, ['show', `${rev}:${file}`]);
  } catch {
    return null;
  }
};

/** How alike two calls' texts are: the share of their word tokens they hold in common. */
function likeness(a, b) {
  const tokens = text => new Set(text.match(/[A-Za-z0-9_$]+/g) ?? []);
  const left = tokens(a);
  const right = tokens(b);
  let common = 0;
  for (const token of left) if (right.has(token)) common += 1;
  return common / Math.max(1, left.size + right.size - common);
}

/**
 * The head calls that are added among `headCalls`, against `baseCalls` (both
 * one hook's, one group's, or one file's): every call that pairs with no base
 * call. A call with the same text as a base call is that call; a call at
 * least half like a remaining base call is that call edited. So an Effect a
 * pull request only moved, reindented or edited is not added, and one that
 * replaces a different Effect is. Pairing is a likeness heuristic, not
 * provenance: for an edit plus a copy of the same Effect it may name either.
 */
function newCalls(headCalls, baseCalls) {
  const heads = [...headCalls];
  const bases = [...baseCalls];
  for (const base of [...bases]) {
    const same = heads.findIndex(head => head.text === base.text);
    if (same !== -1) {
      heads.splice(same, 1);
      bases.splice(bases.indexOf(base), 1);
    }
  }
  const pairs = [];
  for (const head of heads)
    for (const base of bases)
      pairs.push({head, base, score: likeness(head.text, base.text)});
  pairs.sort((a, b) => b.score - a.score);
  const edited = new Set();
  const used = new Set();
  for (const {head, base, score} of pairs) {
    if (score < 0.5) break;
    if (edited.has(head) || used.has(base)) continue;
    edited.add(head);
    used.add(base);
  }
  return heads
    .filter(head => !edited.has(head))
    .sort((a, b) => a.line - b.line);
}

/**
 * The Effects a pull request adds, and why each fails, if it does:
 * - `component`: an Effect added in a component file;
 * - `helper`: an Effect added in a hook file's helper component;
 * - `no-hook`: an Effect added outside any hook in a file that is not a
 *   component file (a component the component test does not see);
 * - `new-hook`: a hook that held no Effect at the base gains one, and the
 *   record does not approve it, in any file;
 * - `no-reason`: an Effect added in a hook has no reason comment directly
 *   above it.
 * A component file is compared as a whole; any other file compares its
 * helper components' Effects, its Effects outside any hook, and each hook's
 * Effects apart, so an Effect that moves into another hook is added there.
 * A renamed file is compared with its old path. An Effect that is only
 * edited adds none.
 * @param {any} ts
 * @param {{cwd: string, base: string, head: string, approved?: Set<string>}} options
 */
export function newEffects(ts, {cwd, base, head, approved = new Set()}) {
  const changes = git(cwd, [
    'diff',
    '--name-status',
    '-M',
    '--diff-filter=AMR',
    base,
    head,
  ])
    .split('\n')
    .filter(Boolean)
    .map(line => line.split('\t'))
    .map(([status, a, b]) =>
      status.startsWith('R') ? {oldFile: a, file: b} : {oldFile: a, file: a},
    )
    .filter(({file}) => isCheckedFile(file));
  const flagged = [];
  for (const {oldFile, file} of changes) {
    const headFile = analyze(ts, file, show(cwd, head, file) ?? '');
    const baseCalls = analyze(
      ts,
      oldFile,
      show(cwd, base, oldFile) ?? '',
    ).calls;
    const site = (call, fails) => ({
      file,
      hook: call.hook,
      line: call.line,
      owner: call.owner,
      kind: headFile.component
        ? 'component'
        : call.inComponent
          ? 'helper'
          : 'hook',
      fails,
      baseCount: baseCalls.length,
      headCount: headFile.calls.length,
    });
    const byOwner = calls => {
      const groups = new Map();
      for (const call of calls) {
        if (!groups.has(call.owner)) groups.set(call.owner, []);
        groups.get(call.owner).push(call);
      }
      return groups;
    };
    const baseOwners = new Set(baseCalls.map(call => call.owner));
    const unapprovedNewHook = owner =>
      owner != null && !baseOwners.has(owner) && !approved.has(owner);
    if (headFile.component) {
      const added = new Set(newCalls(headFile.calls, baseCalls));
      for (const call of added) flagged.push(site(call, 'component'));
      // An Effect moved into a new hook in the same file is no added call,
      // but the hook is a new governing hook.
      for (const call of headFile.calls)
        if (!added.has(call) && unapprovedNewHook(call.owner))
          flagged.push(site(call, 'new-hook'));
      continue;
    }
    // A helper component's Effects, and Effects outside any hook, are
    // component Effects: none may be added.
    const inHelper = call => call.inComponent;
    const outsideHooks = call => !call.inComponent && call.owner == null;
    for (const [group, fails] of [
      [inHelper, 'helper'],
      [outsideHooks, 'no-hook'],
    ])
      for (const call of newCalls(
        headFile.calls.filter(group),
        baseCalls.filter(group),
      ))
        flagged.push(site(call, fails));
    const inHook = call => !call.inComponent && call.owner != null;
    const baseByOwner = byOwner(baseCalls.filter(inHook));
    for (const [owner, calls] of byOwner(headFile.calls.filter(inHook))) {
      const before = baseByOwner.get(owner) ?? [];
      const newHook = before.length === 0 && !approved.has(owner);
      for (const call of newCalls(calls, before))
        flagged.push(
          site(call, newHook ? 'new-hook' : call.reason ? null : 'no-reason'),
        );
    }
  }
  return flagged.sort(
    (a, b) => a.file.localeCompare(b.file) || a.line - b.line,
  );
}

const WHY = {
  helper:
    'a helper component takes no new Effect: use an event callback, a ref callback or CSS, or move the work into the hook that governs the behavior',
  'no-hook':
    'an Effect outside any `use…` hook is a component Effect and takes no new one: use an event callback, a ref callback or CSS, or move the work into the hook that governs the behavior',
  component:
    'a component file takes no new Effect: use an event callback, a ref callback or CSS, or move the work into the hook that governs the behavior',
  'new-hook':
    "new governing hook: needs owner review (a hook that held no Effect at the merge base must be on the record's approved-hook list first)",
  'no-reason': `needs its reason comment directly above it: ${RULES.reasonFormat}`,
};

/** The step summary: each flagged site, and what to do. */
export function effectsSummary(flagged, {bootstrap = false} = {}) {
  const lines = ['## No new Effects', ''];
  if (bootstrap)
    lines.push(
      "The base has no copy of this check yet, so this run uses the pull request's own copy. From the next pull request on, the base's copy runs.",
      '',
    );
  if (!flagged.length) {
    lines.push('This pull request adds no Effect call to a checked file.', '');
    return `${lines.join('\n')}\n`;
  }
  const failing = flagged.filter(site => site.fails);
  lines.push(
    'A component file is one whose top level defines a PascalCase function, an anonymous default-exported function, or a PascalCase variable holding a function, that renders JSX, `createElement` or `createPortal`, or that a JSX tag in the file renders. In any other file, an Effect outside every `use…` hook is judged as a component Effect too.',
    '',
  );
  lines.push(
    'An Effect is added when it pairs with no Effect at the merge base in the same place (the same text, or at least half alike), so an edited Effect is not added and a different one that replaces it is. Pairing does not trace each call: for an edit plus a copy of the same Effect it may name either one, and a reason comment on both passes.',
    '',
  );
  lines.push(
    failing.length
      ? `**${failing.length} new Effect call(s) do not pass, so the check fails** (architecture:react-component-runtime INV3, INV3a).`
      : 'Every new Effect call is in a hook that held Effects at the merge base or that the record approves, with its reason comment directly above it.',
    '',
  );
  for (const site of flagged)
    lines.push(
      `- \`${site.file}:${site.line}\` \`${site.hook}\`${site.owner ? ` in \`${site.owner}\`` : ''} (file: ${site.baseCount} → ${site.headCount}): ${site.fails ? WHY[site.fails] : 'passes (reason comment present)'}`,
    );
  return `${lines.join('\n')}\n`;
}

/** @param {string[]} argv @param {NodeJS.ProcessEnv} env */
export function main(argv = process.argv.slice(2), env = process.env) {
  const arg = name => {
    const at = argv.indexOf(`--${name}`);
    return at === -1 ? undefined : argv[at + 1];
  };
  const base = arg('base');
  const head = arg('head');
  if (!base || !head) {
    console.error(
      'usage: no-new-effects.mjs --base <sha> --head <sha> [--record f] [--record-main f] [--summary f] [--out f] [--typescript <dir>] [--cwd <dir>] [--bootstrap]',
    );
    return 2;
  }
  const requireFrom = createRequire(
    path.join(path.resolve(arg('typescript') ?? '.'), 'index.js'),
  );
  const ts = requireFrom('typescript');
  const read = file =>
    file && fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  // An unreadable record approves nothing, so the check gets stricter.
  const approved = new Set([
    ...approvedHooks(read(arg('record'))),
    ...approvedHooks(read(arg('record-main'))),
  ]);
  const flagged = newEffects(ts, {
    cwd: arg('cwd') ?? process.cwd(),
    base,
    head,
    approved,
  });
  for (const site of flagged.filter(item => item.fails))
    console.log(
      `::error file=${site.file},line=${site.line},title=New Effect::${site.hook} in ${site.file}:${site.line}: ${WHY[site.fails]}.`,
    );
  const summary = effectsSummary(flagged, {
    bootstrap: argv.includes('--bootstrap'),
  });
  process.stdout.write(summary);
  const summaryFile = arg('summary') ?? env.GITHUB_STEP_SUMMARY;
  if (summaryFile) fs.appendFileSync(summaryFile, summary);
  const out = arg('out');
  if (out)
    fs.writeFileSync(
      out,
      `${JSON.stringify({base, head, flagged}, null, 2)}\n`,
    );
  return flagged.some(site => site.fails) ? 1 : 0;
}

if (
  process.argv[1] &&
  fs.existsSync(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exitCode = main();
}
