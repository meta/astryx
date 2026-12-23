// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Unit coverage for the review gate's changed-file reader.
 * @input Stub GitHub APIs and a fake exec runner standing in for git.
 * @output The file objects each route returns, and the fail-closed throws.
 * @position Node regression coverage for review-signal-files.cjs.
 */

import {createRequire} from 'node:module';
import {describe, expect, it, vi} from 'vitest';

const require = createRequire(import.meta.url);
const {
  LIST_FILES_LIMIT,
  parseNameStatus,
  readPullRequestFiles,
} = require('./review-signal-files.cjs');

const BASE = 'a'.repeat(40);
const HEAD = 'b'.repeat(40);
const MERGE_BASE = 'c'.repeat(40);

function nameStatus(files) {
  return files
    .flatMap(file =>
      file.status === 'renamed'
        ? ['R100', file.previous_filename, file.filename]
        : [
            {added: 'A', removed: 'D', modified: 'M'}[file.status],
            file.filename,
          ],
    )
    .map(field => `${field}\0`)
    .join('');
}

function setup({changedFiles, listed = [], gitOutput = ''}) {
  const github = {
    paginate: vi.fn(async (method, options) => (await method(options)).data),
    rest: {
      pulls: {listFiles: vi.fn(async () => ({data: listed}))},
      repos: {
        compareCommitsWithBasehead: vi.fn(async () => ({
          data: {merge_base_commit: {sha: MERGE_BASE}, files: []},
        })),
      },
    },
  };
  const exec = {
    getExecOutput: vi.fn(async (command, args) => ({
      exitCode: 0,
      stdout: args.includes('diff') ? gitOutput : '',
      stderr: '',
    })),
  };
  const pr = {
    number: 7,
    changed_files: changedFiles,
    base: {sha: BASE},
    head: {sha: HEAD},
  };
  const read = () =>
    readPullRequestFiles({
      github,
      exec,
      owner: 'meta',
      repo: 'astryx',
      pr,
      gitDir: '/tmp/files.git',
    });
  return {github, exec, read};
}

const many = count =>
  Array.from({length: count}, (_, i) => ({
    filename: `docs/page-${i}.md`,
    status: 'added',
  }));

