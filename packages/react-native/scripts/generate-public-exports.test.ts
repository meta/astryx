// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The public exports snapshot (scripts/generate-public-exports.mjs): `npm run generate` records every entry's exported
 * names in public-exports.json; a name that goes away without a `@deprecated … Removed in 0.N.0.` alias fails the
 * generation (and --check); the alias is allowed and recorded with its removal version; once the package version
 * reaches it the drop is allowed. The last test is the proof against the rename that motivated the guard (7df701a2:
 * ./media's VideoView → NativeVideoView with no alias): the entry file before and after, from git.
 */
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PACKAGE_ROOT = path.resolve(__dirname, '..');
const SCRIPT = path.join(PACKAGE_ROOT, 'scripts/generate-public-exports.mjs');
const REPO_ROOT = path.resolve(PACKAGE_ROOT, '..', '..');

function run(
  root: string,
  ...args: string[]
): {status: number | null; out: string} {
  const result = spawnSync(
    process.execPath,
    [SCRIPT, '--root', root, ...args],
    {encoding: 'utf8'},
  );
  return {status: result.status, out: `${result.stdout}${result.stderr}`};
}

function write(root: string, files: Record<string, string>): void {
  for (const [relative, text] of Object.entries(files)) {
    const file = path.join(root, relative);
    fs.mkdirSync(path.dirname(file), {recursive: true});
    fs.writeFileSync(file, text);
  }
}

type Snapshot = {
  format: string;
  version: string;
  entries: Record<
    string,
    Record<string, {deprecated?: boolean; removedIn?: string}>
  >;
  removed?: Record<
    string,
    Record<string, {removedIn: string; removedAt: string}>
  >;
  skipped: Record<string, string>;
};
const snapshot = (root: string): Snapshot =>
  JSON.parse(
    fs.readFileSync(path.join(root, 'public-exports.json'), 'utf8'),
  ) as Snapshot;

function fixture(
  version = '0.1.0',
  overrides: Record<string, string> = {},
): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'public-exports-'));
  write(root, {
    'package.json': JSON.stringify({
      name: '@fixture/lib',
      version,
      exports: {
        '.': {types: './src/index.ts', default: './src/index.ts'},
        './media': {
          types: './src/media/index.ts',
          default: './src/media/index.ts',
        },
        './cli': './cli/index.js',
        './contracts.json': './contracts.json',
        './declarations/*': './declarations/*.json',
      },
    }),
    'src/index.ts':
      "export {Button} from './Button/Button';\nexport * from './theme';\nexport type {ButtonProps} from './Button/Button';\n",
    'src/Button/Button.tsx':
      'export interface ButtonProps { label: string }\nexport function Button(props: ButtonProps) { return props; }\n',
    'src/theme/index.ts':
      "export const neutralTheme = {};\nexport * from './platformThing';\n/** @deprecated Use neutralTheme. Removed in 0.8.0. */\nexport const defaultTheme = neutralTheme;\n",
    'src/theme/platformThing.ios.ts':
      'export const iosOnly = 1;\nexport const shared = 1;\n',
    'src/theme/platformThing.android.ts':
      'export const androidOnly = 2;\nexport const shared = 2;\n',
    'src/media/index.ts':
      "export {isVideoViewAvailable, VideoView} from './video';\nexport type {VideoViewProps} from './video';\nexport default {VideoView};\nimport {VideoView} from './video';\n",
    'src/media/video.tsx':
      'export interface VideoViewProps { uri: string }\nexport function VideoView(props: VideoViewProps) { return props; }\nexport const isVideoViewAvailable = () => true;\n',
    'cli/index.js':
      'module.exports = {main, EXIT};\nfunction main() {}\nconst EXIT = {OK: 0};\n',
    'contracts.json': '{}\n',
    ...overrides,
  });
  return root;
}

