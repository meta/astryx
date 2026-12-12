#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Keeps the README's generated regions equal to the source:
 * - every `<!-- api:<Name> -->` … `<!-- /api -->` region in README.md (and docs/platform/*.md when present) is the
 *   TypeScript declaration of the public symbols the config below names, read from `src/`. Doc comments shrink to their
 *   first sentence; bodies of object literals are dropped (only the member signatures stay);
 * - every `<!-- table:<Name> -->` … `<!-- /table -->` region is a Markdown table rendered from data: `tokenReach`
 *   (which theme tokens reach each native view, per platform) from `src/theme/tokenReach.data.json`.
 *
 *   node scripts/generate-readme-api.mjs           rewrite the regions
 *   node scripts/generate-readme-api.mjs --check   exit 1 when a region differs (part of `npm run verify`)
 *
 * A document is written as the repository's Prettier formats it with the regions in place (its code blocks and tables
 * re-wrapped and re-padded), and `--check` compares it with that text: byte for byte outside the API regions, and each
 * API region's code as code (normalised tokens and comments, scripts/same-code.mjs), since a later formatting pass may
 * lay the same declaration out differently.
 *
 * A region names one block of the config (`<!-- api:AstryxStorage -->`); an unknown name fails, so a renamed object
 * cannot leave a stale block behind.
 */
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {formatSources} from '../../scripts/prettier.mjs';
import {codeForm} from '../../scripts/same-code.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const TOKEN_REACH = path.join(SRC, 'theme', 'tokenReach.data.json');
/** The deprecation reading (scripts/deprecation), or null in a tree without the deprecated API (the open package's export). */
const DEPRECATION_MODULE = path.join(ROOT, '..', 'scripts', 'deprecation', 'index.mjs');
const DEPRECATION = fs.existsSync(DEPRECATION_MODULE) ? await import(new URL('../../scripts/deprecation/index.mjs', import.meta.url)) : null;
const ts = createRequire(path.join(ROOT, '..', 'package.json'))('typescript');

/** Block name → the symbols it shows, in order: [file under src/, symbol]. */
// Paths are relative to src/ (the core and every capability live under it).
export const BLOCKS = {
  results: [['result.ts', 'AstryxResult'], ['result.ts', 'AstryxFailure'], ['result.ts', 'AstryxCommonReason']],
  AstryxCapability: [['capability.ts', 'AstryxCapability']],
  AstryxPlatform: [['platform.ts', 'AstryxPlatform']],
  PlatformAppearanceProvider: [['appearance.tsx', 'PlatformAppearance'], ['appearance.tsx', 'PlatformAppearanceProviderProps']],
  GestureOwnerView: [['gestureOwner/types.ts', 'GestureOwns'], ['gestureOwner/types.ts', 'OwnerViewProps']],
  TouchShieldView: [['TouchShieldView.tsx', 'TouchShieldViewProps']],
  KeyboardDockView: [['keyboard/KeyboardDockView.tsx', 'KeyboardDockViewProps'], ['keyboard/KeyboardDockView.tsx', 'KeyboardDockChange']],
  SystemMenuView: [['menu/types.ts', 'SystemMenuHost'], ['menu/types.ts', 'SystemMenuProps']],
  PresentationHostView: [['presentation/types.ts', 'PresentationHost'], ['presentation/types.ts', 'PresentationHostProps']],
  ActionSheet: [['actionSheet/types.ts', 'ActionSheetHost'], ['actionSheet/types.ts', 'ActionSheetDescription']],
  AstryxHaptics: [['haptics/haptics.ts', 'AstryxHapticsApi'], ['haptics/haptics.ts', 'HapticKind']],
  AstryxClipboard: [['clipboard/clipboard.ts', 'AstryxClipboardApi']],
  AstryxCrashReports: [['crashReports/crashReports.ts', 'CrashReport'], ['crashReports/crashReports.ts', 'AstryxCrashReportsApi']],
  AstryxAccessibilitySettings: [['accessibilitySettings/accessibilitySettings.ts', 'AccessibilitySettings'], ['accessibilitySettings/accessibilitySettings.ts', 'AstryxAccessibilitySettingsApi']],
  AstryxDailyMetrics: [['dailyMetrics/dailyMetrics.ts', 'AstryxDailyMetricsApi'], ['dailyMetrics/dailyMetrics.ts', 'DailyMetrics'], ['dailyMetrics/dailyMetrics.ts', 'DailyMetricsReason']],
  AstryxAppearance: [['appearanceOverride/appearanceOverride.ts', 'AstryxAppearanceApi'], ['appearanceOverride/appearanceOverride.ts', 'AppearanceOverride'], ['appearanceOverride/appearanceOverride.ts', 'AppearanceOverrideReason']],
  AstryxScreenCapture: [['screenCapture/screenCapture.ts', 'AstryxScreenCaptureApi'], ['screenCapture/screenCapture.ts', 'ScreenCaptureFeature']],
  AstryxImageMarkup: [['imageMarkup/imageMarkup.ts', 'AstryxImageMarkupApi'], ['imageMarkup/imageMarkup.ts', 'ImageMarkupRequest'], ['imageMarkup/imageMarkup.ts', 'MarkedUpImage'], ['imageMarkup/imageMarkup.ts', 'ImageMarkupReason']],
  AstryxFilePicker: [['filePicker/filePicker.ts', 'AstryxFilePickerApi'], ['filePicker/types.ts', 'FilePickerRequest'], ['filePicker/types.ts', 'PickFilesResult'], ['filePicker/types.ts', 'FilePickerReason']],
  AstryxDatePicker: [['datePicker/types.ts', 'AstryxDatePickerApi'], ['datePicker/types.ts', 'DatePickerReason']],
  AstryxAuthSession: [['web/types.ts', 'AstryxAuthSessionApi'], ['web/types.ts', 'AuthSessionRequest'], ['web/types.ts', 'AuthSessionReason']],
  AstryxWebViewInfo: [['web/types.ts', 'AstryxWebViewInfoApi']],
  AstryxWebData: [['web/types.ts', 'AstryxWebDataApi'], ['web/types.ts', 'WebDataPolicy'], ['web/types.ts', 'WebDataReason']],
  AstryxPageSnapshots: [['web/types.ts', 'AstryxPageSnapshotsApi'], ['web/types.ts', 'PageSnapshotSource'], ['web/types.ts', 'PageSnapshotOptions'], ['web/types.ts', 'PageSnapshotsReason']],
  AstryxWebBundles: [['web/types.ts', 'AstryxWebBundlesApi'], ['web/types.ts', 'WebBundleSource'], ['web/types.ts', 'WebBundleFolder'], ['web/types.ts', 'WebBundleRequest'], ['web/types.ts', 'WebBundleBody'], ['web/types.ts', 'WebBundleResponse'], ['web/types.ts', 'WebBundlesReason']],
  AstryxAudio: [['media/types.ts', 'AstryxAudioApi'], ['media/types.ts', 'MediaPlayer'], ['media/types.ts', 'MediaPlayerOptions']],
  AstryxStorage: [['storage/storage.ts', 'AstryxStorageApi'], ['storage/storage.ts', 'StorageReason']],
  AstryxSecureStorage: [['storage/storage.ts', 'AstryxSecureStorageApi'], ['storage/storage.ts', 'SecureSetOptions'], ['storage/storage.ts', 'SecureStorageReason']],
  AstryxFiles: [['storage/files.ts', 'AstryxFilesApi'], ['storage/files.ts', 'DownloadOptions'], ['storage/files.ts', 'FilesReason']],
  AstryxNetwork: [['network/network.ts', 'AstryxNetworkApi'], ['network/network.ts', 'NetworkState'], ['network/network.ts', 'NetworkReason'], ['network/fetchUntrusted.ts', 'UntrustedFetchOptions'], ['network/fetchUntrusted.ts', 'UntrustedFetchResponse'], ['network/fetchUntrusted.ts', 'UntrustedFetchReason']],
  readBundledAsset: [['storage/bundledAsset.ts', 'ReadBundledAssetOptions'], ['storage/bundledAsset.ts', 'BundledAssetErrorCode']],
  AstryxUpdates: [['updates/updates.ts', 'AstryxUpdatesApi'], ['updates/types.ts', 'UpdateProvider'], ['updates/types.ts', 'RunningApp'], ['updates/types.ts', 'UpdateCheck'], ['updates/types.ts', 'UpdateOffer'], ['updates/types.ts', 'UpdateCheckReason'], ['updates/types.ts', 'UpdatesReason'], ['updates/types.ts', 'UseAppUpdateOptions'], ['updates/types.ts', 'AppUpdateState']],
  AstryxCookies: [['network/cookies.ts', 'AstryxCookiesApi'], ['network/cookies.ts', 'Cookie'], ['network/cookies.ts', 'CookiesReason']],
  AstryxPermissions: [['permissions/permissions.ts', 'AstryxPermissionsApi'], ['permissions/permissions.ts', 'PermissionStatus'], ['permissions/permissions.ts', 'PermissionsReason']],
  AstryxPreviewHost: [['preview/previewHost.ts', 'AstryxPreviewHostApi']],
  AstryxClientIdentity: [['identity/identity.ts', 'AstryxClientIdentityApi'], ['identity/identity.ts', 'IdentityReason']],
  AstryxBarcode: [['camera/types.ts', 'AstryxBarcodeApi'], ['camera/types.ts', 'BarcodeReason']],
  CameraView: [['camera/types.ts', 'CameraViewProps'], ['camera/types.ts', 'CameraViewHandle'], ['camera/types.ts', 'CameraCaptureReason']],
  PdfView: [['pdf/types.ts', 'PdfViewProps'], ['pdf/types.ts', 'PdfViewHandle'], ['pdf/types.ts', 'PdfViewReason']],
  AstryxPdfModule: [['pdf/types.ts', 'AstryxPdfModuleApi'], ['pdf/types.ts', 'PdfRenderPageOptions'], ['pdf/types.ts', 'PdfPagePicture'], ['pdf/types.ts', 'PdfRenderPageReason']],
  AstryxAudioRecorder: [['microphone/types.ts', 'AstryxAudioRecorderApi'], ['microphone/types.ts', 'AudioRecordingOptions'], ['microphone/types.ts', 'AudioRecording'], ['microphone/types.ts', 'AudioRecordingStatus'], ['microphone/types.ts', 'AudioRecordingLevel'], ['microphone/types.ts', 'AudioRecordingFile'], ['microphone/types.ts', 'AudioRecorderReason']],
  AstryxPhotoLibrary: [['photos/types.ts', 'AstryxPhotoLibraryApi'], ['photos/types.ts', 'PhotoAccessState'], ['photos/types.ts', 'ListPhotosOptions'], ['photos/types.ts', 'PhotoAsset'], ['photos/types.ts', 'ExportPhotosOptions'], ['photos/types.ts', 'ExportedPhoto'], ['photos/types.ts', 'PhotoExportItemReason'], ['photos/types.ts', 'PhotoLibraryReason']],
  PhotoThumbnail: [['photos/types.ts', 'PhotoThumbnailProps'], ['photos/types.ts', 'PhotoThumbnailReason']],
  PreviewHostView: [['preview/types.ts', 'PreviewHostViewProps'], ['preview/types.ts', 'PreviewHostViewHandle'], ['preview/types.ts', 'PreviewHostReason']],
  SymbolView: [['symbols/SymbolView.tsx', 'SymbolViewProps']],
  MaterialView: [['material/MaterialView.tsx', 'MaterialViewProps']],
  GlassContainerView: [['material/GlassContainerView.tsx', 'GlassContainerViewProps']],
  NativeButton: [['controls/types.ts', 'NativeButtonProps']],
  NativeTextField: [['controls/types.ts', 'NativeTextFieldProps'], ['controls/types.ts', 'NativeTextFieldHandle']],
  SwipeRowView: [['gestures/types.ts', 'NativeSwipeRowProps']],
  DragSnapView: [['gestures/types.ts', 'NativeDragSnapProps']],
  ZoomPagerView: [['gestures/types.ts', 'NativeZoomPagerProps']],
  PanZoomView: [['gestures/types.ts', 'PanZoomViewProps'], ['gestures/types.ts', 'PanZoomViewHandle'], ['gestures/types.ts', 'PanZoomCamera'], ['gestures/types.ts', 'PanZoomCameraValues'], ['gestures/types.ts', 'PanZoomTapEvent']],
  PinchScaleView: [['gestures/types.ts', 'PinchScaleViewProps'], ['gestures/types.ts', 'PinchScaleValues'], ['gestures/types.ts', 'PinchScaleBeginEvent'], ['gestures/types.ts', 'PinchScaleEndEvent']],
  VideoView: [['media/types.ts', 'NativeVideoViewProps']],
  WebView: [['web/types.ts', 'NativeWebViewProps']],
};

/** The text from `open` (an index of `{`) to its matching `}`. */
function braced(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    const ch = text[i];
    if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return text.slice(open, i + 1);
  }
  throw new Error('unbalanced braces');
}

