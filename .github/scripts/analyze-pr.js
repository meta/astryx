#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @description Analyzes PR changes to detect new/modified components and gather stats
 * @input --base <branch|merge base> --head <ref> --output <file> [--exact-base]
 *   [--base-record <file>] [--force-full] | --main-record --output <file>
 * @output JSON file with component analysis; exits non-zero if the base...head diff fails (e.g. shallow clone without a merge base).
 *   With --exact-base, --base is the exact merge base, so the diff reads base
 *   to head directly and fetches nothing.
 *   With --base-record (the merge base's record, which Main keeps for each
 *   commit), the analysis also carries baseComponentStats, baseBundlePackages
 *   and baseComponentSizes read from it.
 *   --main-record writes that record for the current built tree: every public
 *   component's import and CSS size, the source modules its bundle reaches and
 *   its entry stats, and every component package's bundle stats.
 *   A changed module outside every component folder (a shared hook, the
 *   animator) owns the components whose bundle reaches it, so browser audits
 *   run for those reverse dependents; one no component reaches, or --force-full
 *   (a change to shared infrastructure), asks for full audits.
 */

const fs = require('node:fs');
const path = require('node:path');
const {execSync} = require('node:child_process');
const {
  gzipBytes: gzipTextBytes,
  measureComponentImport,
  bundleInputsByEntry,
  packageStylesheetPath,
} = require('./lib/component-size');
const {
  COMPONENT_PACKAGES,
  componentExportsFromBarrel,
  documentedComponentNames,
  flatPackageComponentNames,
  nestedPackageComponentNames,
} = require('../../scripts/component-packages.cjs');
const {isComponentSpecRecordPath} = require('./knowledge-paths.cjs');
const {storyFile} = require('./lib/story-meta.cjs');

const args = process.argv.slice(2);
const getArg = name => {
  const idx = args.indexOf(`--${name}`);
  return idx !== -1 ? args[idx + 1] : null;
};

const baseBranch = getArg('base') || 'main';
const headRef = getArg('head') || 'HEAD';
const outputFile = getArg('output') || 'analysis.json';
const baseRecordFile = getArg('base-record');
const mainRecordMode = args.includes('--main-record');
const forceFull = args.includes('--force-full');
const exactBase = args.includes('--exact-base');

const STORYBOOK_STORIES = 'apps/storybook/stories';

// Project the canonical component-package registry into the analyzer's existing
// shape. Package participation and layouts have one checked-in owner; this file
// only adds the published package name and derives its package directory.
const PACKAGES = COMPONENT_PACKAGES.map(pkg => ({
  ...pkg,
  packageName: pkg.name,
  name: `@astryxdesign/${pkg.name}`,
  dir: path.dirname(pkg.src),
}));

const pkgSrc = pkg => pkg.src;
const pkgDist = pkg => `${pkg.dir}/dist`;

// Get canonical direct public component names for a package. Nested family,
// context, and shared directories deliberately stay unresolved so audits widen.
// The canonical components a nested package's folder implements (its docs
// name them, and the barrel exports them from inside it).
const familyIndex = new Map();
function familyMembers(pkg, folder) {
  const sourceDir = path.join(process.cwd(), pkgSrc(pkg));
  if (!familyIndex.has(pkg.name)) {
    familyIndex.set(pkg.name, {
      canonical: new Set(nestedPackageComponentNames(process.cwd(), pkg)),
      exports: componentExportsFromBarrel(
        path.join(sourceDir, 'index.ts'),
        sourceDir,
      ),
    });
  }
  const {canonical, exports} = familyIndex.get(pkg.name);
  const directory = path.join(sourceDir, folder);
  try {
    return documentedComponentNames(directory).filter(
      name =>
        canonical.has(name) &&
        exports.get(name)?.startsWith(`${directory}${path.sep}`),
    );
  } catch {
    return [];
  }
}

// Every canonical component a folder implements: the package barrel exports
// it from inside that folder, documented or not (FieldLabel in Field,
// DrawerHeader in Drawer). RTL matches owners by these names.
const folderIndex = new Map();
function folderComponents(pkg, folder, repoRoot = process.cwd()) {
  const sourceDir = path.join(repoRoot, pkgSrc(pkg));
  const key = `${repoRoot}\0${pkg.name}`;
  if (!folderIndex.has(key)) {
    folderIndex.set(key, {
      canonical:
        pkg.layout === 'flat'
          ? new Set(flatPackageComponentNames(repoRoot, pkg))
          : new Set(nestedPackageComponentNames(repoRoot, pkg)),
      exports:
        pkg.layout === 'flat'
          ? new Map()
          : componentExportsFromBarrel(
              path.join(sourceDir, 'index.ts'),
              sourceDir,
            ),
    });
  }
  const {canonical, exports} = folderIndex.get(key);
  if (pkg.layout === 'flat') return canonical.has(folder) ? [folder] : [];
  const directory = path.join(sourceDir, folder);
  return [...canonical]
    .filter(name => {
      const file = exports.get(name);
      return file === directory || file?.startsWith(`${directory}${path.sep}`);
    })
    .sort();
}

function getComponentNames(pkg) {
  if (pkg.layout === 'flat') {
    return flatPackageComponentNames(process.cwd(), pkg);
  }
  const canonical = new Set(nestedPackageComponentNames(process.cwd(), pkg));
  const sourceDir = path.join(process.cwd(), pkgSrc(pkg));
  const exports = componentExportsFromBarrel(
    path.join(sourceDir, 'index.ts'),
    sourceDir,
  );
  try {
    return fs
      .readdirSync(sourceDir, {withFileTypes: true})
      .filter(entry => entry.isDirectory())
      .filter(entry => {
        const directory = path.join(sourceDir, entry.name);
        // A doc also names the components it is built from (anatomy parts
        // such as Label or Spinner). Only a component this folder implements
        // belongs to it, the same rule a11y-pr-scope.mjs applies.
        const names = documentedComponentNames(directory).filter(
          name =>
            canonical.has(name) &&
            exports.get(name)?.startsWith(`${directory}${path.sep}`),
        );
        return names.length === 1 && names[0] === entry.name;
      })
      .map(entry => entry.name)
      .sort();
  } catch {
    return [];
  }
}