test('generate records every entry’s exported names (named, re-exported, export *, platform twins, types, default, CommonJS), skips non-module entries, and marks deprecations with their removal version', () => {
  const root = fixture();
  const first = run(root);
  expect(first.status).toBe(0);
  expect(first.out).toContain(
    'public-exports.json written (3 entries, 13 names)',
  );
  const document = snapshot(root);
  expect(document.format).toBe('astryx-public-exports/1');
  expect(document.version).toBe('0.1.0');
  expect(Object.keys(document.entries)).toEqual(['.', './cli', './media']);
  expect(document.entries['.']).toEqual({
    Button: {},
    ButtonProps: {},
    androidOnly: {},
    defaultTheme: {deprecated: true, removedIn: '0.8.0'},
    iosOnly: {},
    neutralTheme: {},
    shared: {},
  });
  expect(document.entries['./media']).toEqual({
    VideoView: {},
    VideoViewProps: {},
    default: {},
    isVideoViewAvailable: {},
  });
  expect(document.entries['./cli']).toEqual({EXIT: {}, main: {}});
  expect(document.skipped).toEqual({
    './contracts.json': 'contracts.json is not a module',
    './declarations/*': 'a pattern',
  });
  expect(run(root, '--check').status).toBe(0);
  expect(run(root).out).toContain('was current');
  fs.rmSync(root, {recursive: true, force: true});
});

