// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file generate-shapes.mjs
 * @input The packed models of data/ and the Lucide test model of Lab
 * @output data/<library>.shapes.json: stroke data and fill choices per icon
 * @position TopoIcon playground; run by hand after a model or the Lab
 *   roundness code changes
 *
 * Usage, from the repository root:
 *   pnpm -F @astryxdesign/sandbox generate:topoicon-shapes [library ...]
 */

import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import * as prettier from 'prettier';
import {createServer} from 'vite';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));

// Vite runs the TypeScript sources of Lab, as it does for the page.
const server = await createServer({
  configFile: false,
  root: HERE,
  logLevel: 'error',
  server: {middlewareMode: true, hmr: false, watch: null, ws: false},
});
try {
  const {MODEL_FILES, STROKE_WIDTH} = await server.ssrLoadModule(
    path.join(HERE, 'libraryInfo.ts'),
  );
  const {precompute} = await server.ssrLoadModule(
    path.join(HERE, 'precompute.ts'),
  );
  const asked = process.argv.slice(2);
  const libraries = asked.length ? asked : Object.keys(MODEL_FILES);
  for (const library of libraries) {
    const file = MODEL_FILES[library];
    const bytes = new Uint8Array(fs.readFileSync(path.join(HERE, file)));
    const shapes = precompute(bytes, STROKE_WIDTH[library]);
    const out = path.join(HERE, `data/${library}.shapes.json`);
    const options = await prettier.resolveConfig(out);
    fs.writeFileSync(
      out,
      await prettier.format(JSON.stringify(shapes), {
        ...options,
        filepath: out,
      }),
    );
    const overlaps = Object.values(shapes.fills).map(fill => fill.overlap);
    const limited = Object.entries(shapes.strokes).flatMap(([name, styles]) =>
      Object.entries(styles)
        .filter(([, data]) => data.sharpLimit > 0)
        .map(([style, data]) => `${name} ${style} ${data.sharpLimit}`),
    );
    console.log(
      `${library}: ${Object.keys(shapes.strokes).length} icons; ` +
        `${overlaps.filter(v => v >= 0.97).length} of ${overlaps.length} fills match; ` +
        `corners limited: ${limited.join(', ') || 'none'}`,
    );
  }
} finally {
  await server.close();
}
