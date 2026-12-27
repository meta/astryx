// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file docs-images-fixture.mjs
 * The canary-only page that the docs images browser check reads: a doc with
 * every form of image, read through the CLI's docs API with `{images: true}`
 * as a doc the CLI ships, so the page proves the whole path from the read to
 * the rendered picture. It is served at /docs/docs-images-fixture and listed
 * nowhere (no category, and `fixture` keeps it out of the sitemap), like the
 * blog's fixture posts.
 *
 * @input The docs reader, the docsite's `public` folder, and whether the
 *   build is the canary one.
 * @output The page, or null outside canary. On canary its image files are
 *   copied into public/docs-images/docs-images-fixture/ (ignored by git);
 *   outside canary that folder is removed, so the orphan check never sees it.
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {fileURLToPath} from 'node:url';
import {addCliDocRoot} from '../../../../packages/cli/foundation/discovery/name-roots.mjs';

const FIXTURE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../packages/cli/test/fixtures/docs-images-fixture',
);

/** The fixture doc's name: its route, slug, and image folder. */
export const DOCS_IMAGES_FIXTURE = 'docs-images-fixture';

/**
 * @param {(topic: string, section: undefined, options: object) => Promise<any>} readDocs
 * @param {{canary: boolean, publicDir: string}} options
 * @returns {Promise<{topic: string, title: string, description: string, category: null, fixture: true, sections: any[]} | null>}
 */
export async function docsImagesFixturePage(readDocs, {canary, publicDir}) {
  const images = path.join(publicDir, 'docs-images', DOCS_IMAGES_FIXTURE);
  fs.rmSync(images, {recursive: true, force: true});
  if (!canary) return null;
  fs.cpSync(path.join(FIXTURE, 'images'), images, {recursive: true});

  // A project that configures the fixture package, whose docs read as the
  // CLI's own, so they may hold images.
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-docs-images-'));
  try {
    fs.writeFileSync(
      path.join(project, 'package.json'),
      '{"name": "fixture"}\n',
    );
    fs.writeFileSync(
      path.join(project, 'astryx.config.mjs'),
      "export default {integrations: ['@astryx-fixtures/docs-images']};\n",
    );
    const pkg = path.join(
      project,
      'node_modules',
      '@astryx-fixtures',
      'docs-images',
    );
    fs.mkdirSync(pkg, {recursive: true});
    for (const entry of ['package.json', 'astryx.integration.mjs', 'docs']) {
      fs.cpSync(path.join(FIXTURE, entry), path.join(pkg, entry), {
        recursive: true,
      });
    }
    addCliDocRoot(path.join(pkg, 'docs'));
    const read = await readDocs(DOCS_IMAGES_FIXTURE, undefined, {
      cwd: project,
      images: true,
    });
    return {
      topic: DOCS_IMAGES_FIXTURE,
      title: read.data.title,
      description: read.data.description,
      category: null,
      fixture: true,
      sections: read.data.sections,
    };
  } finally {
    fs.rmSync(project, {recursive: true, force: true});
  }
}
