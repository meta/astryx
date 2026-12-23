#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file check-component-import-boundaries.mjs
 * @input Core's source, built per entry with the size report's esbuild
 *   options (.github/scripts/lib/component-size.js); the allowlist table in
 *   docs/architecture/component-import-boundaries.md
 * @output Fails on a static import chain from an entry into a surface module,
 *   a capability module, or touch code carried only for a deferred surface,
 *   unless the allowlist lists it; fails on a stale allowlist row; fails on
 *   an import() of a touch module or of a capability module. Prints each
 *   crossing's import chain, each listed crossing's gzip cost, and each
 *   entry's eager gzip size, base against head. Also fails when an entry's
 *   eager graph reaches a module the record's "Must not reach" table lists
 *   for it (INV10), naming the chain and the gzip cost, and reports a row
 *   that a pull request removes or loosens against the base record; fails
 *   on an `import()` call in Core source outside the closed DEFERRED_LOADS
 *   list and on a listed call that is gone, and reports a row the base
 *   revision's list lacks
 * @position CI check run by the Lint workflow, and locally with
 *   `pnpm check:component-import-boundaries`
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const REPO = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(REPO, 'package.json'));
const esbuild = require('esbuild');
const {
  APP_EXTERNALS,
  eagerText,
  extractAtRef,
  gzipBytes,
  reachableChunks,
  sizeBuildOptions,
} = require('./.github/scripts/lib/component-size.js');

const RECORD = 'docs/architecture/component-import-boundaries.md';
const CORE_SRC = 'packages/core/src';

/**
 * The entry list. Each entry is one public import of a component. An entry
 * with `crossings: false` is held by the "Must not reach" table only, until
 * its crossings have allowlist rows (INV9).
 */
export const ENTRIES = [
  {name: 'Text', module: `${CORE_SRC}/Text/Text.tsx`},
  {name: 'Heading', module: `${CORE_SRC}/Heading/Heading.tsx`},
  {name: 'Button', module: `${CORE_SRC}/Button/Button.tsx`},
  {name: 'IconButton', module: `${CORE_SRC}/IconButton/IconButton.tsx`},
  {name: 'Link', module: `${CORE_SRC}/Link/Link.tsx`},
  {name: 'Table', module: `${CORE_SRC}/Table/Table.tsx`},
  {
    name: 'List',
    module: `${CORE_SRC}/List/List.tsx`,
    crossings: false,
  },
  {
    name: 'CheckboxList',
    module: `${CORE_SRC}/CheckboxList/CheckboxList.tsx`,
    crossings: false,
  },
  {
    name: 'Selector',
    module: `${CORE_SRC}/Selector/Selector.tsx`,
    crossings: false,
  },
  {
    name: 'DropdownMenu',
    module: `${CORE_SRC}/DropdownMenu/DropdownMenu.tsx`,
    crossings: false,
  },
];

/**
 * Each Table plugin is a capability. Its own import is its folder's index
 * and the modules that index re-exports from.
 */
function tablePluginCapabilities(root) {
  const pluginsDir = path.join(root, CORE_SRC, 'Table/plugins');
  if (!fs.existsSync(pluginsDir)) return [];
  return fs
    .readdirSync(pluginsDir, {withFileTypes: true})
    .filter(entry => entry.isDirectory())
    .map(({name}) => {
      const folder = `Table/plugins/${name}`;
      const index = ['index.ts', 'index.tsx']
        .map(file => path.join(pluginsDir, name, file))
        .find(file => fs.existsSync(file));
      const reexported = index
        ? [...fs.readFileSync(index, 'utf8').matchAll(/from\s+'\.\/([^']+)'/g)]
            .map(([, specifier]) => `${folder}/${specifier}`)
            .map(stripIndex)
        : [];
      return {
        name: `Table ${name} plugin`,
        modules: new RegExp(`^${escapeRegExp(folder)}/`),
        ownImport: [folder, ...reexported],
      };
    });
}

/**
 * Which modules of Core sit behind which boundary. Module names are paths
 * under the package's source, without extension or a trailing `/index`.
 */
