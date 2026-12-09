// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Worker for `astryx experimental export`: loads one page module from
 * the project (TypeScript, JSX and StyleX compiled in memory) and renders its
 * default export to static markup with the project's own React.
 *
 * It runs in a worker thread of a small host process (page-host.mjs), so a
 * page that never finishes rendering can be stopped, nothing the page prints
 * reaches the CLI's own output, and a crash of Node itself ends only the host,
 * never the CLI.
 *
 * Outside a project, the Astryx packages the page's folder lacks resolve
 * from the package set the CLI runs from (served-packages.mjs), and React and
 * StyleX always come from that set, so the page loads one copy of each.
 *
 * Charts the page imports from recharts draw only after their effects run,
 * so the server render sets them aside and draws them after it with React
 * DOM in a small document (charts.mjs).
 *
 * Overlays (a tooltip, a menu) render on the server as markers alone; with
 * `openLayers`, the page is drawn again the same way (or the elements its
 * `openLayerElements()` export gives, for a page that holds only their
 * markup) and each overlay they show or open is added after the markup
 * (layers.mjs). A part the page asks to be drawn open in its own place
 * (through the global layers.mjs names) is drawn the same way and put where
 * its marker is, with each overlay it opened after it.
 *
 * With `buildScript`, the page's modules and the modules they use are also
 * bundled for the browser by esbuild (client-bundle.mjs) into one script,
 * which draws the page over its markup in the browser.
 *
 * @input workerData {entry, root, scope, served, withoutSegmenter, openLayers, buildScript, esbuild}
 * @output one message: {ok: true, markup, css, files, texts, logs, script} or
 *   {ok: false, error: {code, message, detail?}}
 * @position foundation/render — started by page-host.mjs
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import Module, {builtinModules, createRequire, register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {format, stripVTControlCharacters} from 'node:util';
import {parentPort, workerData} from 'node:worker_threads';
import {transformSync} from '@babel/core';
import {LOAD_EXTENSIONS, existingFile, matchPath, pathsFor, resolvePath} from './ts-paths.mjs';
import {createJiti} from 'jiti';
import {assetDataUri, isAssetPath} from './assets.mjs';
import {NOT_AN_IMAGE, showsImage} from './image-attributes.mjs';
import {parseSrcset} from './srcset.mjs';
import {SINGLE_COPY, packageOf, resolveServed, servedDirOf, servedImportTarget, servesPackage} from './served-packages.mjs';
import {noteLinkedFolder, packageLookups, packageResolveHooks} from './package-resolve-hooks.mjs';
import {findNodeModulesPackage} from '../fs/paths.mjs';
import {importSpecifiers, moduleImports} from './embedded-imports.mjs';
import {sha256} from './source-block.mjs';
import {BundleError, CARRIED_MODULE, bundleForBrowser} from './client-bundle.mjs';
import {droppedImports, importUses} from './value-uses.mjs';
import {OTHER_JSX_RUNTIME, coreComponentOf} from '../discovery/core-elements.mjs';
import {corePropUsesOf} from '../discovery/core-props.mjs';
import {writtenValue} from '../discovery/written-prop-values.mjs';
import {CHART_GLOBAL, CHART_ROOTS, FOLLOWS_WIDTH, boxHeights, chartDocument, chartDrawings, foldLegends, roundCoordinates, separateIds} from './charts.mjs';
import {LAYER_GLOBAL, LAYER_PLACEHOLDER, countQueuedImmediates, layerDocument, layerPlaceholder, openLayerMarkup, settled} from './layers.mjs';

/** @typedef {{level: string, text: string}} PageLog */

/** @type {{entry: string, root: string, scope: string, served: import('./served-packages.mjs').ServedSet | null, withoutSegmenter?: boolean}} */
const {entry, root, scope} = workerData;

// Before React loads: a read of the overlays waits for React's queued tasks.
countQueuedImmediates();

// Some Node builds crash in Intl.Segmenter. Without it, Core splits text by
// code points, so a joined emoji can count as several characters.
if (workerData.withoutSegmenter) delete (/** @type {any} */ (Intl)).Segmenter;

/** The package set, for a page outside a project whose folder has no Core of its own. */
const served = workerData.served && findNodeModulesPackage(path.dirname(entry), '@astryxdesign/core') === null ? workerData.served : null;
/** The folder whose modules the page carries (see render-page.mjs `carryScopeOf`). */
const SCOPE_PREFIX = scope.endsWith(path.sep) ? scope : scope + path.sep;

/** @type {PageLog[]} */
const logs = [];
for (const level of /** @type {const} */ (['log', 'info', 'warn', 'error', 'debug'])) {
  console[level] = (/** @type {unknown[]} */ ...args) => {
    const text = format(...args);
    // The compiler's own notes are not the page's output.
    if (text.startsWith('[BABEL]')) return;
    logs.push({level, text});
  };
}

const requireFromCli = createRequire(import.meta.url);
const stylexPlugin = /** @type {any} */ (requireFromCli('@stylexjs/babel-plugin'));
/**
 * The class-name prefix of the page's own compiled styles. Core's built sheet
 * uses StyleX's default, `x`. A page rule with the same declaration as a Core
 * rule would otherwise get the same class, unlayered, and override Core's
 * layered rules on Core's own elements. With its own prefix the page's rules
 * apply to the page's elements only, as in an app that @astryxdesign/build
 * compiles with one prefix for Astryx and another for product files.
 */
const PAGE_CLASS_PREFIX = 'p';

/** StyleX rules collected from every local module the page loads, and from each package file that holds StyleX source. */
/** @type {unknown[]} */
const stylexRules = [];
/** CSS text of local stylesheets the page imports, in load order. */
/** @type {{file: string, css: string}[]} */
const importedCss = [];
/** Every local (non-package) module the page loaded, page first. */
/** @type {string[]} */
const localFiles = [];
/** The page's own files that load as modules, not as text (`?raw`) or data. @type {Set<string>} */
const moduleFiles = new Set();
/**
 * Local files the page uses that the file cannot carry: a module or JSON
 * file it reaches by a relative import from outside the folder it carries
 * from, and a Sass or Less stylesheet, which a render does not compile.
 * @type {string[]}
 */
const outsideFiles = [];
/** Package stylesheets the page imports, by specifier and importing file. */
/** @type {{spec: string, from: string}[]} */
const packageCss = [];
/** Sass and Less stylesheets the page imports, which a render cannot compile. @type {string[]} */
const skippedCss = [];
/** https image addresses the page's own files name as literals, which the first paint may not show. @type {Set<string>} */
const remoteLiterals = new Set();
/**
 * Of those, the addresses that count only because a name says they are
 * images (`imageUploadUrl`, an object's `src`), never by their path or an
 * element that shows them: such a name can hold an API's or a player's
 * address. @type {Set<string>}
 */
const namedOnlyLiterals = new Set();
/** The addresses that count by their path or an element that shows them. @type {Set<string>} */
const placedLiterals = new Set();
/**
 * Record an https literal the render fetches as an image. A `srcSet` value
 * lists candidates (`a.png 1x, a@2x.png 2x`): each https one is an image.
 * @param {string} value
 * @param {{srcset: boolean, byName: boolean} | null} why see imageLiteralKind
 */
function noteRemoteLiteral(value, why) {
  if (!why) return;
  const urls = why.srcset ? srcsetCandidates(value).filter(url => /^https:\/\//i.test(url) && !namesNoImage(url)) : [value];
  for (const url of urls) {
    remoteLiterals.add(url);
    (why.byName ? namedOnlyLiterals : placedLiterals).add(url);
  }
}

/**
 * Whether an address's path names a type that is never an image.
 * @param {string} url
 */
function namesNoImage(url) {
  try {
    return NOT_AN_IMAGE.test(new URL(url).pathname);
  } catch {
    return false;
  }
}

/**
 * The addresses a `srcset` value lists, one per candidate.
 * @param {string} value
 * @returns {string[]}
 */
function srcsetCandidates(value) {
  return parseSrcset(value).map(candidate => candidate.url);
}
/** https image addresses the page builds in code where an image goes, which a render cannot carry. @type {{text: string, file: string, line: number}[]} */
const builtRemote = [];
/** Local files inlined from asset imports. */
/** @type {Set<string>} */
const assetsInlined = new Set();
/** Packages the page's own modules import from. */
/** @type {Set<string>} */
const packages = new Set();
/** Static JSX text per element, for the dropped-children warning. */
/** @type {{file: string, component: string, text: string, hidden: boolean, fn: string, line: number, chain: {component: string, line: number, from: string | null, name: string}[]}[]} */
const texts = [];
/** Every static JSX text, by the function it is in. */
/** @type {Record<string, string[]>} */
const fnTexts = {};
/**
 * What a page's own file certainly gives a Core component's prop
 * (`<Button variant="danger">`, each branch of
 * `variant={busy ? 'ghost' : 'danger'}`, `status="error"`), for the
 * unknown-prop-value warning.
 * @type {(import('../discovery/written-prop-values.mjs').WrittenValue & {component: string, prop: string, file: string, line: number})[]}
 */
const propValues = [];
/**
 * Each prop a page's own file gives a Core component by name, for the
 * unknown-prop warning; a file that compiles its JSX with another runtime
 * gives none.
 * @type {(import('../discovery/core-props.mjs').CorePropUse & {file: string, element: {line: number, column: number}})[]}
 */
const propNames = [];
/** Each media query the page's own code asks in JavaScript, for the screen-query warning. */
/** @type {{call: string, file: string, line: number}[]} */
const screenQueries = [];

/** Core's media query hook, and the entries that export it. */
const MEDIA_QUERY_HOOK = {sources: new Set(['@astryxdesign/core', '@astryxdesign/core/hooks']), name: 'useMediaQuery'};

/**
 * The call a page makes to ask a media query in JavaScript, as the warning
 * names it: Core's `useMediaQuery`, or `matchMedia` (bare or on an object such
 * as `window`, optional calls included), with its query.
 * @param {any} p a call expression
 * @returns {string | null}
 */
function screenQuery(p) {
  const callee = p.node.callee;
  /** @param {any} spec the binding's path @param {boolean} namespace */
  const fromCore = (spec, namespace) =>
    (namespace ? spec?.isImportNamespaceSpecifier() : spec?.isImportSpecifier()) &&
    MEDIA_QUERY_HOOK.sources.has(spec.parentPath.node.source.value);
  let name = null;
  if (callee.type === 'Identifier') {
    const binding = p.scope.getBinding(callee.name);
    const spec = binding?.path;
    if (!binding && callee.name === 'matchMedia') name = 'matchMedia';
    else if (fromCore(spec, false) && (spec.node.imported.name ?? spec.node.imported.value) === MEDIA_QUERY_HOOK.name) {
      name = MEDIA_QUERY_HOOK.name;
    }
  } else if ((callee.type === 'MemberExpression' || callee.type === 'OptionalMemberExpression') && !callee.computed) {
    if (callee.property.name === 'matchMedia') name = 'matchMedia';
    // `core.useMediaQuery(…)` through `import * as core from '@astryxdesign/core'`.
    else if (
      callee.property.name === MEDIA_QUERY_HOOK.name &&
      callee.object.type === 'Identifier' &&
      fromCore(p.scope.getBinding(callee.object.name)?.path, true)
    ) {
      name = MEDIA_QUERY_HOOK.name;
    }
  }
  if (!name) return null;
  const arg = p.node.arguments[0];
  const query = !arg
    ? ''
    : arg.type === 'StringLiteral'
      ? JSON.stringify(arg.value).replace(/^"|"$/g, "'")
      : arg.type === 'TemplateLiteral' && arg.expressions.length === 0
        ? `'${arg.quasis[0].value.cooked}'`
        : (p.get('arguments.0')?.getSource?.() ?? '');
  return `${name}(${query})`;
}

/** Components that show their content only on demand. */
const HIDING =
  /Dialog|Modal|Popover|Tooltip|Menu|Drawer|Sheet|Tab|Collapsible|Accordion|Disclosure|Overlay|Layer|Toast|Hover|Select|Combobox|Typeahead|Portal|Suspense|Lazy/;

/** @param {any} el whether a JSX element has an open/show-style prop */
const hasShowAttr = el =>
  el.openingElement.attributes.some(
    (/** @type {any} */ a) =>
      a.type === 'JSXAttribute' &&
      /^(open|isOpen|defaultOpen|show|isShown|visible|isVisible|hidden|expanded|isExpanded|defaultExpanded|collapsed|isCollapsed|defaultCollapsed|collapsible|when|if|max[A-Z]\w*|limit)$/.test(
        a.name?.name,
      ),
  );

/** @param {any} node a JSX element's name, as written */
const jsxName = node => {
  const n = node.openingElement.name;
  return n.type === 'JSXIdentifier'
    ? n.name
    : n.type === 'JSXMemberExpression'
      ? `${n.object.name}.${n.property.name}`
      : '';
};

/**
 * The module a JSX component name is imported from, and the name that module
 * exports it under; `from` is null for a component the page defines itself.
 * @param {any} p a JSX element path
 * @param {string} name the element's name as the page writes it
 * @returns {{from: string | null, name: string}}
 */
const importOf = (p, name) => {
  const binding = p.scope.getBinding(name);
  if (binding?.kind !== 'module') return {from: null, name};
  const spec = binding.path.node;
  return {
    from: binding.path.parent.source.value,
    name: spec.type === 'ImportSpecifier' ? (spec.imported.name ?? spec.imported.value) : name,
  };
};

/** @type {Record<string, string>} */
const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0',
  rsquo: '\u2019', lsquo: '\u2018', rdquo: '\u201d', ldquo: '\u201c',
  mdash: '\u2014', ndash: '\u2013', hellip: '\u2026', middot: '\u00b7',
  copy: '\u00a9', reg: '\u00ae', trade: '\u2122', times: '\u00d7', rarr: '\u2192', larr: '\u2190',
};

/** @param {any} node static JSX text as it renders, whitespace collapsed */
const cleanText = node =>
  node.type === 'JSXText'
    ? String(node.extra?.raw ?? node.value)
        .replace(/&#x([0-9a-f]+);/gi, (/** @type {string} */ _, h) => String.fromCodePoint(parseInt(h, 16)))
        .replace(/&#(\d+);/g, (/** @type {string} */ _, d) => String.fromCodePoint(Number(d)))
        .replace(/&([a-z]+);/gi, (/** @type {string} */ whole, e) => ENTITIES[e] ?? whole)
        .replace(/\s+/g, ' ')
        .trim()
    : '';

/** @param {any} p the function a JSX node is in, as a key */
const fnKey = p => {
  const fn = p.getFunctionParent();
  return `${p.hub?.file?.opts?.filename ?? ''}:${fn ? fn.node.start : 'module'}`;
};

const NODE_MODULES = `${path.sep}node_modules${path.sep}`;

/** A module of the page's own: inside the folder whose modules it carries, not a package.
 * @param {string} file */
const isLocal = file =>
  !file.includes(NODE_MODULES) && (file === entry || file.startsWith(SCOPE_PREFIX));

/**
 * A folder the page's own modules live in, or one that holds the page: never
 * the folder of another package. @param {string} folder with a trailing separator
 */
const pageFolder = folder => isLocal(folder) || entry.startsWith(folder);

/**
 * What the package resolve hook keeps (see package-resolve-hooks.mjs). The
 * linked packages are noted as linkedPackageRoots reads the links, so imports
 * inside a linked package resolve by path even when its first file is
 * imported by its path, not by the package's name.
 */
const PACKAGE_LOOKUPS = packageLookups();

/**
 * The real folders of the packages that a `node_modules` folder links to
 * inside the folder whose modules the page carries (`npm link`, a `file:`
 * dependency, a workspace package). Node loads such a package's modules by
 * their real path, so they read as the page's own. They compile as the
 * page's own do, but the file carries only what the page reaches by a path
 * (see dropLinkedPackageFiles), because the page imports the package by its
 * name. The search covers each `node_modules` folder that Node reads for the
 * page's imports, from the page's folder up, and the `node_modules` folders
 * of each linked package and of the folders above it, as a workspace links
 * one package into another. A link to a folder that holds the page is not a
 * package of the page's. Empty when no link leads into the carried folder.
 * @returns {string[]} each folder, with a trailing separator
 */
function linkedPackageRoots() {
  /** @type {Set<string>} */
  const roots = new Set();
  /** @type {Set<string>} */
  const scanned = new Set();
  /** @type {string[]} */
  const found = [];
  /** @param {string} link @param {string} name the package the link is named for */
  const addIfLinkedIn = (link, name) => {
    let real;
    try {
      if (!fs.lstatSync(link).isSymbolicLink()) return;
      real = fs.realpathSync(link);
    } catch {
      return;
    }
    noteLinkedFolder(name, real, PACKAGE_LOOKUPS, pageFolder);
    const folder = real + path.sep;
    if (isLocal(folder) && !entry.startsWith(folder) && !roots.has(folder)) {
      roots.add(folder);
      found.push(real);
    }
  };
  /** Read the links in `dir`'s `node_modules` folder and in those above it, up to `top`. @param {string} dir @param {string | null} top */
  const scanUp = (dir, top) => {
    for (let at = dir; ; at = path.dirname(at)) {
      if (!scanned.has(at)) {
        scanned.add(at);
        const modules = path.join(at, 'node_modules');
        /** @type {string[]} */
        let names = [];
        try {
          names = fs.readdirSync(modules);
        } catch {
          // No node_modules folder here.
        }
        for (const name of names) {
          const link = path.join(modules, name);
          if (!name.startsWith('@')) {
            addIfLinkedIn(link, name);
            continue;
          }
          try {
            for (const scoped of fs.readdirSync(link)) addIfLinkedIn(path.join(link, scoped), `${name}/${scoped}`);
          } catch {
            // A scope that cannot be read holds no package that Node can load.
          }
        }
      }
      if (at === top || path.dirname(at) === at) break;
    }
  };
  scanUp(path.dirname(entry), null);
  // A linked package resolves its own imports from its folder up.
  for (let next = found.shift(); next !== undefined; next = found.shift()) scanUp(next, scope);
  return [...roots];
}

const LINKED_ROOTS = linkedPackageRoots();

/** A file of a package linked into the carried folder (see linkedPackageRoots). @param {string} file */
const inLinkedPackage = file => LINKED_ROOTS.some(root => file.startsWith(root));

/** Charts the server render set aside, drawn after it. @type {any[]} */
const charts = [];
/** The props each chart was last drawn with in the page-wide draw. @type {any[]} */
const pageCharts = [];
/**
 * Whether a chart rendered again after the page-wide draw first committed. A
 * chart renders again only when the component that made it renders again:
 * its effects changed its state, which a closure in the chart may read, so
 * the props alone cannot say the chart is the same. React's development
 * double render under StrictMode runs before the commit, so it does not
 * count.
 */
let renderedAfterCommit = false;

/**
 * A chart's props as a string that two renders of the same chart share:
 * data by value, functions by name, elements by type and props.
 * @param {unknown} value
 * @param {number} [depth]
 * @returns {string}
 */
function sameKey(value, depth = 0) {
  if (depth > 8) return '…';
  if (typeof value === 'function') return `fn:${value.name}`;
  if (typeof value === 'symbol') return String(value);
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'undefined';
  if (Array.isArray(value)) return `[${value.map(v => sameKey(v, depth + 1)).join(',')}]`;
  const record = /** @type {Record<string, unknown>} */ (value);
  if ('$$typeof' in record && 'props' in record) {
    const type = /** @type {any} */ (record.type);
    return `<${typeof type === 'string' ? type : (type?.displayName ?? type?.name ?? '?')} ${sameKey(record.props, depth + 1)}>`;
  }
  return `{${Object.keys(record)
    .filter(key => !key.startsWith('_'))
    .sort()
    .map(key => `${key}:${sameKey(record[key], depth + 1)}`)
    .join(',')}}`;
}
/** React's createElement, once the page's React has loaded. @type {any} */
let createElement = null;
/** React's useContext and useRef. @type {any} */
let useContext = null;
/** @type {any} */
let useRef = null;
/** @type {any} */
let useLayoutEffect = null;
/** Set inside a drawn chart, so a chart inside it is not wrapped again. @type {any} */
let InChart = null;
/**
 * `aside` while the server render sets charts aside; `page` while the whole
 * page is drawn again, so each chart sees the context it was rendered in;
 * `alone` while each chart is drawn by itself, when the page cannot be.
 * @type {'aside' | 'page' | 'alone'}
 */
let mode = 'aside';
/** The height each chart's box states, by the chart's place. @type {(number | null)[]} */
let boxes = [];
/** The place of the chart drawn by itself. */
let alonePlace = 0;

/**
 * Wrap a recharts chart, or a ResponsiveContainer, so the server render sets
 * it aside and the drawing pass draws it: a container at each size
 * chartDrawings gives it, in the box a browser gives it.
 * @param {any} Chart
 * @param {boolean} container
 */
/** @type {any} */ (globalThis).__astryxRenderChart = (/** @type {any} */ Chart, /** @type {boolean} */ container) => {
  function RenderedChart(/** @type {any} */ props) {
    if (mode === 'aside') {
      charts.push(createElement(RenderedChart, props));
      return createElement('astryx-chart', {'data-chart': charts.length - 1});
    }
    const inside = useContext(InChart);
    // Each chart drawn in the page notes the props it was last drawn with,
    // by its place in the page, to compare with the first render's.
    const place = useRef(/** @type {number | null} */ (null));
    const committed = useRef(false);
    useLayoutEffect(() => {
      committed.current = true;
    });
    if (mode === 'page' && !inside) {
      place.current ??= pageCharts.length;
      pageCharts[place.current] = props;
      if (committed.current) renderedAfterCommit = true;
    }
    let drawn = createElement(Chart, props);
    if (container) {
      const at = mode === 'alone' ? alonePlace : inside ? null : place.current;
      const {sizes, style, follows} = chartDrawings(props, at === null ? null : boxes[at]);
      drawn = createElement(
        'div',
        {className: 'recharts-responsive-container', style, [FOLLOWS_WIDTH]: follows ? '' : undefined},
        ...sizes.map((size, k) => createElement(Chart, {...props, ...size, key: k})),
      );
    }
    if (mode === 'alone' || inside) return drawn;
    return createElement('astryx-chart', null, createElement(InChart.Provider, {value: true}, drawn));
  }
  return RenderedChart;
};

/**
 * Point the page's recharts charts, and its ResponsiveContainer, at the
 * wrapper the worker installs.
 * @param {any} p the import of 'recharts'
 * @param {any} t Babel's types
 */
function setChartsAside(p, t) {
  for (const s of p.node.specifiers) {
    if (s.type !== 'ImportSpecifier') continue;
    const name = s.imported.name ?? s.imported.value;
    const container = name === 'ResponsiveContainer';
    if (!container && !CHART_ROOTS.has(name)) continue;
    const original = p.scope.generateUidIdentifier(name);
    const local = s.local.name;
    s.local = original;
    p.insertAfter(
      t.variableDeclaration('const', [
        t.variableDeclarator(
          t.identifier(local),
          t.callExpression(t.memberExpression(t.identifier('globalThis'), t.identifier(CHART_GLOBAL)), [
            original,
            t.booleanLiteral(container),
          ]),
        ),
      ]),
    );
  }
}

/**
 * Draw the charts the server render set aside, and put each drawing where
 * its placeholder is.
 *
 * Draw the whole page first. A chart's own parts then see the React context
 * the page gives them. If that draw throws, or the page's effects change a
 * chart (its props, or which charts there are), draw each chart alone, from
 * the props of the first render. A chart that fails stays empty and is
 * counted.
 * @param {string} markup
 * @param {any} Page
 * @returns {Promise<{markup: string, failed: number, alone: false | 'error' | 'changed' | 'rerendered'}>}
 */
async function drawCharts(markup, Page) {
  const placeholder = /<astryx-chart data-chart="(\d+)"><\/astryx-chart>/g;
  /** @type {any} */
  let client;
  /** @type {any} */
  let flushSync;
  try {
    await chartDocument();
    client = await jiti.import('react-dom/client');
    ({flushSync} = /** @type {any} */ (await jiti.import('react-dom')));
    // recharts decided it runs on a server when it loaded for the server
    // render. Now there is a document, so it measures text and lays out
    // axis labels as in a browser.
    const recharts = /** @type {any} */ (await jiti.import('recharts'));
    if (recharts?.Global) recharts.Global.isSsr = false;
  } catch {
    // Without a document to draw in, every chart stays empty and is counted.
    return {markup: markup.replace(placeholder, ''), failed: charts.length, alone: /** @type {false} */ (false)};
  }
  /**
   * Render one element in its own root and hand its host to `read`.
   * @param {unknown} element
   * @param {(host: any) => string[]} read
   * @returns {string[] | null} null when the render failed
   */
  const drawIn = (element, read) => {
    /** @type {unknown} */
    let error = null;
    const host = /** @type {any} */ (globalThis).document.createElement('div');
    const root = client.createRoot(host, {
      onUncaughtError: (/** @type {unknown} */ e) => {
        error = e;
      },
      onRecoverableError: () => {},
    });
    try {
      flushSync(() => root.render(element));
    } catch (e) {
      error = e;
    }
    if (!error) {
      foldLegends(host);
      // Drawn by itself, a chart's place in the page is its own place.
      separateIds(host, mode === 'alone' ? alonePlace : 0);
      roundCoordinates(host);
    }
    const out = error ? null : read(host);
    root.unmount();
    return out;
  };
  boxes = await boxHeights(markup);
  mode = 'page';
  let drawn = drawIn(createElement(Page), host => [...host.querySelectorAll('astryx-chart')].map(el => el.innerHTML));
  /** @type {false | 'error' | 'changed' | 'rerendered'} */
  let alone = false;
  if (!drawn) alone = 'error';
  // The page's effects changed a chart: its props, which charts there are,
  // or the state of the component that made it, which a closure or context
  // in the chart may read.
  else if (
    drawn.length !== charts.length ||
    pageCharts.length !== charts.length ||
    charts.some((chart, i) => sameKey(chart.props) !== sameKey(pageCharts[i]))
  ) {
    alone = 'changed';
  } else if (renderedAfterCommit) {
    alone = 'rerendered';
  }
  if (alone) {
    mode = 'alone';
    drawn = charts.map((chart, i) => {
      alonePlace = i;
      return drawIn(chart, host => [host.innerHTML])?.[0] ?? '';
    });
  }
  let failed = 0;
  // A chart that drew no picture counts as failed, once.
  const pictures = /** @type {string[]} */ (drawn).map(html => {
    if (html.includes('<svg')) return html;
    failed += 1;
    return '';
  });
  return {
    markup: markup.replace(placeholder, (_, i) => pictures[Number(i)] ?? ''),
    failed,
    alone,
  };
}

/**
 * The markup of a part's open layers. A layer opened from inside another
 * (its opener, the control naming it in aria-controls, sits in that layer:
 * a submenu's flyout) is drawn once, beside the layer it opens from, in a
 * row with it, as a browser places it; never again inside that layer, where
 * the document holds it too.
 * @param {any[]} open the open layers, in the order they opened
 * @returns {string}
 */
function nestedLayers(open) {
  /** @param {any} layer */
  const parentOf = layer => {
    const ids = new Set(
      [layer, ...layer.querySelectorAll('[id]')].map(e => e.id).filter(Boolean),
    );
    return (
      open.find(
        other =>
          other !== layer &&
          !layer.contains(other) &&
          [...other.querySelectorAll('[aria-controls]')].some(c =>
            ids.has(c.getAttribute('aria-controls')),
          ),
      ) ?? null
    );
  };
  const parents = new Map(open.map(layer => [layer, parentOf(layer)]));
  /** @param {any} layer @returns {string} */
  const draw = layer => {
    const kids = open.filter(o => parents.get(o) === layer);
    if (!kids.length) return layer.outerHTML;
    const own = layer.cloneNode(true);
    for (const inner of own.querySelectorAll('[data-astryx-layer-root]'))
      inner.remove();
    return `<div data-astryx-layer-nest="">${own.outerHTML}${kids.map(draw).join('')}</div>`;
  };
  return open
    .filter(layer => !parents.get(layer))
    .map(draw)
    .join('');
}


/**
 * Parts the page asked to be drawn, in the order asked: open (`ifOpen`: drawn
 * as nothing when nothing opens), or `mounted`, as the browser shows the part
 * once it runs, nothing opened.
 * @type {Array<{element: unknown, ifOpen: boolean, mounted: boolean}>}
 */
const layers = [];
/** @type {any} */ (globalThis)[LAYER_GLOBAL] = (/** @type {unknown} */ element, /** @type {boolean | 'mounted'} */ how = false) =>
  layerPlaceholder(layers.push({element, ifOpen: how === true, mounted: how === 'mounted'}) - 1);

/**
 * Run `fn` with a document in place, as a browser page has one, then put
 * the globals back as they were (none, for a server render). The document
 * carries the handler property a browser's document has for input events
 * (`oninput`), which React reads to tell whether fields fire them.
 * @param {() => Promise<unknown>} fn
 */
async function withLoadDocument(fn) {
  const g = /** @type {any} */ (globalThis);
  const had = {window: Object.getOwnPropertyDescriptor(g, 'window'), document: Object.getOwnPropertyDescriptor(g, 'document')};
  try {
    const {parseHTML} = await import('linkedom');
    const {window} = parseHTML('<!doctype html><html><head></head><body></body></html>');
    if (!('oninput' in window.document)) /** @type {any} */ (window.document).oninput = null;
    g.window = window;
    g.document = window.document;
    await fn();
  } catch {
    // No client to load (no react-dom): nothing is drawn with it either.
  } finally {
    if (had.window) Object.defineProperty(g, 'window', had.window);
    else delete g.window;
    if (had.document) Object.defineProperty(g, 'document', had.document);
    else delete g.document;
  }
}

/**
 * Run `fn` with console.timeStamp hidden. A development build of React DOM
 * decides as it loads whether to log every render to the Performance panel
 * (console.timeStamp and performance.measure), and logs only when both are
 * there. The worker has no Performance panel, and Node copies the props a
 * logged re-render changed into its user timing buffer: a page of four
 * charts of 50,000 points each spent most of its drawing time there.
 * @param {() => Promise<unknown>} fn
 */
async function withoutRenderTimings(fn) {
  const had = Object.getOwnPropertyDescriptor(console, 'timeStamp');
  /** @type {any} */ (console).timeStamp = undefined;
  try {
    await fn();
  } finally {
    if (had) Object.defineProperty(console, 'timeStamp', had);
    else delete (/** @type {any} */ (console)).timeStamp;
  }
}

/**
 * Draw each part the page asked to be drawn open, in the layer document
 * (layers.mjs), and put each where its marker is: the part as drawn, then
 * each overlay it shows or a press opens (openLayerMarkup), in place after
 * it. A part that fails to draw, or has none open, is its server render, or
 * nothing when the page asked for it only open.
 * @param {string} markup
 * @param {any} server react-dom/server
 * @returns {Promise<string>}
 */
async function drawLayers(markup, server) {
  /** @type {any} */
  let client;
  /** @type {any} */
  let flushSync;
  try {
    await layerDocument();
    client = await jiti.import('react-dom/client');
    ({flushSync} = /** @type {any} */ (await jiti.import('react-dom')));
  } catch {
    client = null;
  }
  const g = /** @type {any} */ (globalThis);
  /** @type {string[]} */
  const drawings = [];
  for (const {element, ifOpen, mounted} of layers) {
    /** @type {string | null} */
    let out = null;
    if (client) {
      const host = g.document.createElement('div');
      g.document.body.appendChild(host);
      const root = client.createRoot(host, {onUncaughtError: () => {}, onRecoverableError: () => {}});
      try {
        flushSync(() => root.render(element));
        if (mounted) {
          await settled();
          // A part that draws nothing in this window (a narrow screen's
          // navigation, in a desktop's) is its server render.
          out = host.innerHTML.replace(/<template><\/template>/g, '') || null;
        } else {
          // Its overlays shown open mount, and each popup a press opens opens.
          await openLayerMarkup(host, flushSync);
          const open = [...g.document.querySelectorAll('[data-astryx-layer-root]')].filter(
            (/** @type {any} */ layer) => layer.__astryxPopoverOpen === true,
          );
          if (open.length) {
            // The part as drawn, then each overlay open now, after it; never a
            // closed one, nor the markers that place them. A layer opened from
            // inside another (a submenu's flyout) is drawn beside the layer it
            // opens from, as a browser places it.
            const part = host.cloneNode(true);
            for (const layer of part.querySelectorAll('[data-astryx-layer-root]')) layer.remove();
            out = part.innerHTML.replace(/<template><\/template>/g, '') + nestedLayers(open);
          }
        }
      } catch {
        out = null;
      }
      try {
        root.unmount();
      } catch {
        // A part that failed to draw unmounts as nothing.
      }
      host.remove();
    }
    if (out == null && ifOpen) out = '';
    if (out == null)
      try {
        out = server.renderToStaticMarkup(element);
      } catch {
        out = '';
      }
    drawings.push(/** @type {string} */ (out));
  }
  return markup.replace(LAYER_PLACEHOLDER, (_, i) => drawings[Number(i)] ?? '');
}

/**
 * The overlays the elements show open, and those their controls open, drawn
 * in the layer document (layers.mjs), for after the page's markup in one
 * element of their own; nothing when they cannot be drawn there. Each
 * element draws on its own: one that throws leaves the others drawn.
 * @param {unknown[]} elements
 * @param {any} React
 * @returns {Promise<string>}
 */
async function drawOpenLayers(elements, React) {
  /** @type {any} */
  let client;
  /** @type {any} */
  let flushSync;
  try {
    await layerDocument();
    client = await jiti.import('react-dom/client');
    ({flushSync} = /** @type {any} */ (await jiti.import('react-dom')));
  } catch {
    return '';
  }
  const g = /** @type {any} */ (globalThis);
  class Alone extends React.Component {
    state = {failed: false};
    static getDerivedStateFromError() {
      return {failed: true};
    }
    render() {
      return this.state.failed ? null : this.props.children;
    }
  }
  // Each part is drawn on its own, then taken down before the next: the
  // listeners a drawn part puts on the document (a typeahead's or a menu's
  // outside press) then hear only the presses on its own controls, never
  // every other part's, as in a window that shows that part alone.
  /** @type {string[]} */
  const layers = [];
  for (const element of elements) {
    const host = g.document.createElement('div');
    g.document.body.appendChild(host);
    const root = client.createRoot(host, {onUncaughtError: () => {}, onRecoverableError: () => {}});
    try {
      flushSync(() => root.render(createElement(Alone, null, element)));
      // (A part that opens nothing on a press and holds a layer, a context
      // menu's area, is right-clicked, as one drawn in its own place is.)
      // A layer opened from inside another is drawn beside it (nestedLayers).
      const box = g.document.createElement('div');
      box.innerHTML = (await openLayerMarkup(host, flushSync)).join('');
      const drawn = nestedLayers([...box.children]);
      if (drawn) layers.push(drawn);
    } catch {
      // A part that cannot be drawn there adds no overlays.
    }
    try {
      root.unmount();
    } catch {
      // Unmounting a part that failed to draw changes nothing.
    }
    host.remove();
  }
  return layers.length ? `<div data-astryx-open-layers="">${layers.join('')}</div>` : '';
}

/**
 * Babel plugin: a bare import that a path alias places loads from that file,
 * as in TypeScript, before any installed copy. A relative `.js`-family import
 * that names no file loads the TypeScript source it stands for (`./fmt.js`
 * for fmt.ts). Any other import is left alone, so an installed package
 * loads. It runs on the page's
 * own files, before {@link pagePlugin}, and on every module the page loads
 * from outside them and outside `node_modules` (a sibling package's source,
 * say).
 */
function aliasPlugin() {
  return () => {
    /**
     * Point a string literal at the file an alias places, or at the
     * TypeScript source a relative `.js`-family name stands for when no file
     * has that name (`./fmt.js` for fmt.ts), as TypeScript and bundlers read
     * it.
     * @param {any} node
     * @param {string} from the importing file
     */
    const point = (node, from) => {
      if (node?.type !== 'StringLiteral') return;
      const file = resolvePath(PATHS, node.value);
      if (file) {
        node.value = file;
        return;
      }
      const source = from ? typeScriptSourceOf(node.value, from) : null;
      if (source) node.value = source;
    };
    return {
      visitor: {
        'ImportDeclaration|ExportNamedDeclaration|ExportAllDeclaration'(/** @type {any} */ p, /** @type {any} */ state) {
          point(p.node.source, state.filename);
        },
        CallExpression(/** @type {any} */ p, /** @type {any} */ state) {
          const callee = p.node.callee;
          if (callee?.type === 'Import' || (callee?.type === 'Identifier' && callee.name === 'require'))
            point(p.node.arguments?.[0], state.filename);
        },
        ImportExpression(/** @type {any} */ p, /** @type {any} */ state) {
          point(p.node.source, state.filename);
        },
      },
    };
  };
}

/** An image file's extension at the end of an address's path. */
const IMAGE_PATH = /\.(png|jpe?g|gif|webp|avif|svg|ico)$/i;

/** The words a property or attribute name uses for an image. */
const IMAGE_WORDS = new Set([
  'avatar',
  'image',
  'img',
  'photo',
  'picture',
  'thumbnail',
  'thumb',
  'logo',
  'icon',
  'cover',
  'banner',
  'poster',
  'background',
]);

/**
 * Whether a property or attribute name names an image: one of its words
 * (`avatarUrl`, `cover_image`, `hero-photos`) is an image word, singular or
 * plural. A word that only holds one (`logoutUrl`, `discoverUrl`) does not.
 * @param {string} name
 */
function namesImage(name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .some(word => {
      const lower = word.toLowerCase();
      return IMAGE_WORDS.has(lower) || (lower.endsWith('s') && IMAGE_WORDS.has(lower.slice(0, -1)));
    });
}

/** The attributes where JSX puts an image's address. */
const SRC_ATTR = /^(src|srcset|poster)$/i;

/** The attributes and properties where a page puts a link's address. */
const LINK_ATTR = /^(href|xlinkHref)$/i;

/**
 * The name a value is given, through the expressions that only choose or
 * wrap it (`a ? x : y`, `x ?? y`, `x as string`): the key of the object
 * property it is the value of, or the JSX attribute it is in.
 * @param {any} p a path to the value
 * @returns {{name: string, jsx: boolean, element?: string | null} | null}
 *   `element`: the JSX element's name, for an attribute
 */
function nameOfValue(p) {
  let at = p;
  while (
    at.parentPath &&
    (at.parentPath.isConditionalExpression() ||
      at.parentPath.isLogicalExpression() ||
      at.parentPath.isParenthesizedExpression?.() ||
      at.parentPath.isTSAsExpression?.() ||
      at.parentPath.isTSSatisfiesExpression?.() ||
      at.parentPath.isJSXExpressionContainer())
  ) {
    if (at.parentPath.isConditionalExpression() && at.parentPath.node.test === at.node) return null;
    at = at.parentPath;
  }
  const holder = at.parentPath;
  if (!holder) return null;
  if (holder.isJSXAttribute() && holder.node.value === at.node) {
    const n = holder.node.name;
    const tag = holder.parentPath?.node?.name;
    return {
      name: n.type === 'JSXNamespacedName' ? n.name.name : n.name,
      jsx: true,
      element: tag?.type === 'JSXIdentifier' ? tag.name : null,
    };
  }
  if (holder.isObjectProperty() && holder.node.value === at.node && !holder.node.computed) {
    const k = holder.node.key;
    const name = k.type === 'Identifier' ? k.name : k.type === 'StringLiteral' ? k.value : null;
    return name === null ? null : {name, jsx: false};
  }
  return null;
}

/**
 * What the place a value is given says about it: `shown` where an HTML
 * element shows an image from it (showsImage), `name` where only a name
 * says it is an image (a component's or an object's `src`, `srcSet` or
 * `poster`, or a name with an image word), `other` at an HTML element's
 * `src`, `srcset` or `poster` that shows no image (an `<iframe>`'s or a
 * `<video>`'s `src`), and null where nothing says.
 * @param {{name: string, jsx: boolean, element?: string | null} | null} named
 * @returns {'shown' | 'name' | 'other' | null}
 */
function imagePlace(named) {
  if (!named) return null;
  if (named.jsx && named.element && /^[a-z]/.test(named.element) && SRC_ATTR.test(named.name)) {
    return showsImage(named.element, named.name.toLowerCase()) ? 'shown' : 'other';
  }
  return SRC_ATTR.test(named.name) || namesImage(named.name) ? 'name' : null;
}

/**
 * Where a value the page writes in its code goes: the place it is given, or,
 * for a variable's value, the place a read of the variable gives it
 * (`const hero = '…'` with `<img src={hero}>`). A read where an element
 * shows it wins over one where only a name says so.
 * @param {any} p a path to the value
 * @returns {{place: 'shown' | 'name' | 'other' | null, srcset: boolean}}
 *   `srcset` when that place is a `srcset`, whose candidates are the images
 */
function placeOf(p) {
  const own = nameOfValue(p);
  const ownPlace = imagePlace(own);
  if (own && ownPlace) return {place: ownPlace, srcset: /^srcset$/i.test(own.name)};
  const reads = readsOf(p).map(ref => {
    const named = nameOfValue(ref);
    return {place: imagePlace(named), srcset: Boolean(named && /^srcset$/i.test(named.name))};
  });
  return (
    reads.find(read => read.place === 'shown') ??
    reads.find(read => read.place === 'name') ??
    reads.find(read => read.place === 'other') ?? {place: null, srcset: false}
  );
}

/**
 * Whether a literal is the value of a variable that the page uses as a
 * link's address (`const full = 'https://…/a.png'` with `<a href={full}>`).
 * @param {any} p a path to the literal
 */
function reachesLink(p) {
  return readsOf(p).some(ref => {
    const named = nameOfValue(ref);
    return Boolean(named && LINK_ATTR.test(named.name));
  });
}

/**
 * The reads of the variable a literal is the value of (`const full = '…'`),
 * through the expressions that only choose or wrap it; none when the literal
 * is not a variable's value.
 * @param {any} p a path to the literal
 * @returns {any[]}
 */
function readsOf(p) {
  let at = p;
  while (
    at.parentPath &&
    (at.parentPath.isConditionalExpression() ||
      at.parentPath.isLogicalExpression() ||
      at.parentPath.isParenthesizedExpression?.() ||
      at.parentPath.isTSAsExpression?.() ||
      at.parentPath.isTSSatisfiesExpression?.())
  ) {
    at = at.parentPath;
  }
  const declarator = at.parentPath;
  if (!declarator?.isVariableDeclarator() || declarator.node.init !== at.node) return [];
  const id = declarator.node.id;
  if (id.type !== 'Identifier') return [];
  return declarator.scope.getBinding(id.name)?.referencePaths ?? [];
}

/**
 * The address a template or a `+` chain builds, with each value it puts in
 * written as `x`, so its fixed parts read as an address.
 * @param {any} node
 * @returns {string}
 */
function builtSkeleton(node) {
  if (node.type === 'StringLiteral') return node.value;
  if (node.type === 'TemplateLiteral') return node.quasis.map((/** @type {any} */ q) => q.value.cooked ?? '').join('x');
  if (node.type === 'BinaryExpression' && node.operator === '+') return builtSkeleton(node.left) + builtSkeleton(node.right);
  return 'x';
}

/**
 * Why an https address the page writes as a literal is an image the
 * render fetches: its path ends in an image extension; an HTML element shows
 * it (showsImage), where the literal is written or where the page reads the
 * variable it is the value of; or a name says it is one: a component's or an
 * object's `src`, `srcSet` or `poster`, or a name with an image word. A
 * link's address, written in `href` or in a variable only links read, never
 * counts, nor does an address an HTML element takes for something else (an
 * `<iframe>`'s or a `<video>`'s `src`) or one whose path names a type that is
 * never an image (`clip.mp4`), and no other address does. A variable counts
 * by the reads in its own file.
 * @param {string} value
 * @param {any} p a path to the literal
 * @returns {{srcset: boolean, byName: boolean} | null} whether it is a
 *   `srcSet` (whose candidates are the images) and whether only a name says
 *   it is an image; null for no image the render fetches
 */
function imageLiteralKind(value, p) {
  const {place, srcset} = placeOf(p);
  // A srcset lists candidates, each with its own address, so any of them
  // can be an https image (`./a.png 1x, https://cdn.example.com/a@2x.png 2x`,
  // or a value written over several lines).
  if (srcset ? !srcsetCandidates(value).some(url => /^https:\/\//i.test(url)) : !/^https:\/\//i.test(value)) return null;
  const named = nameOfValue(p);
  // A link's address is where the reader goes, even when it names an image
  // file: the file keeps it as written.
  // A variable a link and an image both read is an image's address too.
  const image = place === 'shown' || place === 'name';
  if ((named && LINK_ATTR.test(named.name)) || (reachesLink(p) && !image)) return null;
  if (place === 'other') return null;
  if (srcset) return {srcset: true, byName: place === 'name'};
  /** @type {string} */
  let pathname;
  try {
    pathname = new URL(value).pathname;
  } catch {
    return null;
  }
  // A clip, a font or a document is never an image, whatever name holds it.
  if (NOT_AN_IMAGE.test(pathname)) return null;
  if (IMAGE_PATH.test(pathname)) return {srcset: false, byName: false};
  return image ? {srcset: false, byName: place === 'name'} : null;
}

/**
 * The TypeScript source a relative `.js`-family import names when no file has
 * the name as written, as the import walk and the browser bundle resolve it,
 * or null.
 * @param {string} spec
 * @param {string} from the importing file
 */
function typeScriptSourceOf(spec, from) {
  if (!spec.startsWith('.') || spec.includes('?')) return null;
  const written = path.resolve(path.dirname(from), spec);
  const file = existingFile(written, []);
  return file && file !== written ? file : null;
}

/**
 * The name a browser module calls `carried` by, imported once at its top.
 * @param {any} p an import declaration's path
 * @param {any} t Babel's types
 */
function carriedName(p, t) {
  const program = p.scope.getProgramParent();
  const name = '__astryxCarried';
  if (!program.hasBinding(name)) {
    program.path.unshiftContainer(
      'body',
      t.importDeclaration(
        [t.importSpecifier(t.identifier(name), t.identifier('carried'))],
        t.stringLiteral(CARRIED_MODULE),
      ),
    );
    program.crawl();
  }
  return t.identifier(name);
}

/**
 * Babel plugin: replace asset imports with data: URIs and stylesheet imports
 * with nothing (their CSS is inlined into the page), and record static text
 * children of capitalized JSX elements.
 *
 * For the browser (`browser`), the same imports load the same way, but the
 * page keeps its real charts and nothing is recorded: the server render
 * recorded it already.
 * @param {string} filename
 * @param {boolean} [browser]
 * @param {boolean} [reactJsx] whether the module compiles its JSX with
 *   React's runtime, so its Core props are recorded for the unknown-prop
 *   warning
 */
function pagePlugin(filename, browser = false, reactJsx = true) {
  const dir = path.dirname(filename);
  /**
   * Record an https image address the page builds in code (a template with
   * values, or `+`) that would count as an image if it were whole (see
   * imageLiteralKind), read with each value it puts in as `x`
   * (`https://cdn.example.com/x.png`): the render cannot know it, so the
   * file asks the network for it when the script draws it.
   * @param {any} p
   */
  const builtAddress = p => {
    if (!imageLiteralKind(builtSkeleton(p.node), p)) return;
    const {start, end} = p.node;
    const text = typeof start === 'number' && typeof end === 'number' ? p.hub?.file?.code?.slice(start, end) : null;
    builtRemote.push({text: text ?? '(an address built in code)', file: filename, line: p.node.loc?.start.line ?? 0});
  };
  return (/** @type {any} */ {types: t}) => ({
    visitor: {
      ImportDeclaration(/** @type {any} */ p) {
        const spec = /** @type {string} */ (p.node.source.value);
        if (spec === 'recharts' && !browser) setChartsAside(p, t);
        const raw = spec.split('?')[0];
        // A stylesheet, image or JSON file imported through a project alias
        // (`@/styles/site.css`) resolves the way modules do.
        const bare =
          isAliased(raw) && (/\.(css|scss|sass|less|json)$/i.test(raw) || isAssetPath(raw)) ? resolveAlias(raw) : raw;
        const query = spec.includes('?') ? spec.slice(spec.indexOf('?') + 1) : '';
        const target = isAliased(raw) ? resolveAlias(raw) : raw;
        if (query && (target.startsWith('.') || path.isAbsolute(target))) {
          // `?raw` gives the file's text and `?inline` a stylesheet's text (not
          // added to the page), as Vite does by itself. Any other query loads
          // the file as it loads without one: an image, font or media file as
          // its address (`?url`, `?inline`, `?w=400`), a module as itself.
          const file = path.resolve(dir, target);
          if (query === 'raw' || (query === 'inline' && /\.css$/i.test(target))) {
            if (!fs.existsSync(file)) {
              const err = new Error(`${path.basename(filename)} imports ${spec}, which does not exist.`);
              /** @type {any} */ (err).renderCode = 'ERR_FILE_NOT_FOUND';
              throw err;
            }
            if (!localFiles.includes(file)) localFiles.push(file);
            // The text is the module's default export, as Vite gives it, to
            // every way of importing it.
            const text = t.stringLiteral(fs.readFileSync(file, 'utf8'));
            const declarators = p.node.specifiers.map((/** @type {any} */ s) =>
              t.variableDeclarator(
                t.identifier(s.local.name),
                s.type === 'ImportNamespaceSpecifier'
                  ? t.objectExpression([t.objectProperty(t.identifier('default'), text)])
                  : s.type === 'ImportDefaultSpecifier' || (s.imported.name ?? s.imported.value) === 'default'
                    ? text
                    : t.identifier('undefined'),
              ),
            );
            if (declarators.length > 0) p.replaceWith(t.variableDeclaration('const', declarators));
            else p.remove();
            return;
          }
        }
        if (!bare.startsWith('.') && !path.isAbsolute(bare) && !isAliased(bare)) {
          packages.add(
            bare.startsWith('@')
              ? bare.split('/').slice(0, 2).join('/')
              : bare.split('/')[0],
          );
        }
        if (/\.json$/i.test(bare) && (bare.startsWith('.') || path.isAbsolute(bare))) {
          const file = path.resolve(dir, bare);
          if (fs.existsSync(file) && !localFiles.includes(file)) localFiles.push(file);
        }
        if (/\.(css|scss|sass|less)$/i.test(bare) && (/\.module\.[a-z]+$/i.test(bare) || p.node.specifiers.length > 0)) {
          // CSS Modules (any stylesheet imported as a value) give class names
          // at build time; a render has none.
          const err = new Error(
            `${path.basename(filename)} imports ${bare} as a value (CSS Modules), which a render does not support: use StyleX or a plain stylesheet imported for its side effect.`,
          );
          /** @type {any} */ (err).renderCode = 'ERR_RENDER_FAILED';
          throw err;
        }
        if (/\.(scss|sass|less)$/i.test(bare)) {
          // Sass and Less need their compiler: say so rather than drop them.
          if (!browser) {
            skippedCss.push(bare);
            if (bare.startsWith('.') || path.isAbsolute(bare)) {
              const file = path.resolve(dir, bare);
              if (!outsideFiles.includes(file)) outsideFiles.push(file);
            }
          }
          p.remove();
          return;
        }
        if (/\.css$/i.test(bare) && bare === raw && namesAlias(raw)) {
          // An aliased stylesheet with no target falls back to a package, as in
          // TypeScript; when there is none either, the alias is wrong.
          let found = true;
          try {
            createRequire(filename).resolve(raw);
          } catch {
            found = false;
          }
          if (!found) {
            const err = new Error(
              `${path.basename(filename)} imports ${spec} through a path alias that does not lead to a file.`,
            );
            /** @type {any} */ (err).renderCode = 'ERR_FILE_NOT_FOUND';
            throw err;
          }
        }
        if (/\.css$/i.test(bare)) {
          if (bare.startsWith('.') || path.isAbsolute(bare)) {
            const file = path.resolve(dir, bare);
            // A stylesheet two modules import is inlined once, where it was
            // first imported, as bundlers do.
            if (!fs.existsSync(file)) {
              const err = new Error(`${path.basename(filename)} imports ${spec}, which does not exist.`);
              /** @type {any} */ (err).renderCode = 'ERR_FILE_NOT_FOUND';
              throw err;
            }
            if (/\.css$/i.test(bare) && fs.existsSync(file) && !importedCss.some(c => c.file === file)) {
              importedCss.push({file, css: fs.readFileSync(file, 'utf8')});
              if (!localFiles.includes(file)) localFiles.push(file);
            }
          } else {
            // A package stylesheet (a theme's, say): the caller resolves it
            // from this file and inlines the rules the page uses.
            if (!browser) packageCss.push({spec: bare, from: filename});
          }
          p.remove();
          return;
        }
        if (isAssetPath(bare) && (bare.startsWith('.') || path.isAbsolute(bare))) {
          const file = path.resolve(dir, bare);
          const uri = assetDataUri(file);
          assetsInlined.add(file);
          if (!localFiles.includes(file)) localFiles.push(file);
          const local = p.node.specifiers.find(
            (/** @type {any} */ s) => s.type === 'ImportDefaultSpecifier',
          );
          if (!local) {
            p.remove();
            return;
          }
          // In the browser the image comes from the embedded source, which
          // carries it; the render inlines one the source leaves out.
          const base64 = browser ? /^(data:[^,]*;base64),/.exec(uri) : null;
          p.replaceWith(
            t.variableDeclaration('const', [
              t.variableDeclarator(
                t.identifier(local.local.name),
                base64
                  ? t.callExpression(carriedName(p, t), [
                      t.stringLiteral(sha256(fs.readFileSync(file))),
                      t.stringLiteral(base64[1]),
                    ])
                  : t.stringLiteral(uri),
              ),
            ]),
          );
        }
      },
      'CallExpression|OptionalCallExpression'(/** @type {any} */ p) {
        if (browser) return;
        const call = screenQuery(p);
        if (call) screenQueries.push({call, file: filename, line: p.node.loc?.start.line ?? 0});
      },
      StringLiteral(/** @type {any} */ p) {
        if (browser || p.parentPath.isImportDeclaration() || p.parentPath.isExportDeclaration()) return;
        // The first part of an address built with `+` is not an address: the
        // chain gets its own warning.
        if (p.parentPath.isBinaryExpression({operator: '+'})) return;
        noteRemoteLiteral(p.node.value, imageLiteralKind(p.node.value, p));
      },
      TemplateLiteral(/** @type {any} */ p) {
        if (browser || p.parentPath.isTaggedTemplateExpression()) return;
        if (p.node.expressions.length === 0) {
          if (p.parentPath.isBinaryExpression({operator: '+'})) return;
          const value = p.node.quasis[0]?.value.cooked ?? '';
          noteRemoteLiteral(value, imageLiteralKind(value, p));
          return;
        }
        // A template inside a `+` chain is part of the chain's address.
        if (p.parentPath.isBinaryExpression({operator: '+'})) return;
        builtAddress(p);
      },
      BinaryExpression(/** @type {any} */ p) {
        if (browser || p.node.operator !== '+' || p.parentPath.isBinaryExpression({operator: '+'})) return;
        builtAddress(p);
      },
      JSXOpeningElement(/** @type {any} */ p) {
        if (browser) return;
        const component = coreComponentOf(p.node.name, p.scope);
        if (!component) return;
        const attrs = p.node.attributes;
        // A spread after an attribute can replace its value.
        const lastSpread = attrs.findLastIndex((/** @type {any} */ a) => a.type === 'JSXSpreadAttribute');
        for (const attr of attrs.slice(lastSpread + 1)) {
          if (attr.type !== 'JSXAttribute' || attr.name.type !== 'JSXIdentifier') continue;
          const written = writtenValue(attr, p.scope);
          if (written) propValues.push({component, prop: attr.name.name, ...written, file: filename, line: attr.loc?.start.line ?? 0});
        }
        if (reactJsx) {
          const element = {line: p.node.loc?.start.line ?? 0, column: (p.node.loc?.start.column ?? 0) + 1};
          for (const use of corePropUsesOf(p)) propNames.push({...use, file: filename, element});
        }
      },
      JSXText(/** @type {any} */ p) {
        if (browser) return;
        const v = cleanText(p.node);
        if (v.length >= 2) (fnTexts[fnKey(p)] ??= []).push(v);
      },
      JSXElement(/** @type {any} */ p) {
        if (browser) return;
        const component = jsxName(p.node);
        if (!/^[A-Z]/.test(component)) return;
        // Only children that are all static text: the whole text must show.
        if (p.node.children.some((/** @type {any} */ c) => c.type !== 'JSXText')) return;
        const own = p.node.children.map(cleanText).filter(Boolean).join(' ');
        if (!own) return;
        // Content inside something that shows it only on demand (a closed
        // dialog, an inactive tab) is not expected in a static render.
        let hidden = HIDING.test(component) || hasShowAttr(p.node);
        for (let up = p.parentPath; up && !hidden; up = up.parentPath) {
          if (!up.isJSXElement()) continue;
          hidden = HIDING.test(jsxName(up.node)) || hasShowAttr(up.node);
        }
        // Content shown only under a condition, or passed as a prop.
        let conditional = false;
        for (let up = p.parentPath; up && !up.isFunction() && !up.isProgram(); up = up.parentPath) {
          if (
            up.isConditionalExpression() ||
            up.isLogicalExpression() ||
            up.isIfStatement() ||
            up.isSwitchCase() ||
            up.isJSXAttribute()
          ) {
            conditional = true;
            break;
          }
        }
        // JSX kept in a variable, object or list shows only where it is used.
        if (!conditional) {
          let top = p;
          while (top.parentPath && (top.parentPath.isJSXElement() || top.parentPath.isJSXFragment() || top.parentPath.isJSXExpressionContainer() || top.parentPath.isParenthesizedExpression?.())) {
            top = top.parentPath;
          }
          const holder = top.parentPath;
          conditional = Boolean(
            holder &&
              !holder.isReturnStatement() &&
              !(holder.isArrowFunctionExpression() && holder.node.body === top.node),
          );
        }
        // Content after an early return runs only when that return did not.
        if (!conditional) {
          const fn = p.getFunctionParent();
          const stmt = fn
            ? p.findParent((/** @type {any} */ x) => x.parentPath?.node === fn.node.body)
            : null;
          for (const sib of stmt?.getAllPrevSiblings?.() ?? []) {
            let returns = sib.isReturnStatement();
            if (!returns && (sib.isIfStatement() || sib.isSwitchStatement() || sib.isTryStatement())) {
              sib.traverse({
                ReturnStatement() {
                  returns = true;
                },
                Function(/** @type {any} */ q) {
                  q.skip();
                },
              });
            }
            if (returns) {
              conditional = true;
              break;
            }
          }
        }
        // The element and the components around it in the same JSX tree,
        // innermost first: any of them can be the one that drops the text.
        /** @type {{component: string, line: number, from: string | null, name: string}[]} */
        const chain = [];
        for (let up = p; up && (up.isJSXElement() || up.isJSXFragment()); up = up.parentPath) {
          if (!up.isJSXElement()) continue;
          const name = jsxName(up.node);
          // Host elements are not components; a member name (`ui.Box`) is.
          if (!/^[A-Z]/.test(name) && !name.includes('.')) continue;
          chain.push({component: name, line: up.node.loc?.start.line ?? 0, ...importOf(up, name)});
        }
        texts.push({
          file: filename,
          component,
          text: own,
          hidden: hidden || conditional,
          fn: fnKey(p),
          line: p.node.loc?.start.line ?? 0,
          chain,
        });
      },
    },
  });
}

/**
 * The page's path aliases (`compilerOptions.paths` in the tsconfig.json or
 * jsconfig.json that TypeScript reads for the page), matched by TypeScript's
 * rules (see ts-paths.mjs).
 */
const PATHS = pathsFor(path.resolve(entry));

/** @param {string} spec whether a specifier goes through a project alias */
const isAliased = spec => resolvePath(PATHS, spec) !== null;

/**
 * Whether a specifier that resolves to no file was meant for an alias: it
 * matches a key with a literal prefix. A catch-all key (`"*"`) matches every
 * package name too, so an import it cannot place is a package that is not
 * installed.
 * @param {string} spec
 */
const namesAlias = spec => {
  const match = matchPath(PATHS, spec);
  return match !== null && match.pattern.prefix !== '';
};

/**
 * A specifier through a project alias, as the absolute path of the first
 * target that exists; the specifier itself when none does, so it resolves as
 * a package.
 * @param {string} spec
 */
const resolveAlias = spec => resolvePath(PATHS, spec) ?? spec;

/**
 * The file a relative or aliased import names, found the way the render
 * loads it, or null for a package import or a file that does not exist.
 * @param {string} spec
 * @param {string} from the importing file
 * @returns {string | null}
 */
function importedFile(spec, from) {
  const raw = spec.split('?')[0];
  if (raw.startsWith('.')) return existingFile(path.resolve(path.dirname(from), raw), LOAD_EXTENSIONS);
  // An alias resolves by TypeScript's rules, as the import rewrite loads it.
  return isAliased(raw) ? resolveAlias(raw) : null;
}

/** Packages the page took from the package set, by name: their folders. */
/** @type {Map<string, string>} */
const fromSet = new Map();

/**
 * The folder of the package that holds `file`.
 * @param {string} file
 * @param {string} name
 * @returns {string}
 */
function packageDirOf(file, name) {
  for (let d = path.dirname(file); path.dirname(d) !== d; d = path.dirname(d)) {
    try {
      if (JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')).name === name) return d;
    } catch {
      // No package.json here, or one that does not parse: look further up.
    }
  }
  return path.dirname(file);
}

const moduleApi = /** @type {any} */ (Module);


/**
 * A module in `dir`: what resolves from there.
 * @param {string} dir
 */
function parentAt(dir) {
  const parent = new moduleApi(path.join(dir, 'package.json'));
  parent.filename = parent.id;
  parent.paths = moduleApi._nodeModulePaths(dir);
  return parent;
}

/** A module at the served Core's folder: what resolves as the Core would. */
const servedParent = served ? parentAt(served.dir) : null;
/** A module at the fetched packages' folder, for the packages fetched for the page. */
const fetchedParent = served?.fetched ? parentAt(served.fetched.dir) : null;

/**
 * The module the set resolves `name` from.
 * @param {string} name
 */
function setParentOf(name) {
  return fetchedParent && served && servedDirOf(name, served) !== served.dir ? fetchedParent : servedParent;
}

/**
 * When the page's folder has no copy of a served package, take the one the
 * package set holds. Node's resolver keeps each package's `exports`.
 */
function serveFromSet() {
  if (!served || !servedParent) return;
  const resolveFilename = moduleApi._resolveFilename;
  moduleApi._resolveFilename = function (/** @type {string} */ request, /** @type {any[]} */ ...rest) {
    // React, React DOM and StyleX come from the set for every module, a
    // library in the page's folder included, so the page runs on one copy.
    if (!request.startsWith('.') && !path.isAbsolute(request) && packageOf(request) in SINGLE_COPY_ALIASES) {
      try {
        return resolveFilename.call(this, request, servedParent, false);
      } catch {
        // The set has no such file: the importer's own copy serves.
      }
    }
    try {
      return resolveFilename.call(this, request, ...rest);
    } catch (e) {
      const name = /** @type {any} */ (e)?.code === 'MODULE_NOT_FOUND' && !request.startsWith('.') && !path.isAbsolute(request)
        ? packageOf(request)
        : null;
      if (!name || !servesPackage(name, served)) throw e;
      const file = servedFile(request, () => resolveFilename.call(this, request, setParentOf(name), false));
      if (!fromSet.has(name)) fromSet.set(name, packageDirOf(file, name));
      return file;
    }
  };
}

/**
 * The file the set serves for `request`: what the CommonJS resolve gives,
 * or, when that finds the subpath not exported, the file the package exports
 * to an ES module import (a subpath exported under `import` only).
 * @param {string} request
 * @param {() => string} resolveAsRequire
 * @returns {string}
 */
function servedFile(request, resolveAsRequire) {
  try {
    return resolveAsRequire();
  } catch (e) {
    const file =
      /** @type {any} */ (e)?.code === 'ERR_PACKAGE_PATH_NOT_EXPORTED' && served
        ? servedImportTarget(request, servedDirOf(packageOf(request), served))
        : null;
    if (!file) throw e;
    return file;
  }
}

/**
 * React and StyleX keep state per copy, and the packages from the set load
 * the set's copy. So outside a project the page's own modules load that copy
 * too, even when its folder holds another one.
 * @returns {Record<string, string>}
 */
function singleCopyAliases() {
  /** @type {Record<string, string>} */
  const alias = {};
  if (!servedParent) return alias;
  for (const name of SINGLE_COPY) {
    try {
      alias[name] = path.dirname(moduleApi._resolveFilename(`${name}/package.json`, servedParent, false));
    } catch {
      // The set has no copy: the page's own copy, if any, serves.
    }
  }
  return alias;
}
const SINGLE_COPY_ALIASES = singleCopyAliases();
serveFromSet();
// ES modules follow the same rule through resolve hooks (CommonJS goes
// through serveFromSet).
if (servedParent && Object.keys(SINGLE_COPY_ALIASES).length > 0) {
  register(new URL('./single-copy-hooks.mjs', import.meta.url), {
    data: {parent: pathToFileURL(servedParent.filename).href, names: Object.keys(SINGLE_COPY_ALIASES)},
  });
}
// Imports between the files of an installed or a linked package resolve by
// path (a Node without in-thread hooks resolves them itself). The hook
// answers relative imports inside a package, and a package name only with
// the answer the next resolvers, single-copy-hooks.mjs among them, gave from
// the same folder, so it never changes what single-copy-hooks.mjs resolves.
// The page's own folders, and a folder that holds the page, are never a
// linked package's: the page's modules compile as its own.
const registerHooks = /** @type {any} */ (Module).registerHooks;
if (typeof registerHooks === 'function')
  registerHooks(packageResolveHooks(PACKAGE_LOOKUPS, {skip: pageFolder}));

/** What the StyleX compiler reads as a theme or constants file, by name. */
const STYLEX_THEME_FILE = /\.(?:stylex(?:\.const)?|transformed)(?:\.(?:js|ts|tsx|jsx|mjs|cjs))?$/;

/**
 * Outside a project, the file the page loads for each StyleX theme file a
 * module imports from a package, for the StyleX compiler. The compiler finds
 * a theme import from the folder of the file that imports it, which outside
 * a project holds no copy of the packages the set serves, so it is given the
 * file the page loads. Its own rules still name that file for the variables'
 * names, so they match the package's stylesheet.
 * @param {string} source
 * @param {string} filename
 * @returns {Record<string, string[]> | null}
 */
function servedThemeFiles(source, filename) {
  if (!served) return null;
  /** @type {Record<string, string[]>} */
  const files = {};
  for (const spec of importSpecifiers(source, filename)) {
    if (spec.startsWith('.') || path.isAbsolute(spec) || !STYLEX_THEME_FILE.test(spec)) continue;
    const file = resolveServed(spec, filename, served);
    if (file) files[spec] = [file];
  }
  return Object.keys(files).length > 0 ? files : null;
}

/**
 * The StyleX compiler and its options for one file: the page's class-name
 * prefix, and the theme files a module outside a project imports.
 * @param {string} source
 * @param {string} filename
 * @returns {[unknown, object]}
 */
function stylexPluginFor(source, filename) {
  const themeFiles = servedThemeFiles(source, filename);
  return [
    stylexPlugin,
    {
      dev: false,
      runtimeInjection: false,
      treeshakeCompensation: true,
      classNamePrefix: PAGE_CLASS_PREFIX,
      unstable_moduleResolution: {type: 'commonJS', rootDir: root},
      ...(themeFiles ? {aliases: themeFiles} : {}),
    },
  ];
}

/**
 * A StyleX call that the compiler replaces at build time. Compiled StyleX
 * keeps only runtime calls such as `props`, so a package file without one of
 * these calls ships compiled styles.
 */
const STYLEX_BUILD_CALL = /\b(?:create|keyframes|defineVars|defineConsts|createTheme|firstThatWorks|positionTry|defineMarker|defaultMarker|viewTransitionClass)\s*\(/g;

/** @param {string} code how many StyleX build-time calls the code holds */
const buildCalls = code => code.match(STYLEX_BUILD_CALL)?.length ?? 0;

/** Each package file checked for StyleX source: its compiled code, or null when it stays as it ships. @type {Map<string, string | null>} */
const packageStylex = new Map();
/** Each package file that holds StyleX source, for the page's script. @type {Set<string>} */
const stylexSourceFiles = new Set();

/**
 * A package file (installed, or a workspace package linked in) that ships
 * StyleX source, compiled with StyleX only, as an app's build compiles it:
 * with the page's class-name prefix, its rules joining the page's. Null for
 * every other file, which stays byte for byte as it ships. Each file is
 * compiled once, for the server and the browser both.
 * @param {string} source
 * @param {string} filename
 * @returns {string | null}
 */
function compilePackageStylex(source, filename) {
  const known = packageStylex.get(filename);
  if (known !== undefined) return known;
  /** @type {string | null} */
  let code = null;
  if (source.includes('@stylexjs/stylex') && buildCalls(source) > 0) {
    const ts = /\.(tsx?|mts|cts)$/.test(filename);
    const result = transformSync(source, {
      filename,
      babelrc: false,
      configFile: false,
      sourceType: 'unambiguous',
      parserOpts: {
        plugins: /** @type {import('@babel/core').ParserOptions['plugins']} */ (
          ts ? [...(/\.[cm]?tsx$/.test(filename) ? ['jsx'] : []), 'typescript', 'decorators-legacy'] : ['jsx']
        ),
      },
      generatorOpts: {retainLines: true},
      compact: false,
      plugins: [stylexPluginFor(source, filename)],
    });
    const rules = /** @type {any} */ (result?.metadata)?.stylex;
    // A marker (`defineMarker`, `defaultMarker`) compiles to a class name with
    // no rule, so a file whose compile replaced a build-time call counts too.
    // Compiled StyleX keeps its count: only comments and other names match.
    const hasRules = Array.isArray(rules) && rules.length > 0;
    if (result?.code && (hasRules || buildCalls(result.code) < buildCalls(source))) {
      if (hasRules) stylexRules.push(...rules);
      code = result.code;
      stylexSourceFiles.add(filename);
    }
  }
  packageStylex.set(filename, code);
  return code;
}

/**
 * The package files in a built script that no render checked yet, checked
 * for StyleX source now: files only the browser loads, such as a package a
 * click imports or a module of one that only a lazily loaded module imports.
 * @param {string[]} files
 * @returns {boolean} whether one of them holds StyleX source
 */
function checkScriptFiles(files) {
  let found = false;
  for (const file of files) {
    if (packageStylex.has(file) || isLocal(file) || !/\.(tsx?|jsx?|mjs|cjs|mts|cts)$/.test(file)) continue;
    if (!fs.existsSync(file)) continue;
    if (compilePackageStylex(fs.readFileSync(file, 'utf8'), file) !== null) found = true;
  }
  return found;
}

const plain = createJiti(entry, {fsCache: false, jsx: {runtime: 'automatic'}});

const jiti = createJiti(entry, {
  fsCache: false,
  tryNative: false,
  extensions: [...LOAD_EXTENSIONS],
  moduleCache: true,
  interopDefault: true,
  alias: SINGLE_COPY_ALIASES,
  jsx: {runtime: 'automatic'},
  transform: opts => transformModule(opts),
});

/**
 * One of the page's own files, or a file outside them and outside
 * `node_modules` that a path alias may reach, compiled as the server
 * compiles it: the page's files with its plugins and StyleX, the other with
 * its path aliases. A package file that ships StyleX source compiles with
 * StyleX ({@link compilePackageStylex}). The code stays an ES module with its
 * JSX and types. For the browser (`browser`), the page's files keep their
 * real charts and record nothing. Null for any other file.
 * @param {string} source
 * @param {string} filename
 * @param {boolean} [browser]
 * @returns {string | null}
 */
function compilePageModule(source, filename, browser = false) {
  if (isLocal(filename) && /\.(tsx?|jsx?|mjs|cjs|mts|cts)$/.test(filename)) {
    if (!localFiles.includes(filename)) localFiles.push(filename);
    moduleFiles.add(filename);
    const ts = /\.(tsx?|mts|cts)$/.test(filename);
    const result = transformSync(source, {
      filename,
      babelrc: false,
      configFile: false,
      sourceType: 'module',
      parserOpts: {plugins: ts ? ['jsx', 'typescript'] : ['jsx']},
      generatorOpts: {retainLines: true},
      compact: false,
      plugins: [
        aliasPlugin(),
        pagePlugin(filename, browser, !OTHER_JSX_RUNTIME.test(source)),
        ...(source.includes('stylex') ? [stylexPluginFor(source, filename)] : []),
      ],
    });
    const rules = /** @type {any} */ (result?.metadata)?.stylex;
    if (Array.isArray(rules)) stylexRules.push(...rules);
    return result?.code ?? source;
  }
  if (!/\.(tsx?|jsx?|mjs|cjs|mts|cts)$/.test(filename)) return null;
  const packageCode = compilePackageStylex(source, filename);
  if (packageCode !== null) source = packageCode;
  if (PATHS.length > 0 && !filename.includes(NODE_MODULES)) {
    const ts = /\.(tsx?|mts|cts)$/.test(filename);
    const result = transformSync(source, {
      filename,
      babelrc: false,
      configFile: false,
      sourceType: 'unambiguous',
      // The options jiti compiles these files with: JSX only in .jsx and
      // .tsx files (so `<string>value` stays a type assertion), and legacy
      // decorators.
      parserOpts: {
        plugins: /** @type {import('@babel/core').ParserOptions['plugins']} */ (
          ts ? [...(/\.[cm]?tsx$/.test(filename) ? ['jsx'] : []), 'typescript', 'decorators-legacy'] : ['jsx']
        ),
      },
      generatorOpts: {retainLines: true},
      compact: false,
      plugins: [aliasPlugin()],
    });
    return result?.code ?? source;
  }
  return packageCode;
}

/**
 * One module as CommonJS, for the server render: {@link compilePageModule}
 * for the page's files and the files its aliases reach, then jiti.
 * @param {import('jiti').TransformOptions} opts
 * @returns {{code: string}}
 */
function transformModule(opts) {
  // jiti names the file with forward slashes on Windows (`C:/...`), while
  // `entry`, `root` and the node_modules test use the platform separator.
  // Without this, no file reads as local there and none is transformed.
  const filename = opts.filename ? path.normalize(opts.filename) : '';
  let source = opts.source;
  if (filename && isLocal(filename) && /\.json$/i.test(filename) && !localFiles.includes(filename)) {
    localFiles.push(filename);
  }
  const compiled = filename ? compilePageModule(source, filename) : null;
  if (compiled !== null) source = compiled;
  return {code: plain.transform({...opts, source, babel: {...opts.babel, compact: false}})};
}

/**
 * @param {string} code
 * @param {string} message
 * @param {Record<string, unknown>} [detail]
 */
function fail(code, message, detail) {
  parentPort?.postMessage({ok: false, error: {code, message, detail}, logs});
}

/**
 * A compile error's text without colour codes (Babel colours its code frame
 * where a terminal or CI asks for colour), and the absolute path Babel puts
 * before the message, when it names one.
 * @param {any} err
 * @returns {{text: string, named?: string}}
 */
function compileText(err) {
  const text = stripVTControlCharacters(String(err?.message ?? err));
  const lead = /^(.*?): /.exec(text)?.[1];
  return lead && path.isAbsolute(lead) ? {text: text.slice(lead.length + 2), named: lead} : {text};
}

/**
 * Where a compile error points: the file, as a path from the project, and the
 * line its location or code frame marks (`> 3 |   gap,`), with the token the
 * carets under that line mark.
 * @param {any} err
 * @returns {{file?: string, line?: number, column?: number, token?: string, source?: string}}
 */
function compileSite(err) {
  const {text, named} = compileText(err);
  const file = named ? siteFile(named) : undefined;
  const frame = /^>\s*(\d+)\s*\|(.*)\n\s*\|(\s*)(\^+)/m.exec(text);
  const line = err?.loc?.line ?? (frame ? Number(frame[1]) : undefined);
  const column = err?.loc ? err.loc.column + 1 : frame ? frame[3].length : undefined;
  // An aliased import (`gap as space`) is read by its local name.
  const token = frame
    ? frame[2].slice(frame[3].length, frame[3].length + frame[4].length).split(/\s+as\s+/).pop()
    : undefined;
  return {
    ...(file ? {file} : {}),
    ...(line ? {line} : {}),
    ...(column ? {column} : {}),
    ...(token ? {token} : {}),
    ...(named ? {source: named} : {}),
  };
}

/**
 * A file as a compile error names it: a path from the project, or its name
 * when it lies outside the project.
 * @param {string} named
 */
function siteFile(named) {
  const fromRoot = path.relative(root, named);
  return (fromRoot.startsWith('..') || path.isAbsolute(fromRoot) ? path.basename(named) : fromRoot)
    .split(path.sep)
    .join('/');
}

/**
 * Refuse a page that imports a name its module does not export, as a build
 * refuses it.
 * @param {{source: string, line: number, names: string[], module?: string}} absent
 */
function failMissingExport(absent) {
  const file = siteFile(absent.source);
  const module = absent.module ?? importedFrom(absent.source, absent.line) ?? 'its module';
  fail(
    'ERR_RENDER_COMPILE',
    `The page does not compile (${file}, line ${absent.line}): ${module} has no export ${absent.names.join(', ')}`,
    {file, line: absent.line},
  );
}

/**
 * The module an import declaration names, read from the line of one of its
 * names onward (an import can span lines).
 * @param {string} file
 * @param {number} line
 * @returns {string | undefined}
 */
function importedFrom(file, line) {
  let lines;
  try {
    lines = fs.readFileSync(file, 'utf8').split('\n').slice(line - 1, line + 40);
  } catch {
    return undefined;
  }
  for (const text of lines) {
    const from = /\bfrom\s*(['"])([^'"]+)\1/.exec(text);
    if (from) return from[2];
  }
  return undefined;
}

/**
 * A package subpath that the package's `exports` do not list, as Node names
 * it, with the import in the page's own files that asks for it when one does.
 * @param {string} message
 * @returns {{module: string, subpath: string, source?: string, line?: number} | null}
 */
function unexportedSubpath(message) {
  const named = /Package subpath '([^']+)' is not defined by "exports" in (\S+package\.json)/.exec(message);
  if (!named) return null;
  const [, subpath, manifest] = named;
  /** @type {string} */
  let module;
  try {
    module = String(JSON.parse(fs.readFileSync(manifest, 'utf8')).name);
  } catch {
    module = describeFile(manifest);
  }
  const spec = `${module}${subpath.slice(1)}`;
  for (const file of new Set([entry, ...localFiles])) {
    let records;
    try {
      records = moduleImports(fs.readFileSync(file, 'utf8'), file);
    } catch {
      continue;
    }
    const asked = records?.find(record => record.specifier.split('?')[0] === spec);
    if (asked) return {module, subpath, source: file, line: asked.line ?? 1};
  }
  return {module, subpath};
}

/**
 * The subpath of a package import that the package's `exports` do not list,
 * when Node refuses the import for that reason, as the importing file or the
 * served Core sees it.
 * @param {string} spec
 * @param {string} file the importing file
 * @returns {string | null} the subpath, as `./tokens/spacing.stylex`
 */
function notExportedSubpath(spec, file) {
  if (spec.startsWith('.') || path.isAbsolute(spec)) return null;
  const pkg = packageOf(spec);
  const attempts = [() => createRequire(file).resolve(spec)];
  if (served && servesPackage(pkg, served)) {
    const servedDir = servedDirOf(pkg, served);
    attempts.push(() =>
      servedFile(spec, () => createRequire(path.join(servedDir, 'package.json')).resolve(spec, {paths: [servedDir]})),
    );
  }
  for (const attempt of attempts) {
    try {
      attempt();
      return null;
    } catch (e) {
      if (/** @type {any} */ (e)?.code === 'ERR_PACKAGE_PATH_NOT_EXPORTED') return `.${spec.slice(pkg.length)}`;
    }
  }
  return null;
}

/** @param {unknown} e */
function classify(e) {
  const err = /** @type {any} */ (e);
  if (err?.renderCode) return fail(err.renderCode, compileText(err).text);
  // Babel prefixes errors raised while compiling with the file's path.
  const message = compileText(err).text;
  // A build refuses an import of a subpath the package does not export.
  const unexported = unexportedSubpath(message);
  if (unexported?.source && unexported.line) {
    return failMissingExport({source: unexported.source, line: unexported.line, module: unexported.module, names: [unexported.subpath]});
  }
  if (unexported) {
    return fail('ERR_RENDER_COMPILE', `The page does not compile: ${unexported.module} has no export ${unexported.subpath}`);
  }
  if (/suspended while responding to synchronous input|A component suspended/.test(message)) {
    return fail(
      'ERR_RENDER_FAILED',
      'The page waits for data while rendering (a component suspended), and a static render cannot wait. Load the data first, or render a version of the page that has it.',
    );
  }
  const missing =
    /Cannot find (?:module|package) ['"]([^'"]+)['"]/.exec(message) ??
    /Failed to resolve import ['"]([^'"]+)['"]/.exec(message);
  if (missing && (namesAlias(missing[1]) || /^[@~#]\/|^#/.test(missing[1]))) {
    return fail(
      'ERR_FILE_NOT_FOUND',
      `The page imports ${missing[1]} through a path alias that does not lead to a file. Check \`compilerOptions.paths\` in the project's tsconfig.json, or import it by a relative path.`,
      {module: missing[1]},
    );
  }
  if (missing && !missing[1].startsWith('.') && !path.isAbsolute(missing[1])) {
    const spec = missing[1];
    const pkg = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
    return fail('ERR_RENDER_MISSING_DEPENDENCY', `The page imports ${pkg}, which is not installed`, {package: pkg});
  }
  if (missing) {
    return fail('ERR_FILE_NOT_FOUND', `The page imports ${missing[1]}, which does not exist`, {module: missing[1]});
  }
  if (err?.code === 'BABEL_PARSE_ERROR' || err?.reasonCode || /SyntaxError|Unexpected token/.test(`${err?.name} ${message}`)) {
    const site = compileSite(err);
    const where = [site.file, site.line ? `line ${site.line}` : ''].filter(Boolean).join(', ');
    let reason = message.split('\n')[0];
    // StyleX reads at build time each value a style uses; an imported value
    // only from a file it can read, which it says without naming the import.
    if (reason.startsWith('Could not resolve the path to the imported file')) {
      const spec = site.source && site.line ? importedFrom(site.source, site.line) : undefined;
      const subpath = spec && site.source && site.line ? notExportedSubpath(spec, site.source) : null;
      if (spec && subpath && site.source && site.line) {
        return failMissingExport({source: site.source, line: site.line, module: packageOf(spec), names: [subpath]});
      }
      const value = site.token ? `\`${site.token}\`` : 'an imported value';
      reason =
        spec && /\.stylex(?:\.[cm]?[jt]sx?)?$/.test(spec)
          ? `StyleX could not find ${spec}, which ${value} comes from, at build time. Check that the file exists, or that its package is installed where the page is.`
          : `StyleX could not read ${value}${spec ? ` from ${spec}` : ''} at build time. A value a style uses must be written in the style, or come from a .stylex.ts or .stylex.js file that defines it with stylex.defineVars or stylex.defineConsts.`;
    }
    return fail('ERR_RENDER_COMPILE', `The page does not compile${where ? ` (${where})` : ''}: ${reason}`, {
      ...(site.file ? {file: site.file} : {}),
      ...(site.line ? {line: site.line} : {}),
      ...(site.column ? {column: site.column} : {}),
    });
  }
  const browser = /\b(window|document|localStorage|sessionStorage|navigator|location|matchMedia|requestAnimationFrame|IntersectionObserver|ResizeObserver|HTMLElement|customElements) is not defined/.exec(message);
  if (browser) {
    return fail(
      'ERR_RENDER_BROWSER_API',
      `The page uses \`${browser[1]}\` while rendering, and a rendered page has no browser yet. Read it inside useEffect, or guard it with typeof ${browser[1]} !== 'undefined'.`,
      {api: browser[1]},
    );
  }
  if (err?.code === 'ERR_RENDER_ASSET_TOO_LARGE' || err?.code === 'ERR_FILE_NOT_FOUND') {
    return fail(err.code, message, err.detail);
  }
  return fail('ERR_RENDER_FAILED', `The page threw while rendering: ${message.split('\n')[0]}`);
}

/**
 * One of the page's files for esbuild (client-bundle.mjs), compiled as the
 * server compiled it; null for a file esbuild loads itself.
 * @param {string} file
 * @returns {{contents: string, loader: 'tsx' | 'ts' | 'jsx'} | null}
 */
function browserSource(file) {
  const filename = path.normalize(file);
  const compiled = compilePageModule(fs.readFileSync(filename, 'utf8'), filename, true);
  if (compiled === null) return null;
  const loader = /\.[cm]?tsx$/.test(filename) ? 'tsx' : /\.[cm]?ts$/.test(filename) ? 'ts' : 'jsx';
  return {contents: compiled, loader};
}

/**
 * A package file that holds StyleX source, for esbuild (client-bundle.mjs):
 * compiled with StyleX, else null, and esbuild loads it as it ships.
 * @param {string} file
 * @returns {{contents: string, loader: 'tsx' | 'ts' | 'jsx'} | null}
 */
function browserPackageSource(file) {
  const filename = path.normalize(file);
  if (!/\.(tsx?|jsx?|mjs|cjs|mts|cts)$/.test(filename)) return null;
  const compiled = compilePackageStylex(fs.readFileSync(filename, 'utf8'), filename);
  if (compiled === null) return null;
  const loader = /\.[cm]?tsx$/.test(filename) ? 'tsx' : /\.[cm]?ts$/.test(filename) ? 'ts' : 'jsx';
  return {contents: compiled, loader};
}

/**
 * The folder a package import resolves from in the browser bundle when it
 * must be the copy the server loaded: React, React DOM and StyleX from the
 * package set outside a project (one copy for every module), and a served
 * package the importer has no copy of. Null when the importer's own copy
 * serves.
 * @param {string} name
 * @param {string} importerDir
 * @returns {string | null}
 */
function browserPackageDir(name, importerDir) {
  if (!served) return null;
  const pkg = packageOf(name);
  if (pkg in SINGLE_COPY_ALIASES) return served.dir;
  if (!findNodeModulesPackage(importerDir, pkg) && servesPackage(pkg, served)) return servedDirOf(pkg, served);
  return null;
}

/**
 * Whether a package import resolves for the module that makes it: installed
 * where the module is, served from the package set, or found by Node.
 * @param {string} spec the import as written, without a query
 * @param {string} file the importing module
 */
function packageResolves(spec, file) {
  const pkg = packageOf(spec);
  if (findNodeModulesPackage(path.dirname(file), pkg)) return true;
  // A package the set serves counts only when the set holds it.
  if (served && pkg in SINGLE_COPY_ALIASES) return true;
  if (served && servesPackage(pkg, served) && resolveServed(spec, file, served)) return true;
  const require = createRequire(file);
  for (const request of [spec, `${pkg}/package.json`]) {
    try {
      require.resolve(request);
      return true;
    } catch {
      // Not found by this request: try the next one.
    }
  }
  return false;
}

/**
 * One of the page's modules as Babel parses it: TypeScript in a TypeScript
 * file, JSX in a `.jsx` or `.tsx` file and in JavaScript.
 * @param {string} source
 * @param {string} file
 */
function parseModule(source, file) {
  const typed = /\.[cm]?tsx?$/.test(file);
  return requireFromCli('@babel/parser').parse(source, {
    sourceType: 'module',
    plugins: typed ? (/x$/.test(file) ? ['typescript', 'jsx'] : ['typescript']) : ['jsx'],
  });
}

/**
 * Every package the page's own modules import that does not resolve, found
 * before the page loads, so one refusal names them all.
 * @returns {string[]} package names, sorted
 */
function missingPackages() {
  /** @type {Set<string>} */
  const missing = new Set();
  const seen = new Set([entry]);
  const queue = [entry];
  while (queue.length > 0) {
    const file = /** @type {string} */ (queue.shift());
    if (!/\.[cm]?[jt]sx?$/.test(file)) continue;
    let source;
    try {
      source = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    // TypeScript drops a static import that the module uses only as a type,
    // or not at all; JavaScript loads every import.
    /** @type {Set<string>} */
    let dropped = new Set();
    if (/\.[cm]?tsx?$/.test(file)) {
      try {
        dropped = droppedImports(parseModule(source, file));
      } catch {
        // A module that does not parse is reported where it is compiled.
      }
    }
    for (const {specifier, typeOnly, declaration} of moduleImports(source, file) ?? []) {
      if (typeOnly || (declaration && dropped.has(specifier))) continue;
      const raw = specifier.split('?')[0];
      const target = importedFile(raw, file);
      if (target && path.isAbsolute(target)) {
        if (isLocal(target) && !seen.has(target)) {
          seen.add(target);
          queue.push(target);
        }
        continue;
      }
      if (raw.startsWith('.') || path.isAbsolute(raw) || namesAlias(raw) || /^[@~#]\/|^#/.test(raw)) continue;
      if (raw.startsWith('node:') || builtinModules.includes(raw.split('/')[0])) continue;
      // A package's stylesheet the page imports is a missing-asset warning
      // when absent, as the render reports it today, not a refusal.
      if (/\.(css|scss|sass|less|styl)$/i.test(raw)) continue;
      if (!packageResolves(raw, file)) missing.add(packageOf(raw));
    }
  }
  return [...missing].sort();
}

/**
 * The refusal for packages the page imports that are not installed.
 * @param {string[]} packages sorted, at least one
 */
function failMissing(packages) {
  const names =
    packages.length === 1 ? packages[0] : `${packages.slice(0, -1).join(', ')} and ${packages[packages.length - 1]}`;
  fail(
    'ERR_RENDER_MISSING_DEPENDENCY',
    `The page imports ${names}, which ${packages.length === 1 ? 'is' : 'are'} not installed`,
    {package: packages[0], packages},
  );
}

/**
 * A file named for a message: a path from the page's folder for the page's
 * own files, else the package that holds it.
 * @param {string} file
 */
function describeFile(file) {
  const at = file.lastIndexOf(NODE_MODULES);
  if (at < 0) return path.relative(path.dirname(entry), file).split(path.sep).join('/');
  const parts = file.slice(at + NODE_MODULES.length).split(path.sep);
  return parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
}

/**
 * Keep only the files of a linked package (see linkedPackageRoots) that the
 * page reaches by a path, as --reverse walks it: from the page, through each
 * relative or path-alias import of a carried module. The rest belong to the
 * package, and so do the files that only its modules import: none is
 * carried or named as not carried. A file that no module imports by a path
 * (one Node loaded by itself) and is not a linked package's stays, as do the
 * images, which the page's script reads from the file.
 * @returns {string[]} the modules left out, whose image names the script may still draw
 */
function dropLinkedPackageFiles() {
  /** @type {Map<string, Set<string>>} */
  const importers = new Map();
  for (const file of [...localFiles, ...outsideFiles]) {
    if (!/\.[cm]?[jt]sx?$/.test(file)) continue;
    let source;
    try {
      source = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    for (const spec of importSpecifiers(source, file)) {
      const target = importedFile(spec, file);
      if (!target || !path.isAbsolute(target)) continue;
      const set = importers.get(target) ?? new Set();
      set.add(file);
      importers.set(target, set);
    }
  }
  const reached = new Set([entry]);
  const queue = [entry];
  for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
    for (const [target, from] of importers) {
      if (!reached.has(target) && from.has(file)) {
        reached.add(target);
        queue.push(target);
      }
    }
  }
  /** @param {string} file */
  const kept = file =>
    reached.has(file) || assetsInlined.has(file) || (!importers.has(file) && !inLinkedPackage(file));
  const dropped = localFiles.filter(file => !kept(file) && /\.[cm]?[jt]sx?$/.test(file));
  const keptLocal = localFiles.filter(kept);
  localFiles.splice(0, localFiles.length, ...keptLocal);
  const keptOutside = outsideFiles.filter(kept);
  outsideFiles.splice(0, outsideFiles.length, ...keptOutside);
  return dropped;
}

/**
 * Tell the host what the page is doing, so an end without an answer can say
 * where it ended.
 * @param {string} name
 */
function reach(name) {
  parentPort?.postMessage({stage: name});
}

/** Statements that make a module an ES module. */
const MODULE_STATEMENTS = new Set(['ImportDeclaration', 'ExportNamedDeclaration', 'ExportDefaultDeclaration', 'ExportAllDeclaration']);

/**
 * Whether one of the page's modules is CommonJS: a `.cjs` or `.cts` file, or
 * one with no `import` or `export` statement. A bundler reads a CommonJS
 * module's exports by interop, so it does not refuse a named import from it.
 * @param {string} file
 */
function isCommonJs(file) {
  if (/\.c[jt]s$/.test(file)) return true;
  try {
    return !parseModule(fs.readFileSync(file, 'utf8'), file).program.body.some(
      (/** @type {any} */ statement) => MODULE_STATEMENTS.has(statement.type),
    );
  } catch {
    return false;
  }
}

/**
 * The first import in the page's own files of a name its module does not
 * export (a named import), where the page uses that name as a value: a
 * reference that resolves to the import binding, not to a parameter or a
 * local binding of the same name. The page's own modules, Astryx packages
 * and StyleX variables modules (`.stylex`) are checked. A missing component
 * renders as "Element type is invalid", and StyleX compiles a missing value
 * to a variable that nothing defines; a bundler would refuse the import in
 * both cases.
 * @returns {Promise<{source: string, line: number, module: string, names: string[]} | null>}
 */
async function missingNamedExports() {
  for (const file of localFiles) {
    if (!moduleFiles.has(file)) continue;
    let ast;
    try {
      ast = parseModule(fs.readFileSync(file, 'utf8'), file);
    } catch {
      // A file that does not parse is reported where it is compiled.
      continue;
    }
    for (const [node, bindings] of importUses(ast)) {
      if (node.importKind === 'type') continue;
      const spec = String(node.source.value).split('?')[0];
      const target = importedFile(spec, file);
      const local = Boolean(target && path.isAbsolute(target) && isLocal(target) && /\.[cm]?[jt]sx?$/.test(target));
      if (!local && !spec.startsWith('@astryxdesign/') && !/\.stylex(?:\.[cm]?[jt]sx?)?$/.test(spec)) continue;
      if (local && isCommonJs(/** @type {string} */ (target))) continue;
      // In TypeScript a plain re-export (`export {ButtonProps}`) may name a
      // type, which the module cannot tell from a value's, so it is no use.
      // In JavaScript it names a value, which a build refuses when missing.
      const typed = /\.[cm]?tsx?$/.test(file);
      const needed = bindings
        .map(({specifier, values}) => ({
          specifier,
          values: typed ? values.filter(ref => !ref.parentPath.isExportSpecifier()) : values,
        }))
        .filter(({specifier, values}) => specifier.type === 'ImportSpecifier' && specifier.importKind !== 'type' && values.length > 0);
      if (needed.length === 0) continue;
      /** @type {any} */
      let exports;
      try {
        exports = await jiti.import(local ? /** @type {string} */ (target) : spec);
      } catch {
        // A module that does not load is reported where it is loaded.
        continue;
      }
      /** @param {any} s */
      const nameOf = s => (s.imported.type === 'Identifier' ? s.imported.name : s.imported.value);
      // jiti hands back a module with a default export as that export with the
      // named ones on it (interopDefault), so a name is read, not listed.
      const missing = needed
        .map(({specifier}) => specifier)
        .filter(s => exports == null || (exports[nameOf(s)] === undefined && !Object.hasOwn(exports, nameOf(s))));
      if (missing.length > 0) {
        return {source: file, line: missing[0].loc.start.line, module: spec, names: missing.map(nameOf)};
      }
      // An element drawn as `<Name.Member>` whose export has no such member
      // renders as "Element type is invalid" too.
      for (const {specifier, values} of needed) {
        const value = exports[nameOf(specifier)];
        if (value == null || (typeof value !== 'object' && typeof value !== 'function')) continue;
        const absentMember = values.find(
          ref => ref.parentPath.isJSXMemberExpression() && ref.key === 'object' && value[ref.parent.property.name] === undefined,
        );
        if (absentMember) {
          const line = absentMember.node.loc?.start.line ?? specifier.loc.start.line;
          return {source: file, line, module: spec, names: [`${nameOf(specifier)}.${absentMember.parent.property.name}`]};
        }
      }
    }
  }
  return null;
}

try {
  /** @type {any} */
  let mod;
  // React DOM's client reads what the document supports as it loads (input
  // events among them). A component that loads it with the page (a toast's
  // root) would load it with no document, and the drawing could never type
  // into a field: a typeahead's search would reach no change handler. It is
  // loaded first, with a document that fires input events as a browser's
  // does; the page then renders on the server with no document.
  await withoutRenderTimings(() => withLoadDocument(() => jiti.import('react-dom/client')));
  try {
    reach('importing the page');
    const notInstalled = missingPackages();
    if (notInstalled.length > 0) {
      failMissing(notInstalled);
      throw null;
    }
    mod = await jiti.import(entry);
  } catch (e) {
    if (e === null) throw null;
    // A missing name the page calls as it loads throws here; it is named as
    // a build names it, not by what it broke.
    const absent = await missingNamedExports().catch(() => null);
    if (absent) failMissingExport(absent);
    else classify(e);
    throw null;
  }
  const absent = await missingNamedExports();
  if (absent) {
    failMissingExport(absent);
    throw null;
  }
  const Page = mod?.default ?? (typeof mod === 'function' ? mod : undefined);
  if (typeof Page !== 'function' && typeof Page?.$$typeof !== 'symbol') {
    fail(
      'ERR_RENDER_NO_DEFAULT_EXPORT',
      'The page has no default export to render. Export the page component: export default function Page() { … }',
    );
    throw null;
  }
  /** @type {any} */
  let React;
  /** @type {any} */
  let server;
  try {
    reach('loading React');
    React = await jiti.import('react');
    createElement = React.createElement;
    useContext = React.useContext;
    useRef = React.useRef;
    useLayoutEffect = React.useLayoutEffect;
    InChart = React.createContext(false);
    server = await jiti.import('react-dom/server');
  } catch (e) {
    classify(e);
    throw null;
  }
  /** @type {string} */
  let markup;
  let chartsFailed = 0;
  /** @type {false | 'error' | 'changed' | 'rerendered'} */
  let chartsAlone = false;
  try {
    reach('rendering on the server');
    markup = server.renderToStaticMarkup(React.createElement(Page));
    if (charts.length > 0) {
      // Drawing the page again re-runs its code: what it prints then was
      // already reported by the server render.
      const printed = logs.length;
      reach('drawing charts');
      ({markup, failed: chartsFailed, alone: chartsAlone} = await drawCharts(markup, Page));
      logs.length = printed;
    }
    if (workerData.openLayers) {
      const printed = logs.length;
      reach('drawing open overlays');
      markup += await drawOpenLayers(
        typeof mod.openLayerElements === 'function' ? mod.openLayerElements() : [React.createElement(Page)],
        React,
      );
      logs.length = printed;
    }
    if (layers.length > 0) {
      // What the parts print as they open was printed by the server render
      // of the page, or is about the drawing itself.
      const printed = logs.length;
      reach('drawing open overlays in place');
      markup = await drawLayers(markup, server);
      logs.length = printed;
    }
  } catch (e) {
    classify(e);
    throw null;
  }
  // The render always runs on React; StyleX only when the page uses it.
  for (const [name, dir] of Object.entries(SINGLE_COPY_ALIASES)) {
    if (name !== '@stylexjs/stylex' || packages.has(name)) fromSet.set(name, dir);
  }
  // The page's script is built first: it compiles every module the page
  // can load, a lazily imported one included, and their styles join the
  // stylesheet below.
  /** @type {{code: string, modules: number, astryx: boolean, module: boolean, files: string[]} | null} */
  let script = null;
  if (workerData.buildScript) {
    reach("building the page's script");
    try {
      const loaded = await import(pathToFileURL(workerData.esbuild).href);
      const build = () => bundleForBrowser({
        esbuild: loaded.default ?? loaded,
        entry,
        source: browserSource,
        stylexFiles: [...stylexSourceFiles],
        packageSource: browserPackageSource,
        // The files compilePageModule compiles: the page's own, and, when
        // the project has path aliases, every module outside node_modules.
        isPageFile: file => {
          const filename = path.normalize(file);
          return (
            isLocal(filename) ||
            (PATHS.length > 0 && !filename.includes(NODE_MODULES) && /\.(tsx?|jsx?|mjs|cjs|mts|cts)$/.test(filename))
          );
        },
        resolveFile: (name, dir) => existingFile(path.resolve(dir, name), LOAD_EXTENSIONS),
        packageDir: browserPackageDir,
        builtin: name => name.startsWith('node:') || builtinModules.includes(packageOf(name)),
        describe: describeFile,
        oneCopy: served ? Object.keys(SINGLE_COPY_ALIASES) : [],
      });
      script = await build();
      // A package file only the browser loads can hold StyleX source too: the
      // script is built once more with it compiled. Compiling only removes
      // StyleX calls, so the second build holds no file the first did not.
      if (checkScriptFiles(script.files)) script = await build();
    } catch (e) {
      if (e instanceof BundleError && e.compile !== undefined) {
        classify(e.compile);
      } else if (e instanceof BundleError && e.missingExport) {
        failMissingExport(e.missingExport);
      } else if (e instanceof BundleError) {
        fail('ERR_RENDER_SCRIPT', e.message, e.detail);
      } else {
        const message = e instanceof Error ? e.message : String(e);
        fail('ERR_RENDER_SCRIPT', `The page's script cannot be built for the browser: ${message.split('\n')[0]}`);
      }
      throw null;
    }
  }
  /** @type {string} */
  let css = '';
  if (stylexRules.length > 0) {
    reach('compiling styles');
    // A module compiled for the server and again for the browser gives its
    // rules twice; each rule is written once.
    const seen = new Set();
    const rules = stylexRules.filter(rule => {
      const key = JSON.stringify(rule);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    css = stylexPlugin.processStylexRules(rules, {useLayers: false});
  }
  // Node loads some local modules itself (jiti hands it a plain ES module,
  // such as a built theme), so they never pass the transform that records
  // local files. Follow the imports of every local module instead, so the
  // file carries each module the page reaches, as --reverse expects. The
  // modules outside the folder it carries from are followed too, so each
  // file they import is named.
  /** Every path-alias import a local module makes, with the file it names. @type {{spec: string, file: string}[]} */
  const aliasImports = [];
  /** @type {Set<string>} */
  const followed = new Set();
  const nextToFollow = () =>
    localFiles.find(f => !followed.has(f)) ?? outsideFiles.find(f => !followed.has(f));
  for (let file = nextToFollow(); file !== undefined; file = nextToFollow()) {
    followed.add(file);
    if (!/\.[cm]?[jt]sx?$/.test(file)) continue;
    const carriedModule = localFiles.includes(file);
    let source;
    try {
      source = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    for (const spec of importSpecifiers(source, file)) {
      const target = importedFile(spec, file);
      const raw = spec.split('?')[0];
      if (target && carriedModule && !raw.startsWith('.')) aliasImports.push({spec: raw, file: target});
      // Modules and JSON only: the transform already carries the stylesheets
      // and images a module imports, and a Sass file is never carried.
      if (target && /\.([cm]?[jt]sx?|json)$/i.test(target) && isLocal(target) && !localFiles.includes(target)) {
        localFiles.push(target);
      } else if (
        target &&
        !target.includes(NODE_MODULES) &&
        !isLocal(target) &&
        !outsideFiles.includes(target)
      ) {
        outsideFiles.push(target);
      }
    }
  }
  const linkedModules = LINKED_ROOTS.length > 0 ? dropLinkedPackageFiles() : [];
  parentPort?.postMessage({
    ok: true,
    markup,
    css,
    importedCss,
    packages: [...packages],
    packageCss,
    skippedCss,
    fromSet: [...fromSet].map(([name, dir]) => ({name, dir})),
    chartsFailed,
    chartsAlone,
    assets: [...assetsInlined],
    files: localFiles,
    uncarried: outsideFiles,
    linkedRoots: LINKED_ROOTS,
    linkedModules,
    aliasImports,
    texts,
    fnTexts,
    screenQueries,
    remoteLiterals: [...remoteLiterals],
    remoteNamedOnly: [...namedOnlyLiterals].filter(url => !placedLiterals.has(url)),
    builtRemote,
    propValues: propValues.map(v => ({...v, file: path.relative(path.dirname(entry), v.file).split(path.sep).join('/')})),
    propNames,
    logs,
    script: script?.code ?? null,
    scriptModules: script?.modules ?? 0,
    // Whether the script's module graph holds an Astryx module; null when no
    // script was built. The stylesheets it imports are read by the render.
    astryx: script ? script.astryx : null,
    scriptIsModule: script?.module ?? false,
  });
} catch (e) {
  if (e !== null) classify(e);
}
