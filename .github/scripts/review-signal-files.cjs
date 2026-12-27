// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Reads every file a pull request changes, for the review gate.
 * @input The pull request at the event's head, a GitHub client, and an exec runner.
 * @output File objects with filename, previous_filename, and status, or a throw.
 * @position review-signal.yml loads it from its own trusted commit, dependency-free.
 *
 * GitHub's file list names at most LIST_FILES_LIMIT files. A larger pull
 * request reads its names from a diff of git objects fetched into a bare
 * repository. Nothing is checked out and no fetched file runs: git compares
 * trees and blob ids only.
 */

'use strict';

const LIST_FILES_LIMIT = 3000;

// The status names GitHub's file list uses for each git name-status letter.
// Copies are not detected, so a `C` line never appears.
const STATUS_NAMES = {
  A: 'added',
  D: 'removed',
  M: 'modified',
  T: 'changed',
  R: 'renamed',
};

const SHA = /^[0-9a-f]{40}$/i;

function requireSha(value, what) {
  if (typeof value !== 'string' || !SHA.test(value)) {
    throw new Error(`The ${what} is not a full commit SHA: ${value}`);
  }
  return value;
}

/**
 * Parses `git diff --name-status -z` output. A rename line carries its
 * previous path first, as GitHub's `previous_filename`.
 */
function parseNameStatus(output) {
  const fields = String(output).split('\0');
  if (fields[fields.length - 1] === '') fields.pop();
  const files = [];
  let index = 0;
  const next = code => {
    const value = fields[index++];
    if (!value) throw new Error(`git diff named no path after "${code}".`);
    return value;
  };
  while (index < fields.length) {
    const code = fields[index++];
    const status = STATUS_NAMES[code.charAt(0)];
    if (!status)
      throw new Error(`git diff reported an unknown status "${code}".`);
    if (status === 'renamed') {
      const previous = next(code);
      files.push({filename: next(code), previous_filename: previous, status});
    } else {
      files.push({filename: next(code), status});
    }
  }
  return files;
}

/**
 * Names the files between the merge base of the pull request's base and head
 * and that head, as GitHub's three-dot compare does. Only commit and tree
 * objects of those two commits are fetched; a rename's blobs are fetched on
 * demand to score its similarity.
 */
async function readFilesFromGit({
  github,
  exec,
  owner,
  repo,
  pr,
  gitDir,
  serverUrl = 'https://github.com',
}) {
  const baseSha = requireSha(pr.base.sha, 'base');
  const headSha = requireSha(pr.head.sha, 'head');
  const {data: compared} = await github.rest.repos.compareCommitsWithBasehead({
    owner,
    repo,
    basehead: `${baseSha}...${headSha}`,
    per_page: 1,
  });
  const mergeBase = requireSha(compared?.merge_base_commit?.sha, 'merge base');
  // A failing git command throws with git's own last line of stderr, so a
  // held pull request's marker can say what failed.
  const run = async args => {
    const result = await exec.getExecOutput('git', args, {
      silent: true,
      ignoreReturnCode: true,
    });
    if (result.exitCode !== 0) {
      const command = args[0] === '--git-dir' ? args[2] : args[0];
      const last =
        (result.stderr || '').trim().split('\n').pop() || 'no output';
      throw new Error(`git ${command} exited ${result.exitCode}: ${last}`);
    }
    return result;
  };
  const git = args => run(['--git-dir', gitDir, ...args]);
  await run(['init', '--quiet', '--bare', gitDir]);
  await git(['remote', 'add', 'origin', `${serverUrl}/${owner}/${repo}.git`]);
  // A stalled transfer stops instead of holding the job: set in the
  // repository's own config, so the fetch below and the blob fetch that the
  // rename detection in `git diff` starts in this blob-less repository both
  // read it.
  await git(['config', 'http.lowSpeedLimit', '1000']);
  await git(['config', 'http.lowSpeedTime', '60']);
  await git([
    'fetch',
    '--quiet',
    '--no-tags',
    '--depth=1',
    '--filter=blob:none',
    'origin',
    mergeBase,
    headSha,
  ]);
  const {stdout} = await git([
    'diff',
    '--name-status',
    '-z',
    '--no-ext-diff',
    '--no-textconv',
    '--find-renames',
    mergeBase,
    headSha,
  ]);
  return parseNameStatus(stdout);
}

/**
 * Every file the pull request changes. GitHub's list is read when it can
 * name them all. A larger pull request, or a list that names a different
 * number, is read from git. Throws when neither names exactly
 * `pr.changed_files` files: an incomplete list never classifies a pull request.
 */
async function readPullRequestFiles(options) {
  const {github, owner, repo, pr, core} = options;
  const expected = pr.changed_files;
  let listed = null;
  if (expected <= LIST_FILES_LIMIT) {
    listed = await github.paginate(github.rest.pulls.listFiles, {
      owner,
      repo,
      pull_number: pr.number,
      per_page: 100,
    });
    if (listed.length === expected) return listed;
  }
  core?.info(
    `PR #${pr.number}: GitHub's file list ${listed ? `named ${listed.length}` : 'cannot name all'} of ${expected} changed files; reading the names from git.`,
  );
  const files = await readFilesFromGit(options);
  if (files.length !== expected) {
    throw new Error(
      `git named ${files.length} of ${expected} changed files; refusing to classify an incomplete PR.`,
    );
  }
  return files;
}

// The comment review-signal posts when it holds a pull request it cannot
// classify (its files can't be read in full). Every complete read, and every
// clear of the gate, removes it.
const UNCLASSIFIABLE_MARKER = '<!-- review-signal:above-file-limit -->';

/**
 * Removes review-signal's "not classified" marker comments from a pull
 * request, best effort: a failed read or delete warns and never throws, and a
 * comment another run removed first (404) is done.
 */
async function removeUnclassifiableMarkers({
  github,
  core,
  owner,
  repo,
  issueNumber,
}) {
  let comments;
  try {
    comments = await github.paginate(github.rest.issues.listComments, {
      owner,
      repo,
      issue_number: issueNumber,
      per_page: 100,
    });
  } catch (e) {
    core?.warning(
      `Could not read the comments; a marker comment may stay: ${e.message}`,
    );
    return;
  }
  const stale = comments.filter(
    c =>
      c.user?.type === 'Bot' &&
      (c.body || '').startsWith(UNCLASSIFIABLE_MARKER),
  );
  for (const marker of stale) {
    try {
      await github.rest.issues.deleteComment({
        owner,
        repo,
        comment_id: marker.id,
      });
    } catch (e) {
      if (e.status !== 404)
        core?.warning(`Could not remove the marker comment: ${e.message}`);
    }
  }
}

module.exports = {
  LIST_FILES_LIMIT,
  UNCLASSIFIABLE_MARKER,
  parseNameStatus,
  readFilesFromGit,
  readPullRequestFiles,
  removeUnclassifiableMarkers,
};
