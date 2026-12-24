// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file no-internal-scan.test.mjs
 * @input .github/scripts/no-internal-scan.cjs and
 *   .github/workflows/no-internal.yml, run against a stub GitHub
 * @output Proof that the no-internal check fails on an internal reference in
 *   a pull request's diff, title or body, names only where it is, and passes
 *   a clean one
 * @position Node coverage for the no-internal check
 */

import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {describe, expect, it, vi} from 'vitest';
import yaml from 'yaml';

const require = createRequire(import.meta.url);
const scan = require('./no-internal-scan.cjs');
const root = path.resolve(import.meta.dirname, '../..');
const workflow = yaml.parse(
  fs.readFileSync(path.join(root, '.github/workflows/no-internal.yml'), 'utf8'),
);

// Stand-in rules in the secret's format: two that ignore case, one that
// matches case. The real list is never in the repository.
const PATTERNS = [
  'PATTERNS\tsecret-host\\.example',
  'PATTERNS\tprivate-tool',
  'CASE_PATTERNS\tZQ[0-9]{6,8}\\b',
  'CASE_PATTERNS\tAB[0-9]{6}\\b',
  // Title and body only, then their prose only (rules 5 and 6).
  'BODY_PATTERNS\t\\bsession [0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\b',
  'BODY_PROSE_PATTERNS\t\\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\b',
].join('\n');
// A made-up id in the session-id shape.
const ID = '1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d';
const HEAD = 'a'.repeat(40);

function patch(lines) {
  return [
    `@@ -1,1 +1,${lines.length + 1} @@`,
    ' kept',
    ...lines.map(line => `+${line}`),
  ].join('\n');
}

function stub({
  title = 'fix: a thing',
  body = 'A clean body.',
  files,
  changedFiles,
  heads = {},
}) {
  const listed = files ?? [
    {
      filename: 'packages/core/src/A.tsx',
      status: 'modified',
      patch: patch(['const a = 1;']),
    },
  ];
  const getContent = vi.fn(async ({path: filePath, ref}) => {
    expect(ref).toBe(HEAD);
    if (!(filePath in heads)) throw new Error(`no ${filePath}`);
    return {data: heads[filePath]};
  });
  const github = {
    paginate: async (method, options) => (await method(options)).data,
    rest: {
      pulls: {
        get: async () => ({
          data: {
            title,
            body,
            changed_files: changedFiles ?? listed.length,
            head: {sha: HEAD, repo: {full_name: 'fork/astryx'}},
          },
        }),
        listFiles: async () => ({data: listed}),
      },
      repos: {getContent},
    },
  };
  const core = {info: vi.fn(), error: vi.fn(), setFailed: vi.fn()};
  const context = {
    repo: {owner: 'meta', repo: 'astryx'},
    payload: {pull_request: {number: 7}},
  };
  return {github, core, context, getContent};
}

const check = (input, patternsText = PATTERNS) =>
  scan.checkPullRequest({...input, patternsText});
const printed = core =>
  [...core.error.mock.calls, ...core.setFailed.mock.calls].flat().join('\n');

