// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Every published component package's own component docs against its
 * TypeScript props, with the comparison `astryx doctor integration
 * components` runs plus its `callbacks` option, which holds a documented
 * callback prop the package declares to the code's signature (prop-drift.mjs
 * lists what it leaves out). Any difference fails: fix the doc, or the
 * props, so they agree. The Chinese tables (`docsZh`) write their own types,
 * so their types are held to the code too.
 */

import * as fs from 'node:fs';
import {createRequire} from 'node:module';
import * as path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {describe, expect, it} from 'vitest';
import {comparePropDocs} from '../foundation/discovery/prop-drift.mjs';

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(CLI, '..', '..');
const {COMPONENT_PACKAGES} = createRequire(import.meta.url)(
  path.join(REPO, 'scripts', 'component-packages.cjs'),
);

/**
 * Docs whose own export has no same-stem source, which discovery flags in an
 * integration: listed, never compared as a guess.
 */
const UNCHECKED = {
  core: [
    'src/Chat/ChatComposerTokenElement.doc.mjs ChatComposerTokenElement',
    'src/ContextMenu/ContextMenuItem.doc.mjs ContextMenuItem',
    'src/Text/Heading.doc.mjs Heading',
    'src/theme/SyntaxTheme.doc.mjs SyntaxTheme',
    'src/Table/tableAccessibilityGrid.doc.mjs tableAccessibilityGrid',
  ],
};

/**
 * Every `<Name>.doc.mjs` under a package's src, as the command reads a
 * package's docs: with its same-stem `<Name>.tsx`, or with none.
 * @param {string} srcDir
 */
function docPairs(srcDir) {
  /** @type {Array<{name: string, docPath: string, sourcePath: string | null}>} */
  const pairs = [];
  /** @param {string} dir */
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      if (entry.name === 'node_modules' || entry.name === '__tests__') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.doc.mjs')) {
        const name = entry.name.slice(0, -'.doc.mjs'.length);
        const sourcePath = path.join(dir, `${name}.tsx`);
        pairs.push({
          name,
          docPath: full,
          sourcePath: fs.existsSync(sourcePath) ? sourcePath : null,
        });
      }
    }
  };
  walk(srcDir);
  return pairs.sort((a, b) => a.docPath.localeCompare(b.docPath));
}

/**
 * @param {{src: string, pairs: ReturnType<typeof docPairs>}} pkg
 * @param {(docPath: string) => Promise<any>} [loadDoc]
 */
function compare(pkg, loadDoc) {
  const packageDir = path.join(REPO, path.dirname(pkg.src));
  return comparePropDocs(pkg.pairs, {
    packageDir,
    resolveFrom: [packageDir],
    callbacks: true,
    ...(loadDoc ? {loadDoc} : {}),
  });
}

/**
 * The component packages published as stable releases. A private package
 * (Lab, Charts, Vega) publishes only canary builds of experimental components,
 * so its docs are not held to its props; it is compared from the release that
 * makes it public.
 * @param {{src: string}} pkg
 */
const isPublished = pkg =>
  !JSON.parse(
    fs.readFileSync(
      path.join(REPO, path.dirname(pkg.src), 'package.json'),
      'utf8',
    ),
  ).private;

const PACKAGES = COMPONENT_PACKAGES.filter(isPublished).map(
  /** @param {{name: string, src: string}} pkg */ pkg => ({
    ...pkg,
    pairs: docPairs(path.join(REPO, pkg.src)),
  }),
);

describe.each(PACKAGES.map(pkg => [pkg.name, pkg]))(
  '%s: component docs match the props',
  (_name, pkg) => {
    it('has no prop drift', async () => {
      const report = await compare(pkg);
      const unchecked =
        UNCHECKED[/** @type {keyof typeof UNCHECKED} */ (pkg.name)] ?? [];
      expect(report.status).toBe('checked');
      expect(
        report.unchecked.map(u => `${u.doc} ${u.component}`),
        'These docs could not be compared: their reasons are in report.unchecked.',
      ).toEqual(unchecked);
      if (pkg.pairs.length > unchecked.length) {
        expect(report.components).toBeGreaterThan(0);
        expect(report.callbacksChecked).toBeGreaterThan(0);
      }
      expect(
        report.findings.map(
          f => `${f.doc} ${f.component}.${f.prop} ${f.kind}: ${f.message}`,
        ),
        'Fix these docs (or the props) so they agree.',
      ).toEqual([]);
      expect(
        (report.callbackFindings ?? []).map(
          f => `${f.doc} ${f.component}.${f.prop}: ${f.message}`,
        ),
        'Fix these callback types in the docs (or the props) so they agree.',
      ).toEqual([]);
    }, 120_000);
  },
);

// Only packages whose docs carry Chinese tables: elsewhere the case would
// compare nothing.
const ZH_PACKAGES = PACKAGES.filter(pkg =>
  pkg.pairs.some(pair =>
    fs.readFileSync(pair.docPath, 'utf8').includes('export const docsZh'),
  ),
);

