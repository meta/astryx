#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// The showcase templates of `astryx-react-native create --template <name>`: platform/shell/templates/create/<name>/,
// GENERATED from the example app's showcase source (its src/showcase/apps/<app>), never copied by hand.
// `--check` fails when a committed template differs from what this writes (a source change not regenerated, or a hand
// edit), so the templates follow the app. A template folder is written whole: its App.tsx and README.md
// (scripts/create-templates/_showcase/, filled from the spec), the showcase app's files under src/showcase/apps/<app>/,
// the app modules its imports reach (src/nav, shared/*, …; a stand-in module from scripts/create-templates/<name>/
// stand-ins/ where one replaces an app file) and the pieces of shared files it uses (extracted by name). The tree
// keeps the app's layout, so the showcase's relative imports resolve unchanged.
//
// A created app uses this package's PUBLIC API only. Every import is checked as it is written:
// - `@astryxdesign/react-native/<entry>`: only the documented public entries (PUBLIC_ENTRIES); the
//   `./platform`, `./internal` and `./contract` entries (not public) are rewritten to the package root, and every name imported
//   through them must be a root export in public-exports.json — else generation fails, naming the gap (make it public
//   if it belongs in the API, or give the template a stand-in module for that file);
// - a relative import must land on a file the template writes;
// - any other bare import must be react, react-native or the package itself;
// - nothing the library tags `@internal` in its JSDoc (internalApi: this checkout's sources and the version the example
//   app pins) is imported or passed as an option (internalUses). The app's src/nav passes the composed header's
//   @internal options, so every template takes its own nav (SHARED_STAND_INS: scripts/create-templates/_shared/).
// A source comment that names the source tree, its tools or its process is dropped (dropDeniedComments); the output is
// then scanned for such names anywhere (a template ships in the public tarball) and for `{{word}}`, which create would
// read as a placeholder.
//
// Usage: node scripts/generate-create-templates.mjs [--check] [--quiet]
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {createRequire} from 'node:module';

import {INTERNAL_NAMES} from './check-shipped-names.mjs';
import {docAppFolder, docAppPaths} from './docApp.mjs';
import {formatSources} from './prettier.mjs';
import {sameGenerated} from './same-code.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(here, '..');
export const SHOWCASE = path.resolve(PACKAGE_ROOT, '..', '..', docAppPaths('src/showcase')[0] ?? 'showcase');
export const APP_SRC = path.dirname(SHOWCASE);
export const INPUTS = path.join(here, 'create-templates');
export const TEMPLATES_DIR = path.join(PACKAGE_ROOT, 'platform', 'shell', 'templates', 'create');
const PACKAGE = '@astryxdesign/react-native';

/** The package entries a created app may import (README "Entries", minus the ones that are not public). */
export const PUBLIC_ENTRIES = ['', 'navigation', 'storage', 'camera', 'media', 'web', 'microphone', 'pdf', 'photos', 'controls', 'theme', 'styles', 'i18n', 'markdown', 'testing'];
/** Entries rewritten to the root (the entries that are not public): each name must then be a root export. */
export const TO_ROOT = ['platform', 'internal', 'contract'];
/** Bare modules a template may import besides the package. */
const ALLOWED_BARE = ['react', 'react-native'];
/** Source-tree, tool and process names that must not ship in a template (on top of the shipped-names list). */
/**
 * The repository check's rules for shipped package docs, which read every file of a create template: its TRACKER_LABEL
 * (tracker and decision numbers, lane, wave and review labels) and INTERNAL_NAME (internal routes and tools) patterns,
 * read from scripts/check-repository.py so the two never drift (and so this file names none of them).
 */
export function shippedDocRules(file = path.resolve(PACKAGE_ROOT, '..', '..', 'scripts', 'check-repository.py')) {
  // A checkout of the package alone has no repository check to read: its sources carry none of those names (the export
  // scan holds them to that), so there is nothing extra to strip.
  if (!fs.existsSync(file)) return [];
  const python = fs.readFileSync(file, 'utf8');
  return ['TRACKER_LABEL', 'INTERNAL_NAME'].map(name => {
    const start = python.indexOf(`\n${name} = re.compile(`);
    if (start < 0) throw new Error(`scripts/check-repository.py: no ${name} = re.compile(…) to read`);
    // The definition: one line ending in `)`, or the opening line, `r'…'` lines (with comments) and a line of `)`.
    const lines = python.slice(start + 1).split('\n');
    const taken = [lines[0]];
    if (!/\)\s*$/.test(lines[0].replace(/\s+#.*$/, ''))) {
      for (const line of lines.slice(1)) {
        if (line.trim() === ')') break;
        taken.push(line);
      }
    }
    const source = taken.map(line => /^\s*r'((?:[^'\\]|\\.)*)'/.exec(line.replace(/^.*?re\.compile\(/, ''))?.[1] ?? '').join('');
    if (!source) throw new Error(`scripts/check-repository.py: ${name} has no r'…' pattern`);
    return new RegExp(source);
  });
}
const SHIPPED_DOC_DENY = shippedDocRules();
// The example app's folder name never reaches a template.
const DOC_APP_NAME = docAppFolder() && path.basename(docAppFolder());
export const TEMPLATE_DENY = [...(DOC_APP_NAME ? [new RegExp(`\\b${DOC_APP_NAME.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`)] : []), /\bdocs\/showcase\b/, /\bpackages\/react-native\b/, /\bsrc\/internal\b/, /\brn-library\.md\b/, /\bStage\b/, /\bowner \d\d-\d\d\b/, /\bbuild \d{2,}\b/, /\bdoc site\b/i];
const appRequire = createRequire(path.join(PACKAGE_ROOT, 'package.json'));
let typescript;
function ts() {
  if (!typescript) {
    try {
      typescript = appRequire('typescript');
    } catch {
      typescript = createRequire(import.meta.url)('typescript');
    }
  }
  return typescript;
}