// The source path of a component (dir for nested, file for flat).
function componentSrcPath(pkg, componentName) {
  return pkg.layout === 'flat'
    ? path.join(process.cwd(), pkgSrc(pkg), `${componentName}.tsx`)
    : path.join(process.cwd(), pkgSrc(pkg), componentName);
}

// The index file used to read exports (dir/index.ts for nested, the file itself for flat).
function componentIndexRef(pkg, componentName) {
  return pkg.layout === 'flat'
    ? `${pkgSrc(pkg)}/${componentName}.tsx`
    : `${pkgSrc(pkg)}/${componentName}/index.ts`;
}

// Get changed files between base and head.
//
// Prefers a three-dot diff (base...head), which only reports files changed on
// the PR branch and excludes commits already merged to base. But a three-dot
// diff needs a merge base, which a shallow clone (fetch-depth: 50) may not
// have once the PR has been open long enough for base to advance past that
// window — the diff then fails with "no merge base" and the whole job dies.
//
// On that failure we first try to deepen the shallow clone and retry the
// three-dot diff — the real fix for "base advanced past the fetch window" is
// to fetch more history, not to degrade. Only if that still cannot find a
// merge base do we fall back to a two-dot diff (base..head), which needs no
// merge base and never hard-fails the CI.
//
// The two-dot fallback is inherently lossy: it compares two trees, so a file
// whose change also exists on base (a cherry-picked/duplicated fix, or the
// same codegen output landing from another PR) vanishes from the diff
// entirely. That means two-dot can UNDER-report a PR's own changes, not just
// over-report base churn. Because downstream gates (pr-a11y) derive their
// component list from this file list, under-reporting silently skips the
// audit for a component the PR did change. The caller records the diff mode
// in the analysis output so consumers know when the file list is approximate.
// Returns { files, diffMode: 'three-dot' | 'two-dot' }.
function getChangedFiles() {
  // An exact merge base gives the three-dot file list as a plain diff from it.
  // A merge base fetched alone is not joined to the shallow head history, so
  // the three-dot form would fail and deepen the clone for nothing.
  if (exactBase) {
    try {
      const output = execSync(`git diff --name-only ${baseBranch} ${headRef}`, {
        encoding: 'utf8',
        stdio: 'pipe',
      });
      return {
        files: output.trim().split('\n').filter(Boolean),
        diffMode: 'three-dot',
      };
    } catch (e) {
      console.error(
        `::error::git diff ${baseBranch} ${headRef} failed: ${diffErrorDetail(e)}`,
      );
      process.exit(1);
    }
  }
  const threeDot = `${baseBranch}...${headRef}`;
  const tryThreeDot = () => {
    // An explicit stdio keeps git's stderr in the error, so the warning
    // below prints it once.
    const output = execSync(`git diff --name-only ${threeDot}`, {
      encoding: 'utf8',
      stdio: 'pipe',
    });
    return output.trim().split('\n').filter(Boolean);
  };
  try {
    return {files: tryThreeDot(), diffMode: 'three-dot'};
  } catch (e) {
    console.warn(
      `::warning::three-dot diff ${threeDot} failed - attempting to deepen the clone and retry`,
    );
    console.warn(diffErrorDetail(e));
  }

  // The three-dot diff failed, almost certainly because the shallow clone is
  // too shallow to contain the merge base. Deepen before giving up on the
  // accurate path; a deepened clone makes three-dot correct again. The base
  // arg arrives as "origin/main" (see ci.yml) but the fetch refspec needs the
  // bare branch name and must update the origin/<base> ref explicitly —
  // `--deepen` alone only updates FETCH_HEAD, which the three-dot ref
  // (origin/main...HEAD) needs to actually exist.
  try {
    const baseName = baseBranch.replace(/^origin\//, '');
    execSync(
      `git fetch --deepen=200 origin ${baseName}:refs/remotes/origin/${baseName}`,
      {encoding: 'utf8', stdio: 'pipe'},
    );
    return {files: tryThreeDot(), diffMode: 'three-dot'};
  } catch (e) {
    console.warn(
      `::warning::deepen failed (${diffErrorDetail(e)}) - falling back to two-dot diff`,
    );
  }

  // Last resort: a two-dot diff needs no merge base. Its file list is
  // approximate (may over-report base churn and, worse, under-report the PR's
  // own changes when they also exist on base), so the caller marks the output
  // with diffMode: 'two-dot' for any consumer to caveat.
  const twoDot = `${baseBranch}..${headRef}`;
  try {
    const output = execSync(`git diff --name-only ${twoDot}`, {
      encoding: 'utf8',
      stdio: 'pipe',
    });
    return {
      files: output.trim().split('\n').filter(Boolean),
      diffMode: 'two-dot',
    };
  } catch (e) {
    // A failed diff (e.g. base ref missing on a too-shallow clone) is not the
    // same as "no changes" — fail loudly instead of publishing an empty
    // analysis report that looks legitimate.
    console.error(`::error::git diff ${twoDot} failed: ${e.message}`);
    console.error(
      'The clone is likely too shallow to contain the base ref (see fetch-depth in ci.yml).',
    );
    process.exit(1);
  }
}

// Human-readable reason for a failed diff/deepen, preferring the fatal stderr
// line (e.g. "fatal: origin/main...HEAD: no merge base") over execSync's
// boilerplate "Command failed: ..." first line.
function diffErrorDetail(e) {
  return (e.stderr && e.stderr.toString().trim()) || e.message.split('\n')[0];
}

// Check if a component exists in the base branch.
function componentExistsInBase(pkg, componentName) {
  try {
    execSync(
      `git show ${baseBranch}:${componentIndexRef(pkg, componentName)}`,
      {
        encoding: 'utf8',
        stdio: 'pipe',
      },
    );
    return true;
  } catch {
    // A nested component folder without an index barrel still exists in base.
    if (pkg.layout === 'flat') return false;
    try {
      const listing = execSync(
        `git ls-tree --name-only ${baseBranch} -- ${pkgSrc(pkg)}/${componentName}/`,
        {encoding: 'utf8', stdio: 'pipe'},
      );
      return listing.trim().length > 0;
    } catch {
      return false;
    }
  }
}

function parseExportsFromSource(content) {
  const exportMatches = content.match(/export\s+{\s*([^}]+)\s*}/g) || [];
  const exports = [];
  for (const match of exportMatches) {
    const inner = match.replace(/export\s*{\s*/, '').replace(/\s*}/, '');
    exports.push(...inner.split(',').map(e => e.trim().split(' ')[0]));
  }
  if (content.includes('export default')) {
    exports.push('default');
  }
  return exports.filter(Boolean);
}

