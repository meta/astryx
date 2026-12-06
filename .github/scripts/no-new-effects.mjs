// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file No new Effects (architecture:react-component-runtime INV3, INV3a): a
 *   pull request may not grow a component file's count of `useEffect`,
 *   `useLayoutEffect`, `useInsertionEffect` and `useIsomorphicLayoutEffect`
 *   calls; an Effect it adds elsewhere needs its reason comment directly
 *   above it; and a hook that held no Effect at the merge base must be on the
 *   record's approved-hook list before it gains one.
 * @input `--base <sha>` (the merge base) and `--head <sha>` in a Git checkout
 *   that has both; `--record <file>` (the base's react-component-runtime
 *   record, for the approved hooks); `--summary`; `--out` (a JSON record of the
 *   flagged sites); `--typescript <dir>` (where to resolve the parser from).
 * @output Exit 1 when a flagged site does not pass; `::error::` annotations and
 *   a summary list each flagged site.
 * @position ci.yml `no-new-effects`, run from the base's checkout, so a pull
 *   request cannot change the check or the approved list that judge it.
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

/**
 * The rules, in one place, so a decision can change them without a rewrite.
 * - `effectHooks`: the calls that count as Effects, Core's
 *   `useIsomorphicLayoutEffect` wrapper included, called by name, through an
 *   import alias, or as a property (`React.useEffect`).
 * - `packages`: the packages the record applies to (its `applies_to`).
 * - `componentName`: a component file is one whose top level defines a
 *   component: a function with this kind of name, or a `forwardRef`/`memo`
 *   call assigned to one, that returns JSX. Its Effect count cannot grow.
 * - `hookName`: an Effect belongs to the nearest enclosing function with this
 *   kind of name. A hook that held no Effect at the merge base (a new hook, or
 *   a hook renamed to a new name, included) must be on the record's
 *   approved-hook list before it gains one.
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

  const hasJsx = root => {
    let found = false;
    const walk = node => {
      if (found) return;
      if (
        ts.isJsxElement(node) ||
        ts.isJsxSelfClosingElement(node) ||
        ts.isJsxFragment(node)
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
  let component = false;
  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement)) {
      const named =
        statement.name && RULES.componentName.test(statement.name.text);
      if ((named || !statement.name) && hasJsx(statement)) component = true;
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (
          ts.isIdentifier(declaration.name) &&
          RULES.componentName.test(declaration.name.text) &&
          isComponentValue(declaration.initializer)
        )
          component = true;
      }
    } else if (ts.isExportAssignment(statement)) {
      if (isComponentValue(statement.expression)) component = true;
    }
  }

  const aliases = new Map();
  for (const statement of source.statements) {
    const bindings = ts.isImportDeclaration(statement)
      ? statement.importClause?.namedBindings
      : undefined;
    if (bindings && ts.isNamedImports(bindings))
      for (const element of bindings.elements) {
        const imported = (element.propertyName ?? element.name).text;
        if (RULES.effectHooks.includes(imported))
          aliases.set(element.name.text, imported);
      }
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
  // owner: the nearest enclosing hook. declared: the name a variable gives the
  // function it is initialized with, through wrapper calls and type casts.
  const visit = (node, owner, declared) => {
    if (
      ts.isFunctionDeclaration(node) ||
      ts.isFunctionExpression(node) ||
      ts.isArrowFunction(node) ||
      ts.isMethodDeclaration(node)
    ) {
      const name =
        node.name && ts.isIdentifier(node.name) ? node.name.text : declared;
      const hook = name && RULES.hookName.test(name) ? name : owner;
      ts.forEachChild(node, child => visit(child, hook, undefined));
      return;
    }
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer
    ) {
      visit(node.initializer, owner, node.name.text);
      return;
    }
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const name = ts.isIdentifier(callee)
        ? (aliases.get(callee.text) ?? callee.text)
        : ts.isPropertyAccessExpression(callee)
          ? callee.name.text
          : null;
      if (name && RULES.effectHooks.includes(name))
        calls.push({
          hook: name,
          line:
            source.getLineAndCharacterOfPosition(callee.getStart(source)).line +
            1,
          owner: owner ?? null,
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
      visit(child, owner, wraps ? declared : undefined),
    );
  };
  visit(source, undefined, undefined);
  return {component, calls};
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

/** The head's added line numbers in one file, from a zero-context diff. */
function addedLines(cwd, base, head, oldFile, file) {
  const diff = git(cwd, [
    'diff',
    '-U0',
    '-M',
    base,
    head,
    '--',
    ...new Set([oldFile, file]),
  ]);
  const added = new Set();
  for (const match of diff.matchAll(
    /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm,
  )) {
    const start = Number(match[1]);
    const count = match[2] == null ? 1 : Number(match[2]);
    for (let line = start; line < start + count; line += 1) added.add(line);
  }
  return added;
}

/**
 * The head's Effect calls that are new: those whose text no base call has
 * (counted, so a copy of an existing call is new once per extra copy). A call
 * that only moved or was reindented keeps its text and is not new. When none
 * is new by text, the calls on added lines, then every call.
 */
function newCalls(headCalls, baseCalls, added) {
  const left = new Map();
  for (const call of baseCalls)
    left.set(call.text, (left.get(call.text) ?? 0) + 1);
  const byText = headCalls.filter(call => {
    const count = left.get(call.text) ?? 0;
    if (count > 0) {
      left.set(call.text, count - 1);
      return false;
    }
    return true;
  });
  if (byText.length) return byText;
  const onAdded = headCalls.filter(call => added.has(call.line));
  return onAdded.length ? onAdded : headCalls;
}

/**
 * Each checked file whose Effect count rises from base to head, with its new
 * calls and why each fails, if it does:
 * - `component`: the file defines a component, so its count cannot grow;
 * - `new-hook`: the call's hook held no Effect at the base and the record
 *   does not approve it;
 * - `no-reason`: no reason comment sits directly above the call.
 * A renamed file is compared with its old path.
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
    if (headFile.calls.length <= baseCalls.length) continue;
    const added = addedLines(cwd, base, head, oldFile, file);
    const heldEffects = new Set(baseCalls.map(call => call.owner));
    for (const call of newCalls(headFile.calls, baseCalls, added)) {
      const fails = headFile.component
        ? 'component'
        : !heldEffects.has(call.owner) &&
            !(call.owner && approved.has(call.owner))
          ? 'new-hook'
          : call.reason
            ? null
            : 'no-reason';
      flagged.push({
        file,
        hook: call.hook,
        line: call.line,
        owner: call.owner,
        kind: headFile.component ? 'component' : 'hook',
        fails,
        baseCount: baseCalls.length,
        headCount: headFile.calls.length,
      });
    }
  }
  return flagged;
}

const WHY = {
  component:
    "a component file's Effect count cannot grow: use an event callback, a ref callback or CSS, or move the work into the hook that governs the behavior",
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
    lines.push('No checked file gains an Effect call.', '');
    return `${lines.join('\n')}\n`;
  }
  const failing = flagged.filter(site => site.fails);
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
      'usage: no-new-effects.mjs --base <sha> --head <sha> [--record f] [--summary f] [--out f] [--typescript <dir>] [--cwd <dir>] [--bootstrap]',
    );
    return 2;
  }
  const requireFrom = createRequire(
    path.join(path.resolve(arg('typescript') ?? '.'), 'index.js'),
  );
  const ts = requireFrom('typescript');
  const record = arg('record');
  const approved = approvedHooks(
    record && fs.existsSync(record) ? fs.readFileSync(record, 'utf8') : '',
  );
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exitCode = main();