/**
 * `text` with every `if`/`else`, loop and `do` body that is a single statement wrapped in braces (ESLint `curly`,
 * option `all`): the example app writes short bodies on one line, and a created app is linted with braces required.
 * Prettier then lays the braces out. An `else if` keeps its form.
 */
export function bracedBodies(text, fileName) {
  const t = ts();
  const source = t.createSourceFile(fileName, text, t.ScriptTarget.Latest, true, fileName.endsWith('.tsx') ? t.ScriptKind.TSX : t.ScriptKind.TS);
  const edits = [];
  const wrap = body => {
    if (body && !t.isBlock(body)) edits.push([body.getStart(source), '{'], [body.getEnd(), '}']);
  };
  const visit = node => {
    if (t.isIfStatement(node)) {
      wrap(node.thenStatement);
      if (node.elseStatement && !t.isIfStatement(node.elseStatement)) wrap(node.elseStatement);
    } else if (t.isForStatement(node) || t.isForInStatement(node) || t.isForOfStatement(node) || t.isWhileStatement(node) || t.isDoStatement(node)) {
      wrap(node.statement);
    }
    t.forEachChild(node, visit);
  };
  visit(source);
  let out = text;
  for (const [at, brace] of edits.sort((a, b) => b[0] - a[0] || (a[1] === '{' ? 1 : -1))) out = `${out.slice(0, at)}${brace}${out.slice(at)}`;
  return out;
}

/** Whether `text` holds a name a template must not ship. */
const denied = text => [...INTERNAL_NAMES, ...TEMPLATE_DENY, ...SHIPPED_DOC_DENY].some(pattern => pattern.test(text));

/**
 * `text` without the comments that name the source tree, its tools or its process (TEMPLATE_DENY, the shipped-names
 * list): the comment goes whole (its lines too, when nothing else is on them); every other comment stays. Comments are
 * found by the TypeScript parser (the leading and trailing comment ranges of every node), so JSX text and strings are
 * never read as comments.
 */
export function dropDeniedComments(text, fileName) {
  const t = ts();
  const source = t.createSourceFile(fileName, text, t.ScriptTarget.Latest, true, fileName.endsWith('.tsx') ? t.ScriptKind.TSX : t.ScriptKind.TS);
  const ranges = new Map();
  const visit = node => {
    for (const range of [...(t.getLeadingCommentRanges(text, node.pos) ?? []), ...(t.getTrailingCommentRanges(text, node.end) ?? [])]) ranges.set(range.pos, range);
    // A JSX comment (`{/* … */}`): an expression container holding only the comment, cut whole.
    if (t.isJsxExpression(node) && !node.expression) ranges.set(node.getStart(source), {pos: node.getStart(source), end: node.end});
    t.forEachChild(node, visit);
  };
  visit(source);
  for (const range of t.getLeadingCommentRanges(text, source.endOfFileToken.pos) ?? []) ranges.set(range.pos, range);
  const cuts = [...ranges.values()].filter(range => denied(text.slice(range.pos, range.end))).sort((a, b) => b.pos - a.pos);
  let out = text;
  for (const {pos, end} of cuts) {
    const lineStart = out.lastIndexOf('\n', pos - 1) + 1;
    const lineEndAt = out.indexOf('\n', end);
    const lineEnd = lineEndAt < 0 ? out.length : lineEndAt;
    const before = out.slice(lineStart, pos);
    const after = out.slice(end, lineEnd);
    if (before.trim() === '' && after.trim() === '') out = out.slice(0, lineStart) + out.slice(lineEndAt < 0 ? lineEnd : lineEnd + 1);
    else out = out.slice(0, pos).replace(/[ \t]+$/, '') + out.slice(end);
  }
  return out;
}

/** Where create reads a placeholder (`{{word}}`; in a script file not after `=`, where it is a JSX object shorthand). */
const {placeholdersIn} = createRequire(import.meta.url)('../platform/cli/verbs/create.js');

/**
 * The templates generated from showcase apps. `app`: the folder under showcase/apps (copied whole, minus its README);
 * `component`: what its index exports and App.tsx renders; `title`, `summary`, `components`: the README's words. The
 * app modules its files import (src/nav, showcase/shared/*, showcase/headers.ts…) follow from the imports and are
 * copied whole; `extract`: generated modules (showcase-relative path) holding named declarations from showcase files
 * whose other contents a template must not take (with the imports they need); `standIns`: app-relative files replaced by
 * the template's authored module of the same path under scripts/create-templates/<name>/stand-ins/; the app's
 * index.tsx drops its showcase registry record (the template's App.tsx renders the app component itself). App.tsx and
 * README.md come from scripts/create-templates/_showcase/ with the spec's words, unless the template has its own.
 */