describe.each(ZH_PACKAGES.map(pkg => [pkg.name, pkg]))(
  '%s: Chinese component docs',
  (_name, pkg) => {
    it('document every type as the code declares it', async () => {
      // A translation may cover only some props, so only types are compared.
      const report = await compare(pkg, async docPath => {
        const {docs, docsZh} = await import(pathToFileURL(docPath).href);
        return {
          name: docs?.name,
          props: docsZh?.props,
          components: docsZh?.components,
        };
      });
      expect(report.status).toBe('checked');
      expect(report.components).toBeGreaterThan(0);
      const wrong = [
        ...report.findings.filter(f => f.kind === 'type_mismatch'),
        ...(report.callbackFindings ?? []),
      ].map(f => `${f.doc} (zh) ${f.component}.${f.prop}: ${f.message}`);
      expect(wrong, 'Fix these types in the docsZh tables.').toEqual([]);
    }, 120_000);
  },
);

/**
 * Props every component takes and every overlay may leave to the English
 * text.
 */
const STANDARD_PROPS = new Set([
  'ref',
  'xstyle',
  'className',
  'style',
  'data-testid',
]);

/** @param {any} host */
const overlayPropNames = host =>
  new Set([
    ...(host?.props ?? []).map((/** @type {any} */ p) => p.name),
    ...Object.keys(host?.propDescriptions ?? {}),
  ]);

/**
 * What a zh or dense overlay leaves unread or untranslated, as the CLI applies
 * it: a key naming no prop, a top-level block on a doc whose props sit in its
 * components, a component or non-standard prop missing from an overlay that
 * translates prop text, and a Chinese description with no Chinese in it.
 * @param {string} docPath
 * @param {string} overlayName
 * @param {any} docs
 * @param {any} overlay
 * @returns {string[]}
 */
function overlayGaps(docPath, overlayName, docs, overlay) {
  const where = `${path.relative(REPO, docPath)} ${overlayName}`;
  /** @type {string[]} */
  const gaps = [];
  /** @type {Array<[string, any[], any]>} */
  const hosts = [];
  if (Array.isArray(docs.props)) hosts.push([docs.name, docs.props, overlay]);
  else if (overlay.propDescriptions || overlay.props) {
    gaps.push(
      `${where}: top-level prop text on a doc whose props are in components[]; it is never read`,
    );
  }
  for (const entry of overlay.components ?? []) {
    if (
      !(docs.components ?? []).some(
        (/** @type {any} */ c) => c.name === entry.name,
      )
    ) {
      gaps.push(`${where}: components entry ${entry.name} names no component`);
    }
  }
  for (const component of docs.components ?? []) {
    if (!Array.isArray(component.props)) continue;
    const entry = (overlay.components ?? []).find(
      (/** @type {any} */ c) => c.name === component.name,
    );
    hosts.push([component.name, component.props, entry]);
  }
  const translatesProps = hosts.some(
    ([, , host]) => overlayPropNames(host).size,
  );
  for (const [name, props, host] of hosts) {
    const known = new Set(props.map((/** @type {any} */ p) => p.name));
    for (const key of overlayPropNames(host)) {
      if (!known.has(key)) gaps.push(`${where} ${name}.${key}: names no prop`);
    }
    if (!translatesProps) continue;
    const covered = overlayPropNames(host);
    const missing = props
      .map((/** @type {any} */ p) => p.name)
      .filter(
        (/** @type {string} */ p) => !STANDARD_PROPS.has(p) && !covered.has(p),
      );
    if (missing.length)
      gaps.push(`${where} ${name}: no entry for ${missing.join(', ')}`);
    if (overlayName !== 'docsZh') continue;
    const texts = [
      ...(host?.props ?? []).map((/** @type {any} */ p) => [
        p.name,
        p.description,
      ]),
      ...Object.entries(host?.propDescriptions ?? {}),
    ];
    for (const [prop, text] of texts) {
      if (text && !/[\u4e00-\u9fff]/u.test(text)) {
        gaps.push(
          `${where} ${name}.${prop}: the description is not in Chinese`,
        );
      }
    }
  }
  return gaps;
}

describe.each(PACKAGES.map(pkg => [pkg.name, pkg]))(
  '%s: zh and dense overlays',
  (_name, pkg) => {
    it('cover every component and prop of the props they translate, and name nothing else', async () => {
      /** @type {string[]} */
      const gaps = [];
      for (const pair of pkg.pairs) {
        const mod = await import(pathToFileURL(pair.docPath).href);
        if (!mod.docs) continue;
        for (const overlayName of ['docsZh', 'docsDense']) {
          if (mod[overlayName]) {
            gaps.push(
              ...overlayGaps(
                pair.docPath,
                overlayName,
                mod.docs,
                mod[overlayName],
              ),
            );
          }
        }
      }
      expect(gaps, 'Add, translate or delete these overlay entries.').toEqual(
        [],
      );
    });
  },
);