// Get exports from the base branch for a component (to detect new exports in modified dirs)
function getBaseExports(pkg, componentName) {
  try {
    const content = execSync(
      `git show ${baseBranch}:${componentIndexRef(pkg, componentName)}`,
      {encoding: 'utf8', stdio: 'pipe'},
    );
    return parseExportsFromSource(content);
  } catch {
    return [];
  }
}

// Get file size in human readable format
function getFileSize(filePath) {
  try {
    const stats = fs.statSync(filePath);
    const bytes = stats.size;
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)}MB`;
  } catch {
    return null;
  }
}

function getFileSizeBytes(filePath) {
  try {
    return fs.statSync(filePath).size;
  } catch {
    return null;
  }
}

// Gzipped byte count of a file, or null when the file is absent — never a
// bogus 0 for a path that does not exist.
function getGzipBytes(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  try {
    const output = execSync(`gzip -c "${filePath}" | wc -c`, {
      encoding: 'utf8',
    });
    const bytes = parseInt(output.trim(), 10);
    return Number.isFinite(bytes) && bytes > 0 ? bytes : null;
  } catch {
    return null;
  }
}

function formatBytes(bytes) {
  if (bytes === null) return null;
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)}MB`;
}

// Whether a package's `.js` files are ES modules (`"type": "module"`).
function packageIsModule(pkg) {
  try {
    const manifest = path.join(process.cwd(), pkg.dir, 'package.json');
    return JSON.parse(fs.readFileSync(manifest, 'utf8')).type === 'module';
  } catch {
    return false;
  }
}

// Resolve a package/component's dist entry files by module format. Babel
// writes ES modules with a `.js` extension in `"type": "module"` packages, so
// there `index.js` is the ESM entry; a package that is not a module ships ESM
// as `index.mjs` and CommonJS as `index.js`. `index.mjs`/`index.cjs` are ESM
// and CommonJS wherever they exist. A missing file is never measured.
function resolveEntries(distDir, pkg) {
  const existing = name => {
    const file = path.join(distDir, name);
    return fs.existsSync(file) ? file : null;
  };
  const isModule = packageIsModule(pkg);
  return {
    esmPath: existing('index.mjs') || (isModule ? existing('index.js') : null),
    cjsPath: existing('index.cjs') || (isModule ? null : existing('index.js')),
  };
}

// Get exports from a component (from the working tree / head).
function getExports(pkg, componentName) {
  const indexPath =
    pkg.layout === 'flat'
      ? componentSrcPath(pkg, componentName)
      : path.join(componentSrcPath(pkg, componentName), 'index.ts');
  try {
    const content = fs.readFileSync(indexPath, 'utf8');
    return parseExportsFromSource(content);
  } catch {
    return [];
  }
}

// Resolve the main component source file(s) to inspect for props/complexity.
function componentSourceFiles(pkg, componentName) {
  if (pkg.layout === 'flat') {
    const file = componentSrcPath(pkg, componentName);
    return fs.existsSync(file)
      ? [{dir: path.dirname(file), name: path.basename(file)}]
      : [];
  }
  const dir = componentSrcPath(pkg, componentName);
  try {
    return fs.readdirSync(dir).map(name => ({dir, name}));
  } catch {
    return [];
  }
}

// Count props for main component
function getPropsCount(pkg, componentName) {
  const files = componentSourceFiles(pkg, componentName);
  if (files.length === 0) return null;
  // Prefer the file named after the component (bare or XDS-prefixed).
  const names = files.map(f => f.name);
  const mainName =
    [`XDS${componentName}.tsx`, `${componentName}.tsx`].find(f =>
      names.includes(f),
    ) ||
    names.find(
      f =>
        (/^XDS[A-Z]\w+\.tsx$/.test(f) || /^[A-Z]\w+\.tsx$/.test(f)) &&
        !f.includes('.test.') &&
        !f.includes('Context.'),
    );
  if (!mainName) return null;
  try {
    const content = fs.readFileSync(path.join(files[0].dir, mainName), 'utf8');
    const propsMatch = content.match(
      /(?:type|interface)\s+\w*Props\w*\s*=?\s*{([^}]+)}/,
    );
    if (propsMatch) {
      return propsMatch[1]
        .split('\n')
        .filter(
          line =>
            line.trim() &&
            !line.trim().startsWith('//') &&
            !line.trim().startsWith('*') &&
            line.includes(':'),
        ).length;
    }
    return null;
  } catch {
    return null;
  }
}

// Check if component has tests
function hasTests(pkg, componentName) {
  return componentSourceFiles(pkg, componentName).some(
    f => f.name.endsWith('.test.ts') || f.name.endsWith('.test.tsx'),
  );
}

