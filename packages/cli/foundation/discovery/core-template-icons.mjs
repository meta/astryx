// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Static core-template icon and project icon-set discovery for
 *   build-time Webpack loaders. Reads descriptors and declared integration
 *   manifests without executing authored modules (`foundation/fs/import-url.mjs`),
 *   so Webpack's persistent cache tracks every dependency without warnings.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {listDirEntries} from '../fs/listing-cache.mjs';
import {assertWithin} from '../fs/path-safety.mjs';
import {findPackageRoot} from '../fs/paths.mjs';
import {readDeclaredDependencies} from '../integrations/declared-dependencies.mjs';
import {resolveInstalledPackageDir} from '../integrations/installed-package.mjs';
import {findManifestPaths} from '../integrations/manifest-paths.mjs';
import {babelParser} from '../runtime/lazy-dependencies.mjs';
import {discoverIntegrationIconSets} from './icon-set-discovery.mjs';
import {
  ALL_TEMPLATE_SUFFIXES,
  BLOCKS_DIR,
  PAGES_DIR,
  TEMPLATE_SUFFIX_RE,
  findIntegrationDocFiles,
  matchedTemplateSuffix,
} from './template-ids.mjs';

/**
 * Unwrap parenthesized and TypeScript type-assertion expressions.
 * @param {any} node
 * @returns {any}
 */
function unwrapExpression(node) {
  let current = node;
  while (
    current &&
    (current.type === 'ParenthesizedExpression' ||
      current.type === 'TSAsExpression' ||
      current.type === 'TSSatisfiesExpression')
  ) {
    current = current.expression;
  }
  return current;
}

/**
 * Extract the static `export default { ... }` ObjectExpression from a module.
 * @param {string} source
 * @returns {any | null}
 */
function defaultExportObject(source) {
  let ast;
  try {
    ast = babelParser().parse(source, {
      sourceType: 'module',
      plugins: ['typescript', 'jsx'],
    });
  } catch {
    return null;
  }
  for (const statement of ast.program.body) {
    if (statement.type !== 'ExportDefaultDeclaration') continue;
    const expr = unwrapExpression(statement.declaration);
    if (expr?.type === 'ObjectExpression') return expr;
  }
  return null;
}

/**
 * Look up a static property on an ObjectExpression by name.
 * @param {any} obj
 * @param {string} keyName
 * @returns {any | null}
 */
function objectProperty(obj, keyName) {
  if (obj?.type !== 'ObjectExpression') return null;
  for (const prop of obj.properties) {
    if (prop.type !== 'ObjectProperty' || prop.computed) continue;
    const name =
      prop.key.type === 'Identifier'
        ? prop.key.name
        : prop.key.type === 'StringLiteral'
          ? prop.key.value
          : null;
    if (name === keyName) return unwrapExpression(prop.value);
  }
  return null;
}

/**
 * Read the static `icons` map from a core template doc file, if present.
 * @param {string} docPath
 * @returns {Record<string, string> | undefined}
 */
function readStaticTemplateIcons(docPath) {
  let source;
  try {
    source = fs.readFileSync(docPath, 'utf8');
  } catch {
    return undefined;
  }
  if (!source.includes('icons')) return undefined;
  const root = defaultExportObject(source);
  const iconsNode = objectProperty(root, 'icons');
  if (iconsNode?.type !== 'ObjectExpression') return undefined;
  /** @type {Record<string, string>} */
  const icons = {};
  for (const prop of iconsNode.properties) {
    if (prop.type !== 'ObjectProperty' || prop.computed) continue;
    const key =
      prop.key.type === 'Identifier'
        ? prop.key.name
        : prop.key.type === 'StringLiteral'
          ? prop.key.value
          : null;
    const val = unwrapExpression(prop.value);
    if (key !== null && val?.type === 'StringLiteral') {
      icons[key] = val.value;
    }
  }
  return icons;
}

/**
 * @param {string} dirPath
 * @returns {string | null}
 */