describe('readPullRequestFiles', () => {
  it("returns GitHub's list when it names every file", async () => {
    const listed = many(301);
    const h = setup({changedFiles: 301, listed});
    await expect(h.read()).resolves.toBe(listed);
    expect(h.exec.getExecOutput).not.toHaveBeenCalled();
  });

  it('reads a pull request over the list limit from git, without the list', async () => {
    const files = many(LIST_FILES_LIMIT + 1);
    const h = setup({
      changedFiles: files.length,
      gitOutput: nameStatus(files),
    });
    await expect(h.read()).resolves.toEqual(files);
    expect(h.github.rest.pulls.listFiles).not.toHaveBeenCalled();
    expect(h.github.rest.repos.compareCommitsWithBasehead).toHaveBeenCalledWith(
      expect.objectContaining({basehead: `${BASE}...${HEAD}`}),
    );
    const commands = h.exec.getExecOutput.mock.calls.map(([, args]) => args);
    expect(commands[0]).toEqual([
      'init',
      '--quiet',
      '--bare',
      '/tmp/files.git',
    ]);
    expect(commands).toContainEqual([
      '--git-dir',
      '/tmp/files.git',
      'remote',
      'add',
      'origin',
      'https://github.com/meta/astryx.git',
    ]);
    // The low-speed stop is in the repository's config, set before any
    // transfer, so the diff's own blob fetch reads it too.
    const configIndex = name =>
      commands.findIndex(
        args => args.includes('config') && args.includes(name),
      );
    const fetchIndex = commands.findIndex(args => args.includes('fetch'));
    const diffIndex = commands.findIndex(args => args.includes('diff'));
    expect(commands[configIndex('http.lowSpeedLimit')]).toEqual([
      '--git-dir',
      '/tmp/files.git',
      'config',
      'http.lowSpeedLimit',
      '1000',
    ]);
    expect(commands[configIndex('http.lowSpeedTime')]).toEqual([
      '--git-dir',
      '/tmp/files.git',
      'config',
      'http.lowSpeedTime',
      '60',
    ]);
    for (const name of ['http.lowSpeedLimit', 'http.lowSpeedTime']) {
      expect(configIndex(name)).toBeGreaterThan(0);
      expect(configIndex(name)).toBeLessThan(fetchIndex);
      expect(configIndex(name)).toBeLessThan(diffIndex);
    }
    const fetch = commands.find(args => args.includes('fetch'));
    expect(fetch).toEqual(
      expect.arrayContaining([
        'origin',
        '--depth=1',
        '--filter=blob:none',
        MERGE_BASE,
        HEAD,
      ]),
    );
    const diff = commands.find(args => args.includes('diff'));
    expect(diff.slice(-2)).toEqual([MERGE_BASE, HEAD]);
    expect(diff).toEqual(
      expect.arrayContaining(['--no-ext-diff', '--no-textconv']),
    );
    // Nothing is checked out: no command writes a working tree.
    for (const args of commands) {
      expect(args).not.toContain('checkout');
      expect(args).not.toContain('worktree');
    }
  });

  it('reads from git when the list names fewer files than the pull request', async () => {
    const files = many(5);
    const h = setup({
      changedFiles: 5,
      listed: files.slice(0, 4),
      gitOutput: nameStatus(files),
    });
    await expect(h.read()).resolves.toEqual(files);
    expect(h.github.rest.pulls.listFiles).toHaveBeenCalled();
  });

  it('throws when git names a different number of files', async () => {
    const h = setup({
      changedFiles: LIST_FILES_LIMIT + 2,
      gitOutput: nameStatus(many(LIST_FILES_LIMIT + 1)),
    });
    await expect(h.read()).rejects.toThrow(
      `git named ${LIST_FILES_LIMIT + 1} of ${LIST_FILES_LIMIT + 2} changed files; refusing to classify an incomplete PR.`,
    );
  });

  it('throws when git fails', async () => {
    const h = setup({changedFiles: LIST_FILES_LIMIT + 1});
    h.exec.getExecOutput.mockRejectedValueOnce(new Error('git failed'));
    await expect(h.read()).rejects.toThrow('git failed');
  });

  it("names git's own error when a git command exits nonzero", async () => {
    const h = setup({changedFiles: LIST_FILES_LIMIT + 1});
    h.exec.getExecOutput.mockImplementation(async (command, args) =>
      args.includes('fetch')
        ? {
            exitCode: 128,
            stdout: '',
            stderr:
              'remote: Internal error\nfatal: unable to access the remote: the connection was reset\n',
          }
        : {exitCode: 0, stdout: '', stderr: ''},
    );
    await expect(h.read()).rejects.toThrow(
      'git fetch exited 128: fatal: unable to access the remote: the connection was reset',
    );
    for (const [, , options] of h.exec.getExecOutput.mock.calls) {
      expect(options).toMatchObject({ignoreReturnCode: true});
    }
  });

  it("names git's own error when git init fails", async () => {
    const h = setup({changedFiles: LIST_FILES_LIMIT + 1});
    h.exec.getExecOutput.mockImplementation(async (command, args) =>
      args[0] === 'init'
        ? {
            exitCode: 128,
            stdout: '',
            stderr: 'fatal: cannot mkdir: No space left on device\n',
          }
        : {exitCode: 0, stdout: '', stderr: ''},
    );
    await expect(h.read()).rejects.toThrow(
      'git init exited 128: fatal: cannot mkdir: No space left on device',
    );
  });

  it('throws before running git when a commit is not a full SHA', async () => {
    const h = setup({changedFiles: LIST_FILES_LIMIT + 1});
    h.github.rest.repos.compareCommitsWithBasehead.mockResolvedValueOnce({
      data: {merge_base_commit: {sha: '--upload-pack=x'}},
    });
    await expect(h.read()).rejects.toThrow(
      'merge base is not a full commit SHA',
    );
    expect(h.exec.getExecOutput).not.toHaveBeenCalled();
  });
});

describe('parseNameStatus', () => {
  it('maps each status to GitHub file objects, with a rename as one file', () => {
    expect(
      parseNameStatus(
        'M\0README.md\0A\0docs/new.md\0D\0docs/old.md\0T\0link\0' +
          'R087\0packages/core/src/A.tsx\0apps/sandbox/A.tsx\0',
      ),
    ).toEqual([
      {filename: 'README.md', status: 'modified'},
      {filename: 'docs/new.md', status: 'added'},
      {filename: 'docs/old.md', status: 'removed'},
      {filename: 'link', status: 'changed'},
      {
        filename: 'apps/sandbox/A.tsx',
        previous_filename: 'packages/core/src/A.tsx',
        status: 'renamed',
      },
    ]);
  });

  it('keeps paths with spaces and newlines whole', () => {
    expect(parseNameStatus('A\0docs/a b\nc.md\0')).toEqual([
      {filename: 'docs/a b\nc.md', status: 'added'},
    ]);
  });

  it('rejects an unknown status or a missing path', () => {
    expect(() => parseNameStatus('C100\0a\0b\0')).toThrow('unknown status');
    expect(() => parseNameStatus('R100\0a\0')).toThrow('no path');
  });
});
