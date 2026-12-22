#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file publish-stills.mjs
 * @input `--input <dir>` (the stills artifact: `head/<key>.png`,
 *   `base/<key>.png`), `--pr <number>`, `--head-sha <sha>`,
 *   `--repository <owner/repo>`, and a token in GITHUB_TOKEN
 * @output One commit of the stills, each a file with a PNG or WebP signature of at most
 *   500 KB, to the pull request's `assets/pr-<number>` branch under
 *   `stills/<head sha>/{head,base}/<key>.png`; writes `image_base` (their raw
 *   URL prefix) and `published` to GITHUB_OUTPUT
 * @position The Chrome macOS stills workflow's publish job. It runs main's
 *   code, never the pull request's, and writes only that branch. A path is
 *   built only from a cell key that matches CELL_KEY, and the branch only
 *   from the validated PR number.
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
import {CELL_KEY, MAX_CELLS} from './chrome-macos-stills.mjs';
import {commitAssets, isPublishableImage} from './lib/assets-branch.mjs';

const SIDES = ['head', 'base'];

/** The stills to publish: {path, bytes, still} for each safe key's file with a PNG or WebP signature, head and base. */
export function stillsToPublish(input, headSha) {
  if (!/^[0-9a-f]{40}$/.test(String(headSha)))
    throw new Error('not a head SHA');
  const files = [];
  for (const side of SIDES) {
    const dir = path.join(input, side);
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir).sort()) {
      if (!name.endsWith('.png')) continue;
      const key = name.slice(0, -'.png'.length);
      if (!CELL_KEY.test(key)) continue;
      const file = path.join(dir, name);
      if (!fs.statSync(file).isFile()) continue;
      const bytes = fs.readFileSync(file);
      if (!isPublishableImage(bytes)) continue;
      files.push({
        still: `${side}/${key}.png`,
        path: `stills/${headSha}/${side}/${key}.png`,
        bytes,
      });
    }
  }
  return files.slice(0, 2 * MAX_CELLS);
}

/** Publishes the stills; returns {imageBase, published}, or null when there are none. */
export async function publishStills({input, pr, headSha, repository, request}) {
  const files = stillsToPublish(input, headSha);
  if (files.length === 0) return null;
  const branch = await commitAssets({
    files,
    pr,
    repository,
    request,
    message: `Chrome macOS stills for #${pr} at ${headSha.slice(0, 7)}`,
  });
  return {
    imageBase: `https://raw.githubusercontent.com/${repository}/${branch}/stills/${headSha}/`,
    published: files.map(file => file.still),
  };
}

if (
  process.argv[1] &&
  fs.existsSync(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const flag = name => {
    const index = process.argv.indexOf(`--${name}`);
    return index === -1 ? null : process.argv[index + 1];
  };
  const pr = Number(flag('pr'));
  const headSha = String(flag('head-sha') ?? '');
  const repository = String(flag('repository') ?? '');
  if (!Number.isSafeInteger(pr) || pr <= 0)
    throw new Error('--pr must be a PR number');
  if (!/^[0-9a-f]{40}$/.test(headSha))
    throw new Error('--head-sha must be a full SHA');
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository))
    throw new Error('--repository must be owner/repo');
  const token = process.env.GITHUB_TOKEN;
  const request = (method, route, body) =>
    fetch(`https://api.github.com${route}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        accept: 'application/vnd.github+json',
        'content-type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  const result = await publishStills({
    input: path.resolve(flag('input')),
    pr,
    headSha,
    repository,
    request,
  });
  if (result && process.env.GITHUB_OUTPUT)
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `image_base=${result.imageBase}\npublished=${JSON.stringify(result.published)}\n`,
    );
  console.log(
    result
      ? `Published ${result.published.length} stills under ${result.imageBase}`
      : 'No stills to publish.',
  );
}