const TONES = {
  'registry.ts': {imports: [], take: [{file: 'registry.ts', name: 'ShowcaseTone'}]},
  'styles.ts': {
    imports: ["import type {ColorValue} from 'react-native';", "import type {Astryx} from '@astryxdesign/react-native';", "import type {ShowcaseTone} from './registry';"],
    take: [{file: 'styles.ts', name: 'toneColors'}],
  },
};
export const SPECS = {
  chat: {
    app: 'chat',
    component: 'ChatApp',
    title: 'Chat',
    summary: "a conversation list with search and filters, a thread with the library's chat bubbles, reactions in the context menu, timestamps on a leftward drag, swipe a bubble to reply, a keyboard-docked composer, a details page and a New message sheet",
    components: '`ChatLayout`, `ChatMessageList`, `ChatComposer`, `Tokenizer`, `ContextMenu`',
    extract: TONES,
  },
  assistant: {
    app: 'assistant',
    component: 'AssistantApp',
    title: 'AI assistant',
    summary: 'a chat with an AI helper: a model picker in the header, suggestion chips, scripted streaming replies with Markdown and code blocks, message actions, attachments, a mode picker and a history panel with search',
    components: '`ChatMessage`, `ChatMessageBubble`, `ContextMenu`, `Chip`, `BottomSheet`',
    extract: TONES,
  },
  'notes-feed': {
    app: 'notes-feed',
    component: 'NotesFeedApp',
    title: 'Notes feed',
    summary: 'a staggered two-column feed of notes on native tabs (Home and Me), with note pages and profiles pushed over the tabs',
    components: '`TabList`, `Avatar`, `PlaceholderArt`, `Toast`, `Timestamp`',
    extract: TONES,
  },
  video: {
    app: 'video',
    component: 'VideoApp',
    title: 'Video',
    summary: 'a video feed, a watch page with a simulated player, channels, a comments sheet, a full-screen player and a mini player docked over every page',
    components: '`MediaTheme`, `PlaceholderArt`, `ToggleButton`, `Avatar`, `Divider`',
    extract: TONES,
  },
  gallery: {
    app: 'gallery',
    component: 'GalleryApp',
    title: 'Gallery',
    summary: "a photo library grid and a zoomable full-screen pager over it, with a toolbar and photo details; with photo access, the person's own photos page in (the `./photos` entry)",
    components: '`Toolbar`, `BottomSheet`, `MetadataListItem`, `PlaceholderArt`, the `./photos` entry',
    capabilities: ['photos'],
    permissions: {photoLibrary: 'Allow $(PRODUCT_NAME) to show your photos in the gallery when you choose to use them. They stay on this device.'},
    extract: TONES,
  },
  'social-feed': {
    app: 'social-feed',
    component: 'SocialFeedApp',
    title: 'Social feed',
    summary: 'posts, reactions and threaded comments on five native tabs, each a native stack, with stories, a create-post sheet, a share sheet and marketplace and group pages',
    components: '`Avatar`, `Item`, `MoreMenu`, `Timestamp`, `PlaceholderArt`',
    extract: TONES,
  },
  'text-feed': {
    app: 'threads',
    component: 'TextFeedApp',
    title: 'Text feed',
    summary: 'short text posts with replies, quotes and reposts on five native tabs, each a native stack, with a photo viewer and a compose sheet',
    components: '`Avatar`, `Timestamp`, `MoreMenu`, `Item`, `PlaceholderArt`',
    extract: TONES,
  },
  maps: {
    app: 'maps',
    component: 'MapsApp',
    title: 'Maps',
    summary: 'a stylised full-bleed map (no map service) with one sheet over it for search, results, a place card and directions, floating map controls, pins that follow the sheet, a route preview and a navigating view',
    components: '`RadioList`, `Popover`, `MaterialBackdrop`, `PlaceholderArt`',
    // Maps reads only where the host's floating control rests (useHostControl), none of the scroll-room helpers.
    extract: {
      ...TONES,
      'hostControl.ts': {
        imports: ["import React from 'react';"],
        take: [
          {file: 'hostControl.ts', name: 'HostControlFrame'},
          {file: 'hostControl.ts', name: 'HostControl'},
          {file: 'hostControl.ts', name: 'HostControlContext'},
          {file: 'hostControl.ts', name: 'useHostControl'},
        ],
      },
    },
  },
  music: {
    app: 'music',
    component: 'MusicApp',
    title: 'Music',
    summary: 'a music player on native tabs (Listen Now, Browse, Library, Search) with album and playlist pages, a mini player docked above the tab bar, a full-screen Now Playing panel and a queue sheet',
    components: '`List`, `ListItem`, `EmptyState`, `PlaceholderArt`',
    extract: TONES,
  },
  'photo-feed': {
    app: 'photo-feed',
    component: 'PhotoFeedApp',
    title: 'Photo feed',
    summary: "photo posts, stories and a profile grid on five native tabs, with a story viewer and comment and create sheets; the create sheet picks several of the person's photos with photo access (the `./photos` entry)",
    components: '`Avatar`, `Timestamp`, `PlaceholderArt`, `IconButton`, the `./photos` entry',
    capabilities: ['photos'],
    permissions: {photoLibrary: 'Allow $(PRODUCT_NAME) to show your photos when you choose ones to post. They stay on this device.'},
    extract: TONES,
  },
  calendar: {
    app: 'calendar',
    component: 'CalendarApp',
    title: 'Calendar',
    summary: 'month, week, day and list views with search, an event page and an event editor in a full-height sheet, with events kept in memory',
    components: '`Calendar`, `SegmentedControl`, `DateInput`, `TimeInput`, `ActionSheet`',
    extract: TONES,
  },
  camera: {
    app: 'camera',
    component: 'CameraApp',
    title: 'Camera',
    summary: "a phone camera: the platform's camera viewfinder (simulated where there is no camera), modes, pinch zoom and tap to focus, a timer, video with sound and review",
    components: '`MediaTheme`, `Toolbar`, `Timer`, `Badge`, the `./camera` entry',
    capabilities: ['camera'],
    // Video records sound: the camera option writes the microphone's declarations (the screen asks at the first take).
    options: {camera: {videoAudio: true}},
    extract: TONES,
  },
};

/**
 * App files every template replaces with its own module (src-relative; the module is scripts/create-templates/_shared/<path>):
 * the app's navigation surface (src/nav) passes the composed header's options the router keeps @internal (its large
 * title by default, a title menu, bar items), which a created app must not rely on; the template's nav exports the same
 * names (generate-create-templates.test.mjs compares them) with the router's public options only. Its stack options give
 * a stack's first screen (a tab's root page) a large title and a pushed screen an inline title through the composed
 * header's public options (scripts/create-templates-titles.test.tsx).
 */
export const SHARED_STAND_INS = ['nav/index.ts'];

/** The root names public-exports.json records (the committed snapshot `npm run generate` keeps current), minus the ones it records as leaving in a coming minor. */
function rootExports() {
  const snapshot = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'public-exports.json'), 'utf8'));
  return new Set(Object.entries(snapshot.entries['.'] ?? {}).filter(([, record]) => !record?.deprecated).map(([name]) => name));
}

/** Every file under `dir` (posix relative paths), sorted. */
function walk(dir, prefix = '') {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (entry.name === '.DS_Store') continue;
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...walk(path.join(dir, entry.name), relative));
    else out.push(relative);
  }
  return out;
}