export const CORE_BOUNDARIES = {
  // A surface revealed by interaction, and the layer runtime that renders it.
  surfaceFolders: [
    'Tooltip',
    'HoverCard',
    'Popover',
    'DropdownMenu',
    'ContextMenu',
    'BottomSheet',
    'Layer',
  ],
  // Trigger contract and context plumbing that live in a surface folder. A
  // truncated Text hands its held intent to the tooltip through
  // `tooltipPresentInterest`; every scoped context uses `layerScopedContext`.
  // A tooltip's trigger part (`tooltipTrigger`, `tooltipDescription`,
  // `tooltipIntentRecorder`) holds its ids, hidden description and intent
  // listeners, and loads its layer module (`useTooltip`) on intent. It
  // renders the layer's position marker (`layerPositionMarker`) until the
  // layer loads.
  baseModulesInSurfaceFolders: [
    'Tooltip/tooltipPresentInterest',
    'Tooltip/tooltipTrigger',
    'Tooltip/tooltipIntentRecorder',
    'Tooltip/tooltipDescription',
    'Layer/layerScopedContext',
    'Layer/layerPositionMarker',
  ],
  // The shared internal touch modules, the layer's touch trigger, and the
  // gesture counter, which holds the touch tap recognizer.
  touchModules: [
    /^gestures\//,
    /^motion\//,
    /^internal\/touch$/,
    /^Layer\/useTouchTrigger$/,
    /^Layer\/gestureCounter$/,
  ],
  capabilities: [
    ...tablePluginCapabilities(REPO),
    {name: 'list windowing', modules: /^virtualization\//, ownImport: []},
    {
      name: 'snap paging',
      modules: /^SnapPaging\//,
      ownImport: ['SnapPaging', 'SnapPaging/SnapPaging'],
    },
    {
      name: 'Markdown remark adapter',
      modules: /^Markdown\/remark$/,
      ownImport: [],
    },
  ],
};

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripIndex(name) {
  return name.replace(/\/index$/, '');
}

/** A module's name for reports and boundaries, from its repository path. */
export function moduleName(repoPath) {
  const withoutExtension = repoPath.replace(/\.[cm]?[jt]sx?$/, '');
  const core = `${CORE_SRC}/`;
  if (withoutExtension.startsWith(core)) {
    return stripIndex(withoutExtension.slice(core.length));
  }
  const other = /^packages\/([^/]+)\/src\/(.*)$/.exec(withoutExtension);
  if (other) return `${other[1]}:${stripIndex(other[2])}`;
  return withoutExtension;
}

function capabilityOf(name, boundaries) {
  return boundaries.capabilities.find(
    capability =>
      capability.modules.test(name) && !capability.ownImport.includes(name),
  );
}

function isTouchModule(name, boundaries) {
  return boundaries.touchModules.some(pattern => pattern.test(name));
}

function inSurfaceFolder(name, boundaries) {
  return (
    boundaries.surfaceFolders.some(
      folder => name === folder || name.startsWith(`${folder}/`),
    ) && !boundaries.baseModulesInSurfaceFolders.includes(name)
  );
}

const STATIC_KINDS = new Set(['import-statement', 'require-call']);

/**
 * Every crossing one entry reaches, from its import graph.
 *
 * `graph.modules` maps each repository path to `{eagerBytes, bytes?,
 * imports}`: `eagerBytes` are the bytes it puts in the chunks the import
 * loads at once, `bytes` the bytes it puts in any chunk, and `imports` lists
 * `{path, kind}` as esbuild's metafile does.
 *
 * A crossing is a static import, in the eager graph, from base code into a
 * surface module or a capability module, or into a touch module from a
 * module that defers a surface. The walk stops at a crossing, so imports
 * inside a surface or a capability are not crossings. A module that an
 * import() targets is a surface module too. Static imports inside a deferred
 * graph are never crossings, so a deferred surface may import touch modules.
 * An import() of a touch module or a capability module is a violation.
 */
export function findBoundaryViolations({entryName, graph, boundaries}) {
  const {modules} = graph;
  const importsOf = modulePath => modules[modulePath]?.imports ?? [];
  const nameOf = modulePath =>
    modulePath === graph.entry ? entryName : moduleName(modulePath);

  const deferredTargets = new Set();
  for (const {imports} of Object.values(modules)) {
    for (const {path: target, kind} of imports) {
      if (kind === 'dynamic-import') deferredTargets.add(moduleName(target));
    }
  }
  const isSurface = name =>
    inSurfaceFolder(name, boundaries) ||
    (deferredTargets.has(name) &&
      !isTouchModule(name, boundaries) &&
      capabilityOf(name, boundaries) === undefined);
  const defersSurface = modulePath =>
    importsOf(modulePath).some(
      ({path: target, kind}) =>
        kind === 'dynamic-import' && isSurface(moduleName(target)),
    );

  // A re-export-only module puts no bytes in any chunk. It counts when a
  // module it re-exports puts bytes in the build, whatever its name. A module
  // whose code sits only in a lazy chunk is not a re-export, so the eager
  // walk does not pass through it.
  const passThrough = new Map();
  function isLive(modulePath, bytesKey, seen = new Set()) {
    const info = modules[modulePath];
    if (info === undefined) return false;
    const bytes = info[bytesKey];
    if (bytes === undefined || bytes > 0) return true;
    if ((info.bytes ?? bytes) > 0 || seen.has(modulePath)) return false;
    const memoKey = `${bytesKey}:${modulePath}`;
    if (!passThrough.has(memoKey)) {
      seen.add(modulePath);
      passThrough.set(
        memoKey,
        info.imports.some(
          ({path: target, kind}) =>
            STATIC_KINDS.has(kind) && isLive(target, bytesKey, seen),
        ),
      );
    }
    return passThrough.get(memoKey);
  }

  function chainTo(parents, modulePath) {
    const hops = [];
    let current = modulePath;
    while (current !== graph.entry) {
      const parent = parents.get(current);
      hops.unshift(
        `${parent.kind === 'dynamic-import' ? '⇢' : '→'} ${nameOf(current)}`,
      );
      current = parent.from;
    }
    return [entryName, ...hops].join(' ');
  }

  // The eager graph, walked breadth first so each chain is a shortest one.
  const crossings = [];
  const crossingKeys = new Set();
  const eagerParents = new Map();
  const eagerSeen = new Set([graph.entry]);
  const eagerQueue = [graph.entry];
  while (eagerQueue.length > 0) {
    const from = eagerQueue.shift();
    const fromName = nameOf(from);
    for (const {path: target, kind} of importsOf(from)) {
      if (!STATIC_KINDS.has(kind) || !isLive(target, 'eagerBytes')) continue;
      const toName = moduleName(target);
      // A module can be in more than one kind: the layer's touch tap
      // recognizer is a surface module and a touch module.
      const invariants = [];
      if (isSurface(toName)) invariants.push('INV1');
      if (capabilityOf(toName, boundaries)) invariants.push('INV7');
      if (isTouchModule(toName, boundaries) && defersSurface(from)) {
        invariants.push('INV8');
      }
      if (invariants.length > 0) {
        const invariant = invariants.join(', ');
        const key = `${fromName} → ${toName}`;
        if (!crossingKeys.has(key)) {
          crossingKeys.add(key);
          crossings.push({
            from: fromName,
            to: toName,
            fromPath: from,
            toPath: target,
            invariant,
            chain: `${chainTo(eagerParents, from)} → ${toName}`,
          });
        }
        continue;
      }
      if (!eagerSeen.has(target)) {
        eagerSeen.add(target);
        eagerParents.set(target, {from, kind});
        eagerQueue.push(target);
      }
    }
  }

  // Every module the entry loads at once, crossings included: what the
  // "Must not reach" table is held against (INV10).
  // Each module also lists every eager module that imports it, so a cost
  // measure can cut all the imports that bring it.
  const eagerReach = [];
  const reachByPath = new Map();
  const reachParents = new Map();
  const reachSeen = new Set([graph.entry]);
  const reachQueue = [graph.entry];
  while (reachQueue.length > 0) {
    const from = reachQueue.shift();
    for (const {path: target, kind} of importsOf(from)) {
      if (!STATIC_KINDS.has(kind) || !isLive(target, 'eagerBytes')) continue;
      if (reachSeen.has(target)) {
        const item = reachByPath.get(target);
        if (item && !item.importers.includes(from)) item.importers.push(from);
        continue;
      }
      reachSeen.add(target);
      reachParents.set(target, {from, kind});
      reachQueue.push(target);
      const item = {
        name: moduleName(target),
        path: target,
        fromPath: from,
        importers: [from],
        chain: chainTo(reachParents, target),
      };
      reachByPath.set(target, item);
      eagerReach.push(item);
    }
  }

  // Every module the entry can load, import() targets included.
  const dynamicViolations = [];
  const parents = new Map();
  const seen = new Set([graph.entry]);
  const queue = [graph.entry];
  while (queue.length > 0) {
    const from = queue.shift();
    for (const {path: target, kind} of importsOf(from)) {
      const isDynamic = kind === 'dynamic-import';
      if (!isDynamic && (!STATIC_KINDS.has(kind) || !isLive(target, 'bytes'))) {
        continue;
      }
      if (isDynamic) {
        const toName = moduleName(target);
        const fromName = nameOf(from);
        const capability = capabilityOf(toName, boundaries);
        let invariant = null;
        if (isTouchModule(toName, boundaries)) invariant = 'INV8';
        else if (capability && !capability.modules.test(fromName)) {
          invariant = 'INV7';
        }
        if (invariant !== null) {
          dynamicViolations.push({
            from: fromName,
            to: toName,
            invariant,
            chain: `${chainTo(parents, from)} ⇢ ${toName}`,
          });
        }
      }
      if (!seen.has(target)) {
        seen.add(target);
        parents.set(target, {from, kind});
        queue.push(target);
      }
    }
  }

  return {crossings, dynamicViolations, eagerReach};
}

/**
 * The size report's build of an import (`sizeBuildOptions`), with React,
 * React DOM, and StyleX external.
 */
function buildOptions(root) {
  return {
    ...sizeBuildOptions(root),
    // esbuild reads no tsconfig for a file under node_modules, where the base
    // source sits, so the JSX transform is set here as the tsconfig sets it.
    jsx: 'automatic',
    external: APP_EXTERNALS,
  };
}

const ENTRY_SOURCE = '__astryx-import-entry__.mjs';

/**
 * Replaces static imports with an empty module, to measure what those
 * imports alone add to the entry. Takes one cut or a list of cuts.
 */
function cutPlugin(root, cutOrCuts) {
  const cuts = (Array.isArray(cutOrCuts) ? cutOrCuts : [cutOrCuts]).map(
    cut => ({
      fromAbs: path.join(root, cut.fromPath),
      toAbs: path.join(root, cut.toPath),
    }),
  );
  const stems = cuts.map(({toAbs}) => {
    const stem = path.basename(toAbs).replace(/\.[cm]?[jt]sx?$/, '');
    return stem === 'index' ? path.basename(path.dirname(toAbs)) : stem;
  });
  const filter = new RegExp(stems.map(escapeRegExp).join('|'));
  return {
    name: 'astryx-cut-import',
    setup(build) {
      build.onResolve({filter}, async args => {
        if (
          args.pluginData?.cutResolve ||
          !cuts.some(({fromAbs}) => fromAbs === args.importer)
        ) {
          return undefined;
        }
        const resolved = await build.resolve(args.path, {
          importer: args.importer,
          resolveDir: args.resolveDir,
          kind: args.kind,
          pluginData: {cutResolve: true},
        });
        const isCut = cuts.some(
          ({fromAbs, toAbs}) =>
            fromAbs === args.importer && toAbs === resolved.path,
        );
        if (!isCut) return undefined;
        return {path: resolved.path, namespace: 'astryx-cut'};
      });
      build.onLoad({filter: /.*/, namespace: 'astryx-cut'}, () => ({
        contents: 'module.exports = {};',
        loader: 'js',
      }));
    },
  };
}

/**
 * Builds one entry as the size report builds an import and reads its import
 * graph. Returns its crossings, its import() violations, and the gzip size
 * of what it loads at once.
 */
export async function measureEntry(
  entry,
  {root = REPO, boundaries = CORE_BOUNDARIES, cut, nodePaths} = {},
) {
  const moduleAbs = path.join(root, entry.module);
  const resolveDir = path.dirname(moduleAbs);
  const result = await esbuild.build({
    ...buildOptions(root),
    ...(nodePaths ? {nodePaths} : {}),
    plugins: cut ? [cutPlugin(root, cut)] : [],
    stdin: {
      contents: `export {${entry.name}} from ${JSON.stringify(moduleAbs)};`,
      resolveDir,
      sourcefile: ENTRY_SOURCE,
      loader: 'js',
    },
  });
  const {inputs, outputs} = result.metafile;
  const entryPath = path
    .relative(root, path.join(resolveDir, ENTRY_SOURCE))
    .split(path.sep)
    .join('/');
  const entryOutput = Object.keys(outputs).find(
    key => outputs[key].entryPoint === entryPath,
  );
  if (entryOutput === undefined) {
    throw new Error(`No output for the ${entry.name} entry`);
  }
  const eagerOutputs = reachableChunks(outputs, entryOutput, [
    'import-statement',
  ]);
  const eagerBytes = new Map();
  const bytes = new Map();
  for (const [key, output] of Object.entries(outputs)) {
    for (const [input, {bytesInOutput}] of Object.entries(output.inputs)) {
      bytes.set(input, (bytes.get(input) ?? 0) + bytesInOutput);
      if (eagerOutputs.has(key)) {
        eagerBytes.set(input, (eagerBytes.get(input) ?? 0) + bytesInOutput);
      }
    }
  }
  const modules = {};
  for (const [input, info] of Object.entries(inputs)) {
    modules[input] = {
      eagerBytes: eagerBytes.get(input) ?? 0,
      bytes: bytes.get(input) ?? 0,
      imports: info.imports.filter(record => !record.external),
    };
  }
  const textByPath = new Map(
    result.outputFiles.map(file => [
      path.relative(root, file.path).split(path.sep).join('/'),
      file.text,
    ]),
  );
  return {
    entryName: entry.name,
    ...findBoundaryViolations({
      entryName: entry.name,
      graph: {entry: entryPath, modules},
      boundaries,
    }),
    eagerGzipBytes: gzipBytes(eagerText(outputs, textByPath, entryOutput)),
  };
}

/**
 * The closed list of `import()` calls in Core source: a module and the
 * specifier it loads. It holds the layer surfaces that load on demand and the
 * loads the record lists as gaps. A call outside it fails and a listed call
 * that is gone fails. A row the base revision's list lacks is only reported,
 * so a new `import()` with its own row passes CI and review decides it (the
 * record's INV9 gap), as does a new call to an existing loader function.
 */
export const DEFERRED_LOADS = [
  ['ContextMenu/lazyContextMenuSurface.ts', './ContextMenuSurface'],
  ['DateRangeInput/DateRangeCalendar.tsx', '../Calendar/Calendar'],
  ['DateRangeInput/DateRangeSheet.tsx', './DateRangeSheetFrame'],
  ['DropdownMenu/lazyMenuBottomSheet.ts', './MenuBottomSheetActionList'],
  ['DropdownMenu/lazyMenuBottomSheet.ts', './MenuBottomSheet'],
  ['Item/Item.tsx', '../Swipe/SwipeActionsLayer'],
  ['MobileNav/MobileNavToggle.tsx', './MobileNav'],
  ['Popover/lazyPopoverBottomSheet.ts', '../BottomSheet/BottomSheet'],
  ['PowerSearch/PowerSearch.tsx', './PowerSearchBottomSheet'],
  ['PowerSearch/valueOnlyMatchLoader.ts', './valueOnlyMatches'],
  ['ProgressBar/ProgressBar.tsx', './ProgressBarMarkTooltip'],
  ['Selector/SelectorBottomSheet.tsx', './SelectorBottomSheetFrame'],
  ['Text/TruncationTooltip.tsx', '../Tooltip/Tooltip'],
  ['Text/cutTextOnKeyboardFocus.tsx', './cutText'],
  ['Timestamp/Timestamp.tsx', './TimestampHoverCard'],
  ['Toast/useToast.tsx', './ToastViewport'],
  ['Tokenizer/Tokenizer.tsx', './TokenizerBottomSheet'],
  ['Tooltip/tooltipTrigger.tsx', './useTooltip'],
];

const ts = require('typescript');
// Tests, test helpers, stories and docs: `*.test.*`, `*.test-<name>.*`,
// `*.spec.*`, `*.stories.*`, `*testing.*` helpers, type declarations, doc
// files, and anything under `__tests__/`.
const NOT_SOURCE =
  /\.(?:test|spec|stories)(?:[.-][\w.-]*)?\.[jt]sx?$|[./-](?:render-)?testing\.[jt]sx?$|\.d\.ts$|\.doc\.mjs$|\/__tests__\//;

/**
 * The `import()` calls in one module, read with the TypeScript parser: a
 * comment or a type such as `typeof import('…')` is not a load. A specifier
 * that is not one string literal is written as the source text of its
 * argument.
 */
export function deferredLoadsIn(fileName, text) {
  const source = ts.createSourceFile(
    fileName,
    text,
    ts.ScriptTarget.Latest,
    false,
    fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const loads = [];
  const visit = node => {
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword
    ) {
      const [argument] = node.arguments;
      loads.push(
        argument && ts.isStringLiteralLike(argument)
          ? argument.text
          : (argument?.getText(source) ?? ''),
      );
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return loads;
}

/** Every `import()` call in Core source outside tests, test helpers, stories and docs. */
export function findDeferredLoads(srcDir = path.join(REPO, CORE_SRC)) {
  const loads = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules') walk(full);
        continue;
      }
      if (!/\.[jt]sx?$/.test(entry.name)) continue;
      const file = path.relative(srcDir, full).split(path.sep).join('/');
      if (NOT_SOURCE.test(`/${file}`)) continue;
      for (const specifier of deferredLoadsIn(
        file,
        fs.readFileSync(full, 'utf8'),
      )) {
        loads.push([file, specifier]);
      }
    }
  };
  walk(srcDir);
  return loads.sort((a, b) => `${a}`.localeCompare(`${b}`));
}