// Every readable story file in the stories tree, nested folders included
// (Charts keeps its stories in `charts/`), with its lowercased file name, the
// title of its default-export meta and its Storybook page: the docs page when
// the meta has the `autodocs` tag, as this repository's story files tag it,
// else the first story (lib/story-meta.cjs). A story that cannot be read is
// left out with a warning, so the other stories keep their links.
let storyFileList = null;
function storyFiles() {
  if (storyFileList) return storyFileList;
  const storiesDir = path.join(process.cwd(), STORYBOOK_STORIES);
  let names = [];
  try {
    names = fs.readdirSync(storiesDir, {recursive: true});
  } catch {
    names = [];
  }
  storyFileList = names
    .filter(file => file.endsWith('.stories.tsx'))
    .sort()
    .flatMap(file => {
      let content;
      try {
        content = fs.readFileSync(path.join(storiesDir, file), 'utf8');
      } catch (error) {
        console.warn(
          `::warning::cannot read story ${file}; no Storybook link uses it: ${error.message}`,
        );
        return [];
      }
      return [{name: path.basename(file).toLowerCase(), ...storyFile(content)}];
    });
  return storyFileList;
}

// Charts component names start with "Chart", and only Charts story file names
// can omit it.
const UNPREFIXED_STORY_PACKAGES = {charts: 'chart'};

// The story files of a component, best match first. A file matches when its
// name contains the component's name or the name of one of its XDS exports.
// When a match has a title in the package's Storybook namespace, only those
// matches count, so a Charts component gets its Charts page and not a Lab
// page with the same file name. A Charts story file in the Charts namespace
// can also omit the Chart prefix (Tooltip.stories.tsx documents
// ChartTooltip). Each component's matches are found once: its stats and its
// report row both read them.
const componentStoryFileCache = new Map();
function componentStoryFiles(pkg, componentName) {
  const cacheKey = `${pkg.name}\0${componentName}`;
  if (!componentStoryFileCache.has(cacheKey))
    componentStoryFileCache.set(
      cacheKey,
      matchComponentStoryFiles(pkg, componentName),
    );
  return componentStoryFileCache.get(cacheKey);
}

function matchComponentStoryFiles(pkg, componentName) {
  const searchNames = [
    componentName,
    ...getExports(pkg, componentName)
      .filter(e => e.startsWith('XDS'))
      .map(e => e.replace(/^XDS/, '')),
  ].map(name => name.toLowerCase());
  const fileNames = names => names.map(name => `${name}.stories.tsx`);
  const exactNames = fileNames(searchNames);
  const prefix = UNPREFIXED_STORY_PACKAGES[pkg.packageName];
  const unprefixedNames = prefix
    ? fileNames(
        searchNames
          .filter(
            name => name.startsWith(prefix) && name.length > prefix.length,
          )
          .map(name => name.slice(prefix.length)),
      )
    : [];
  const files = storyFiles();
  const inNamespace = file =>
    pkg.storyNamespaces.includes(file.title?.split('/')[0]);
  const named = files.filter(file =>
    searchNames.some(name => file.name.includes(name)),
  );
  const namedInNamespace = named.filter(inNamespace);
  const unprefixed = files.filter(
    file =>
      inNamespace(file) &&
      unprefixedNames.includes(file.name) &&
      !named.includes(file),
  );
  const own = [...namedInNamespace, ...unprefixed];
  const candidates = own.length > 0 ? own : named;
  const rank = file =>
    exactNames.includes(file.name) ? 0 : unprefixed.includes(file) ? 1 : 2;
  return candidates.sort((a, b) => rank(a) - rank(b));
}

// Check if component has stories (checks both directory name and exported component names)
function hasStories(pkg, componentName) {
  return componentStoryFiles(pkg, componentName).length > 0;
}

// Get the Storybook story title for a component (e.g., "Core/Button").
function getStoryTitle(pkg, componentName) {
  return (
    componentStoryFiles(pkg, componentName).find(file => file.title)?.title ??
    null
  );
}

// The Storybook page of a component's best-matching titled story file, as a
// path under Storybook's `?path=/`: its docs page (`docs/core-button--docs`),
// or its first story when it has no docs page.
function getStoryPage(pkg, componentName) {
  return (
    componentStoryFiles(pkg, componentName).find(file => file.title)?.page ??
    null
  );
}

// Count lines of code in a file (excluding blank lines and comments)
function countLOC(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');
    let loc = 0;
    let inBlockComment = false;
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('/*')) inBlockComment = true;
      if (trimmed.endsWith('*/')) {
        inBlockComment = false;
        continue;
      }
      if (inBlockComment) continue;
      if (!trimmed) continue;
      if (trimmed.startsWith('//')) continue;
      if (trimmed.startsWith('*')) continue;
      loc++;
    }
    return loc;
  } catch {
    return 0;
  }
}

// Get total LOC for a component
function getComponentLOC(pkg, componentName) {
  const files = componentSourceFiles(pkg, componentName);
  let totalLOC = 0;
  let fileCount = 0;
  for (const f of files) {
    if (!(f.name.endsWith('.ts') || f.name.endsWith('.tsx'))) continue;
    if (f.name.includes('.test.')) continue;
    totalLOC += countLOC(path.join(f.dir, f.name));
    fileCount++;
  }
  return {totalLOC, fileCount};
}

