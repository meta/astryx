// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file swizzle-legs.mjs
 * @input A pull request's changed files (the GitHub API, or SWIZZLE_LEGS_CHANGED)
 * @output How many swizzle-proof legs a pull request without the
 *   `ci:run-swizzle` label starts, so admission counts them before they start
 *   (spec:AST-030 DEC-16, spec:AST-110 DEC-3)
 * @position Run by ci.yml's room job from its sparse checkout, before
 *   anything is installed: it imports only Node and the proof's scope rule
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

/** The proof's legs: one per swizzle-proof.<n>.test.mjs file (ci.yml's matrix). */
export const SLICES = 8;

/** GitHub lists at most this many files of a pull request; a longer list is cut. */
export const FILES_CAP = 3000;

/** Paths the room's sparse checkout cannot classify: see {@link planLegs}. */
const UNREADABLE_IN_ROOM =
  /^(?:pnpm-lock\.yaml|package\.json|packages\/core\/src\/(?:.+\/)?[A-Z][^/]*\.doc\.mjs)$/;

const REPO = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

/**
 * The legs a change starts: every slice when the proof's scope is not `none`.
 * A non-test CLI source path counts as every slice too: the room job's sparse
 * checkout may lack a CLI module the swizzle copy reads, and the scope job,
 * which has the whole tree, may class it as toolchain. A scope that could not
 * be read counts every slice (fail safe).
 * @param {{changed: string[], mode: 'none'|'affected'|'all'|null}} change
 * @returns {number}
 */
export function planLegs({changed, mode}) {
  // A cut file list may miss the path that starts the legs.
  if (mode == null || changed.length >= FILES_CAP) return SLICES;
  // The room's one-commit sparse checkout cannot diff the lockfile or the root
  // manifest, and has no Core source to tell a target's doc from another
  // capitalized doc, so these count every leg wherever the count runs.
  if (changed.some(file => UNREADABLE_IN_ROOM.test(file))) return SLICES;
  if (mode !== 'none') return SLICES;
  const cliSource = changed.some(
    file =>
      file.startsWith('packages/cli/') &&
      !/\.(?:test|spec)\.[cm]?[jt]sx?$|(?:^|\/)__(?:tests|fixtures|mocks)__\//.test(
        file,
      ),
  );
  return cliSource ? SLICES : 0;
}

/** The pull request's changed files, from SWIZZLE_LEGS_CHANGED or the API. */
function changedFiles() {
  if (process.env.SWIZZLE_LEGS_CHANGED != null) {
    return process.env.SWIZZLE_LEGS_CHANGED.split(',').filter(Boolean);
  }
  const out = execFileSync(
    'gh',
    [
      'api',
      '--paginate',
      `repos/${process.env.GITHUB_REPOSITORY}/pulls/${process.env.PR_NUMBER}/files?per_page=100`,
      '--jq',
      '.[].filename',
    ],
    {encoding: 'utf8', maxBuffer: 64e6},
  );
  return out.split('\n').filter(Boolean);
}

/**
 * The legs an unlabelled pull request starts for its own change: the proof's
 * scope rule with Core-only scope, counted by {@link planLegs}. Admission and
 * the capacity tools (count.mjs) share it.
 * @param {string[]} changed
 */
export async function autoLegs(changed) {
  process.env.SWIZZLE_PROOF_CHANGED = changed.join(',');
  process.env.SWIZZLE_PROOF_PACKAGES = 'core';
  const {runScope} = await import(
    pathToFileURL(path.join(REPO, 'packages/cli/test/swizzle-proof/scope.mjs'))
      .href
  );
  const {scope} = runScope();
  return {legs: planLegs({changed, mode: scope.mode}), scope};
}

async function main() {
  let legs = SLICES;
  try {
    const changed = changedFiles();
    let scope;
    ({legs, scope} = await autoLegs(changed));
    console.log(
      `Swizzle proof: ${legs} leg(s) (scope ${scope.mode}${scope.reason ? `: ${scope.reason}` : ''})`,
    );
  } catch (error) {
    console.log(
      `Swizzle proof: counting every leg (${SLICES}); the scope could not be read: ${String(error).slice(0, 200)}`,
    );
  }
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `legs=${legs}\n`);
  }
}

if (
  process.argv[1] &&
  fs.existsSync(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await main();
}
