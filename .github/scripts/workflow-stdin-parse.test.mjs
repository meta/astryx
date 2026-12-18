// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file workflow-stdin-parse.test.mjs
 * @input Every workflow under .github/workflows and every composite action
 *   under .github/actions
 * @output Proves that no `run:` step pipes a command into `node -e` that
 *   reads its standard input with `readFileSync(0)`
 * @position Workflow contract test. Node can abort while it reads a pipe on
 *   fd 0 (glibc "free(): invalid next size"), which fails the step at random;
 *   a step writes the data to a file and reads it from there instead.
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

function workflowFiles() {
  const files = [];
  const workflows = path.join(root, '.github/workflows');
  for (const name of fs.readdirSync(workflows)) {
    if (/\.ya?ml$/.test(name)) files.push(path.join(workflows, name));
  }
  const actions = path.join(root, '.github/actions');
  for (const name of fs.readdirSync(actions)) {
    for (const file of ['action.yml', 'action.yaml']) {
      const candidate = path.join(actions, name, file);
      if (fs.existsSync(candidate)) files.push(candidate);
    }
  }
  return files;
}

function runScripts(file) {
  const document = yaml.parse(fs.readFileSync(file, 'utf8'));
  const steps = [
    ...Object.values(document?.jobs ?? {}).flatMap(job => job?.steps ?? []),
    ...(document?.runs?.steps ?? []),
  ];
  return steps
    .filter(step => typeof step?.run === 'string')
    .map(step => ({name: step.name ?? step.id ?? '(unnamed)', run: step.run}));
}

// A shell pipe (not `||`) into `node -e` whose script reads fd 0.
const PIPED_STDIN_PARSE =
  /(?<!\|)\|(?!\|)\s*node\s+-e\s+(['"])(?:(?!\1).)*readFileSync\(\s*0\b/s;

describe('workflow steps never parse piped standard input in node -e', () => {
  it('finds no step that pipes into a node -e reading readFileSync(0)', () => {
    const offenders = workflowFiles().flatMap(file =>
      runScripts(file)
        .filter(({run}) => PIPED_STDIN_PARSE.test(run))
        .map(({name}) => `${path.relative(root, file)}: ${name}`),
    );
    expect(offenders).toEqual([]);
  });

  it('recognizes the piped form and leaves a file redirect alone', () => {
    expect(
      PIPED_STDIN_PARSE.test(
        `MERGE_BASE=$(curl -fsSL "$url" | node -e "process.stdout.write(JSON.parse(require('fs').readFileSync(0, 'utf8')).sha)")`,
      ),
    ).toBe(true);
    expect(
      PIPED_STDIN_PARSE.test(
        `enforced=$(node -e 'JSON.parse(require("fs").readFileSync(0, "utf8"))' < "$config")`,
      ),
    ).toBe(false);
    expect(
      PIPED_STDIN_PARSE.test(
        `a || node -e 'require("fs").readFileSync(0)' < file`,
      ),
    ).toBe(false);
  });
});