/**
 * The closed list as the base revision's copy of this script writes it, or
 * null when the base has no list yet.
 */
export function deferredLoadsAtBase(scriptText) {
  const block = scriptText.match(
    /export const DEFERRED_LOADS = \[([\s\S]*?)\n\];/,
  );
  if (!block) return null;
  return [...block[1].matchAll(/\[\s*'([^']+)',\s*'([^']+)',?\s*\]/g)].map(
    match => [match[1], match[2]],
  );
}

/**
 * `import()` calls outside the closed list and listed calls that no longer
 * occur, which fail, and rows the base revision's list lacks, which are
 * reported for review (a moved or renamed listed load, a new surface, or a
 * new `import()` added with its own row).
 */
export function compareDeferredLoads(
  found,
  listed = DEFERRED_LOADS,
  baseListed = null,
) {
  const key = ([file, specifier]) => `${file} → ${specifier}`;
  const count = loads => {
    const counts = new Map();
    for (const load of loads) {
      counts.set(key(load), (counts.get(key(load)) ?? 0) + 1);
    }
    return counts;
  };
  // A pair counts once per call, so a second `import()` of a listed pair is
  // a new load.
  const listedCounts = count(listed);
  const foundCounts = count(found);
  const unlisted = [];
  for (const [k, n] of foundCounts) {
    const allowed = listedCounts.get(k) ?? 0;
    for (let call = allowed + 1; call <= n; call++) {
      unlisted.push(allowed === 0 && n === 1 ? k : `${k} (call ${call})`);
    }
  }
  const gone = [...listedCounts]
    .filter(([k, n]) => (foundCounts.get(k) ?? 0) < n)
    .map(([k]) => k);
  // Rows count too: a duplicated row beyond the base's count is reported.
  const baseCounts = baseListed ? count(baseListed) : null;
  const added = [];
  if (baseCounts) {
    for (const [k, n] of listedCounts) {
      const before = baseCounts.get(k) ?? 0;
      for (let row = before + 1; row <= n; row++) {
        added.push(before === 0 && n === 1 ? k : `${k} (row ${row})`);
      }
    }
  }
  return {
    unlisted,
    gone,
    added,
    ok: !unlisted.length && !gone.length,
  };
}