test('a rename without an alias fails generation and --check, names the entry and the fix, and writes nothing; the deprecated alias passes and is recorded; the drop is allowed once the version reaches the removal version and the record moves to `removed`', () => {
  const root = fixture();
  expect(run(root).status).toBe(0);
  const before = fs.readFileSync(
    path.join(root, 'public-exports.json'),
    'utf8',
  );
  // VideoView → NativeVideoView, no alias (what 7df701a2 did).
  write(root, {
    'src/media/index.ts':
      "export {isVideoViewAvailable, NativeVideoView} from './video';\nexport type {VideoViewProps} from './video';\nexport default {NativeVideoView};\nimport {NativeVideoView} from './video';\n",
    'src/media/video.tsx':
      'export interface VideoViewProps { uri: string }\nexport function NativeVideoView(props: VideoViewProps) { return props; }\nexport const isVideoViewAvailable = () => true;\n',
  });
  const refused = run(root);
  expect(refused.status).toBe(1);
  expect(refused.out).toContain(
    "VideoView is no longer exported from './media' — keep it exported as a deprecated alias for one minor (`/** @deprecated Use <the new name>. Removed in 0.N.0. */`) and list the rename in the CHANGELOG; it may go at that version",
  );
  expect(refused.out).toContain('Nothing was written.');
  expect(fs.readFileSync(path.join(root, 'public-exports.json'), 'utf8')).toBe(
    before,
  );
  expect(run(root, '--check').status).toBe(1);
  // The alias: allowed, recorded with its removal version; the new name recorded beside it.
  write(root, {
    'src/media/index.ts':
      "export {isVideoViewAvailable, NativeVideoView} from './video';\n/** @deprecated Use NativeVideoView. Removed in 0.8.0. */\nexport {NativeVideoView as VideoView} from './video';\nexport type {VideoViewProps} from './video';\nexport default {NativeVideoView};\nimport {NativeVideoView} from './video';\n",
  });
  expect(run(root).status).toBe(0);
  expect(snapshot(root).entries['./media']).toEqual({
    NativeVideoView: {},
    VideoView: {deprecated: true, removedIn: '0.8.0'},
    VideoViewProps: {},
    default: {},
    isVideoViewAvailable: {},
  });
  expect(run(root, '--check').status).toBe(0);
  // Dropping the alias at 0.1.x is still refused (the deprecation has not run out); at 0.8.0 it is allowed and leaves the record.
  write(root, {
    'src/media/index.ts':
      "export {isVideoViewAvailable, NativeVideoView} from './video';\nexport type {VideoViewProps} from './video';\nexport default {NativeVideoView};\nimport {NativeVideoView} from './video';\n",
  });
  const early = run(root);
  expect(early.status).toBe(1);
  expect(early.out).toContain(
    "VideoView is no longer exported from './media' — its deprecation says it goes at 0.8.0; this is 0.1.0",
  );
  const manifest = JSON.parse(
    fs.readFileSync(path.join(root, 'package.json'), 'utf8'),
  ) as {version: string};
  write(root, {
    'package.json': JSON.stringify({...manifest, version: '0.8.0-rc.1'}),
  });
  expect(run(root).status).toBe(0);
  expect(snapshot(root).entries['./media']).toEqual({
    NativeVideoView: {},
    VideoViewProps: {},
    default: {},
    isVideoViewAvailable: {},
  });
  // The expired name moves to `removed` with the version it went at, and stays there across regenerations.
  expect(snapshot(root).removed).toEqual({
    './media': {VideoView: {removedIn: '0.8.0', removedAt: '0.8.0-rc.1'}},
  });
  expect(run(root).status).toBe(0);
  expect(snapshot(root).removed).toEqual({
    './media': {VideoView: {removedIn: '0.8.0', removedAt: '0.8.0-rc.1'}},
  });
  // Exported again later: a new thing — recorded under entries, gone from removed.
  write(root, {
    'src/media/index.ts':
      "export {isVideoViewAvailable, NativeVideoView} from './video';\nexport const VideoView = 1;\nexport type {VideoViewProps} from './video';\nexport default {NativeVideoView};\nimport {NativeVideoView} from './video';\n",
  });
  expect(run(root).status).toBe(0);
  expect(snapshot(root).entries['./media']!.VideoView).toEqual({});
  expect(snapshot(root).removed).toBeUndefined();
  write(root, {
    'src/media/index.ts':
      "export {isVideoViewAvailable, NativeVideoView} from './video';\nexport type {VideoViewProps} from './video';\nexport default {NativeVideoView};\nimport {NativeVideoView} from './video';\n",
  });
  const again = run(root);
  expect(again.status).toBe(1);
  expect(again.out).toContain(
    "VideoView is no longer exported from './media' — keep it exported as a deprecated alias",
  );
  write(root, {
    'src/media/index.ts':
      "export {isVideoViewAvailable, NativeVideoView} from './video';\n/** @deprecated Removed in 0.8.0. */\nexport const VideoView = 1;\nexport type {VideoViewProps} from './video';\nexport default {NativeVideoView};\nimport {NativeVideoView} from './video';\n",
  });
  expect(run(root).status).toBe(0);
  write(root, {
    'src/media/index.ts':
      "export {isVideoViewAvailable, NativeVideoView} from './video';\nexport type {VideoViewProps} from './video';\nexport default {NativeVideoView};\nimport {NativeVideoView} from './video';\n",
  });
  expect(run(root).status).toBe(0);
  // A deprecation without a removal version cannot go at any version.
  write(root, {
    'src/theme/index.ts':
      "export const neutralTheme = {};\nexport * from './platformThing';\n/** @deprecated Use neutralTheme. */\nexport const defaultTheme = neutralTheme;\n",
  });
  expect(run(root).status).toBe(0);
  write(root, {
    'src/theme/index.ts':
      "export const neutralTheme = {};\nexport * from './platformThing';\n",
  });
  const stuck = run(root);
  expect(stuck.status).toBe(1);
  expect(stuck.out).toContain(
    'defaultTheme is no longer exported from \'.\' — it is deprecated without a "Removed in 0.N.0." version, so it cannot go yet',
  );
  // A removed entry: its names need the same deprecation.
  write(root, {
    'package.json': JSON.stringify({
      ...manifest,
      version: '0.8.0-rc.1',
      exports: {'.': {types: './src/index.ts', default: './src/index.ts'}},
    }),
    'src/theme/index.ts':
      "export const neutralTheme = {};\nexport * from './platformThing';\n/** @deprecated Use neutralTheme. */\nexport const defaultTheme = neutralTheme;\n",
  });
  const gone = run(root);
  expect(gone.status).toBe(1);
  expect(gone.out).toContain(
    "NativeVideoView was exported from './media', an entry that is gone",
  );
  fs.rmSync(root, {recursive: true, force: true});
});