function findPageDocFile(dirPath) {
  for (const suffix of ALL_TEMPLATE_SUFFIXES) {
    const candidate = path.join(dirPath, `template${suffix}`);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

/**
 * Discover core templates' source paths, doc paths, and static `icons` maps
 * without executing doc modules.
 * @returns {Promise<Array<{filePath: string, docPath: string, icons?: Record<string, string>}>>}
 */
export async function discoverCoreTemplateIcons() {
  /** @type {Array<{filePath: string, docPath: string, icons?: Record<string, string>}>} */
  const templates = [];

  if (fs.existsSync(PAGES_DIR)) {
    for (const dir of listDirEntries(PAGES_DIR).filter(e => e.isDirectory())) {
      const dirPath = path.join(PAGES_DIR, dir.name);
      const docPath =
        findPageDocFile(dirPath) ?? path.join(dirPath, 'template.doc.mjs');
      const icons = readStaticTemplateIcons(docPath);
      templates.push({
        filePath: path.join(dirPath, 'page.tsx'),
        docPath,
        ...(icons ? {icons} : {}),
      });
    }
  }

  for (const docPath of findIntegrationDocFiles(
    BLOCKS_DIR,
    TEMPLATE_SUFFIX_RE,
  )) {
    const suffix = matchedTemplateSuffix(docPath);
    if (!suffix) continue;
    const basename = path.basename(docPath, suffix);
    const tsxPath = path.join(path.dirname(docPath), basename + '.tsx');
    if (!fs.existsSync(tsxPath)) continue;
    const icons = readStaticTemplateIcons(docPath);
    templates.push({
      filePath: tsxPath,
      docPath,
      ...(icons ? {icons} : {}),
    });
  }

  return templates;
}

/**
 * Read `experimental.iconSets` statically from an integration manifest.
 * @param {string} manifestPath
 * @returns {string | null}
 */
function readStaticIconSetsPath(manifestPath) {
  let source;
  try {
    source = fs.readFileSync(manifestPath, 'utf8');
  } catch {
    return null;
  }
  if (!source.includes('iconSets')) return null;
  const root = defaultExportObject(source);
  const experimental = objectProperty(root, 'experimental');
  const iconSets = objectProperty(experimental, 'iconSets');
  return iconSets?.type === 'StringLiteral' ? iconSets.value : null;
}

/**
 * Discover installed icon sets in `cwd` statically, following the CLI's own
 * declared-dependency, single-manifest, and package-containment rules without
 * executing `astryx.integration.*` modules.
 * @param {string} cwd
 * @returns {Promise<{sets: import('./icon-set-discovery.mjs').DiscoveredIconSet[], withdrawn: import('./icon-set-discovery.mjs').WithdrawnIconSet[]}>}
 */
export async function discoverProjectIconSets(cwd) {
  const projectDir = findPackageRoot(cwd) ?? cwd;
  /** @type {import('./icon-set-discovery.mjs').DiscoveredIconSet[]} */
  const sets = [];
  /** @type {import('./icon-set-discovery.mjs').WithdrawnIconSet[]} */
  const withdrawn = [];

  for (const {name} of readDeclaredDependencies(projectDir)) {
    const resolved = resolveInstalledPackageDir(name, projectDir);
    if (!resolved) continue;
    const manifests = findManifestPaths(resolved.packageDir);
    if (manifests.length !== 1) continue;
    const iconSetsRel = readStaticIconSetsPath(manifests[0]);
    if (!iconSetsRel) continue;

    let iconSetsRoot;
    try {
      iconSetsRoot = assertWithin(iconSetsRel, resolved.packageDir, {
        label: 'contribution root',
      });
    } catch {
      continue;
    }

    const found = discoverIntegrationIconSets(
      {
        name,
        __packageDir: resolved.packageDir,
        iconSets: iconSetsRoot,
      },
      {projectDir},
    );
    sets.push(...found.sets);
    withdrawn.push(...found.withdrawn);
  }

  return {sets, withdrawn};
}