/** The record's allowlist rows: `{from, to, entries}`. */
export function parseAllowlist(recordText) {
  const section = /^### Allowlist\s*$([\s\S]*?)(?=^#{1,3} )/m.exec(
    `${recordText}\n# end`,
  );
  if (!section) return [];
  const rows = [];
  for (const line of section[1].split('\n')) {
    const cells = line.split('|').map(cell => cell.trim());
    const crossing = /^`([^`]+)`\s*→\s*`([^`]+)`$/.exec(cells[1] ?? '');
    if (!crossing) continue;
    rows.push({
      from: crossing[1],
      to: crossing[2],
      entries: cells[2]
        .split(',')
        .map(name => name.trim())
        .filter(Boolean),
    });
  }
  return rows;
}

/**
 * The record's "Must not reach" rows: `{entries, modules, feature,
 * invariant, since}`. A module ending in `/` names a folder; any other names
 * a module and the folder of that name.
 */
export function parseMustNotReach(recordText) {
  const section = /^### Must not reach\s*$([\s\S]*?)(?=^#{1,3} )/m.exec(
    `${recordText}\n# end`,
  );
  if (!section) return [];
  const rows = [];
  for (const line of section[1].split('\n')) {
    const cells = line.split('|').map(cell => cell.trim());
    // The header row names its module column with a backticked path too.
    if (cells.length < 7 || cells[1] === 'Entry' || !cells[2]?.includes('`')) {
      continue;
    }
    const modules = [...cells[2].matchAll(/`([^`]+)`/g)].map(
      ([, name]) => name,
    );
    if (modules.length === 0) continue;
    rows.push({
      entries: cells[1]
        .split(',')
        .map(name => name.trim())
        .filter(Boolean),
      modules,
      feature: cells[3],
      invariant: cells[4],
      since: cells[5],
    });
  }
  return rows;
}

/** Whether a module name falls under a "Must not reach" module or folder. */
export function matchesModule(name, pattern) {
  if (pattern.endsWith('/')) return name.startsWith(pattern);
  return name === pattern || name.startsWith(`${pattern}/`);
}

/** Whether a "Must not reach" module or folder exists in Core's source. */
export function moduleExists(pattern, root = REPO) {
  const base = path.join(root, CORE_SRC, pattern.replace(/\/$/, ''));
  if (pattern.endsWith('/')) {
    return fs.existsSync(base) && fs.statSync(base).isDirectory();
  }
  if (fs.existsSync(base) && fs.statSync(base).isDirectory()) return true;
  return ['.ts', '.tsx', '.js', '.mjs'].some(extension =>
    fs.existsSync(`${base}${extension}`),
  );
}

/**
 * Holds each entry's eager graph against the "Must not reach" rows. A row
 * fails for an entry that reaches a listed module. A row that names an entry
 * the check does not build, or a module that does not exist, fails too,
 * since it holds nothing. A folder match leaves out the base modules that
 * live in surface folders.
 */
export function findMustNotReach(
  results,
  rows,
  entryNames,
  {boundaries = CORE_BOUNDARIES, exists = moduleExists} = {},
) {
  const byEntry = new Map(results.map(result => [result.entryName, result]));
  const reached = [];
  const unknownEntries = [];
  const missingModules = [];
  const held = [];
  const isBase = name => boundaries.baseModulesInSurfaceFolders.includes(name);
  for (const row of rows) {
    for (const pattern of row.modules) {
      if (!exists(pattern)) missingModules.push({row, module: pattern});
    }
    for (const entryName of row.entries) {
      if (!entryNames.includes(entryName)) {
        unknownEntries.push({row, entryName});
        continue;
      }
      const result = byEntry.get(entryName);
      const hits = (result?.eagerReach ?? []).filter(item =>
        row.modules.some(
          pattern =>
            matchesModule(item.name, pattern) &&
            (item.name === pattern || !isBase(item.name)),
        ),
      );
      if (hits.length > 0) reached.push({row, entryName, hits});
      else held.push({row, entryName});
    }
  }
  return {
    ok:
      reached.length === 0 &&
      unknownEntries.length === 0 &&
      missingModules.length === 0,
    reached,
    unknownEntries,
    missingModules,
    held,
  };
}

/**
 * Every import that brings a row's listed modules into an entry from a
 * module outside them: what to cut to price the row.
 */
export function cutsInto(hits) {
  const inside = new Set(hits.map(hit => hit.path));
  return hits.flatMap(hit =>
    (hit.importers ?? [hit.fromPath])
      .filter(from => !inside.has(from))
      .map(from => ({fromPath: from, toPath: hit.path})),
  );
}

/**
 * The "Must not reach" rows a pull request removes or loosens: an entry or
 * a module the base record lists for a row and the head record does not.
 * Each needs the owner's approval in the record; the check reports it.
 */
export function loosenedRows(baseRows, headRows) {
  const loosened = [];
  for (const baseRow of baseRows) {
    for (const entryName of baseRow.entries) {
      const headModules = new Set(
        headRows
          .filter(row => row.entries.includes(entryName))
          .flatMap(row => row.modules),
      );
      const dropped = baseRow.modules.filter(name => !headModules.has(name));
      if (dropped.length > 0) loosened.push({entryName, modules: dropped});
    }
  }
  return loosened;
}

/** One row per crossing, listing every entry that reaches it. */
export function rowsByCrossing(results) {
  const group = (items, entryName, byKey) => {
    for (const item of items) {
      const key = `${item.from} → ${item.to}`;
      if (!byKey.has(key)) {
        byKey.set(key, {
          key,
          from: item.from,
          to: item.to,
          invariant: item.invariant,
          entries: [],
          chains: new Map(),
          cuts: new Map(),
        });
      }
      const row = byKey.get(key);
      if (!row.entries.includes(entryName)) row.entries.push(entryName);
      if (!row.chains.has(entryName)) row.chains.set(entryName, item.chain);
      if (item.fromPath) {
        row.cuts.set(entryName, {fromPath: item.fromPath, toPath: item.toPath});
      }
    }
  };
  const crossings = new Map();
  const dynamic = new Map();
  for (const result of results) {
    group(result.crossings ?? [], result.entryName, crossings);
    group(result.dynamicViolations ?? [], result.entryName, dynamic);
  }
  return {crossings: [...crossings.values()], dynamic: [...dynamic.values()]};
}

/** Compares measured crossings with the allowlist. */
export function compareWithAllowlist(rows, allowlist) {
  const listed = new Map(
    allowlist.map(row => [`${row.from} → ${row.to}`, row]),
  );
  const allowed = [];
  const unlisted = [];
  const entryDrift = [];
  for (const row of rows.crossings) {
    const listedRow = listed.get(row.key);
    if (listedRow === undefined) {
      unlisted.push(row);
      continue;
    }
    const added = row.entries.filter(name => !listedRow.entries.includes(name));
    const removed = listedRow.entries.filter(
      name => !row.entries.includes(name),
    );
    if (added.length > 0 || removed.length > 0) {
      entryDrift.push({key: row.key, row, added, removed});
    } else {
      allowed.push(row);
    }
  }
  const measured = new Set(rows.crossings.map(row => row.key));
  const stale = allowlist.filter(
    row => !measured.has(`${row.from} → ${row.to}`),
  );
  return {
    ok:
      unlisted.length === 0 &&
      entryDrift.length === 0 &&
      stale.length === 0 &&
      rows.dynamic.length === 0,
    allowed,
    unlisted,
    entryDrift,
    stale,
    dynamic: rows.dynamic,
  };
}

function kilobytes(byteCount) {
  return `${(byteCount / 1024).toFixed(1)} KB`;
}

function crossingLine(row, costCell) {
  const cells = [`\`${row.from}\` → \`${row.to}\``, row.entries.join(', ')];
  if (costCell !== undefined) cells.push(costCell);
  cells.push(row.invariant);
  return `| ${cells.join(' | ')} |`;
}