const hasCommit =
  spawnSync('git', ['-C', REPO_ROOT, 'cat-file', '-e', '7df701a2e^{commit}'])
    .status === 0;
(hasCommit ? test : test.skip)(
  'proof against 7df701a2: ./media’s entry file before the commit records VideoView; the file after it, with no alias, is refused by the rule',
  () => {
    const show = (ref: string) =>
      execFileSync(
        'git',
        [
          '-C',
          REPO_ROOT,
          'show',
          `${ref}:packages/react-native/platform/src/media/index.ts`,
        ],
        {encoding: 'utf8'},
      );
    const root = fs.mkdtempSync(
      path.join(os.tmpdir(), 'public-exports-proof-'),
    );
    write(root, {
      'package.json': JSON.stringify({
        name: '@fixture/lib',
        version: '0.1.0',
        exports: {
          './media': {
            types: './platform/src/media/index.ts',
            default: './platform/src/media/index.ts',
          },
        },
      }),
      // The entry re-exports from './video' and types from '../index'; this proof reads the entry's own names, so the
      // targets stand in (the names come from the entry's export clauses, not from the targets).
      'platform/src/media/index.ts': show('7df701a2e^'),
      'platform/src/media/video.tsx': '',
      'platform/src/index.ts': '',
    });
    expect(run(root).status).toBe(0);
    expect(snapshot(root).entries['./media']).toMatchObject({
      VideoView: {},
      isVideoViewAvailable: {},
      default: {},
    });
    write(root, {'platform/src/media/index.ts': show('7df701a2e')});
    const refused = run(root);
    expect(refused.status).toBe(1);
    expect(refused.out).toContain(
      "VideoView is no longer exported from './media' — keep it exported as a deprecated alias for one minor",
    );
    expect(snapshot(root).entries['./media']).toMatchObject({VideoView: {}});
    fs.rmSync(root, {recursive: true, force: true});
  },
);

test('removal versions are compared as numbers: a multi-digit minor and a nonzero major parse, and 0.10.0 is later than 0.9.x', () => {
  const tagged =
    "export const neutralTheme = {};\nexport * from './platformThing';\n/** @deprecated Use neutralTheme. Removed in 0.10.0. */\nexport const defaultTheme = neutralTheme;\n/** @deprecated Use neutralTheme. Removed in 1.9.0. */\nexport const legacyTheme = neutralTheme;\n";
  const root = fixture('0.9.4', {'src/theme/index.ts': tagged});
  expect(run(root).status).toBe(0);
  expect(snapshot(root).entries['.']).toMatchObject({
    defaultTheme: {deprecated: true, removedIn: '0.10.0'},
    legacyTheme: {deprecated: true, removedIn: '1.9.0'},
  });
  write(root, {
    'src/theme/index.ts':
      "export const neutralTheme = {};\nexport * from './platformThing';\n/** @deprecated Use neutralTheme. Removed in 1.9.0. */\nexport const legacyTheme = neutralTheme;\n",
  });
  // 0.9.4 has not reached 0.10.0 (a string comparison would say it has).
  const early = run(root);
  expect(early.status).toBe(1);
  expect(early.out).toContain(
    "defaultTheme is no longer exported from '.' — its deprecation says it goes at 0.10.0; this is 0.9.4",
  );
  const manifest = JSON.parse(
    fs.readFileSync(path.join(root, 'package.json'), 'utf8'),
  ) as {version: string};
  write(root, {
    'package.json': JSON.stringify({...manifest, version: '0.10.0-rc.1'}),
  });
  expect(run(root).status).toBe(0);
  expect(snapshot(root).removed).toEqual({
    '.': {defaultTheme: {removedIn: '0.10.0', removedAt: '0.10.0-rc.1'}},
  });
  fs.rmSync(root, {recursive: true, force: true});
});