// Calculate cyclomatic complexity (simplified - counts decision points)
function getComplexity(pkg, componentName) {
  const files = componentSourceFiles(pkg, componentName);
  let complexity = 1; // Base complexity
  try {
    for (const f of files) {
      if (!f.name.endsWith('.tsx')) continue;
      if (f.name.includes('.test.')) continue;
      const content = fs.readFileSync(path.join(f.dir, f.name), 'utf8');
      const patterns = [
        /\bif\s*\(/g,
        /\belse\s+if\s*\(/g,
        /\bswitch\s*\(/g,
        /\bcase\s+/g,
        /\?\s*[^:]/g,
        /\|\|/g,
        /&&/g,
        /\.map\s*\(/g,
        /\.filter\s*\(/g,
        /\.reduce\s*\(/g,
        /\.forEach\s*\(/g,
      ];
      for (const pattern of patterns) {
        const matches = content.match(pattern);
        if (matches) complexity += matches.length;
      }
    }
    let rating;
    if (complexity <= 5) rating = 'Low';
    else if (complexity <= 15) rating = 'Medium';
    else if (complexity <= 30) rating = 'High';
    else rating = 'Very High';
    return {score: complexity, rating};
  } catch {
    return {score: 0, rating: 'Unknown'};
  }
}

// A package's prebuilt stylesheet text, read once per tree.
const stylesheetCache = new Map();
function packageStylesheet(pkg) {
  const file = packageStylesheetPath(path.join(process.cwd(), pkg.dir));
  if (!file) return null;
  if (!stylesheetCache.has(file))
    stylesheetCache.set(file, fs.readFileSync(file, 'utf8'));
  return stylesheetCache.get(file);
}

// Every canonical public component of a package, with the dist module that
// defines its export.
function packageTargets(pkg) {
  if (pkg.layout === 'flat') {
    return getComponentNames(pkg).map(name => ({
      key: `${pkg.packageName}/${name}`,
      pkg,
      name,
      distModule: `${name}.js`,
    }));
  }
  const sourceDir = path.join(process.cwd(), pkgSrc(pkg));
  const exports = componentExportsFromBarrel(
    path.join(sourceDir, 'index.ts'),
    sourceDir,
  );
  const targets = [];
  for (const name of nestedPackageComponentNames(process.cwd(), pkg)) {
    const file = exports.get(name);
    if (!file) continue;
    targets.push({
      key: `${pkg.packageName}/${name}`,
      pkg,
      name,
      distModule: path.relative(sourceDir, file).replace(/\.tsx?$/, '.js'),
    });
  }
  return targets;
}

// Every canonical public component a change can affect: its own folder or
// file changed, or its bundle, import() targets included, reaches a changed
// module of its package, such as a shared hook or style module. Family folders
// that hold several components yield each of them. `reach`, when given,
// collects each changed source path some component reaches (its folder, or a
// module in its bundle) in `paths`, and in `measured` each package whose
// bundles could be read: there, a module no bundle holds reaches nothing.
const withoutExtension = file => file.replace(/\.(tsx?|jsx?|mjs)$/, '');

// Each package's dist by real path (esbuild reports bundle inputs by real
// path), to map a bundle input back to its source module.
function distRealPaths() {
  return PACKAGES.map(pkg => {
    const dist = path.join(process.cwd(), pkgDist(pkg));
    return {pkg, distReal: fs.existsSync(dist) ? fs.realpathSync(dist) : dist};
  });
}

// One package's public components in the current built tree, each with the
// source modules (`src` paths without extension, any package) its bundle
// reaches; `measured` says whether the package's bundles could be read.
function componentReach(pkg, dists) {
  const dist = path.join(process.cwd(), pkgDist(pkg));
  const all = packageTargets(pkg);
  const reach = bundleInputsByEntry(
    all.map(target => path.join(dist, target.distModule)),
  );
  const sources = new Map();
  for (const target of all) {
    const reached = new Set();
    for (const input of reach?.get(path.join(dist, target.distModule)) ?? []) {
      for (const {pkg: owner, distReal} of dists) {
        const relative = path.relative(distReal, input);
        if (!relative.startsWith('..') && !path.isAbsolute(relative)) {
          reached.add(pkgSrc(owner) + '/' + withoutExtension(relative));
        }
      }
    }
    sources.set(target.key, reached);
  }
  return {all, sources, measured: reach != null && reach.size > 0};
}

// The one targeting rule for both trees (a built head here, the merge base's
// record in recordTargets): a component is affected when its own folder or
// file changed (`ownFolder`), or its bundle reaches a changed source module
// (`reachedPaths`).
function affectedBy(target, reachedSources, changedFiles) {
  const prefix = pkgSrc(target.pkg) + '/';
  const top = withoutExtension(target.distModule.split('/')[0]);
  const ownFolder = changedFiles.some(
    file =>
      file.startsWith(prefix) &&
      withoutExtension(file.slice(prefix.length)).split('/')[0] === top,
  );
  const changed = new Set(changedFiles.map(withoutExtension));
  return {
    ownFolder: ownFolder ? prefix + top : null,
    reachedPaths: [...(reachedSources ?? [])].filter(source =>
      changed.has(source),
    ),
  };
}

function sizeTargets(changedFiles, reached = null) {
  const touches = pkg =>
    changedFiles.some(file => file.startsWith(pkgSrc(pkg) + '/'));
  if (!PACKAGES.some(touches)) return [];
  const dists = distRealPaths();
  const targets = [];
  for (const pkg of PACKAGES) {
    const {all, sources, measured} = componentReach(pkg, dists);
    for (const target of all) {
      const {ownFolder, reachedPaths} = affectedBy(
        target,
        sources.get(target.key),
        changedFiles,
      );
      if (ownFolder || reachedPaths.length > 0) targets.push(target);
      if (reached != null) {
        for (const reachedPath of reachedPaths) reached.paths.add(reachedPath);
        if (ownFolder) reached.paths.add(ownFolder);
      }
    }
    if (reached != null && measured && touches(pkg))
      reached.measured.add(pkgSrc(pkg) + '/');
  }
  return targets;
}

// Targets from either tree, once each by key.
function unionTargets(first, second) {
  const byKey = new Map(first.map(target => [target.key, target]));
  for (const target of second)
    if (!byKey.has(target.key)) byKey.set(target.key, target);
  return [...byKey.values()];
}

// What each target's import costs in the current tree: the gzip JavaScript it
// loads eagerly, and the gzip CSS of the package stylesheet rules referenced by
// its own package's modules it can load, import() targets included (spec:AST-080 FR8,
// architecture:component-style-authoring INV6).
function measureSizes(targets) {
  const sizes = {};
  for (const target of targets) {
    const dist = path.join(process.cwd(), pkgDist(target.pkg));
    let size = measureComponentImport(
      path.join(dist, target.distModule),
      packageStylesheet(target.pkg),
      dist,
      target.name,
    );
    // An alias (`export {A as B}`) is not exported by its defining module;
    // measure it through the package entry instead.
    if (size.importGzipBytes === null) {
      const {esmPath} = resolveEntries(dist, target.pkg);
      size = measureComponentImport(
        esmPath,
        packageStylesheet(target.pkg),
        dist,
        target.name,
      );
    }
    sizes[target.key] = {package: target.pkg.name, ...size};
  }
  return sizes;
}

// Get component stats
function getComponentStats(pkg, componentName) {
  // Per-component dist sizing only applies to nested packages that emit a
  // per-component subdir. Flat packages (charts) have no per-component dist, so
  // those sizes are legitimately null (package total still reported below).
  const distDir =
    pkg.layout === 'flat'
      ? null
      : path.join(process.cwd(), pkgDist(pkg), componentName);
  const entries = distDir
    ? resolveEntries(distDir, pkg)
    : {esmPath: null, cjsPath: null};
  const loc = getComponentLOC(pkg, componentName);
  const complexity = getComplexity(pkg, componentName);
  return {
    package: pkg.name,
    esmSize: getFileSize(entries.esmPath),
    esmBytes: getFileSizeBytes(entries.esmPath),
    cjsSize: getFileSize(entries.cjsPath),
    cjsBytes: getFileSizeBytes(entries.cjsPath),
    exports: getExports(pkg, componentName),
    propsCount: getPropsCount(pkg, componentName),
    hasTests: hasTests(pkg, componentName),
    hasStories: hasStories(pkg, componentName),
    storyTitle: getStoryTitle(pkg, componentName),
    storyPage: getStoryPage(pkg, componentName),
    linesOfCode: loc.totalLOC,
    fileCount: loc.fileCount,
    complexity: complexity.score,
    complexityRating: complexity.rating,
  };
}

// Get total bundle stats for a package's published entry.
function getPackageBundleStats(pkg) {
  const distDir = path.join(process.cwd(), pkgDist(pkg));
  const {esmPath, cjsPath} = resolveEntries(distDir, pkg);
  // Gzip the primary published entry: ESM when it exists, else CommonJS.
  const gzipBytes = getGzipBytes(esmPath || cjsPath);
  return {
    package: pkg.name,
    esmSize: getFileSize(esmPath),
    esmBytes: getFileSizeBytes(esmPath),
    cjsSize: getFileSize(cjsPath),
    cjsBytes: getFileSizeBytes(cjsPath),
    gzipSize: formatBytes(gzipBytes),
    gzipBytes,
    stylesheetGzipBytes: (() => {
      const css = packageStylesheet(pkg);
      return css === null ? null : gzipTextBytes(css);
    })(),
  };
}

// Main analysis
function analyze() {
  console.log(`Analyzing changes from ${baseBranch} to ${headRef}...`);
  const {files: changedFiles, diffMode} = getChangedFiles();
  console.log(
    `Found ${changedFiles.length} changed files (diff mode: ${diffMode})`,
  );
  if (diffMode === 'two-dot') {
    console.warn(
      "::warning::using approximate two-dot diff - the file list may include base-only churn and may miss the PR's own changes when they also exist on base",
    );
  }

  const newComponents = [];
  const modifiedComponents = [];
  const newComponentOwners = [];
  const modifiedComponentOwners = [];
  const unresolvedComponentSources = [];
  // Each changed file under an unresolved source, to decide its reach.
  const unresolvedFiles = [];
  const componentStats = {};
  const changedPackages = new Set();

  // Stable theme packages are a visual surface of their own. They do not own
  // component source dirs, so the component loop below cannot discover them;
  // without this, changing a published theme silently skips pr-visual.
  const changedStableThemes = [
    ...new Set(
      changedFiles.flatMap(file => {
        const match = file.match(/^packages\/themes\/([^/]+)\/src\//);
        if (!match) return [];
        const manifest = path.join(
          process.cwd(),
          'packages',
          'themes',
          match[1],
          'package.json',
        );
        if (!fs.existsSync(manifest)) return [];
        const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
        return pkg.private === true || pkg.astryx?.canaryOnly === true
          ? []
          : [match[1]];
      }),
    ),
  ].sort();

  for (const pkg of PACKAGES) {
    const allComponents = getComponentNames(pkg);
    const prefix = pkgSrc(pkg) + '/';

    for (const file of changedFiles) {
      if (!file.startsWith(prefix)) continue;
      changedPackages.add(pkg.name);
      // A component's knowledge record (`<Name>.spec.md`) is never rendered,
      // so changing it alone owns no browser audit of that component.
      if (isComponentSpecRecordPath(file)) continue;

      const relativePath = file.replace(prefix, '');
      const componentName =
        pkg.layout === 'flat'
          ? relativePath.replace(/\.tsx?$/, '').split('/')[0]
          : relativePath.split('/')[0];

      if (!allComponents.includes(componentName)) {
        const source = `${pkg.packageName}/${componentName}`;
        unresolvedFiles.push({source, file});
        if (!unresolvedComponentSources.includes(source)) {
          unresolvedComponentSources.push(source);
        }
        continue;
      }
      const existsInBase = componentExistsInBase(pkg, componentName);
      const owner = `${pkg.packageName}/${componentName}`;
      const owners = existsInBase
        ? modifiedComponentOwners
        : newComponentOwners;
      if (!owners.includes(owner)) owners.push(owner);

      // Keep the legacy bare-name shape for existing report consumers. The
      // package-qualified owner arrays below are the routing identity used by
      // browser audits and cannot collide across packages.
      const key = componentName;
      if (componentStats[key]) continue;

      const stats = getComponentStats(pkg, componentName);
      componentStats[key] = stats;
      if (existsInBase) {
        modifiedComponents.push(key);
      } else {
        newComponents.push(key);
      }
    }
  }

  console.log(`Changed packages: ${[...changedPackages].join(', ') || 'none'}`);
  console.log(`New components: ${newComponents.join(', ') || 'none'}`);
  console.log(
    `Modified components: ${modifiedComponents.join(', ') || 'none'}`,
  );
  console.log(
    `Component owners: ${[...newComponentOwners, ...modifiedComponentOwners].join(', ') || 'none'}`,
  );

  // Detect new exports in modified components (a dir may be "modified" yet add
  // brand-new exports alongside existing ones).
  const newExports = [];
  for (const key of modifiedComponents) {
    const pkg = PACKAGES.find(p => p.name === componentStats[key].package);
    const headExports = componentStats[key]?.exports || [];
    const baseExports = getBaseExports(pkg, key);
    newExports.push(
      ...headExports.filter(
        e => e.startsWith('XDS') && !baseExports.includes(e),
      ),
    );
  }
  for (const key of newComponents) {
    newExports.push(
      ...(componentStats[key]?.exports || []).filter(e => e.startsWith('XDS')),
    );
  }
  if (newExports.length > 0)
    console.log(`New exports: ${newExports.join(', ')}`);

  // Bundle sizes: report every package the PR actually touched. If none of the
  // component packages changed (e.g. a docs- or tooling-only PR that still runs
  // analysis), report no bundle rows rather than a stale, misattributed core row.
  const bundlePackages = PACKAGES.filter(p => changedPackages.has(p.name)).map(
    p => getPackageBundleStats(p),
  );

  // Base measurements come from the merge base's record, which Main keeps for
  // each commit (writeMainRecord). Component and package lists stay the
  // head's; only the stats are read from the record.
  let baseComponentStats = null;
  let baseBundlePackages = null;
  // Components a change can affect, by reach in the head build and, from the
  // record, in the merge base's build too: a module change can add or remove
  // reach.
  const reachedSources = {paths: new Set(), measured: new Set()};
  const headTargets = sizeTargets(changedFiles, reachedSources);
  let targets = headTargets;
  let baseComponentSizes = null;
  const baseRecord = readBaseRecord();
  if (baseRecord) {
    baseComponentStats = {};
    for (const key of modifiedComponents) {
      const pkg = PACKAGES.find(p => p.name === componentStats[key].package);
      const stats = baseRecord.componentStats?.[`${pkg.packageName}/${key}`];
      if (stats) baseComponentStats[key] = stats;
    }
    baseBundlePackages = PACKAGES.filter(p => changedPackages.has(p.name)).map(
      p =>
        (baseRecord.bundlePackages || []).find(
          entry => entry.package === p.name,
        ) || {
          package: p.name,
        },
    );
    // Each tree is measured through its own defining modules, so a renamed
    // module is not mistaken for a missing one.
    const baseTargets = recordTargets(baseRecord, changedFiles);
    targets = unionTargets(headTargets, baseTargets);
    baseComponentSizes = {};
    for (const target of unionTargets(baseTargets, headTargets)) {
      const recorded = baseRecord.components?.[target.key];
      baseComponentSizes[target.key] = {
        package: target.pkg.name,
        importGzipBytes: recorded?.importGzipBytes ?? null,
        cssGzipBytes: recorded?.cssGzipBytes ?? null,
      };
    }
  }
  const componentSizes = measureSizes(targets);

  // The Storybook page of each component sized (its folder changed or its
  // bundle reaches a changed module), and of each new or modified one. A row
  // the touched-components report adds for an owner outside these has none.
  const storyPages = {};
  for (const key of new Set([
    ...Object.keys(componentSizes),
    ...newComponentOwners,
    ...modifiedComponentOwners,
  ])) {
    const slash = key.indexOf('/');
    const pkg = PACKAGES.find(
      candidate => candidate.packageName === key.slice(0, slash),
    );
    if (pkg) storyPages[key] = getStoryPage(pkg, key.slice(slash + 1));
  }

  // Every changed module, inside a component folder or not (a shared hook,
  // the animator, a family folder), adds the components whose head bundle
  // reaches it as reverse dependents: visual and RTL audits run them, PR
  // accessibility stays with changed components (spec:AST-030 FR12, FR13).
  // In a package whose bundles were read, a module no bundle holds adds none.
  // One outside every component folder in a package whose bundles could not
  // be read stays unresolved and asks for full audits, as does --force-full.
  const isDecided = file =>
    [...reachedSources.measured].some(prefix => file.startsWith(prefix)) ||
    [...reachedSources.paths].some(reachedPath => {
      const module = file.replace(/\.(tsx?|jsx?|mjs)$/, '');
      return module === reachedPath || module.startsWith(reachedPath + '/');
    });
  const unreachedSources = unresolvedComponentSources.filter(source =>
    unresolvedFiles.some(
      entry => entry.source === source && !isDecided(entry.file),
    ),
  );
  // One affected set of component folders, which visual and RTL both audit
  // (spec:AST-030 FR13): each reverse dependent's folder, and each changed
  // multi-component folder that documents components. Visual reads the
  // folders (its stories are keyed by folder); RTL reads every component each
  // folder implements (its routes are keyed by component: FieldLabel, not
  // Field).
  const folderOf = target =>
    target.distModule.split('/')[0].replace(/\.(tsx?|jsx?|mjs)$/, '');
  const dependentComponentFolders = [];
  const dependentComponentOwners = [];
  {
    const touched = new Set([
      ...newComponentOwners,
      ...modifiedComponentOwners,
    ]);
    const addFolder = (pkg, folder) => {
      const qualified = `${pkg.packageName}/${folder}`;
      if (dependentComponentFolders.includes(qualified)) return;
      const members = folderComponents(pkg, folder);
      const owners = (members.length > 0 ? members : [folder]).map(
        name => `${pkg.packageName}/${name}`,
      );
      if (owners.every(owner => touched.has(owner))) return;
      dependentComponentFolders.push(qualified);
      for (const owner of owners) {
        if (!touched.has(owner) && !dependentComponentOwners.includes(owner)) {
          dependentComponentOwners.push(owner);
        }
      }
    };
    for (const target of headTargets) addFolder(target.pkg, folderOf(target));
    for (const source of unresolvedComponentSources) {
      const [packageName, folder] = source.split('/');
      const pkg = PACKAGES.find(
        candidate => candidate.packageName === packageName,
      );
      if (
        pkg != null &&
        pkg.layout !== 'flat' &&
        familyMembers(pkg, folder).length > 0
      ) {
        addFolder(pkg, folder);
      }
    }
    console.log(
      `Reverse dependents: ${dependentComponentOwners.join(', ') || 'none'}`,
    );
  }

  const result = {
    newComponents,
    modifiedComponents,
    newComponentOwners,
    modifiedComponentOwners,
    dependentComponentOwners,
    dependentComponentFolders,
    // Every changed multi-component folder stays listed: PR accessibility
    // expands it to its members (spec:AST-030 FR12, DEC-5). Only the sources
    // no bundle decided ask for full audits.
    unresolvedComponentSources,
    forceFullComponentAudits: forceFull || unreachedSources.length > 0,
    newExports,
    componentStats,
    storyPages,
    changedPackages: [...changedPackages],
    changedStableThemes,
    // Records whether the file list is exact (three-dot) or approximate
    // (two-dot fallback). Consumers that gate on the component list (pr-a11y)
    // or render it in the report should caveat when this is 'two-dot'.
    diffMode,
    bundlePackages,
    componentSizes,
    ...(baseRecord
      ? {
          baseSha: baseRecord.sha,
          baseComponentStats,
          baseBundlePackages,
          baseComponentSizes,
        }
      : {}),
    // Back-compat: keep totalBundle pointed at core when core changed, so any
    // older consumer of this field still resolves.
    totalBundle:
      bundlePackages.find(b => b.package === '@astryxdesign/core') || null,
    analyzedAt: new Date().toISOString(),
  };

  fs.writeFileSync(outputFile, JSON.stringify(result, null, 2));
  console.log(`Analysis written to ${outputFile}`);
  return result;
}

// The merge base's record, or null when none was given or it cannot be read
// (Before and Delta then stay N/A).
function readBaseRecord() {
  if (!baseRecordFile) return null;
  try {
    const record = JSON.parse(fs.readFileSync(baseRecordFile, 'utf8'));
    return record?.schema === 1 ? record : null;
  } catch (e) {
    console.warn(
      `::warning::could not read the merge base's size record: ${e.message}`,
    );
    return null;
  }
}

// The components a change can affect in the merge base's build, from its
// record: as sizeTargets decides in a built tree, a component whose own folder
// or file changed, or whose bundle reached a changed module of any package.
function recordTargets(record, changedFiles) {
  const targets = [];
  for (const [key, component] of Object.entries(record.components || {})) {
    const pkg = PACKAGES.find(
      candidate => candidate.name === component.package,
    );
    if (!pkg) continue;
    const target = {
      key,
      pkg,
      name: component.name,
      distModule: component.distModule,
    };
    const sources = new Set(
      (component.reaches || []).map(index => record.modules[index]),
    );
    const {ownFolder, reachedPaths} = affectedBy(target, sources, changedFiles);
    if (ownFolder || reachedPaths.length > 0) targets.push(target);
  }
  return targets;
}

// What a pull request needs from its merge base, measured once per main
// commit in Main's build (deploy.yml) instead of in each pull request: every
// public component's import and CSS size and the source modules its bundle
// reaches (as `src` paths without extension, by index into `modules`), every
// component folder's entry stats, and every component package's bundle stats.
function writeMainRecord() {
  const modules = [];
  const moduleIndex = new Map();
  const indexOf = source => {
    if (!moduleIndex.has(source)) {
      moduleIndex.set(source, modules.length);
      modules.push(source);
    }
    return moduleIndex.get(source);
  };
  const dists = distRealPaths();
  const components = {};
  const componentStats = {};
  for (const pkg of PACKAGES) {
    const dist = path.join(process.cwd(), pkgDist(pkg));
    if (!fs.existsSync(dist)) continue;
    const {all, sources} = componentReach(pkg, dists);
    const sizes = measureSizes(all);
    for (const target of all) {
      const reaches = new Set([...sources.get(target.key)].map(indexOf));
      components[target.key] = {
        package: pkg.name,
        name: target.name,
        distModule: target.distModule,
        importGzipBytes: sizes[target.key].importGzipBytes,
        cssGzipBytes: sizes[target.key].cssGzipBytes,
        reaches: [...reaches].sort((a, b) => a - b),
      };
    }
    for (const name of getComponentNames(pkg)) {
      componentStats[`${pkg.packageName}/${name}`] = getComponentStats(
        pkg,
        name,
      );
    }
  }
  const record = {
    schema: 1,
    sha: execSync('git rev-parse HEAD', {
      encoding: 'utf8',
      stdio: 'pipe',
    }).trim(),
    modules,
    components,
    componentStats,
    bundlePackages: PACKAGES.filter(pkg =>
      fs.existsSync(path.join(process.cwd(), pkgDist(pkg))),
    ).map(pkg => getPackageBundleStats(pkg)),
  };
  fs.writeFileSync(outputFile, JSON.stringify(record));
  console.log(
    `Main record written to ${outputFile}: ${Object.keys(components).length} components.`,
  );
  return record;
}

if (require.main === module) {
  if (mainRecordMode) writeMainRecord();
  else analyze();
}

module.exports = {folderComponents};
