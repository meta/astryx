// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file assets-branch.mjs
 * @input Files ({path, bytes}), a PR number, an `owner/repo`, and a request
 *   function for the GitHub API
 * @output One commit on the pull request's `assets/pr-<number>` branch, and
 *   the checks every published image passes (PNG or WebP of at most 500 KB)
 * @position The writer the PR report's frames job and the Chrome macOS stills
 *   publish job share. It imports nothing, so a sparse checkout of it and its
 *   caller runs.
 */

export const MAX_FRAME_BYTES = 500 * 1024;

/** A PNG or WebP no larger than MAX_FRAME_BYTES, by its own bytes. */
export function isPublishableImage(bytes) {
  if (
    !Buffer.isBuffer(bytes) ||
    bytes.length === 0 ||
    bytes.length > MAX_FRAME_BYTES
  )
    return false;
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (bytes.subarray(0, 8).equals(png)) return true;
  return (
    bytes.subarray(0, 4).toString('latin1') === 'RIFF' &&
    bytes.subarray(8, 12).toString('latin1') === 'WEBP'
  );
}

/**
 * The file that marks an assets branch as created by this script. The daily
 * branch pruner deletes only marked branches, once their PR closes; a branch
 * someone pushed by hand never gets the marker.
 */
export const MARKER = '.pr-report-frames';

/** The only ref this script writes: PR #<pr>'s assets branch. */
export function assetsBranch(pr) {
  if (!Number.isSafeInteger(pr) || pr <= 0) throw new Error('not a PR number');
  return `assets/pr-${pr}`;
}

async function api(request, method, route, body) {
  const response = await request(method, route, body);
  if (response.status === 404) return null;
  if (response.status >= 300)
    throw new Error(`${method} ${route} failed: ${response.status}`);
  return response.json();
}

/**
 * One commit of `files` ({path, bytes}) on `assets/pr-<pr>`, on top of the
 * branch when it exists, marking a branch it creates with MARKER. The ref is
 * built only from the validated PR number. Returns the branch name.
 */
export async function commitAssets({files, pr, repository, request, message}) {
  const branch = assetsBranch(pr);
  const ref = await api(
    request,
    'GET',
    `/repos/${repository}/git/ref/heads/${branch}`,
  );
  const parent = ref?.object?.sha ?? null;
  const parentCommit = parent
    ? await api(request, 'GET', `/repos/${repository}/git/commits/${parent}`)
    : null;
  const tree = [];
  if (!parent) {
    const marker = await api(
      request,
      'POST',
      `/repos/${repository}/git/blobs`,
      {
        content: Buffer.from(
          'Created by the PR report; pruned when the PR closes.\n',
        ).toString('base64'),
        encoding: 'base64',
      },
    );
    tree.push({path: MARKER, mode: '100644', type: 'blob', sha: marker.sha});
  }
  for (const entry of files) {
    const blob = await api(request, 'POST', `/repos/${repository}/git/blobs`, {
      content: entry.bytes.toString('base64'),
      encoding: 'base64',
    });
    tree.push({path: entry.path, mode: '100644', type: 'blob', sha: blob.sha});
  }
  const newTree = await api(request, 'POST', `/repos/${repository}/git/trees`, {
    ...(parentCommit ? {base_tree: parentCommit.tree.sha} : {}),
    tree,
  });
  const commit = await api(
    request,
    'POST',
    `/repos/${repository}/git/commits`,
    {
      message,
      tree: newTree.sha,
      parents: parent ? [parent] : [],
    },
  );
  if (parent)
    await api(
      request,
      'PATCH',
      `/repos/${repository}/git/refs/heads/${branch}`,
      {
        sha: commit.sha,
      },
    );
  else
    await api(request, 'POST', `/repos/${repository}/git/refs`, {
      ref: `refs/heads/${branch}`,
      sha: commit.sha,
    });
  return branch;
}
