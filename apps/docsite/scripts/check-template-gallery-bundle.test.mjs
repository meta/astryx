// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file check-template-gallery-bundle.test.mjs
 * @input check-template-gallery-bundle.mjs; fixture build output folders
 * @output The check finds the templates route's prerendered HTML in the
 *   default layout and in the deployment adapter layout, and fails when the
 *   route is not prerendered, when its HTML is missing, or when an initial
 *   chunk holds deferred preview code.
 * @position A Node test; it builds nothing
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {afterEach, describe, expect, it} from 'vitest';
import {
  checkTemplateGalleryBundle,
  prerenderedHtmlPath,
} from './check-template-gallery-bundle.mjs';

const roots = [];

/** A fixture `.next` folder. `layout` is `app`, `adapter` or `none`. */
function build({prerendered = true, layout = 'app', chunk = 'export {}'} = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-gallery-check-'));
  roots.push(root);
  fs.writeFileSync(
    path.join(root, 'prerender-manifest.json'),
    JSON.stringify({
      routes: prerendered ? {'/templates': {srcRoute: '/templates'}} : {},
    }),
  );
  const html =
    '<html><script src="/_next/static/chunks/main.js" async></script></html>';
  const htmlPath = {
    app: path.join(root, 'server/app/templates.html'),
    adapter: path.join(
      root,
      'server/route-cache/APP_PAGE/0f1e2d/$/templates.html',
    ),
  }[layout];
  if (htmlPath) {
    fs.mkdirSync(path.dirname(htmlPath), {recursive: true});
    fs.writeFileSync(htmlPath, html);
  }
  fs.mkdirSync(path.join(root, 'static/chunks'), {recursive: true});
  fs.writeFileSync(path.join(root, 'static/chunks/main.js'), chunk);
  return {root, htmlPath};
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    fs.rmSync(root, {recursive: true, force: true});
  }
});

describe('the template gallery bundle check', () => {
  it('reads the HTML at server/app/templates.html', () => {
    const {root, htmlPath} = build({layout: 'app'});
    expect(prerenderedHtmlPath(root, '/templates')).toBe(htmlPath);
    expect(checkTemplateGalleryBundle(root)).toMatch(
      /passed: 1 initial chunks/,
    );
  });

  it('reads the HTML in the deployment adapter layout', () => {
    const {root, htmlPath} = build({layout: 'adapter'});
    expect(prerenderedHtmlPath(root, '/templates')).toBe(htmlPath);
    expect(checkTemplateGalleryBundle(root)).toMatch(/passed/);
  });

  it('fails when the route is not prerendered', () => {
    const {root} = build({prerendered: false, layout: 'none'});
    expect(() => checkTemplateGalleryBundle(root)).toThrow(
      /\/templates is not prerendered/,
    );
  });

  it('fails when the route is prerendered but its HTML is missing', () => {
    const {root} = build({layout: 'none'});
    expect(() => checkTemplateGalleryBundle(root)).toThrow(
      /its HTML is in neither/,
    );
  });

  it('fails when an initial chunk holds deferred preview code', () => {
    const {root} = build({chunk: 'const activeUsersData = []'});
    expect(() => checkTemplateGalleryBundle(root)).toThrow(
      /full template source/,
    );
  });
});
