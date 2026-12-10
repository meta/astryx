#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-checks the platform package's public entries — core's and each capability's subpath — the way an app resolves them:
// installed under node_modules, through each package's `exports` map, with `moduleResolution: bundler` and the
// `react-native` condition Metro uses. No `paths`, so the in-repository mapping the package's own typecheck uses cannot
// hide an entry that is missing, misnamed or not exported. A deep import past the `exports` map must fail. The
// host-adapter seam (`./internal/config-plugin`) and the declarations JSON
// (`./declarations`, `./declarations/<name>`) are checked the same way.
//
// The check builds a throwaway consumer in the system temp folder, as an app created from React Native 0.88's template
// would be: the package's published files (`npm pack --dry-run`'s list, copied, so a file the package does not ship is
// missing here too) under node_modules, React, React Native, `@react-native/*` and the template's type packages linked
// from the package's development dependencies (no Node types: the template has none), one file importing every entry, and the
// template's `tsconfig.json` VERBATIM (TEMPLATE_TSCONFIG: extends `@react-native/typescript-config`; no options of
// ours), then runs that install's `tsc`. So a library source that needs more than an app's TypeScript gives it (a Node
// global such as `process`, a DOM type, a `paths` mapping) fails here as it would in the app.
//
// The `create` verb's templates (App.tsx and src/ of platform/shell/templates/create/<template>) are type-checked
// against the same installed package, rendered as `create` writes them and under the tsconfig.json `create` writes: a
// new app's TypeScript compiles against the package it installs.
//
// Usage (from packages/react-native/platform): `node scripts/check-consumer-types.mjs [--keep]`. `npm run verify` runs it.
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
// One package: the library package (the platform is its ./platform folder).
const platformDir = path.resolve(here, '../..');
const repo = path.resolve(platformDir, '../..');
const installed = path.join(repo, 'packages/react-native/node_modules');
const keep = process.argv.includes('--keep');

/** The public entries a consumer may import (package.json `exports`): these must exist, and every capability subpath. */
const PLATFORM = '@astryxdesign/react-native';
// `./contract-runner`: the contract suites and device runner without the mocks (a removed entry fails here, not only in tsc).
const CORE_ENTRIES = ['./storage', './network', './updates', './testing', './testing/jest-setup', './contract-runner', './simulation'];

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function fail(message) {
  console.error(`check-consumer-types: ${message}`);
  process.exit(1);
}

if (!fs.existsSync(path.join(installed, 'typescript/package.json'))) {
  fail(`no TypeScript in ${path.relative(repo, installed)} (install the package's development dependencies first)`);
}

const platformManifest = readJson(path.join(platformDir, 'package.json'));
if (platformManifest.name !== PLATFORM) fail(`unexpected package name ${platformManifest.name}`);
const exported = Object.keys(platformManifest.exports ?? {});
// Every TypeScript entry: core's and the capability subpaths (not package.json, the plugin or the declarations).
// The native platform's entries (one package: the library's own `.`, `./examples` and `./*` are checked by its typecheck).
// The root (components plus the platform core) and the native platform's entries; the library's internal and
// legacy entries (./host, ./internal, ./navigation-legacy: optional peers an app may not install) are checked by its
// own typecheck.
const PLATFORM_ENTRIES = exported.filter(entry => entry === '.' || (!entry.includes('*') && !/\.(js|json)$/.test(entry) && typeof platformManifest.exports[entry] !== 'string' && JSON.stringify(platformManifest.exports[entry]).includes('./platform/')));
const capabilityEntries = PLATFORM_ENTRIES.filter(entry => entry !== '.' && !CORE_ENTRIES.includes(entry));
// The library's public entries an app reaches without optional peers, beyond the root: the Markdown parser and a Preview
// project's runtime (`./preview`; the host app's project host, `./preview/host`, is a platform entry above).
// A tree without the Preview code (the open package's export: scripts/preview-paths.json) has no `./preview`.
const HAS_PREVIEW = exported.includes('./preview');
const LIBRARY_ENTRIES = ['./markdown', ...(HAS_PREVIEW ? ['./preview'] : []), './shell'];
// The `./preview` entry's lines of the consumer probe live beside the generator of its host table (scripts/preview-host),
// which a tree without the Preview code leaves out with the entry.
const previewConsumerLines = HAS_PREVIEW
  ? (await import(new URL('../../scripts/preview-host/consumer-types.mjs', import.meta.url).href)).previewConsumerLines(PLATFORM)
  : [];
