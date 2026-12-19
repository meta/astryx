// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ci-in-step-fetch.test.mjs
 * @input .github/workflows/ci.yml (build-storybook) and lint.yml (Check
 *   Changeset coverage), aliases resolved
 * @output Contract: a command on its own line of a step's `run:` script in
 *   these places, continued lines included, makes a git connection only where
 *   the data is in neither the checkout nor GitHub's API. Each such command is
 *   listed here with the reason. A command after a trailing comment that ends
 *   in a backslash, a second command chained onto a line, and a github-script
 *   step's code are not read. A script a step runs has its own tests:
 *   analyze-pr.js fetches nothing with --exact-base, which build-storybook
 *   passes with the merge base. In the Changeset coverage step each network
 *   read that fails prints an `::error` that names what it could not read
 * @position Contract test for the repository's GitHub Actions workflows
 */

import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

const root = path.resolve(import.meta.dirname, '../..');
const load = file =>
  yaml.parse(
    fs.readFileSync(path.join(root, '.github/workflows', file), 'utf8'),
  );

/** A git command that opens a connection, or a script that fetches. */
const NETWORK = /\bgit\b[^\n]*\b(fetch|ls-remote|pull|clone)\b|merge-base\.sh/;

/**
 * Every git connection allowed in the steps this contract covers: the step,
 * the command and why the checkout and GitHub's API cannot give the data.
 */
const ALLOWED = [
  {
    step: 'Interaction check: fetch the base branch for the component analysis',
    command: /git fetch origin \$\{\{ github\.base_ref \}\} --depth=50/,
    reason:
      'an interaction check skips the merge-base search and compares with its base tip',
  },
  {
    step: 'Find the merge base',
    command: /git fetch -q --depth=1 origin "\$sha"/,
    reason:
      "GitHub's compare named a merge base that the 50-commit head checkout does not hold",
  },
  {
    step: 'Find the merge base',
    command: /merge-base\.sh "\$BASE_REF"/,
    reason: "the fallback when GitHub's compare call fails",
  },
  {
    step: "Build the latest release's API surface without main's copy",
    command: /git fetch -q --no-tags --depth=1 origin "\+refs\/tags\/\$\{TAG\}/,
    reason:
      "Main kept no API surface for the release, so the tag's tree is built",
  },
  {
    step: 'Report API changes against the latest release',
    command: /git fetch -q --no-tags --depth=1 origin "\$TAG_SHA"/,
    reason: "the release tag's commit, only when the checkout lacks it",
  },
  {
    step: 'Check Changeset coverage',
    command:
      /git fetch --no-tags --depth=1 origin "\+refs\/tags\/\$\{RELEASED\}/,
    reason: "the released CLI JSON ids are read from the tag's tree with git",
  },
];

/**
 * A step's script without its comment lines, with each continued line joined
 * to the line it ends. Comments go first: bash does not continue a comment.
 */
const joined = run =>
  String(run ?? '')
    .split('\n')
    .filter(line => !line.trim().startsWith('#'))
    .join('\n')
    .replace(/\s*\\\n\s*/g, ' ');

/** The network command lines of a step's script, without comments. */
const networkLines = run =>
  joined(run)
    .split('\n')
    .map(line => line.trim())
    .filter(line => !line.startsWith('#') && NETWORK.test(line));

/** Lines in `steps` that open a connection no entry allows. */
const unlisted = (steps, allowed = ALLOWED) =>
  steps.flatMap(step =>
    networkLines(step.run)
      .filter(
        line =>
          !allowed.some(
            entry => entry.step === step.name && entry.command.test(line),
          ),
      )
      .map(line => `${step.name ?? step.uses}: ${line}`),
  );

/** A network read that fails must name what it could not read. */
const READ = /\bgit\b.*\bfetch\b|\bcurl\b|\bgh api\b/;

/** Network reads in `run` without an `if !` guard that prints a named `::error` and exits. */
const unnamedReads = (run, title = 'Changeset coverage') => {
  const lines = joined(run)
    .split('\n')
    .map(line => line.trim());
  return lines.filter((line, i) => {
    if (line.startsWith('#') || !READ.test(line)) return false;
    const handler = lines.slice(i, i + 4).join('\n');
    return !(
      /^if ! /.test(line) &&
      handler.includes(`echo "::error title=${title}::`) &&
      /exit 1/.test(handler)
    );
  });
};

const storybook = load('ci.yml').jobs['build-storybook'].steps;
const coverage = load('lint.yml').jobs.lint.steps.find(
  step => step.name === 'Check Changeset coverage',
);

describe('git connections inside a step', () => {
  it('fails a step that fetches what the checkout or the API already gives', () => {
    expect(
      unlisted([
        {
          name: 'Fetch base branch for PR analysis',
          run: 'git fetch origin ${{ github.base_ref }} --depth=50',
        },
        {
          name: 'Check Changeset coverage',
          run: 'git fetch --no-tags --depth=2 origin "$MERGE_SHA"',
        },
      ]),
    ).toEqual([
      'Fetch base branch for PR analysis: git fetch origin ${{ github.base_ref }} --depth=50',
      'Check Changeset coverage: git fetch --no-tags --depth=2 origin "$MERGE_SHA"',
    ]);
  });

  it('leaves build-storybook only the listed connections', () => {
    expect(unlisted(storybook)).toEqual([]);
  });

  it('leaves the Changeset coverage step only the release tag fetch', () => {
    expect(coverage).toBeDefined();
    expect(unlisted([coverage])).toEqual([]);
    expect(coverage.run).not.toMatch(/git ls-remote/);
  });

  it('catches a fetch continued onto a second line, and an unnamed API read', () => {
    expect(
      unlisted([
        {
          name: 'Find the merge base',
          run: 'git -c protocol.version=2 \\\n  fetch -q --depth=1 origin main',
        },
      ]),
    ).toEqual([
      'Find the merge base: git -c protocol.version=2 fetch -q --depth=1 origin main',
    ]);
    expect(
      unnamedReads('gh api "repos/$REPO/git/matching-refs/tags/v" > "$tags"'),
    ).toEqual(['gh api "repos/$REPO/git/matching-refs/tags/v" > "$tags"']);
  });

  it('reads the command after a comment line that ends in a backslash', () => {
    expect(
      unlisted([
        {
          name: 'Find the merge base',
          run: '# a note \\\ngit fetch -q origin "$BASE_REF"',
        },
      ]),
    ).toEqual(['Find the merge base: git fetch -q origin "$BASE_REF"']);
  });

  it('names what the Changeset coverage step could not read when a network read fails', () => {
    expect(
      joined(coverage.run)
        .split('\n')
        .filter(line => READ.test(line)).length,
    ).toBeGreaterThan(0);
    expect(unnamedReads(coverage.run)).toEqual([]);
  });
});
