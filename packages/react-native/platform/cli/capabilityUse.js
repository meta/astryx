// Copyright (c) Meta Platforms, Inc. and affiliates.

// Which capabilities an app's own source needs linked, from what it imports of this package: the doctor's
// "Capabilities in use" item. The component → capability map is generated from the package's sources and contracts
// (component-capabilities.json, scripts/generate-component-capabilities.mjs); this module reads the app's files and
// matches their imports against it. A component whose native half lives in an unlinked capability does not fail to
// build: it degrades at run time (a sheet rests at its stop and takes no drag, a native control draws the library's
// own, a stack throws at first render), which is why the doctor fails it up front.
'use strict';

const fs = require('fs');
const path = require('path');

/** The package's public name and the name this copy was installed from (a registry flavour may publish it renamed). */
const PACKAGE_NAMES = [...new Set(['@astryxdesign/react-native', require('../../package.json').name])];
const SOURCE_EXTENSIONS = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs']);
/** Folders that never hold app source, at any depth: dependencies and tests. */
const SKIP_DIRS = new Set(['node_modules', '__tests__', '__mocks__']);
/**
 * Folders that hold no app source at the app root only: the native projects, build output, coverage, vendored copies
 * and the generated shell state. Deeper down the same names are ordinary app folders (platform-specific code in
 * `src/components/ios/`, `src/build/`, `src/shell/`) and are read.
 */
const ROOT_SKIP_DIRS = new Set(['ios', 'android', 'Pods', 'build', 'dist', 'coverage', 'vendor', 'shell']);
/** An app config in code: not read (it runs), so its plugin options are unknown here. */
const DYNAMIC_CONFIGS = ['app.config.ts', 'app.config.js', 'app.config.mjs', 'app.config.cjs'];


/** The map, or null when this build of the package ships none. */
function loadMap(file = path.join(__dirname, 'component-capabilities.json')) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/** The names the app imports this package under: the package's names plus any alias key in its dependencies. */
function packageNames(appJson) {
  const names = new Set(PACKAGE_NAMES);
  for (const field of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
    for (const [key, spec] of Object.entries(appJson?.[field] ?? {})) {
      if (typeof spec === 'string' && PACKAGE_NAMES.some(name => spec.startsWith(`npm:${name}@`) || spec === `npm:${name}`)) names.add(key);
    }
  }
  return [...names];
}

/**
 * Where the app lists its capabilities, in this order for every app: package.json's astryx.capabilities (the shell
 * generator's manifest), else the package's config plugin entry in a static app config (app.json / app.config.json:
 * a `plugins` list at its top level or in one of its top-level objects). null when the app lists them nowhere this can read.
 */
function linkedCapabilities(appRoot, appJson, names = packageNames(appJson)) {
  if (Array.isArray(appJson?.astryx?.capabilities)) return {capabilities: appJson.astryx.capabilities, source: 'package.json astryx.capabilities', where: 'package.json'};
  for (const file of ['app.json', 'app.config.json']) {
    let config;
    try {
      config = JSON.parse(fs.readFileSync(path.join(appRoot, file), 'utf8'));
    } catch {
      continue;
    }
    const lists = [config?.plugins, ...Object.values(config && typeof config === 'object' ? config : {}).map(value => value?.plugins)].filter(Array.isArray);
    for (const plugin of lists.flat()) {
      const [name, options] = Array.isArray(plugin) ? plugin : [plugin, undefined];
      // A host adapter package (`<package>-<host>`) carries the same plugin options as the library's own plugin entry.
      if (typeof name !== 'string' || !names.some(pkg => name === pkg || name.startsWith(`${pkg}-`) || name.startsWith(`${pkg}/`))) continue;
      return {capabilities: Array.isArray(options?.capabilities) ? options.capabilities : [], source: `the ${name} plugin's capabilities in ${file}`, where: file};
    }
  }
  return null;
}

/** The app config files in code the app has (app.config.ts and the like), which the doctor does not run. */
function dynamicConfigs(appRoot) {
  return DYNAMIC_CONFIGS.filter(file => fs.existsSync(path.join(appRoot, file)));
}