function chainLines(row) {
  return [...row.chains].map(
    ([entryName, chain]) => `    - ${entryName}: ${chain}`,
  );
}

/**
 * The check's report. `costs` maps a crossing key to each entry's gzip
 * bytes that the crossing alone adds; `sizes` lists each entry's eager gzip
 * bytes at head and, when known, at base.
 */
export function formatReport(
  comparison,
  {
    costs = new Map(),
    sizes = [],
    mustNotReach = null,
    reachCosts = new Map(),
    loosened = [],
    deferred = null,
  } = {},
) {
  const lines = [];
  const costCell = row => {
    const byEntry = costs.get(row.key);
    if (byEntry === undefined) return undefined;
    return row.entries
      .map(
        name =>
          `${name} ${byEntry[name] === undefined ? 'n/a' : kilobytes(byEntry[name])}`,
      )
      .join(', ');
  };
  if (comparison.unlisted.length > 0) {
    lines.push(
      'Crossings not in the allowlist (base module → module it imports statically | entries that reach it | invariant):',
    );
    for (const row of comparison.unlisted) {
      lines.push(crossingLine(row), ...chainLines(row));
    }
    lines.push('');
  }
  if (comparison.entryDrift.length > 0) {
    lines.push(
      'Allowlist rows whose entries differ from the entries that reach the crossing:',
    );
    for (const {row, added, removed} of comparison.entryDrift) {
      lines.push(crossingLine(row, costCell(row)));
      if (added.length > 0)
        lines.push(`    reached but not listed: ${added.join(', ')}`);
      if (removed.length > 0) {
        lines.push(
          `    listed but no longer reached: ${removed.join(', ')}. Delete them from this row's entries in ${RECORD} in this pull request.`,
        );
      }
      lines.push(...chainLines(row));
    }
    lines.push('');
  }
  if (comparison.stale.length > 0) {
    lines.push('Stale allowlist rows:');
    for (const row of comparison.stale) {
      lines.push(
        `    - \`${row.from}\` → \`${row.to}\` no longer crosses: delete its row from the Allowlist table in ${RECORD} in this pull request.`,
      );
    }
    lines.push('');
  }
  if (comparison.dynamic.length > 0) {
    lines.push('import() of a touch module or a capability module:');
    for (const row of comparison.dynamic) {
      lines.push(crossingLine(row), ...chainLines(row));
    }
    lines.push('');
  }
  if (mustNotReach && mustNotReach.reached.length > 0) {
    lines.push(
      'Entries that reach a module the "Must not reach" table lists (entry | module | gzip cost | owning feature | invariant):',
    );
    for (const {row, entryName, hits} of mustNotReach.reached) {
      const cost = reachCosts.get(`${entryName} ${row.modules.join(',')}`);
      lines.push(
        `| ${entryName} | ${[...new Set(hits.map(hit => hit.name))].map(name => `\`${name}\``).join(', ')} | ${cost === undefined ? 'n/a' : kilobytes(cost)} | ${row.feature} | ${row.invariant} |`,
        ...hits.slice(0, 3).map(hit => `    - ${hit.chain}`),
      );
      if (hits.length > 3)
        lines.push(`    - and ${hits.length - 3} more modules`);
    }
    lines.push(
      `    Keep these modules out of the entry's eager graph (load them on first use), or ask the owner of ${RECORD} to change the row.`,
      '',
    );
  }
  if (mustNotReach && mustNotReach.unknownEntries.length > 0) {
    lines.push(
      '"Must not reach" rows that name an entry the check does not build:',
    );
    for (const {row, entryName} of mustNotReach.unknownEntries) {
      lines.push(
        `    - ${entryName} (${row.modules.map(name => `\`${name}\``).join(', ')}): add it to the entry list or fix the row in ${RECORD}.`,
      );
    }
    lines.push('');
  }
  if (mustNotReach && mustNotReach.missingModules.length > 0) {
    lines.push(
      '"Must not reach" rows that name a module Core\'s source does not have:',
    );
    for (const {row, module} of mustNotReach.missingModules) {
      lines.push(
        `    - ${row.entries.join(', ')}: \`${module}\` matches nothing: fix the row in ${RECORD}.`,
      );
    }
    lines.push('');
  }
  if (loosened.length > 0) {
    lines.push(
      `"Must not reach" rows this pull request removes or loosens (each needs the owner's approval in ${RECORD}):`,
    );
    for (const {entryName, modules} of loosened) {
      lines.push(
        `    - ${entryName}: ${modules.map(name => `\`${name}\``).join(', ')}`,
      );
    }
    lines.push('');
  }
  if (mustNotReach && mustNotReach.held.length > 0) {
    lines.push('"Must not reach" rows that hold:');
    for (const {row, entryName} of mustNotReach.held) {
      lines.push(
        `    - ${entryName}: ${row.modules.map(name => `\`${name}\``).join(', ')} (${row.invariant})`,
      );
    }
    lines.push('');
  }
  if (comparison.allowed.length > 0) {
    lines.push(
      'Allowlisted crossings (crossing | entries | gzip cost of this crossing alone, per entry | invariant):',
    );
    for (const row of comparison.allowed) {
      lines.push(crossingLine(row, costCell(row)), ...chainLines(row));
    }
    lines.push('');
  }
  if (sizes.length > 0) {
    lines.push('Eager gzip per entry (base → head):');
    for (const {entryName, head, base} of sizes) {
      if (base === undefined || base === null) {
        lines.push(`    - ${entryName}: ${kilobytes(head)}`);
      } else {
        const delta = head - base;
        lines.push(
          `    - ${entryName}: ${kilobytes(base)} → ${kilobytes(head)} (${delta >= 0 ? '+' : '−'}${kilobytes(Math.abs(delta))})`,
        );
      }
    }
    lines.push('');
  }
  if (deferred?.unlisted.length) {
    lines.push(
      "import() calls outside the closed DEFERRED_LOADS list (INV1, INV11: make the load static; add a row only for a surface INV1 lists, or move a listed load's row with the load when it moves or is renamed):",
      ...deferred.unlisted.map(load => `  ${load}`),
      '',
    );
  }
  if (deferred?.gone.length) {
    lines.push(
      'Listed on-demand loads that no longer occur (delete their DEFERRED_LOADS rows):',
      ...deferred.gone.map(load => `  ${load}`),
      '',
    );
  }
  if (deferred?.added.length) {
    lines.push(
      'DEFERRED_LOADS rows the base branch does not hold (reported for review: a moved or renamed load, a new on-demand surface, or a new import() added with its own row):',
      ...deferred.added.map(load => `  ${load}`),
      '',
    );
  }
  lines.push(
    comparison.ok && (mustNotReach?.ok ?? true) && (deferred?.ok ?? true)
      ? 'Component import boundaries hold.'
      : [
          'Component import boundaries fail.',
          ...(comparison.ok && (mustNotReach?.ok ?? true)
            ? []
            : [
                `Fix the import, or ask the owner of ${RECORD} to change its allowlist or its "Must not reach" table.`,
              ]),
          ...((deferred?.ok ?? true)
            ? []
            : [
                `For the closed list of on-demand loads: make the load static, delete a gone row, move a listed load\'s row with the load when it moves or is renamed, or add a row only for a surface INV1 lists; a new on-demand surface needs the owner of ${RECORD} to add it to INV1 first.`,
              ]),
        ].join(' '),
  );
  return lines.join('\n');
}