/** A `type X = …;` declaration: up to the first `;` outside braces, brackets, parentheses, comments and strings. */
function typeAlias(text, start) {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    const skip = text.startsWith('/*', i) ? text.indexOf('*/', i + 2) + 1 : text.startsWith('//', i) ? text.indexOf('\n', i) - 1 : "'\"`".includes(ch) ? text.indexOf(ch, i + 1) : -1;
    if (skip > i) i = skip;
    else if ('{[('.includes(ch)) depth++;
    else if ('}])'.includes(ch)) depth--;
    else if (ch === ';' && depth === 0) return text.slice(start, i + 1);
  }
  throw new Error('unterminated type alias');
}

/**
 * Member signatures of an object literal (`name(args): T {…}` or `name: (args): T => …`), bodies dropped; each member's
 * comments are kept. Read with the TypeScript parser, so a signature Prettier wraps over several lines reads the same.
 */
function literalSignatures(body) {
  const text = `const literal = ${body};`;
  const source = ts.createSourceFile('literal.ts', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const literal = source.statements[0].declarationList.declarations[0].initializer;
  const flat = node => node.getText(source).replace(/\s+/g, ' ');
  const signature = (name, fn) => `  ${name}${fn.typeParameters ? `<${fn.typeParameters.map(flat).join(', ')}>` : ''}(${fn.parameters.map(flat).join(', ')}): ${flat(fn.type)};`;
  const out = [];
  for (const member of literal.properties) {
    for (const range of ts.getLeadingCommentRanges(text, member.pos) ?? []) out.push(`  ${text.slice(range.pos, range.end)}`);
    const name = member.name.getText(source);
    if (ts.isMethodDeclaration(member) && member.type) out.push(signature(name, member));
    else if (ts.isPropertyAssignment(member) && ts.isArrowFunction(member.initializer) && member.initializer.type) out.push(signature(name, member.initializer));
  }
  return `{\n${out.join('\n')}\n}`;
}

/** Multi-line doc comments shrink to their first sentence; `@internal` members are dropped. */
function tidy(text) {
  // Internal tracker references in source comments ("(#248)", "(decision D9)") stay out of the public README.
  text = text.replace(/\s*\((?:decision |owner )?(?:#\d+|D\d+)\)/g, '');
  const shrunk = text.replace(/\/\*\*((?:(?!\*\/)[\s\S])*)\*\//g, (_all, inner) => {
    const words = inner.replace(/^\s*\*\s?/gm, '').replace(/\s+/g, ' ').trim();
    const sentences = words.split(/(?<=\.)\s/);
    // A note the internal-only reading (scripts/deprecation) recognizes is kept whole, not only its first sentence; the
    // open package's export has no such reading.
    const deprecation = DEPRECATION?.deprecationSentence(words) ?? null;
    if (deprecation !== null) return `/** ${deprecation} */`;
    return `/** ${sentences[0]} */`;
  });
  return shrunk
    .split('\n')
    .map(line => line.replace(/\s+$/, ''))
    // The deprecated-only block markers (scripts/deprecated-paths.json) are not API: their contents are kept.
    .filter(line => !/^\s*\/\/ \/?deprecated-only$/.test(line))
    .join('\n');
}

export function declaration(file, symbol) {
  const text = fs.readFileSync(path.join(SRC, file), 'utf8');
  let m = new RegExp(`^export interface ${symbol}\\b[^{]*`, 'm').exec(text);
  if (m) return tidy(`interface ${text.slice(m.index + 'export interface '.length, m.index + m[0].length)}${braced(text, m.index + m[0].length)}`);
  m = new RegExp(`^export type ${symbol}\\b`, 'm').exec(text);
  if (m) return tidy(typeAlias(text, m.index).replace(/^export /, ''));
  m = new RegExp(`^export const ${symbol}\\s*:\\s*`, 'm').exec(text);
  if (m) {
    const open = text.indexOf('{', m.index + m[0].length);
    const prefix = text.slice(m.index + m[0].length, open).trim();
    return tidy(`const ${symbol}: ${prefix ? prefix + ' ' : ''}${braced(text, open)};`);
  }
  m = new RegExp(`^export const ${symbol}\\s*=\\s*\\{`, 'm').exec(text);
  if (m) return tidy(`const ${symbol}: ${literalSignatures(braced(text, m.index + m[0].length - 1))};`);
  throw new Error(`${symbol} is not declared in src/${file}`);
}

/**
 * The named blocks' declarations as the repository's Prettier formats each one as TypeScript (one batch): the block
 * then reads the same whether its source file is formatted or not. `Map<"file#symbol", text>`.
 */
export function formattedDeclarations(names) {
  const pairs = [...new Set(names)].flatMap(name => {
    if (!BLOCKS[name]) throw new Error(`unknown API block "${name}" (scripts/generate-readme-api.mjs BLOCKS)`);
    return BLOCKS[name];
  });
  const keys = [...new Set(pairs.map(([file, symbol]) => `${file}#${symbol}`))];
  // A `const X: {…};` has no initializer: it is formatted as an ambient declaration, and the `declare` taken off again.
  const texts = keys.map(key => declaration(...key.split('#'))).map(text => (text.startsWith('const ') ? `declare ${text}` : text));
  const formatted = formatSources(texts.map(text => ({file: path.join(SRC, 'readme-api.ts'), text})));
  return new Map(keys.map((key, index) => [key, formatted[index].trimEnd().replace(/^declare const /, 'const ')]));
}

export function renderBlock(name, declarations = formattedDeclarations([name])) {
  const entries = BLOCKS[name];
  if (!entries) throw new Error(`unknown API block "${name}" (scripts/generate-readme-api.mjs BLOCKS)`);
  return ['```ts', ...entries.map(([file, symbol]) => declarations.get(`${file}#${symbol}`)).join('\n\n').split('\n'), '```'].join('\n');
}

const REGION = /(<!-- api:([A-Za-z]+) -->\n)([\s\S]*?)(<!-- \/api -->)/g;
const TABLE_REGION = /(<!-- table:([A-Za-z]+) -->\n)([\s\S]*?)(<!-- \/table -->)/g;

/** A table cell: no pipes or line breaks. */
const cell = text => String(text).replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ').trim();

/** The token-reach table: one row per control and platform, from src/theme/tokenReach.data.json. */
export function renderTokenReachTable() {
  const map = JSON.parse(fs.readFileSync(TOKEN_REACH, 'utf8'));
  const os = {ios: 'iOS', android: 'Android'};
  const lines = ['| View | Entry · native · drawn for | Platform | Reaches (token → what it drives, via) | Cannot reach (why) |', '|---|---|---|---|---|'];
  for (const control of map.controls) {
    const name = `\`${control.label ?? control.name}\``;
    const about = `${control.entry} · ${control.component} · ${control.libraryComponents.join(', ')}`;
    let first = true;
    for (const platform of ['ios', 'android']) {
      const row = control.platforms[platform];
      if (!row) continue;
      const head = first ? [cell(name), cell(about)] : ['', ''];
      first = false;
      if (row.status) {
        const status = row.status === 'not-built' ? 'not built' : 'a plain view';
        lines.push(`| ${head[0]} | ${head[1]} | ${os[platform]} | — (${status}: ${cell(row.note ?? '')}) | |`);
        continue;
      }
      const reaches = (row.reaches ?? []).map(entry => {
        const gap = entry.applied === false ? ' — **declared, not read by the native side yet**' : '';
        return `\`${cell(entry.token)}\` → ${cell(entry.drives)} (${cell(entry.via)})${gap}`;
      });
      const unreachable = (row.unreachable ?? []).map(entry => `\`${cell(entry.token)}\`: ${cell(entry.why)}`);
      lines.push(`| ${head[0]} | ${head[1]} | ${os[platform]} | ${reaches.length ? reaches.join('; ') : '— (nothing of the theme)'} | ${unreachable.join('; ')} |`);
    }
  }
  const tail = [];
  if (map.noNativeHost) tail.push(`No native host — ${map.noNativeHost.controls.map(name => `\`${name}\``).join(', ')}: ${cell(map.noNativeHost.note)}`);
  if (map.contentViews) tail.push(`Content views — ${map.contentViews.views.map(name => `\`${name}\``).join(', ')}: ${cell(map.contentViews.note)}`);
  return [...lines, '', ...tail.map(line => `- ${line}`)].join('\n');
}

export function renderTable(name) {
  if (name === 'tokenReach') return renderTokenReachTable();
  throw new Error(`unknown table "${name}" (scripts/generate-readme-api.mjs renderTable)`);
}

/** The block names a document's regions ask for. */
export function blockNames(markdown) {
  return [...markdown.matchAll(REGION)].map(match => match[2]);
}

export function regenerate(markdown, declarations = formattedDeclarations(blockNames(markdown))) {
  return markdown
    .replace(REGION, (_all, open, name, _old, close) => `${open}${renderBlock(name, declarations)}\n${close}`)
    .replace(TABLE_REGION, (_all, open, name, _old, close) => `${open}${renderTable(name)}\n${close}`);
}

/**
 * Whether a document is current against what this script writes: the same text, or the same text outside the API
 * regions with each region the same code (its fenced blocks compared by code form).
 */
export function sameDocument(current, written) {
  if (current === written) return true;
  const parts = markdown => {
    const out = [];
    let at = 0;
    for (const match of markdown.matchAll(REGION)) {
      out.push({text: markdown.slice(at, match.index) + match[1] + match[4]});
      out.push({name: match[2], rest: match[3].replace(/```ts\n[\s\S]*?```/g, '```ts```'), code: [...match[3].matchAll(/```ts\n([\s\S]*?)```/g)].map(block => codeForm(block[1]))});
      at = match.index + match[0].length;
    }
    out.push({text: markdown.slice(at)});
    return JSON.stringify(out);
  };
  return parts(current) === parts(written);
}

function docs() {
  const files = [path.join(ROOT, 'README.md')];
  const dir = path.join(ROOT, '..', '..', 'docs', 'platform');
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (f.endsWith('.md')) files.push(path.join(dir, f));
  return files;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const check = process.argv.includes('--check');
  let stale = 0;
  const files = docs();
  const befores = files.map(file => fs.readFileSync(file, 'utf8'));
  const declarations = formattedDeclarations(befores.flatMap(blockNames));
  const afters = formatSources(files.map((file, index) => ({file, text: regenerate(befores[index], declarations)})));
  for (const [index, file] of files.entries()) {
    const before = befores[index];
    const after = afters[index];
    if (sameDocument(before, after)) continue;
    if (check) {
      stale++;
      console.error(`${path.relative(process.cwd(), file)}: an API block differs from src/ (run node scripts/generate-readme-api.mjs)`);
    } else {
      fs.writeFileSync(file, after);
      console.log(`updated ${path.relative(process.cwd(), file)}`);
    }
  }
  process.exit(stale ? 1 : 0);
}