/** A declaration named `name` in `text` (with the doc comment right above it): `export type X = …;` or `export function X(…) {…}`. */
export function extractDeclaration(text, name, where) {
  const lines = text.split('\n');
  const start = lines.findIndex(line => new RegExp(`^export (?:type|interface|function|const) ${name}\\b`).test(line));
  if (start < 0) throw new Error(`${where}: no top-level \`export … ${name}\` to extract`);
  let end = start;
  // A one-line type or const (`export const Context = React.createContext<T | null>(null);`) is that line.
  if (/^export (?:type|const) /.test(lines[start]) && lines[start].trimEnd().endsWith(';')) end = start;
  else {
    end = lines.findIndex((line, index) => index > start && /^}/.test(line));
    if (end < 0) throw new Error(`${where}: \`${name}\` has no closing brace at column 0`);
  }
  let first = start;
  if (first > 0 && /\*\/\s*$/.test(lines[first - 1])) {
    while (first > 0 && !/^\s*\/\*\*/.test(lines[first])) first -= 1;
  }
  return lines.slice(first, end + 1).join('\n');
}

/** `text` without the showcase registry record: the `ShowcaseApp` type import and the `export const entry: ShowcaseApp = {…};` block. */
export function dropRegistryEntry(text, where) {
  const importLine = /^import type \{ShowcaseApp\} from '[./]+registry';\n/m;
  if (!importLine.test(text)) throw new Error(`${where}: no \`import type {ShowcaseApp} from '…/registry'\` to drop`);
  const lines = text.replace(importLine, '').split('\n');
  const start = lines.findIndex(line => /^export const entry: ShowcaseApp = \{/.test(line));
  if (start < 0) throw new Error(`${where}: no \`export const entry: ShowcaseApp = {\` to drop`);
  const end = lines.findIndex((line, index) => index > start && /^};\s*$/.test(line));
  if (end < 0) throw new Error(`${where}: the registry entry has no closing \`};\``);
  // The record's `Component` is what the template's App.tsx renders: exported, if the app kept it module-local.
  const component = /^\s*Component:\s*([A-Za-z_$][\w$]*)\s*,?\s*$/m.exec(lines.slice(start, end + 1).join('\n'))?.[1];
  let from = start;
  while (from > 0 && lines[from - 1].trim() === '') from -= 1;
  let out = [...lines.slice(0, from), ...lines.slice(end + 1)].join('\n').replace(/\n*$/, '\n');
  if (component && !new RegExp(`^export (?:function|const) ${component}\\b`, 'm').test(out)) {
    const local = new RegExp(`^(function|const) ${component}\\b`, 'm');
    if (!local.test(out)) throw new Error(`${where}: the registry record's Component ${component} is not a top-level function or const here`);
    out = out.replace(local, `export $1 ${component}`);
  }
  return out;
}

