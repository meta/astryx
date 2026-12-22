// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file changeset-coverage-tags.test.mjs
 * @input .github/workflows/lint.yml, the Check Changeset coverage step
 * @output Runs the step's script with stand-ins for curl, git and node: it
 *   picks the newest vX.Y.Z tag from one page of GitHub's tag list, and it
 *   stops with a named error when GitHub says another page follows
 * @position Contract test for the repository's GitHub Actions workflows
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

const root = path.resolve(import.meta.dirname, '../..');
const step = yaml
  .parse(fs.readFileSync(path.join(root, '.github/workflows/lint.yml'), 'utf8'))
  .jobs.lint.steps.find(each => each.name === 'Check Changeset coverage');

const MERGE_SHA = 'm'.repeat(40);

/** Runs the step's script; `headers` is the response header text curl gets. */
function runStep({headers}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'changeset-tags-'));
  const bin = path.join(dir, 'bin');
  fs.mkdirSync(bin);
  const script = (name, body) => {
    fs.writeFileSync(path.join(bin, name), `#!/bin/bash\n${body}\n`);
    fs.chmodSync(path.join(bin, name), 0o755);
  };
  const tags = JSON.stringify(
    ['v0.7.9', 'v0.7.29', 'v0.7.30-rc.1', 'astryx-announced/v0.3.0'].map(
      tag => ({ref: `refs/tags/${tag}`}),
    ),
  );
  fs.writeFileSync(path.join(dir, 'headers'), headers);
  fs.writeFileSync(path.join(dir, 'tags.json'), tags);
  // Like curl: -D writes the response headers, -o the body.
  script(
    'curl',
    `while [ $# -gt 0 ]; do case "$1" in -D) cp "${dir}/headers" "$2"; shift;; -o) cp "${dir}/tags.json" "$2"; shift;; esac; shift; done`,
  );
  script(
    'git',
    `echo "git $*" >> "${dir}/calls"; if [ "$1" = rev-parse ]; then echo ${MERGE_SHA}; fi`,
  );
  script('node', `echo "node $*" >> "${dir}/calls"`);
  const result = spawnSync('bash', ['-e', '-c', step.run], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      MERGE_SHA,
      GH_TOKEN: 'token',
      REPO: 'owner/repo',
      RUNNER_TEMP: dir,
    },
  });
  const calls = fs.existsSync(path.join(dir, 'calls'))
    ? fs.readFileSync(path.join(dir, 'calls'), 'utf8')
    : '';
  fs.rmSync(dir, {recursive: true, force: true});
  return {status: result.status, stdout: result.stdout, calls};
}

describe('the Changeset coverage step', () => {
  it('picks the newest vX.Y.Z tag from a one-page tag list', () => {
    const run = runStep({
      headers: 'HTTP/2 200\r\ncontent-type: application/json\r\n',
    });
    expect(run.status).toBe(0);
    expect(run.calls).toContain(
      'git fetch --no-tags --depth=1 origin +refs/tags/v0.7.29:refs/tags/v0.7.29',
    );
    expect(run.calls).toContain('--released v0.7.29');
  });

  it('stops by name when GitHub says another page of tags follows', () => {
    const run = runStep({
      headers:
        'HTTP/2 200\r\nLink: <https://api.github.com/repositories/1/git/matching-refs/tags/v?page=2>; rel="next", <https://api.github.com/repositories/1/git/matching-refs/tags/v?page=3>; rel="last"\r\n',
    });
    expect(run.status).toBe(1);
    expect(run.stdout).toContain(
      "::error title=Changeset coverage::GitHub's API returned the release tags in more than one page",
    );
    expect(run.calls).not.toContain('git fetch');
    expect(run.calls).not.toContain('node ');
  });
});