/**
 * The app's source files: every JS/TS file under the app root outside dependency and test folders (at any depth) and
 * the root's native project, build, coverage, vendor and shell folders.
 */
function sourceFiles(appRoot) {
  const files = [];
  const walk = (dir, atRoot) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, {withFileTypes: true});
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name) && !(atRoot && ROOT_SKIP_DIRS.has(entry.name))) walk(full, false);
      } else if (entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name)) && !/\.(test|spec)\.[cm]?[jt]sx?$/.test(entry.name) && !/\.config\.[cm]?js$/.test(entry.name)) {
        files.push(full);
      }
    }
  };
  walk(appRoot, true);
  return files.sort();
}

/** Comments out (strings kept). */
function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, match => match.replace(/[^\n]/g, ' ')).replace(/(^|[^:\\'"`])\/\/[^\n]*/g, '$1');
}

const escape = text => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/**
 * What one file imports from the package: [{entry, name, line}], `entry` the package entry ('.', './controls', …) and
 * `name` the imported name (null for a namespace, default or side-effect import, which uses the entry as a whole).
 */
function importsOf(source, names) {
  const code = stripComments(source);
  const found = [];
  const lineAt = index => code.slice(0, index).split('\n').length;
  const pkg = names.map(escape).join('|');
  const entryOf = specifier => {
    const name = names.find(candidate => specifier === candidate || specifier.startsWith(`${candidate}/`));
    return name === undefined ? null : specifier === name ? '.' : `.${specifier.slice(name.length)}`;
  };
  const named = clause =>
    (/\{([\s\S]*?)\}/.exec(clause)?.[1] ?? '')
      .split(',')
      .map(part => part.trim())
      .filter(part => part && !part.startsWith('type '))
      .map(part => part.split(/\s+as\s+|\s*:\s*/)[0].trim());
  const statement = new RegExp(`\\b(?:import|export)\\s+(type\\s+)?([\\s\\S]*?)\\s+from\\s+['"]((?:${pkg})(?:/[^'"]*)?)['"]`, 'g');
  for (const match of code.matchAll(statement)) {
    if (match[1]) continue;
    const entry = entryOf(match[3]);
    const line = lineAt(match.index);
    const clause = match[2];
    const names_ = named(clause);
    for (const name of names_) found.push({entry, name, line});
    if (/\*\s+as\s+\w+/.test(clause) || /^\s*[A-Za-z_$][\w$]*\s*(,|$)/.test(clause) || names_.length === 0) found.push({entry, name: null, line});
  }
  const sideEffect = new RegExp(`\\bimport\\s+['"]((?:${pkg})(?:/[^'"]*)?)['"]`, 'g');
  for (const match of code.matchAll(sideEffect)) found.push({entry: entryOf(match[1]), name: null, line: lineAt(match.index)});
  const required = new RegExp(`(?:const|let|var)\\s+(\\{[^}]*\\}|[A-Za-z_$][\\w$]*)\\s*=\\s*require\\(\\s*['"]((?:${pkg})(?:/[^'"]*)?)['"]\\s*\\)`, 'g');
  for (const match of code.matchAll(required)) {
    const entry = entryOf(match[2]);
    const line = lineAt(match.index);
    if (match[1].startsWith('{')) for (const name of named(match[1])) found.push({entry, name, line});
    else found.push({entry, name: null, line});
  }
  return found;
}

/** Whether a file that uses a navigator asks for render="system" (or `render: 'system'`). */
function asksForSystemRender(source) {
  return /\brender\s*=\s*(?:\{\s*)?['"]system['"]|\brender\s*:\s*['"]system['"]/.test(stripComments(source));
}

/**
 * The capabilities the app's source needs: Map capability → [{name, file, line}] (`name` the component or the entry
 * that needs it). A namespace or default import of the root entry is not resolved name by name (it names nothing
 * specific); a capability-named entry needs its capability whatever it imports.
 */
function neededCapabilities(appRoot, map, names, files = sourceFiles(appRoot)) {
  const needed = new Map();
  const add = (capability, use) => {
    if (!needed.has(capability)) needed.set(capability, []);
    needed.get(capability).push(use);
  };
  for (const file of files) {
    let source;
    try {
      source = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    if (!names.some(name => source.includes(name))) continue;
    const relative = path.relative(appRoot, file).split(path.sep).join('/');
    for (const use of importsOf(source, names)) {
      const entryCapability = map.entries?.[use.entry];
      if (entryCapability) {
        add(entryCapability, {name: use.name ?? `@astryxdesign/react-native${use.entry.slice(1)}`, file: relative, line: use.line});
        continue;
      }
      if (use.name === null) continue;
      const record = map.names?.[use.name];
      if (!record || record.entry !== use.entry) continue;
      if (record.renderModes?.includes('system') && !asksForSystemRender(source)) continue;
      for (const capability of record.capabilities) add(capability, {name: use.name, file: relative, line: use.line});
    }
  }
  return needed;
}

/** The fix line: the exact edit that links the missing capabilities. */
function fixLine(missing, linked) {
  const list = missing.map(name => `"${name}"`);
  const words = list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
  return `add ${words} to ${linked.source}, then regenerate the native projects (astryx-react-native shell) and rebuild`;
}

/** Summarises a capability's uses: `BottomSheet (src/App.tsx:3), Toast (…)`, one entry per name. */
function describeUses(uses) {
  const byName = new Map();
  for (const use of uses) if (!byName.has(use.name)) byName.set(use.name, use);
  const shown = [...byName.values()].slice(0, 4).map(use => `${use.name} (${use.file}:${use.line})`);
  return `${shown.join(', ')}${byName.size > 4 ? `, and ${byName.size - 4} more` : ''}`;
}

/**
 * The doctor item. `{status: 'ok'|'warn'|'fail'|'skip', detail, fix?}`; null when the package ships no map. `warn`: the
 * app lists a capability name that is now part of core.
 */
function checkCapabilityUse(appRoot, appJson, {map = loadMap(), files} = {}) {
  if (!map) return null;
  if (!appRoot || !appJson) return {status: 'skip', detail: 'no app to check'};
  const names = packageNames(appJson);
  const linked = linkedCapabilities(appRoot, appJson, names);
  if (!linked) {
    const dynamic = dynamicConfigs(appRoot);
    if (dynamic.length) return {status: 'skip', detail: `the app's capabilities are not known here: no astryx block in package.json, no package plugin in app.json, and ${dynamic.join(' and ')} ${dynamic.length === 1 ? 'is' : 'are'} code, which this check does not run (list the capabilities in package.json's astryx block to check them)`};
    return {status: 'skip', detail: 'the app lists no capabilities (no astryx block in package.json, no package plugin in app.json)'};
  }
  const needed = neededCapabilities(appRoot, map, names, files);
  const known = new Set(map.capabilities ?? []);
  const missing = [...needed.keys()].filter(name => known.has(name) && !linked.capabilities.includes(name)).sort();
  if (missing.length) {
    const detail = missing.map(name => `${describeUses(needed.get(name))} need${new Set(needed.get(name).map(entry => entry.name)).size === 1 ? 's' : ''} the "${name}" capability, which ${linked.source} leaves out: without it ${consequence(name, map)}`).join('; ');
    return {status: 'fail', detail, fix: fixLine(missing, linked)};
  }
  const used = [...needed.keys()].sort();
  return {status: 'ok', detail: used.length ? `the native halves the app's source uses are linked (${used.join(', ')})` : 'the app\'s source uses no capability beyond core'};
}

/** What a missing capability does on a device, by its kind of native code (from the contracts' native names). */
function consequence(capability, map) {
  const native = map.native?.[capability] ?? [];
  if (capability === 'navigation') return 'a stack throws at first render and system tabs cannot draw';
  if (native.some(name => /DragSnap|SwipeRow|ZoomPager|PanZoom/.test(name))) return 'sheets and toasts rest where they are and take no drag, swipe rows and zoom do nothing, and native controls draw the library\'s own';
  return `its native views and modules (${native.join(', ') || 'none'}) are absent from the build`;
}

module.exports = {checkCapabilityUse, neededCapabilities, linkedCapabilities, dynamicConfigs, importsOf, packageNames, sourceFiles, asksForSystemRender, loadMap, fixLine};