/** Copies Core's source at `ref` beside the repository's dependencies. */
function extractBaseSource(ref) {
  const base = path.join(
    REPO,
    'node_modules/.cache/astryx-import-boundaries',
    `base-${process.pid}`,
  );
  fs.rmSync(base, {recursive: true, force: true});
  extractAtRef({
    repo: REPO,
    ref,
    target: base,
    paths: [CORE_SRC, 'packages/core/package.json'],
    generatedFrom: CORE_SRC,
  });
  return base;
}

async function baseSizes(ref) {
  let base;
  try {
    base = extractBaseSource(ref);
  } catch {
    console.log(`Base sizes skipped: cannot read ${CORE_SRC} at ${ref}.`);
    return new Map();
  }
  try {
    const sizes = new Map();
    const nodePaths = [
      path.join(REPO, 'packages/core/node_modules'),
      path.join(REPO, 'node_modules'),
    ];
    await Promise.all(
      ENTRIES.map(async entry => {
        if (!fs.existsSync(path.join(base, entry.module))) return;
        try {
          const {eagerGzipBytes} = await measureEntry(entry, {
            root: base,
            nodePaths,
          });
          sizes.set(entry.name, eagerGzipBytes);
        } catch {
          // An entry the base cannot build has no base size.
        }
      }),
    );
    return sizes;
  } finally {
    fs.rmSync(base, {recursive: true, force: true});
  }
}