describe('the no-internal check', () => {
  it('passes a clean pull request', async () => {
    const input = stub({});
    const findings = await check(input);
    expect(findings).toEqual([]);
    expect(input.core.setFailed).not.toHaveBeenCalled();
  });

  it('fails on an internal reference a file adds, naming the file and line but never the match', async () => {
    const input = stub({
      files: [
        {
          filename: 'docs/guide.md',
          status: 'modified',
          patch: patch(['Read it on the Secret-Host.example page.', 'Fine.']),
        },
      ],
    });
    const findings = await check(input);
    expect(findings).toEqual([
      {where: 'docs/guide.md', line: 2, rule: 1, length: 19},
    ]);
    expect(input.core.setFailed).toHaveBeenCalledTimes(1);
    const output = printed(input.core);
    expect(output).toContain(
      'docs/guide.md:2: internal reference (rule 1, 19 characters)',
    );
    expect(output.toLowerCase()).not.toContain('secret-host');
  });

  it('scans the title and the body, which make the squash message', async () => {
    const input = stub({
      title: 'fix: as ZQ1234567 asked',
      body: 'Context.\nRan private-tool on it.',
    });
    const findings = await check(input);
    expect(findings).toEqual([
      {where: 'title', rule: 3, length: 9},
      {where: 'body', line: 2, rule: 2, length: 12},
    ]);
    expect(printed(input.core)).not.toMatch(/ZQ1234567|private-tool/i);
  });

  it('ignores a line a file removes, and a CSS hex color', async () => {
    const input = stub({
      files: [
        {
          filename: 'packages/core/src/A.stylex.ts',
          status: 'modified',
          patch: [
            '@@ -1,2 +1,2 @@',
            '-// see ZQ1234567',
            "+color: '#AB123456',",
            ' kept',
          ].join('\n'),
        },
      ],
    });
    expect(await check(input)).toEqual([]);
    // The same id in prose is still found.
    expect(scan.scanText('see AB123456', scan.parsePatterns(PATTERNS))).toEqual(
      [{line: 1, rule: 4, length: 8}],
    );
  });

  it('fails on a session id in the body or title, by its body rule', async () => {
    const input = stub({
      title: `fix: from session ${ID}`,
      body: `Context.\nWorked on in session ${ID}.`,
    });
    const findings = await check(input);
    expect(findings).toEqual(
      expect.arrayContaining([
        {where: 'title', rule: 5, length: 44},
        {where: 'body', line: 2, rule: 5, length: 44},
      ]),
    );
    expect(printed(input.core)).not.toContain(ID);
  });

  it('fails on a session URL in the body, by the every-text host rule', async () => {
    const input = stub({
      body: `See https://secret-host.example/${ID} for the run.`,
    });
    expect(await check(input)).toEqual([
      {where: 'body', line: 1, rule: 1, length: 19},
    ]);
  });

  it('fails on a bare id in body prose, and not in code, a URL or an attribute', async () => {
    expect(
      await check(stub({body: `Picked up where ${ID} left off.`})),
    ).toEqual([{where: 'body', line: 1, rule: 6, length: 36}]);
    const quiet = [
      ['```', `const id = '${ID}';`, '```'].join('\n'),
      `The fixture \`${ID}\` stays.`,
      `![shot](https://github.com/user-attachments/assets/${ID})`,
      `<img src="https://github.com/user-attachments/assets/${ID}">`,
    ].join('\n');
    expect(await check(stub({body: quiet}))).toEqual([]);
  });

  it('never applies a body rule to a file', async () => {
    const input = stub({
      files: [
        {
          filename: 'docs/fixture.md',
          status: 'modified',
          patch: patch([`session ${ID}`, ID]),
        },
      ],
    });
    expect(await check(input)).toEqual([]);
  });

  it('matches case only where the rule says so', () => {
    const rules = scan.parsePatterns(PATTERNS);
    expect(scan.scanText('zq1234567', rules)).toEqual([]);
    expect(scan.scanText('PRIVATE-TOOL', rules)).toEqual([
      {line: 1, rule: 2, length: 12},
    ]);
  });

  it('reads a file at the head when GitHub gives no patch, and skips a binary one', async () => {
    const input = stub({
      files: [
        {filename: 'big.json', status: 'added'},
        {filename: 'logo.png', status: 'added'},
      ],
      heads: {
        'big.json': '{\n  "host": "secret-host.example"\n}\n',
        'logo.png': Buffer.from([0x89, 0x50, 0x00, 0x01]),
      },
    });
    const findings = await check(input);
    expect(findings).toEqual([
      {where: 'big.json', line: 2, rule: 1, length: 19},
    ]);
    expect(input.getContent).toHaveBeenCalledWith(
      expect.objectContaining({
        owner: 'fork',
        repo: 'astryx',
        path: 'big.json',
        mediaType: {format: 'raw'},
      }),
    );
  });

  it('fails closed on an empty pattern list, a bad rule, or a partial file list', async () => {
    await expect(check(stub({}), '')).rejects.toThrow(
      'the pattern list is empty',
    );
    await expect(check(stub({}), 'PATTERNS\t(unclosed')).rejects.toThrow(
      'pattern 1 of the pattern list is not a valid regular expression',
    );
    await expect(check(stub({changedFiles: 3001}))).rejects.toThrow(
      'cannot be scanned in full',
    );
  });

  it('never prints a pattern when a rule is bad', async () => {
    await expect(check(stub({}), 'PATTERNS\tsecret-(host')).rejects.not.toThrow(
      /secret/,
    );
  });
});

describe('the no-internal workflow', () => {
  const job = workflow.jobs['no-internal'];

  it('runs on pull_request_target for every change to the diff, title or body', () => {
    expect(workflow.on).toEqual({
      pull_request_target: {
        branches: ['main'],
        types: [
          'opened',
          'synchronize',
          'reopened',
          'edited',
          'ready_for_review',
        ],
      },
    });
    expect(job.name).toBe('no-internal');
  });

  it('reads only, and never checks out or runs pull-request code', () => {
    expect(workflow.permissions).toEqual({});
    expect(job.permissions).toEqual({
      contents: 'read',
      'pull-requests': 'read',
    });
    expect(
      job.steps.some(step => step.uses?.startsWith('actions/checkout')),
    ).toBe(false);
    const [step] = job.steps;
    expect(step.uses).toBe('actions/github-script@v9');
    expect(step.with.script).toContain('ref: context.sha');
    expect(step.with.script).toContain(
      "'.github/scripts/no-internal-scan.cjs'",
    );
  });

  it('takes its patterns from the NO_INTERNAL_PATTERNS secret, and only in env', () => {
    const [step] = job.steps;
    expect(step.env).toEqual({
      NO_INTERNAL_PATTERNS: '${{ secrets.NO_INTERNAL_PATTERNS }}',
    });
    expect(step.with.script).not.toContain('secrets.');
  });
});
