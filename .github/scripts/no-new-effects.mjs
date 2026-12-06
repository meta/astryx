// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file No new Effects (architecture:react-component-runtime INV3, INV3a): a
 *   pull request may not add `useEffect`, `useLayoutEffect` or
 *   `useInsertionEffect` call sites to a component file; one it adds to a hook
 *   file needs a reason comment next to it; and a new hook file that holds an
 *   Effect must be on the record's approved-hook list.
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
 *   `useIsomorphicLayoutEffect` wrapper included.
 * - `packages`: the packages the record applies to (its `applies_to`).
 * - `hookFile`: a file whose name matches is a hook file; every other checked
 *   file is a component file, where an added Effect always fails.
 * - `reasonComment`: the comment directly above an added Effect in a hook
 *   file (INV3a): the external system it synchronizes, and why a callback, a
 *   ref callback or CSS cannot do the work. `reasonFormat` is what the summary
 *   prints.
 * - `approvedHooks`: where the record lists the hooks that may hold Effects; a
 *   new hook file that holds one must be on it.
 */
export const RULES = {
  effectHooks: [
    'useEffect',
    'useLayoutEffect',
    'useInsertionEffect',
    'useIsomorphicLayoutEffect',
  ],
  packages: ['core', 'lab'],
  hookFile: /^use[A-Z0-9][A-Za-z0-9]*\.(?:[cm]?[jt]sx?)$/,
  reasonComment:
    /^\s*(?:\/\/|\/\*+|\*)\s*Effect: synchronizes\s+\S.*?\.\s+Not a callback, ref callback or CSS because\s+\S/m,
  reasonFormat:
    '`// Effect: synchronizes <external system>. Not a callback, ref callback or CSS because <reason>.`',
  approvedHooks: {clause: 'INV3a', name: /`(use[A-Z0-9][A-Za-z0-9]*)`/g},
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

/** @param {string} file */
export function isHookFile(file) {
  return RULES.hookFile.test(path.basename(file));
}

/**
 * The hooks the record approves to hold Effects: every `useX` name its
 * approved-hook clause (INV3a) lists.
 * @param {string} record the record's text
 * @returns {Set<string>}
 */
export function approvedHooks(record) {
  const {clause, name} = RULES.approvedHooks;
  const start = (record ?? '').search(new RegExp(`\\*\\*${clause}\\b`));
  if (start === -1) return new Set();
  const rest = record.slice(start);
  const end = rest.slice(2).search(/\n- \*\*INV|\n#/);
  const text = end === -1 ? rest : rest.slice(0, end + 2);
  return new Set([...text.matchAll(name)].map(match => match[1]));
}

/**
 * The Effect calls in one source text: a call whose callee is an Effect hook's
 * name, bare or as a property (`React.useEffect`). Comments, strings and type
 * names are not calls, so they do not count. Each call says whether a reason
 * comment sits next to it: in the comments before its statement.
 * @param {any} ts the TypeScript module
 * @param {string} file
 * @param {string} text
 * @returns {Array<{hook: string, line: number, reason: boolean}>}
 */
export function effectCalls(ts, file, text) {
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
  const calls = [];
  const reasonBefore = node => {
    let statement = node;
    while (
      statement.parent &&
      !ts.isBlock(statement.parent) &&
      !ts.isSourceFile(statement.parent)
    )
      statement = statement.parent;
    return (ts.getLeadingCommentRanges(text, statement.pos) ?? []).some(range =>
      RULES.reasonComment.test(text.slice(range.pos, range.end)),
    );
  };
  const visit = node => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const name = ts.isIdentifier(callee)
        ? callee.text
        : ts.isPropertyAccessExpression(callee)
          ? callee.name.text
          : null;
      if (name && RULES.effectHooks.includes(name))
        calls.push({
          hook: name,
          line:
            source.getLineAndCharacterOfPosition(callee.getStart(source)).line +
            1,
          reason: reasonBefore(node),
        });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return calls;
}

const git = (cwd, args) =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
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
 * Each checked file whose Effect count rises from base to head, with the sites
 * that count as new (the head's Effect calls on added lines, or every call in
 * the file when none is on an added line) and why each one fails, if it does:
 * - `component`: the file is not a hook file;
 * - `new-hook`: the hook file is new and the record does not approve it;
 * - `no-reason`: no reason comment sits next to the call.
 * A renamed file is compared with its old path, and is not new.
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
      status.startsWith('R')
        ? {oldFile: a, file: b, added: false}
        : {oldFile: a, file: a, added: status === 'A'},
    )
    .filter(({file}) => isCheckedFile(file));
  const flagged = [];
  for (const {oldFile, file, added: newFile} of changes) {
    const headCalls = effectCalls(ts, file, show(cwd, head, file) ?? '');
    const baseCount = effectCalls(
      ts,
      oldFile,
      show(cwd, base, oldFile) ?? '',
    ).length;
    if (headCalls.length <= baseCount) continue;
    const added = addedLines(cwd, base, head, oldFile, file);
    const onAdded = headCalls.filter(call => added.has(call.line));
    const hook = isHookFile(file);
    const hookName = path.basename(file).replace(/\.[^.]+$/, '');
    for (const call of onAdded.length ? onAdded : headCalls) {
      const fails = !hook
        ? 'component'
        : newFile && !approved.has(hookName)
          ? 'new-hook'
          : call.reason
            ? null
            : 'no-reason';
      flagged.push({
        file,
        hook: call.hook,
        line: call.line,
        kind: hook ? 'hook' : 'component',
        newFile,
        fails,
        baseCount,
        headCount: headCalls.length,
      });
    }
  }
  return flagged;
}

const WHY = {
  component:
    'an Effect in a component file always fails: use an event callback, a ref callback or CSS, or move it into the hook that governs the behavior',
  'new-hook':
    'new governing hook: needs owner review (the record must approve the hook first)',
  'no-reason': `needs a reason comment next to it: ${RULES.reasonFormat}`,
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
    lines.push('This pull request adds no Effect call to package source.', '');
    return `${lines.join('\n')}\n`;
  }
  const failing = flagged.filter(site => site.fails);
  lines.push(
    failing.length
      ? `**${failing.length} new Effect call(s) do not pass, so the check fails** (architecture:react-component-runtime INV3, INV3a).`
      : 'Every new Effect call is in an approved hook file with a reason comment next to it.',
    '',
  );
  for (const site of flagged)
    lines.push(
      `- \`${site.file}:${site.line}\` \`${site.hook}\` (file: ${site.baseCount} → ${site.headCount}): ${site.fails ? WHY[site.fails] : 'passes (reason comment present)'}`,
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