function parseArgs(argv) {
  const args = {record: RECORD, baseRef: null};
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--record') args.record = argv[++index];
    else if (argv[index] === '--base-ref') args.baseRef = argv[++index];
    else throw new Error(`Unknown argument: ${argv[index]}`);
  }
  return args;
}

async function main(argv) {
  const started = performance.now();
  const args = parseArgs(argv);
  const recordText = fs.readFileSync(path.resolve(REPO, args.record), 'utf8');
  const allowlist = parseAllowlist(recordText);
  const mustNotReachRows = parseMustNotReach(recordText);
  const results = await Promise.all(ENTRIES.map(entry => measureEntry(entry)));
  const crossingEntries = new Set(
    ENTRIES.filter(entry => entry.crossings !== false).map(({name}) => name),
  );
  const rows = rowsByCrossing(
    results.filter(result => crossingEntries.has(result.entryName)),
  );
  const comparison = compareWithAllowlist(rows, allowlist);
  const mustNotReach = findMustNotReach(
    results,
    mustNotReachRows,
    ENTRIES.map(({name}) => name),
  );

  const costs = new Map();
  const headSize = new Map(
    results.map(result => [result.entryName, result.eagerGzipBytes]),
  );
  const priced = [
    ...comparison.allowed,
    ...comparison.entryDrift.map(({row}) => row),
  ];
  await Promise.all(
    priced.flatMap(row =>
      [...row.cuts].map(async ([entryName, cut]) => {
        const entry = ENTRIES.find(({name}) => name === entryName);
        const {eagerGzipBytes} = await measureEntry(entry, {cut});
        const byEntry = costs.get(row.key) ?? {};
        byEntry[entryName] = Math.max(
          0,
          headSize.get(entryName) - eagerGzipBytes,
        );
        costs.set(row.key, byEntry);
      }),
    ),
  );

  // A "Must not reach" failure's cost: the entry's eager gzip with every
  // import into the row's listed modules cut.
  const reachCosts = new Map();
  await Promise.all(
    mustNotReach.reached.map(async ({row, entryName, hits}) => {
      const entry = ENTRIES.find(({name}) => name === entryName);
      const {eagerGzipBytes} = await measureEntry(entry, {
        cut: cutsInto(hits),
      });
      reachCosts.set(
        `${entryName} ${row.modules.join(',')}`,
        Math.max(0, headSize.get(entryName) - eagerGzipBytes),
      );
    }),
  );

  let loosened = [];
  if (args.baseRef) {
    try {
      const baseRecord = execFileSync(
        'git',
        ['show', `${args.baseRef}:${RECORD}`],
        {cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024},
      );
      loosened = loosenedRows(parseMustNotReach(baseRecord), mustNotReachRows);
    } catch {
      console.log(
        `Must-not-reach base skipped: cannot read ${RECORD} at ${args.baseRef}.`,
      );
    }
  }
  const base = args.baseRef ? await baseSizes(args.baseRef) : new Map();
  const sizes = ENTRIES.map(({name}) => ({
    entryName: name,
    head: headSize.get(name),
    base: base.get(name),
  }));
  let baseListed = null;
  if (args.baseRef) {
    try {
      baseListed = deferredLoadsAtBase(
        execFileSync(
          'git',
          [
            'show',
            `${args.baseRef}:scripts/check-component-import-boundaries.mjs`,
          ],
          {cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024},
        ),
      );
    } catch {
      baseListed = null;
    }
    if (baseListed === null) {
      console.log(
        `Closed-list base skipped: cannot read DEFERRED_LOADS at ${args.baseRef}.`,
      );
    }
  }
  const deferred = compareDeferredLoads(
    findDeferredLoads(),
    DEFERRED_LOADS,
    baseListed,
  );
  console.log(
    formatReport(comparison, {
      costs,
      sizes,
      mustNotReach,
      reachCosts,
      loosened,
      deferred,
    }),
  );
  console.log(
    `Checked ${ENTRIES.length} entries in ${((performance.now() - started) / 1000).toFixed(1)} s.`,
  );
  return comparison.ok && mustNotReach.ok && deferred.ok ? 0 : 1;
}

if (
  process.argv[1] &&
  fs.existsSync(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main(process.argv.slice(2)).then(
    code => {
      process.exitCode = code;
    },
    error => {
      console.error(error);
      process.exitCode = 1;
    },
  );
}
