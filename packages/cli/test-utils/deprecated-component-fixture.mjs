// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file A fixture project whose integration documents a deprecated component.
 * @input makeLinkedFixture, which links the CLI's own Core and CLI.
 * @output makeDeprecatedComponentFixture: a project beside Core whose
 *   `@acme/tiles` integration documents `TileColumns`, deprecated in favor of
 *   `TileGrid`, and `TileGrid` itself.
 * @position Test support for the commands that print a component's
 *   `deprecated` field. Core's own docs need not hold a deprecated component,
 *   so these tests bring one.
 */

import fs from 'node:fs';
import path from 'node:path';
import {makeLinkedFixture, removeLinkedFixture} from './linked-fixture.mjs';

/** The `deprecated` field of the fixture's `TileColumns` doc. */
export const TILE_DEPRECATION = Object.freeze({
  replacement: 'TileGrid',
  description: 'Render a TileGrid with columns instead.',
});

/**
 * Makes the fixture project and returns its path. Remove it with
 * removeDeprecatedComponentFixture.
 * @returns {string}
 */
export function makeDeprecatedComponentFixture() {
  const dir = makeLinkedFixture('astryx-deprecated-', [
    '@astryxdesign/core',
    '@astryxdesign/cli',
  ]);
  fs.writeFileSync(
    path.join(dir, 'astryx.config.mjs'),
    "export default { integrations: ['@acme/tiles'] };\n",
  );
  const pkg = path.join(dir, 'node_modules', '@acme', 'tiles');
  fs.mkdirSync(path.join(pkg, 'components'), {recursive: true});
  fs.writeFileSync(
    path.join(pkg, 'package.json'),
    '{"name":"@acme/tiles","version":"1.0.0"}\n',
  );
  fs.writeFileSync(
    path.join(pkg, 'astryx.integration.mjs'),
    "export default { components: './components' };\n",
  );
  for (const [name, extra] of [
    ['TileColumns', {deprecated: TILE_DEPRECATION}],
    ['TileGrid', {}],
  ]) {
    fs.writeFileSync(
      path.join(pkg, 'components', `${name}.doc.mjs`),
      `export default ${JSON.stringify({
        type: 'component',
        name,
        usage: {
          description: `${name} arranges tiles in a step-by-step wizard.`,
        },
        props: [],
        ...extra,
      })};\n`,
    );
    fs.writeFileSync(
      path.join(pkg, 'components', `${name}.tsx`),
      `export function ${name}() { return null; }\n`,
    );
  }
  return dir;
}

/**
 * Removes a fixture that makeDeprecatedComponentFixture made.
 * @param {string} dir
 */
export function removeDeprecatedComponentFixture(dir) {
  removeLinkedFixture(dir);
}
