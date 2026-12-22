// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The public exports snapshot (scripts/generate-public-exports.mjs): `npm run generate` records every entry's exported
 * names in public-exports.json, and `--check` wants it current.
 */
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PACKAGE_ROOT = path.resolve(__dirname, '..');
const SCRIPT = path.join(PACKAGE_ROOT, 'scripts/generate-public-exports.mjs');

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
  entries: Record<string, Record<string, object>>;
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
      "export const neutralTheme = {};\nexport * from './platformThing';\n",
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

test('generate records every entry’s exported names (named, re-exported, export *, platform twins, types, default, CommonJS) and skips non-module entries', () => {
  const root = fixture();
  const first = run(root);
  expect(first.status).toBe(0);
  expect(first.out).toContain(
    'public-exports.json written (3 entries, 12 names)',
  );
  const document = snapshot(root);
  expect(document.format).toBe('astryx-public-exports/1');
  expect(document.version).toBe('0.1.0');
  expect(Object.keys(document.entries)).toEqual(['.', './cli', './media']);
  expect(document.entries['.']).toEqual({
    Button: {},
    ButtonProps: {},
    androidOnly: {},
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