const missing = [...CORE_ENTRIES, ...LIBRARY_ENTRIES].filter(entry => !exported.includes(entry));
if (missing.length) fail(`package.json exports lacks ${missing.join(', ')}`);

/**
 * React Native 0.88's app template `tsconfig.json`, byte for byte (`@react-native-community/template` 0.88.1,
 * `template/tsconfig.json`). Never add an option here: the point is an app's TypeScript as the template gives it.
 */
const TEMPLATE_TSCONFIG = `{
  "extends": "@react-native/typescript-config",
  "include": ["**/*.ts", "**/*.tsx"],
  "exclude": ["**/node_modules", "**/Pods"]
}
`;

/** The package's published files (what `npm pack` would put in the tarball), relative to the package folder. */
function publishedFiles() {
  const run = spawnSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {cwd: platformDir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
  if (run.status !== 0) fail(`npm pack --dry-run failed: ${run.stderr}`);
  const files = JSON.parse(run.stdout)[0]?.files?.map(file => file.path) ?? [];
  if (!files.includes('package.json') || !files.includes('src/index.ts')) fail('npm pack --dry-run listed no package.json or src/index.ts');
  return files;
}

const consumer = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-platform-consumer-'));
const modules = path.join(consumer, 'node_modules');
const link = (target, name) => {
  const at = path.join(modules, name);
  fs.mkdirSync(path.dirname(at), {recursive: true});
  fs.symlinkSync(target, at, 'dir');
};

// The package as installed: its published files, copied (not linked, so its own imports resolve from the consumer's
// node_modules as in an app, without `preserveSymlinks`).
const installedPackage = path.join(modules, PLATFORM);
for (const file of publishedFiles()) {
  fs.mkdirSync(path.dirname(path.join(installedPackage, file)), {recursive: true});
  fs.copyFileSync(path.join(platformDir, file), path.join(installedPackage, file));
}
// What a template app installs beside it: React, React Native and React Native's own scoped packages (FlatList's props
// come from @react-native/virtualized-lists; the tsconfig extends @react-native/typescript-config), and the template's
// type packages. No @types/node: the template has none.
const reactNativeScoped = fs.existsSync(path.join(installed, '@react-native')) ? fs.readdirSync(path.join(installed, '@react-native')).map(name => `@react-native/${name}`) : [];
for (const name of ['react', 'react-native', '@types/react', '@types/jest', ...reactNativeScoped]) {
  if (!fs.existsSync(path.join(installed, name))) fail(`${name} is not installed in ${path.relative(repo, installed)}`);
  link(path.join(installed, name), name);
}
if (!reactNativeScoped.includes('@react-native/typescript-config')) fail('@react-native/typescript-config is not installed (the template tsconfig extends it)');
// The package's own dependencies, as npm installs them beside it (the Intl.PluralRules polyfill and its locale data).
const packageDependencies = Object.keys(JSON.parse(fs.readFileSync(path.join(platformDir, 'package.json'), 'utf8')).dependencies ?? {});
for (const name of packageDependencies) {
  if (!fs.existsSync(path.join(installed, name))) fail(`${name} (a dependency of the package) is not installed in ${path.relative(repo, installed)}`);
  link(path.join(installed, name), name);
}

const specifier = entry => (entry === '.' ? PLATFORM : `${PLATFORM}/${entry.slice(2)}`);
const lines = [
  '// Generated by packages/react-native/platform/scripts/check-consumer-types.mjs: every public entry, as an app imports it.',
  ...PLATFORM_ENTRIES.map((entry, i) =>
    entry === './testing/jest-setup' ? `import '${specifier(entry)}';` : `import * as platform${i} from '${specifier(entry)}';`,
  ),
  '// The Markdown parser entry (`./markdown`): the component\'s own parser, its tree types and link policy (names unlike core\'s parser).',
  `import {parseMarkdownDocument, parseMarkdownInline, markdownInlineText, isAcceptedHref, isAcceptedImageSource, type MarkdownBlock, type MarkdownInline, type MarkdownListItem, type MarkdownParseOptions, type MarkdownTableAlign} from '${PLATFORM}/markdown';`,
  "const markdownOptions: MarkdownParseOptions = {autolink: 'gfm'};",
  "export const blocks: MarkdownBlock[] = parseMarkdownDocument('# Title', markdownOptions);",
  "export const inline: MarkdownInline[] = parseMarkdownInline('**bold**');",
  'export const words: string = markdownInlineText(inline);',
  "export const allowed: boolean = isAcceptedHref('https://example.com') && isAcceptedImageSource('https://example.com/a.png');",
  "export const firstItem = (block: MarkdownBlock): MarkdownListItem | undefined => (block.type === 'list' ? block.items[0] : undefined);",
  "export const firstAlign = (block: MarkdownBlock): MarkdownTableAlign | undefined => (block.type === 'table' ? block.align[0] : undefined);",
  "export const headingDepth = (block: MarkdownBlock): number | undefined => (block.type === 'heading' ? block.depth : undefined);",
  '// @ts-expect-error core\'s parser name is not this entry\'s',
  `import {parseMarkdown as coreName} from '${PLATFORM}/markdown';`,
  '// @ts-expect-error the parser\'s implementation file is not an entry',
  `import * as markdownInternal from '${PLATFORM}/src/Markdown/internal/parse';`,
  ...previewConsumerLines,
  '// The generated shell\'s pre-entry (`./shell`): the font registry derived from the app\'s font files.',
  `import {registerShellFonts, shellFontRegistry, fontRegistryFromShell, type ShellFontManifest, type ShellFontFace} from '${PLATFORM}/shell';`,
  "const shellFace: ShellFontFace = {file: 'Figtree-Regular', family: 'Figtree', style: 'normal', weight: 400, postScriptName: 'Figtree-Regular', variable: false};",
  'const shellManifest: ShellFontManifest = {version: 1, faces: [shellFace]};',
  'registerShellFonts(shellManifest);',
  "export const shellFigtree: string | undefined = (shellFontRegistry() ?? fontRegistryFromShell(shellManifest, 'ios')).Figtree?.[400];",
  '// @ts-expect-error the host table\'s generator is not shipped',
  `import * as previewGenerator from '${PLATFORM}/scripts/preview-host/generate.mjs';`,
  '// The names promoted to the root from the deprecated `./platform` entry (0.1.x), as an app uses them; its internal names are not at the root.',
  `import {AnimatedPressable, Pressable, textPressProps, usePressControl, LONG_PRESS_MS, usePressFeedback, useRowPressFeedback, useMotion, STACK_AT_TEXT_SCALE, useAccessibilityServiceEnabled, useAssistiveTechnologyEnabled, useScreenReaderEnabled, useStackAtLargeText, useHitSlopLayout, shadowStyle, BottomAccessoryProvider, useBottomAccessoryTop, useDragOwner, ownsFrom, useOwnerFrameComponent, DRAG_SNAP_FREE, dragSnapBand, dragSnapRelease, useDragSnapAccessibility, useNativeDragSnap, dismissDragY, doubleTapZoom, pagerDrag, pagerRelease, pagerStripAt, panPageTurn, pinchAnchor, pinchZoom, useNativeZoomPager, verticalRelease, ZOOM_DECELERATION_RATES, zoomBounds, zoomGlideStart, zoomGlideStep, zoomPagerMode, zoomPan, zoomSettle, type PressableProps, type ControlledPressProps, type PressCancelReason, type PressControl, type PressHandlers, type PressRect, type PressFeedback, type PressFeedbackShape, type CornerRadii, type RowPressableProps, type RowPressFeedback, type Motion, type DragOwner, type DragOwnerFrameProps, type DragOwnerOptions, type OwnerViewComponent, type GestureDirection, type DragSnapAccessibilityOptions, type DragSnapAccessibilityProps, type DragSnapRelease, type DragSnapThresholdEvent, type ZoomDismissAxis, type ZoomGlideAxis} from '${PLATFORM}';`,
  "export const pressableProps: PressableProps = {onPressCancel: (reason: PressCancelReason) => void reason, accessibilityRole: 'button'};",
  'export const pressHandlers: PressHandlers = {onPress: () => undefined};',
  'export const pressRect = (control: PressControl): PressRect => (control.props satisfies ControlledPressProps).pressRetentionOffset;',
  'export const feedbackShape: PressFeedbackShape = {inset: {horizontal: 4}, dims: true};',
  "export const corners: CornerRadii = {borderRadius: 12};",
  'export const rowFill = (row: RowPressFeedback): RowPressableProps => row.pressableProps;',
  'export const fill = (feedback: PressFeedback): unknown => feedback.clip;',
  'export const reduced = (motion: Motion): boolean => motion.reduced;',
  "export const horizontal: GestureDirection[] = ['left', 'right'];",
  "export const ownerOptions: DragOwnerOptions = {owns: ownsFrom(direction => horizontal.includes(direction)), ownsEdge: true, backGesture: 'never'};",
  'export const frameOf = (owner: DragOwner): [OwnerViewComponent, DragOwnerFrameProps] => [owner.Frame, owner.frameProps];',
  'export const snapRelease = (release: DragSnapRelease, event: DragSnapThresholdEvent): unknown => [release, event];',
  'export const snapA11y = (options: DragSnapAccessibilityOptions, props: DragSnapAccessibilityProps): unknown => [options, props];',
  'export const zoomAxes = (dismiss: ZoomDismissAxis, glide: ZoomGlideAxis): unknown => [dismiss, glide];',
  'export const largeText: boolean = STACK_AT_TEXT_SCALE > 1 && LONG_PRESS_MS > 0;',
  'export const promoted = [AnimatedPressable, Pressable, textPressProps, usePressControl, usePressFeedback, useRowPressFeedback, useMotion, useAccessibilityServiceEnabled, useAssistiveTechnologyEnabled, useScreenReaderEnabled, useStackAtLargeText, useHitSlopLayout, shadowStyle, BottomAccessoryProvider, useBottomAccessoryTop, useDragOwner, useOwnerFrameComponent, DRAG_SNAP_FREE, dragSnapBand, dragSnapRelease, useDragSnapAccessibility, useNativeDragSnap, dismissDragY, doubleTapZoom, pagerDrag, pagerRelease, pagerStripAt, panPageTurn, pinchAnchor, pinchZoom, useNativeZoomPager, verticalRelease, ZOOM_DECELERATION_RATES, zoomBounds, zoomGlideStart, zoomGlideStep, zoomPagerMode, zoomPan, zoomSettle];',
  "// @ts-expect-error an internal name of the deprecated ./platform entry is not at the root",
  `import {useSystemSettings as notPromoted} from '${PLATFORM}';`,
  '// An app\'s own controls: the iOS Large Content Viewer (title + glyph), a two-state press control\'s toggle semantics and the app root\'s system menu component, at the root (0.1.x).',
  `import {LargeContentGlyph, LargeContentIcon, largeContentProps, toggleButtonAccessibility, useSystemMenuHost, type LargeContentProps, type ToggleButtonAccessibility, type ToggleStrings, type SystemMenuProps} from '${PLATFORM}';`,
  'export const menuHost: () => import(\'react\').ComponentType<SystemMenuProps> | null = useSystemMenuHost;',
  "export const viewerProps: LargeContentProps = largeContentProps('Play');",
  "const toggleWords: ToggleStrings = {notSelected: 'not selected'};",
  'export const toggleA11y: ToggleButtonAccessibility = toggleButtonAccessibility({strings: toggleWords, isPressed: true});',
  'export const largeContent = [LargeContentGlyph, LargeContentIcon];',
  "// @ts-expect-error an owner's icon frame stays internal (the library's own tab bars set it)",
  `import {useIconFrame as iconFrameInternal} from '${PLATFORM}';`,
  '// Past the exports map: an app cannot reach the sources directly.',
  '// @ts-expect-error not exported',
  `import * as deep from '${PLATFORM}/platform/src/index';`,
  `import declarations from '${PLATFORM}/declarations';`,
  `import camera from '${PLATFORM}/declarations/camera';`,
  '// The host-adapter seam is not for apps, but it resolves through the exports map like any entry.',
  `import {SURFACE} from '${PLATFORM}/internal/config-plugin';`,
  'export const seam: number = SURFACE;',
  'export const declared: string[] = [declarations.core, ...declarations.capabilities, ...declarations.reserved];',
  'export const cameraFrameworks: string[] = camera.ios.frameworks;',
  `export const entries = [${[
    ...PLATFORM_ENTRIES.flatMap((entry, i) => (entry === './testing/jest-setup' ? [] : [`platform${i}`])),
    'deep',
    'previewGenerator',
    'markdownInternal',
    'coreName',
    'notPromoted',
    'iconFrameInternal',
  ].join(', ')}];`,
  '',
];
fs.writeFileSync(path.join(consumer, 'index.ts'), lines.join('\n'));
// Each `create` template as `create` writes it, beside the consumer (its own folder, so the entry probe keeps React
// Native's template tsconfig): App.tsx and the TypeScript under src/ (a showcase template's screens) of every template,
// checked in one run under the tsconfig `create` writes (its `paths` and `types`: what `npm run check` in a new app runs).
const createCommand = createRequire(import.meta.url)(path.join(platformDir, 'platform/cli/verbs/create.js'));
const apps = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-platform-created-'));
fs.symlinkSync(modules, path.join(apps, 'node_modules'), 'dir');
let createdTsconfig = null;
for (const template of createCommand.TEMPLATES) {
  const files = createCommand.generateApp(template, createCommand.values({name: 'consumer-check', packageSpec: '0.0.0', parent: consumer}));
  if (!files.get('App.tsx')) fail(`template ${template} has no App.tsx`);
  createdTsconfig ??= JSON.parse(files.get('tsconfig.json'));
  for (const [relative, text] of files) {
    if (relative !== 'App.tsx' && !(relative.startsWith('src/') && /\.tsx?$/.test(relative))) continue;
    fs.mkdirSync(path.dirname(path.join(apps, template, relative)), {recursive: true});
    fs.writeFileSync(path.join(apps, template, relative), text);
  }
}
const {include: _include, ...createdOptions} = createdTsconfig;
void _include;
fs.writeFileSync(path.join(apps, 'tsconfig.json'), `${JSON.stringify({...createdOptions, include: createCommand.TEMPLATES.flatMap(template => [`${template}/App.tsx`, `${template}/src/**/*.ts`, `${template}/src/**/*.tsx`])}, null, 2)}\n`);
fs.writeFileSync(path.join(consumer, 'tsconfig.json'), TEMPLATE_TSCONFIG);

const tsc = path.join(installed, 'typescript/bin/tsc');
const run = spawnSync(process.execPath, [tsc, '-p', 'tsconfig.json'], {cwd: consumer, encoding: 'utf8'});
const output = `${run.stdout ?? ''}${run.stderr ?? ''}`;
const runApps = spawnSync(process.execPath, [tsc, '-p', 'tsconfig.json'], {cwd: apps, encoding: 'utf8'});
const outputApps = `${runApps.stdout ?? ''}${runApps.stderr ?? ''}`;
if (!keep) {
  fs.rmSync(apps, {recursive: true, force: true});
  fs.rmSync(consumer, {recursive: true, force: true});
}
if (run.status !== 0) {
  process.stderr.write(output);
  fail(`a public entry does not type-check as an app resolves it${keep ? ` (kept: ${consumer})` : ''}`);
}
if (runApps.status !== 0) {
  process.stderr.write(outputApps);
  fail(`a create template does not type-check as created${keep ? ` (kept: ${apps})` : ''}`);
}
console.log(
  `check-consumer-types: ${PLATFORM_ENTRIES.length + LIBRARY_ENTRIES.length} entries (${capabilityEntries.length} capability subpaths; ${LIBRARY_ENTRIES.join(', ')}), the old plugin line, the adapter seam and the declarations type-check through the exports map, as published, under React Native 0.88's template tsconfig; the create templates (${createCommand.TEMPLATES.join(', ')}) under the tsconfig create writes`,
);
