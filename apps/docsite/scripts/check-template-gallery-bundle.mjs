#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Verifies that the production templates route does not eagerly ship
 * code that only live previews or the playground need.
 *
 * The route must stay prerendered: the prerender manifest lists it, and the
 * check reads its HTML for the initial scripts. Next.js writes that HTML to
 * `server/app/<route>.html`, or, when a deployment adapter is set
 * (`NEXT_ADAPTER_PATH`, which a hosting platform can set), to
 * `server/route-cache/<kind>/<source hash>/$<route>.html`.
 */

import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const ROUTE = '/templates';
const chunkPattern = /<script[^>]+src="\/_next\/static\/chunks\/([^"?]+\.js)/g;
const forbiddenMarkers = [
  ['full template source', 'activeUsersData'],
  ['live preview dialog', 'Copy Astryx command'],
  ['Recharts runtime', 'ResponsiveContainer'],
];

/**
 * The prerendered HTML file of `route` in the build output at `nextDir`.
 * Throws when the build does not prerender the route, or prerenders it but
 * wrote no HTML file where Next.js writes one.
 */
export function prerenderedHtmlPath(nextDir, route) {
  const manifestPath = join(nextDir, 'prerender-manifest.json');
  if (!existsSync(manifestPath)) {
    throw new Error(
      `No prerender manifest at ${manifestPath}: run next build first`,
    );
  }
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (!manifest.routes?.[route]) {
    throw new Error(
      `${route} is not prerendered: ${manifestPath} does not list it. The route must stay static, so that its first load is the prerendered page.`,
    );
  }
  const serverDir = join(nextDir, 'server');
  const legacyPath = join(serverDir, 'app', `${route}.html`);
  if (existsSync(legacyPath)) {
    return legacyPath;
  }
  const cacheDir = join(serverDir, 'route-cache');
  const cachedPaths = existsSync(cacheDir)
    ? readdirSync(cacheDir).flatMap(kind =>
        readdirSync(join(cacheDir, kind)).map(source =>
          join(cacheDir, kind, source, `$${route}.html`),
        ),
      )
    : [];
  const found = cachedPaths.filter(path => existsSync(path));
  if (found.length === 1) {
    return found[0];
  }
  if (found.length > 1) {
    throw new Error(
      `More than one prerendered HTML file for ${route}:\n${found.join('\n')}`,
    );
  }
  throw new Error(
    `${route} is prerendered, but its HTML is in neither ${legacyPath} nor ${join(cacheDir, '<kind>', '<source>', `$${route}.html`)}`,
  );
}

/** Checks the initial scripts of the templates route in the build at `nextDir`. */
export function checkTemplateGalleryBundle(nextDir) {
  const htmlPath = prerenderedHtmlPath(nextDir, ROUTE);
  const chunksRoot = join(nextDir, 'static', 'chunks');
  const html = readFileSync(htmlPath, 'utf8');
  const chunkPaths = [
    ...new Set([...html.matchAll(chunkPattern)].map(match => match[1])),
  ];
  if (chunkPaths.length === 0) {
    throw new Error(`No initial script chunks found in ${htmlPath}`);
  }
  const violations = [];
  let totalBytes = 0;
  for (const relativePath of chunkPaths) {
    const chunkPath = join(chunksRoot, relativePath);
    const source = readFileSync(chunkPath, 'utf8');
    totalBytes += statSync(chunkPath).size;
    for (const [label, marker] of forbiddenMarkers) {
      if (source.includes(marker)) {
        violations.push(`${label} (${marker}) in ${relativePath}`);
      }
    }
  }
  if (violations.length > 0) {
    throw new Error(
      `The templates route eagerly ships deferred preview code:\n${violations
        .map(violation => `- ${violation}`)
        .join('\n')}`,
    );
  }
  return `Template gallery bundle check passed: ${chunkPaths.length} initial chunks, ${totalBytes} uncompressed bytes`;
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(checkTemplateGalleryBundle(join(appRoot, '.next')));
}