/** The import specifiers of a module (static imports and re-exports), with the named bindings of each. */
export function importsOf(text) {
  const out = [];
  const re = /(?:^|\n)\s*(?:import|export)\s+(type\s+)?([^'";]*?)\s*from\s+'([^']+)'|(?:^|\n)\s*import\s+'([^']+)'/g;
  for (const match of text.matchAll(re)) {
    const spec = match[3] ?? match[4];
    const clause = match[2] ?? '';
    const braces = /\{([^}]*)\}/.exec(clause);
    const names = braces ? braces[1].split(',').map(part => part.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim()).filter(Boolean) : [];
    out.push({spec, names, clause});
  }
  return out;
}

/** `text` with `@astryxdesign/react-native/<platform|internal>` imports pointed at the root, each name checked against the root's exports. */
export function rewriteEntries(text, where, root) {
  for (const {spec, names} of importsOf(text)) {
    if (spec === PACKAGE) {
      const stale = names.filter(name => !root.has(name));
      if (stale.length) throw new Error(`${where}: ${stale.join(', ')} from the root of ${PACKAGE} ${stale.length > 1 ? 'are' : 'is'} deprecated or not exported (a template must outlive the deprecation)`);
      continue;
    }
    if (!spec.startsWith(`${PACKAGE}/`)) continue;
    const entry = spec.slice(PACKAGE.length + 1);
    if (TO_ROOT.includes(entry)) {
      const missing = names.filter(name => !root.has(name));
      if (missing.length) throw new Error(`${where}: ${missing.join(', ')} from '${spec}' ${missing.length > 1 ? 'are not root exports' : 'is not a root export'} of ${PACKAGE}: make ${missing.length > 1 ? 'them' : 'it'} public if it belongs in the API, or give the template a stand-in module for this file`);
    } else if (!PUBLIC_ENTRIES.includes(entry)) {
      throw new Error(`${where}: '${spec}' is not a public entry of ${PACKAGE} (${PUBLIC_ENTRIES.filter(Boolean).map(name => `./${name}`).join(', ')})`);
    }
  }
  return text.replace(new RegExp(`'${PACKAGE.replace('/', '\\/')}\\/(?:${TO_ROOT.join('|')})'`, 'g'), `'${PACKAGE}'`);
}

/** Problems in one written file: bare imports outside the allowed set, relative imports that leave the template, denied names, placeholders. */
export function scanFile(relative, text, written) {
  const problems = [];
  for (const {spec} of importsOf(text)) {
    if (spec.startsWith('.')) {
      const base = path.posix.normalize(path.posix.join(path.posix.dirname(relative), spec));
      const candidates = ['', '.ts', '.tsx', '.js', '/index.ts', '/index.tsx', '/index.js'].map(ext => `${base}${ext}`);
      if (!candidates.some(candidate => written.has(candidate))) problems.push(`${relative}: import '${spec}' resolves to no file the template writes`);
    } else if (!ALLOWED_BARE.includes(spec) && spec !== PACKAGE && !spec.startsWith(`${PACKAGE}/`)) {
      problems.push(`${relative}: imports '${spec}', which a created app does not depend on`);
    } else if (spec.startsWith(`${PACKAGE}/`) && !PUBLIC_ENTRIES.includes(spec.slice(PACKAGE.length + 1))) {
      problems.push(`${relative}: imports '${spec}', not a public entry`);
    }
  }
  text.split('\n').forEach((line, index) => {
    for (const pattern of [...INTERNAL_NAMES, ...TEMPLATE_DENY, ...SHIPPED_DOC_DENY]) {
      const match = pattern.exec(line);
      if (match) problems.push(`${relative}:${index + 1}: "${match[0]}" (a source-tree or internal name; the template ships in the public package)`);
    }
  });
  if (!['README.md', 'App.tsx', '_package.json'].includes(relative)) {
    for (const {key, index} of placeholdersIn(text, relative)) problems.push(`${relative}:${text.slice(0, index).split('\n').length}: "{{${key}}}" would be read as a create placeholder`);
  }
  return problems;
}

/**
 * Where the library's @internal API is read: this checkout's package sources (`src/`, `platform/src/`) and, when the
 * example app has it installed, the package version the app pins (its `node_modules`: the published canary a created
 * app installs). Each is `{label, dir}`.
 */
export function internalApiRoots() {
  const roots = [{label: `${PACKAGE} (this checkout)`, dir: PACKAGE_ROOT}];
  const pinned = path.join(APP_SRC, '..', 'node_modules', ...PACKAGE.split('/'));
  if (fs.existsSync(path.join(pinned, 'package.json')) && fs.realpathSync(pinned) !== fs.realpathSync(PACKAGE_ROOT)) {
    const {version} = JSON.parse(fs.readFileSync(path.join(pinned, 'package.json'), 'utf8'));
    roots.push({label: `${PACKAGE}@${version}`, dir: pinned});
  }
  return roots;
}

/** Whether the JSDoc right above `node` (its last leading `/** … *\/` comment) carries an `@internal` tag. */
function taggedInternal(node, text) {
  const ranges = (ts().getLeadingCommentRanges(text, node.getFullStart()) ?? []).filter(range => text.startsWith('/**', range.pos));
  const doc = ranges.at(-1);
  return doc !== undefined && /(?:^|[\s*])@internal\b/.test(text.slice(doc.pos, doc.end));
}

/**
 * The library's @internal API, read from its own JSDoc `@internal` tags (never a hand-kept list): `names`, the exported
 * declarations tagged @internal (a template may not import them), and `members`, the members of an @internal type or
 * interface and the members tagged @internal in any exported type (a template may not set or read them, e.g. a router
 * option the package keeps off its public options). Each maps the name to where it is declared. Test files are skipped.
 */
export function internalApi(roots = internalApiRoots()) {
  const t = ts();
  const names = new Map();
  const members = new Map();
  const typeMembers = type => {
    if (t.isTypeLiteralNode(type)) return [...type.members];
    if (t.isIntersectionTypeNode(type) || t.isUnionTypeNode(type)) return type.types.flatMap(typeMembers);
    if (t.isParenthesizedTypeNode(type)) return typeMembers(type.type);
    return [];
  };
  const memberName = member => (member.name && (t.isIdentifier(member.name) || t.isStringLiteral(member.name)) ? member.name.text : undefined);
  for (const {label, dir} of roots) {
    for (const sub of ['src', path.join('platform', 'src')]) {
      for (const relative of walk(path.join(dir, sub))) {
        if (!/\.tsx?$/.test(relative) || /(?:^|\/)(?:__tests__|__mocks__)\//.test(relative) || /\.test\.tsx?$/.test(relative)) continue;
        const file = path.join(dir, sub, relative);
        const text = fs.readFileSync(file, 'utf8');
        if (!text.includes('@internal')) continue;
        const where = `${label} ${path.posix.join(sub.split(path.sep).join('/'), relative)}`;
        const source = t.createSourceFile(file, text, t.ScriptTarget.Latest, true, file.endsWith('.tsx') ? t.ScriptKind.TSX : t.ScriptKind.TS);
        for (const statement of source.statements) {
          if (!statement.modifiers?.some(modifier => modifier.kind === t.SyntaxKind.ExportKeyword)) continue;
          const internal = taggedInternal(statement, text);
          const declared = t.isVariableStatement(statement) ? statement.declarationList.declarations.map(declaration => (t.isIdentifier(declaration.name) ? declaration.name.text : undefined)) : [statement.name?.text];
          if (internal) for (const name of declared.filter(Boolean)) if (!names.has(name)) names.set(name, where);
          const own = t.isInterfaceDeclaration(statement) ? [...statement.members] : t.isTypeAliasDeclaration(statement) ? typeMembers(statement.type) : [];
          for (const member of own) {
            const name = memberName(member);
            if (name && (internal || taggedInternal(member, text)) && !members.has(name)) members.set(name, `${where} (${declared[0]})`);
          }
        }
      }
    }
  }
  return {names, members};
}

/**
 * Where a template file uses the library's @internal API (`api`: internalApi()). The scan is syntactic. It reads these
 * forms, and no others:
 * - an @internal export named in an import or an export from the package (any entry);
 * - an @internal export read through a namespace import of the package: a property read (`entry.name`), an element
 *   access (`entry['name']`), a key destructured in a declaration, a parameter default or an assignment
 *   (`{name} = entry`), a qualified type name (`entry.Name`, `typeof entry.name`) or an indexed access type
 *   (`(typeof entry)['name']`). The namespace may sit in parentheses or behind `as`, `satisfies` or `!`;
 * - an @internal member named as a key: an object literal's property, shorthand, method or accessor, a class
 *   property, method or accessor, a constructor parameter property, a type member, a JSX prop, a property read, an
 *   element access, a destructured key or an indexed access type.
 * A name is an identifier, a string literal, or a computed key or index that is a string literal. A name built at
 * run time is not read.
 */
export function internalUses(relative, text, api) {
  if (!/\.tsx?$/.test(relative)) return [];
  const t = ts();
  const source = t.createSourceFile(relative, text, t.ScriptTarget.Latest, true, relative.endsWith('.tsx') ? t.ScriptKind.TSX : t.ScriptKind.TS);
  const problems = [];
  const report = (node, what, name, where) => problems.push(`${relative}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}: ${what} ${name} is @internal (${where}); a created app uses the public API only`);
  // The literal name a key, an index or a literal type spells, or undefined when the name is built at run time.
  const nameOf = node => {
    if (!node) return undefined;
    if (t.isComputedPropertyName(node)) return nameOf(node.expression);
    if (t.isLiteralTypeNode(node)) return nameOf(node.literal);
    if (t.isParenthesizedExpression(node)) return nameOf(node.expression);
    return t.isIdentifier(node) || t.isStringLiteral(node) || t.isNoSubstitutionTemplateLiteral(node) ? node.text : undefined;
  };
  const member = node => {
    const name = nameOf(node);
    if (name !== undefined && api.members.has(name)) report(node, 'option', name, api.members.get(name));
  };
  // The package's entries imported as a namespace (`import * as entry from '@astryxdesign/react-native'`): a name read
  // on one names an export, so it is checked against the @internal exports as a named import is.
  const namespaces = new Map();
  const isPackage = spec => spec === PACKAGE || spec.startsWith(`${PACKAGE}/`);
  for (const statement of source.statements) {
    const bindings = t.isImportDeclaration(statement) && t.isStringLiteral(statement.moduleSpecifier) && isPackage(statement.moduleSpecifier.text) ? statement.importClause?.namedBindings : undefined;
    if (bindings && t.isNamespaceImport(bindings)) namespaces.set(bindings.name.text, statement.moduleSpecifier.text);
  }
  // The entry a value expression or a type names when it is a namespace import, seen through parentheses, casts and `!`.
  const namespaceOf = node => {
    while (node && (t.isParenthesizedExpression(node) || t.isAsExpression(node) || t.isSatisfiesExpression(node) || t.isNonNullExpression(node) || t.isTypeAssertionExpression(node))) node = node.expression;
    return node && t.isIdentifier(node) ? namespaces.get(node.text) : undefined;
  };
  const typeNamespaceOf = node => {
    while (node && t.isParenthesizedTypeNode(node)) node = node.type;
    return node && t.isTypeQueryNode(node) && t.isIdentifier(node.exprName) ? namespaces.get(node.exprName.text) : undefined;
  };
  // A name read on `entry` (a namespace import) is an export; on anything else it is a member.
  const read = (entry, nameNode) => {
    if (entry === undefined) return member(nameNode);
    const name = nameOf(nameNode);
    if (name !== undefined && api.names.has(name)) report(nameNode, `'${entry}' export`, name, api.names.get(name));
  };
  // The namespace an object literal destructures from, when it is the target of `({name} = entry)`.
  const assignedFrom = literal => {
    const parent = literal?.parent;
    return parent && t.isBinaryExpression(parent) && parent.left === literal && parent.operatorToken.kind === t.SyntaxKind.EqualsToken ? namespaceOf(parent.right) : undefined;
  };
  const visit = node => {
    if ((t.isImportDeclaration(node) || t.isExportDeclaration(node)) && node.moduleSpecifier && t.isStringLiteral(node.moduleSpecifier)) {
      const spec = node.moduleSpecifier.text;
      if (isPackage(spec)) {
        const bindings = t.isImportDeclaration(node) ? node.importClause?.namedBindings : node.exportClause;
        for (const element of bindings && 'elements' in bindings ? bindings.elements : []) {
          const name = (element.propertyName ?? element.name).text;
          if (api.names.has(name)) report(element, `'${spec}' export`, name, api.names.get(name));
        }
      }
    } else if (t.isPropertyAssignment(node) || t.isShorthandPropertyAssignment(node) || t.isMethodDeclaration(node) || t.isGetAccessorDeclaration(node) || t.isSetAccessorDeclaration(node)) {
      read(t.isObjectLiteralExpression(node.parent) ? assignedFrom(node.parent) : undefined, node.name);
    } else if (t.isPropertySignature(node) || t.isMethodSignature(node) || t.isPropertyDeclaration(node)) {
      member(node.name);
    } else if (t.isParameter(node) && t.isConstructorDeclaration(node.parent) && t.isIdentifier(node.name) && node.modifiers?.some(modifier => t.isParameterPropertyModifier(modifier.kind))) {
      // A constructor parameter with `public`, `private`, `protected` or `readonly` declares a class member.
      member(node.name);
    } else if (t.isJsxAttribute(node)) {
      // A JSX prop is an option the element's props type declares, as an object literal's key is.
      if (t.isIdentifier(node.name)) member(node.name);
    } else if (t.isPropertyAccessExpression(node)) {
      read(namespaceOf(node.expression), node.name);
    } else if (t.isElementAccessExpression(node)) {
      read(namespaceOf(node.expression), node.argumentExpression);
    } else if (t.isBindingElement(node) && t.isObjectBindingPattern(node.parent)) {
      // The pattern's owner: a variable, a parameter or an outer binding element, destructuring its initializer.
      const owner = node.parent.parent;
      const entry = (t.isVariableDeclaration(owner) || t.isParameter(owner) || t.isBindingElement(owner)) && owner.initializer ? namespaceOf(owner.initializer) : undefined;
      read(entry, node.propertyName ?? node.name);
    } else if (t.isQualifiedName(node)) {
      // A type read through a namespace import (`entry.Name`, `typeof entry.name`).
      if (t.isIdentifier(node.left) && namespaces.has(node.left.text)) read(namespaces.get(node.left.text), node.right);
    } else if (t.isIndexedAccessTypeNode(node)) {
      read(typeNamespaceOf(node.objectType), node.indexType);
    }
    t.forEachChild(node, visit);
  };
  visit(source);
  return problems;
}

/** Files that are bytes, copied as they are (never scanned or rewritten). */
const BINARY_FILE = /\.(?:png|jpe?g|gif|webp|ttf|otf)$/i;
/** App-folder files a template does not take: the app's own notes and its maintenance scripts (Node, not the app). */
const skipAppFile = relative => path.posix.basename(relative) === 'README.md' || relative.endsWith('.mjs');
const SOURCE_EXTENSIONS = ['.ts', '.tsx', '.js'];

/** The files a relative import from `from` names (absolute paths): the module, plus its `.ios`/`.android` twins. */
export function resolveImport(from, spec) {
  const base = path.resolve(path.dirname(from), spec);
  const found = [];
  for (const stem of [base, path.join(base, 'index')]) {
    for (const ext of SOURCE_EXTENSIONS) {
      for (const variant of ['', '.ios', '.android']) {
        const file = `${stem}${variant}${ext}`;
        if (fs.existsSync(file) && fs.statSync(file).isFile()) found.push(file);
      }
    }
    if (found.length) return found;
  }
  if (fs.existsSync(base) && fs.statSync(base).isFile()) return [base];
  return found;
}

/**
 * `{{name}}`-free words for App.tsx and README.md from scripts/create-templates/_showcase/ (or the template's own file):
 * each `$KEY$` is the spec's value. The token reads the same through Prettier in both files (an identifier in
 * TypeScript, inline math in Markdown, where `__KEY__` would become `**KEY**`).
 */
function frameFiles(name, spec) {
  const out = new Map();
  for (const file of ['App.tsx', 'README.md']) {
    const own = path.join(INPUTS, name, file);
    const text = fs.readFileSync(fs.existsSync(own) ? own : path.join(INPUTS, '_showcase', file), 'utf8');
    out.set(file, text.replace(/\$([A-Z]+)\$/g, (match, key) => {
      const value = {TEMPLATE: name, APP: spec.app, COMPONENT: spec.component, TITLE: spec.title, SUMMARY: spec.summary, COMPONENTS: spec.components}[key];
      if (value === undefined) throw new Error(`scripts/create-templates: ${file} asks for ${match}, which the spec of ${name} does not give`);
      return value;
    }));
  }
  return out;
}

/** The files of one template as cut from the showcase, before formatting and the scan. */
function cutTemplate(name, spec, root) {
  const out = new Map(frameFiles(name, spec));
  const standInsDir = path.join(INPUTS, name, 'stand-ins');
  const appDir = path.join(SHOWCASE, 'apps', spec.app);
  // An extracted module stands in for its source file: an import of it may name only what was extracted.
  const extracted = new Map(Object.entries(spec.extract ?? {}).map(([relative, {take}]) => [path.join(SHOWCASE, relative), new Set(take.map(entry => entry.name))]));
  const registry = path.join(SHOWCASE, 'registry.ts');
  const standIns = new Set(spec.standIns ?? []);
  const queue = walk(appDir).filter(relative => !skipAppFile(relative)).map(relative => path.join(appDir, relative));
  const seen = new Set(queue);
  while (queue.length) {
    const file = queue.shift();
    const relative = path.relative(APP_SRC, file).split(path.sep).join('/');
    if (relative.startsWith('..')) throw new Error(`${name}: ${file} is outside the app's src/`);
    const target = `src/${relative}`;
    if (BINARY_FILE.test(file)) {
      out.set(target, fs.readFileSync(file));
      continue;
    }
    const appRelative = path.relative(appDir, file).split(path.sep).join('/');
    let text;
    if (SHARED_STAND_INS.includes(relative)) {
      const own = path.join(INPUTS, '_shared', relative);
      if (!fs.existsSync(own)) throw new Error(`${relative}: a shared stand-in, but scripts/create-templates/_shared/${relative} is missing`);
      text = fs.readFileSync(own, 'utf8');
    } else if (standIns.has(appRelative)) {
      const own = path.join(standInsDir, appRelative);
      if (!fs.existsSync(own)) throw new Error(`${relative}: listed as a stand-in, but scripts/create-templates/${name}/stand-ins/${appRelative} is missing`);
      text = fs.readFileSync(own, 'utf8');
      standIns.delete(appRelative);
    } else {
      text = fs.readFileSync(file, 'utf8');
      if (file === path.join(appDir, 'index.tsx')) {
        text = dropRegistryEntry(text, relative);
        if (!new RegExp(`^export (?:function|const) ${spec.component}\\b`, 'm').test(text)) throw new Error(`${relative}: exports no ${spec.component}, which the template's App.tsx renders`);
      }
    }
    text = rewriteEntries(dropDeniedComments(text, file), relative, root);
    out.set(target, text);
    for (const {spec: specifier, names} of importsOf(text)) {
      if (!specifier.startsWith('.')) continue;
      const targets = resolveImport(file, specifier);
      if (!targets.length) throw new Error(`${relative}: import '${specifier}' resolves to no file`);
      for (const next of targets) {
        if (extracted.has(next)) {
          const missing = names.filter(imported => !extracted.get(next).has(imported));
          if (missing.length) throw new Error(`${relative}: imports ${missing.join(', ')} from '${specifier}', which the template's extract of that file does not take`);
          continue;
        }
        if (next === registry) throw new Error(`${relative}: imports the showcase registry ('${specifier}'); extract the names it needs (spec.extract) instead`);
        if (seen.has(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    }
  }
  if (standIns.size) throw new Error(`${name}: stand-ins for files the app does not have: ${[...standIns].join(', ')}`);
  if (spec.capabilities?.length) {
    // The template's package.json: common's, with the capabilities the app uses (create layers it over common's).
    const pkg = JSON.parse(fs.readFileSync(path.join(TEMPLATES_DIR, 'common', '_package.json'), 'utf8'));
    pkg.astryx.capabilities = [...new Set([...pkg.astryx.capabilities, ...spec.capabilities])];
    // The purpose strings the app's capabilities ask with (the config plugin's `permissions.<option>`), in the app's words.
    if (spec.permissions) pkg.astryx = {capabilities: pkg.astryx.capabilities, permissions: {...pkg.astryx.permissions, ...spec.permissions}, ...Object.fromEntries(Object.entries(pkg.astryx).filter(([key]) => key !== 'capabilities' && key !== 'permissions'))};
    // The capabilities' own options (`camera: {videoAudio: true}`), after the capability list and the purpose strings.
    if (spec.options) {
      const {capabilities, permissions, ...rest} = pkg.astryx;
      pkg.astryx = {capabilities, ...(permissions ? {permissions} : {}), ...spec.options, ...Object.fromEntries(Object.entries(rest).filter(([key]) => !(key in spec.options)))};
    }
    out.set('_package.json', `${JSON.stringify(pkg, null, 2)}\n`);
  }
  for (const [relative, {imports, take}] of Object.entries(spec.extract ?? {})) {
    const parts = take.map(({file, name: declaration}) => dropDeniedComments(extractDeclaration(fs.readFileSync(path.join(SHOWCASE, file), 'utf8'), declaration, `showcase/${file}`), file));
    out.set(`src/showcase/${relative}`, `// Copyright (c) Meta Platforms, Inc. and affiliates.\n\n${imports.length ? `${imports.join('\n')}\n\n` : ''}${parts.join('\n\n')}\n`);
  }
  return out;
}

/**
 * The files of each named template: `Map<name, Map<relative path, string | Buffer>>`. The copies are written as the
 * repository's Prettier formats them at their place under templates/create (the showcase sources keep the example app's own
 * style), all in one batch, and the scan reads the text that ships.
 */
export function generateTemplates(names = Object.keys(SPECS), {root = rootExports(), specs = SPECS, internal = internalApi()} = {}) {
  const cut = names.map(name => [name, cutTemplate(name, specs[name], root)]);
  const texts = cut.flatMap(([name, out]) => [...out].filter(([, text]) => typeof text === 'string').map(([relative, text]) => ({name, relative, file: path.join(TEMPLATES_DIR, name, relative), text})));
  for (const entry of texts) if (/\.tsx?$/.test(entry.relative)) entry.text = bracedBodies(entry.text, entry.relative);
  formatSources(texts).forEach((text, index) => cut.find(([name]) => name === texts[index].name)[1].set(texts[index].relative, text));
  return new Map(cut.map(([name, out]) => {
    const written = new Set(out.keys());
    const problems = [...out].filter(([, text]) => typeof text === 'string').flatMap(([relative, text]) => [...scanFile(relative, text, written), ...internalUses(relative, text, internal)]);
    if (problems.length) throw new Error(`template ${name}:\n  ${problems.join('\n  ')}`);
    return [name, new Map([...out].sort(([a], [b]) => (a < b ? -1 : 1)))];
  }));
}

/** The files of one template: `Map<relative path, string | Buffer>`. */
export function generateTemplate(name, spec = SPECS[name], {root = rootExports(), internal = internalApi()} = {}) {
  return generateTemplates([name], {root, specs: {[name]: spec}, internal}).get(name);
}

/**
 * The showcase templates' index (platform/shell/templates/create-showcase.json), GENERATED with the templates: the names
 * `create` lists as the showcase apps. They ship in this package beside the core templates (common/, versions.json,
 * starter, tabs, artifacts-lite), so `create --template <name>` needs no other package and no network.
 */
export const SHOWCASE_INDEX = path.join(PACKAGE_ROOT, 'platform', 'shell', 'templates', 'create-showcase.json');
export function showcaseIndex(names = Object.keys(SPECS)) {
  const index = {
    note: 'Generated by scripts/generate-create-templates.mjs (do not edit): the showcase templates of `create --template <name>`, which ship in this package beside the core templates.',
    templates: [...names].sort(),
  };
  return `${JSON.stringify(index, null, 2)}\n`;
}

function main(argv) {
  const check = argv.includes('--check');
  const quiet = argv.includes('--quiet');
  // The templates are cut from the example app's showcase: a checkout without the example app keeps them as shipped.
  if (check && !fs.existsSync(SHOWCASE)) {
    if (!quiet) console.log('create-templates: skipped (no example app showcase in this checkout; the templates are kept as shipped)');
    return 0;
  }
  const stale = [];
  const index = showcaseIndex();
  if (!fs.existsSync(SHOWCASE_INDEX) || fs.readFileSync(SHOWCASE_INDEX, 'utf8') !== index) {
    if (check) stale.push(path.relative(path.dirname(TEMPLATES_DIR), SHOWCASE_INDEX).split(path.sep).join('/'));
    else fs.writeFileSync(SHOWCASE_INDEX, index);
  }
  const generated = generateTemplates();
  for (const [name, files] of generated) {
    const dir = path.join(TEMPLATES_DIR, name);
    const existing = walk(dir);
    const extra = existing.filter(relative => !files.has(relative));
    // A committed TypeScript file is current when it is the same code (tokens and comments) as the generated one: a
    // formatter may lay the same code out differently (scripts/same-code.mjs); other files compare as bytes.
    const changed = [...files].filter(([relative, content]) => !sameGenerated(relative, fs.existsSync(path.join(dir, relative)) ? fs.readFileSync(path.join(dir, relative)) : null, content)).map(([relative]) => relative);
    if (check) {
      for (const relative of [...changed, ...extra]) stale.push(`templates/create/${name}/${relative}`);
      continue;
    }
    for (const relative of extra) fs.rmSync(path.join(dir, relative));
    for (const relative of changed) {
      fs.mkdirSync(path.dirname(path.join(dir, relative)), {recursive: true});
      fs.writeFileSync(path.join(dir, relative), files.get(relative));
    }
    if (!quiet) console.log(`create-templates: ${name}: ${files.size} files (${changed.length} written, ${extra.length} removed)`);
  }
  if (check && stale.length) {
    console.error(`create-templates: out of date (run \`node scripts/generate-create-templates.mjs\` in packages/react-native):\n  ${stale.join('\n  ')}`);
    return 1;
  }
  if (check && !quiet) console.log(`create-templates: ${Object.keys(SPECS).join(', ')} current`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(`create-templates: ${error.message}`);
    process.exitCode = 1;
  }
}
