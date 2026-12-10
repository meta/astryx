// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * scripts/check-spec-rules.mjs: the package keeps its own rules (R1–R16), and the checker reports a header without its
 * fields, a one-platform doc comment without `@platform`, a private name on the public entry, an import from the library,
 * a first-release table that disagrees with a spec (R13, both ways; the deprecation rules R12, R17 and R18 are check-deprecations.mjs's, deprecations.test.ts),
 * and an entry without its typed interface, double or contract suite (R16).
 */
import {execFileSync} from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const SCRIPT = path.resolve(__dirname, '../scripts/check-spec-rules.mjs');

function run(args: string[]): {status: number; out: string} {
  try {
    return {
      status: 0,
      out: execFileSync(process.execPath, [SCRIPT, ...args], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      }),
    };
  } catch (error) {
    const failed = error as {status: number; stdout: string; stderr: string};
    return {
      status: failed.status,
      out: `${failed.stdout ?? ''}${failed.stderr ?? ''}`,
    };
  }
}

function writeTree(root: string, files: Record<string, string>): void {
  for (const [relative, text] of Object.entries(files)) {
    const full = path.join(root, relative);
    fs.mkdirSync(path.dirname(full), {recursive: true});
    fs.writeFileSync(full, text);
  }
}

const GOOD_SPEC = `/**
 * A module spec.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-09 (fixture). Stability:
 * exploration.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';
export type Result = {status: string; reason: string; message: string};
export interface Spec extends TurboModule {
  getConstants(): {version: number};
  /** Asks the person. @platform ios */
  ask?(request: {prompt: string}): Promise<Result>;
}
export default TurboModuleRegistry.get<Spec>('AstryxFixture');
`;

test('this package keeps every rule', () => {
  const result = run([]);
  expect(result.out).toContain('check:spec-rules: PASS');
  expect(result.status).toBe(0);
});

test('a fixture without a header, a tag, a clean public entry or clean layering fails on R7, R8, R9 and R10', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'platform-rules-'));
  writeTree(root, {
    'src/specs/NativeAstryxFixture.ts': GOOD_SPEC.replace(
      / \* Owner:[\s\S]*?exploration\.\n/,
      '',
    ),
    'src/specs/AstryxThingNativeComponent.ts':
      '/**\n * A view.\n *\n * Owner: x. Platforms: iOS. Since: today. Stability: exploration.\n */\nexport const x = 1;\n',
    'src/fixture/module.ios.ts':
      "import fixture from '../specs/NativeAstryxFixture';\nexport default fixture;\n",
    'src/fixture/wrapper.ts':
      '/** Reads it. */\nexport const a = 1;\n/** iOS only: a thing. */\nexport const b = 2;\n',
    'src/index.ts':
      "export {a} from './fixture/wrapper';\nexport {setFixtureModuleForTesting, SIMULATED_THING, FIXTURE_NAME} from './fixture/seams';\n",
    'src/fixture/seams.ts':
      'export const setFixtureModuleForTesting = () => undefined;\nexport const SIMULATED_THING = 1;\nexport const FIXTURE_NAME = "x";\n',
    'src/fixture/composed.tsx':
      "import {Button} from '@astryxdesign/react-native';\nimport type {X} from '@astryxdesign/react-native/platform';\nexport const c = Button;\nexport type Y = X;\n",
  });
  const result = run(['--root', root]);
  expect(result.status).toBe(1);
  for (const finding of [
    'src/specs/NativeAstryxFixture.ts: R7 header lacks Owner:, Platforms:, Since:, Stability:',
    'src/specs/AstryxThingNativeComponent.ts: R7 component spec has no "Version history" line',
    'src/fixture/wrapper.ts:3: R8 a platform-only member needs its `@platform ios|android` tag',
    'src/index.ts:2: R9 `setFixtureModuleForTesting`',
    'src/index.ts:2: R9 `SIMULATED_THING`',
    'src/index.ts:2: R9 `FIXTURE_NAME`',
    'src/fixture/composed.tsx:1: R10 imports @astryxdesign/react-native;',
    'src/fixture/composed.tsx:2: R10 imports @astryxdesign/react-native/platform;',
  ]) {
    expect(result.out).toContain(finding);
  }
  fs.rmSync(root, {recursive: true, force: true});
});

test('R13 holds the first-release table to the spec both ways: a method outside the first release must be optional', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'platform-rules-'));
  const spec = GOOD_SPEC.replace(
    '  ask?(request: {prompt: string}): Promise<Result>;\n',
    '  ask?(request: {prompt: string}): Promise<Result>;\n  tell(request: {text: string}): Promise<Result>;\n  later?(request: {text: string}): Promise<Result>;\n',
  ).replace(
    ' * A module spec.\n',
    ' * A module spec.\n *\n * Version history (getConstants().version): 1 — initial.\n',
  );
  writeTree(root, {
    'src/specs/NativeAstryxFixture.ts': spec,
    'src/specs/first-release.json': JSON.stringify({
      NativeAstryxFixture: {version: 1, methods: ['ask', 'gone']},
    }),
    'src/fixture/module.ios.ts':
      "import fixture from '../specs/NativeAstryxFixture';\nexport default fixture;\n",
    'src/index.ts': 'export const a = 1;\n',
  });
  const result = run(['--root', root]);
  expect(result.status).toBe(1);
  expect(result.out).toContain(
    "src/specs/NativeAstryxFixture.ts: R13 src/specs/first-release.json names gone, which NativeAstryxFixture's Spec does not have",
  );
  expect(result.out).toContain(
    "src/specs/NativeAstryxFixture.ts: R13 tell is not in NativeAstryxFixture's first release (src/specs/first-release.json) and is not optional",
  );
  expect(result.out).not.toContain('R13 later is not');
  expect(result.out).not.toContain('R13 ask is not');
  fs.rmSync(root, {recursive: true, force: true});
});

test('a fixture that keeps the rules passes', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'platform-rules-'));
  writeTree(root, {
    'src/specs/NativeAstryxFixture.ts': GOOD_SPEC,
    'src/fixture/module.ios.ts':
      "import fixture from '../specs/NativeAstryxFixture';\nexport default fixture;\n",
    'src/index.ts': 'export const a = 1;\n',
  });
  const result = run(['--root', root]);
  expect(result.out).toContain('check:spec-rules: PASS');
  expect(result.status).toBe(0);
  fs.rmSync(root, {recursive: true, force: true});
});

test('a method new since the status rule resolves {status, reason, message} (R11); a shipped one keeps its shape', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-rules-r11-'));
  const header = GOOD_SPEC.split('import {TurboModuleRegistry}')[0];
  writeTree(root, {
    'src/specs/NativeAstryxFiles.ts': `${header}import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';
export type Old = {uri: string; reason: string; message: string};
export type New = {found: boolean; reason: string; message: string};
export type Good = {status: string; found: boolean; reason: string; message: string};
export interface Spec extends TurboModule {
  getConstants(): {version: number};
  writeCache?(request: {name: string}): Promise<Old>;
  statFile?(request: {name: string}): Promise<New>;
  existsFile?(request: {name: string}): Promise<Good>;
}
export default TurboModuleRegistry.get<Spec>('AstryxFiles');
`,
  });
  const result = run(['--root', root]);
  expect(result.status).toBe(1);
  expect(result.out).toContain('R11 statFile is new since the status rule');
  expect(result.out).not.toContain('R11 writeCache');
  expect(result.out).not.toContain('R11 existsFile');
});

test('R15 freezes a shipped string union: growing or shrinking it fails, a new union must be recorded', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'platform-rules-'));
  const view = (union: string) =>
    `/**\n * A view.\n *\n * Owner: x. Platforms: iOS. Since: today. Stability: exploration.\n * Version history: 1 — first release.\n */\nimport type {CodegenTypes, ViewProps} from 'react-native';\nexport interface NativeProps extends ViewProps {\n  look?: CodegenTypes.WithDefault<${union}, 'light'>;\n}\n`;
  writeTree(root, {
    'src/specs/AstryxThingNativeComponent.ts': view(
      "'light' | 'dark' | 'unspecified'",
    ),
    'src/specs/shipped-unions.json': JSON.stringify({
      'AstryxThingNativeComponent.ts#NativeProps.look': ['light', 'dark'],
    }),
    'src/index.ts': 'export const a = 1;\n',
  });
  let result = run(['--root', root]);
  expect(result.status).toBe(1);
  expect(result.out).toContain(
    "R15 AstryxThingNativeComponent.ts#NativeProps.look changed a shipped union (+'unspecified')",
  );
  writeTree(root, {'src/specs/AstryxThingNativeComponent.ts': view("'light'")});
  expect(run(['--root', root]).out).toContain("(-'dark')");
  // An unrecorded union fails until --record-unions adds it; recording never rewrites a recorded entry.
  writeTree(root, {
    'src/specs/shipped-unions.json': '{}',
    'src/specs/AstryxThingNativeComponent.ts': view("'light' | 'dark'"),
  });
  expect(run(['--root', root]).out).toContain(
    'R15 AstryxThingNativeComponent.ts#NativeProps.look is not recorded',
  );
  result = run(['--root', root, '--record-unions']);
  expect(result.out).not.toContain('R15');
  expect(
    JSON.parse(
      fs.readFileSync(path.join(root, 'src/specs/shipped-unions.json'), 'utf8'),
    ),
  ).toEqual({
    'AstryxThingNativeComponent.ts#NativeProps.look': ['light', 'dark'],
  });
  fs.rmSync(root, {recursive: true, force: true});
});

// ---- R16: typed interfaces, doubles and contract suites -------------------------------------------------------------------
/** A fixture package with one entry (`./thing`) that keeps R16; `platform/` is the root the checker reads. */
function doublesFixture(): {base: string; root: string} {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-rules-r16-'));
  const root = path.join(base, 'platform');
  writeTree(base, {
    'package.json': JSON.stringify({
      name: 'fixture',
      exports: {
        '.': './src/index.ts',
        './thing': './platform/src/thing/index.ts',
        './testing': './platform/src/testing/index.ts',
      },
    }),
  });
  writeTree(root, {
    'declarations/thing.json': JSON.stringify({
      schemaVersion: 1,
      capability: 'thing',
      testing: {
        interface: {entry: './thing', name: 'ThingCapabilityModule'},
        double: {entry: './testing', name: 'mockThingCapability'},
        contract: {entry: './testing', name: 'describeThingContract'},
      },
    }),
    'src/capabilities.ts':
      "import type {AstryxThingApi} from './thing/thing';\nexport interface ThingCapabilityModule {\n  readonly AstryxThing: AstryxThingApi;\n  isThingViewAvailable(): boolean;\n}\n",
    'src/thing/thing.ts':
      'export interface AstryxThingApi {\n  isAvailable(): boolean;\n  version(): number | null;\n  poke(): Promise<{ok: true}>;\n}\nexport const AstryxThing: AstryxThingApi = {isAvailable: () => false, version: () => null, poke: async () => ({ok: true})};\n',
    'src/thing/index.ts':
      "export {AstryxThing} from './thing';\nexport type {AstryxThingApi} from './thing';\nexport type {ThingCapabilityModule} from '../capabilities';\nexport function isThingViewAvailable(): boolean {\n  return false;\n}\n",
    'src/testing/doubles.ts':
      "import type {ThingCapabilityModule} from '../capabilities';\nimport type {AstryxThingApi} from '../thing/thing';\nimport {AstryxThing} from '../thing/thing';\nimport {isThingViewAvailable} from '../thing/index';\nexport const mockThing = (overrides?: Partial<AstryxThingApi>): AstryxThingApi => ({...AstryxThing, ...overrides});\nexport function mockThingCapability(): ThingCapabilityModule {\n  return {AstryxThing: mockThing(), isThingViewAvailable};\n}\n",
    'src/contracts/thing.contract.ts':
      'export function describeContract(): void {}\n',
    'src/contracts/index.ts':
      "export {describeContract as describeThingContract} from './thing.contract';\n",
    'src/testing/index.ts':
      "export {mockThing, mockThingCapability} from './doubles';\nexport {describeThingContract} from '../contracts/index';\nconst VIEW_NAMES: Readonly<Record<string, string>> = {\n  ThingView: 'AstryxThingView',\n};\nexport const names = VIEW_NAMES;\n",
  });
  return {base, root};
}

test('R16: a fixture entry with its interface, double, contract and scriptable view passes', () => {
  const {base, root} = doublesFixture();
  const result = run(['--root', root]);
  expect(result.out).toContain('check:spec-rules: PASS');
  expect(result.status).toBe(0);
  fs.rmSync(base, {recursive: true, force: true});
});

test('R16 fails on an object typed inline, a missing object double, a double of the wrong type, a missing testing field and a probe without a view', () => {
  const {base, root} = doublesFixture();
  writeTree(root, {
    // The object loses its named interface and its double; the entry double claims another type; a second entry has no declaration; a new probe has no view.
    'src/thing/thing.ts':
      'export const AstryxThing: {isAvailable(): boolean; version(): number | null} = {isAvailable: () => false, version: () => null};\nexport const AstryxGizmo = {isAvailable: () => false};\n',
    'src/thing/index.ts':
      "export {AstryxGizmo, AstryxThing} from './thing';\nexport type {ThingCapabilityModule} from '../capabilities';\nexport function isGadgetViewAvailable(): boolean {\n  return false;\n}\n",
    'src/testing/doubles.ts':
      "import type {AstryxThingApi} from '../thing/thing';\nexport const mockThing = (): string => 'nope';\nexport function mockThingCapability(): AstryxThingApi {\n  return {} as AstryxThingApi;\n}\n",
    'declarations/other.json': JSON.stringify({
      schemaVersion: 1,
      capability: 'other',
    }),
  });
  const result = run(['--root', root]);
  expect(result.status).toBe(1);
  expect(result.out).toContain(
    'src/thing/thing.ts:1: R16 `AstryxThing` is declared as `{isAvailable(): boolean; version(): number | null}`; a public object is declared as its exported interface `AstryxThingApi`',
  );
  expect(result.out).toContain(
    'src/thing/index.ts: R16 does not export the interface `AstryxThingApi` beside `AstryxThing`',
  );
  expect(result.out).toContain(
    'src/testing/doubles.ts: R16 `mockThing` is not typed as `AstryxThingApi`',
  );
  expect(result.out).toContain(
    'src/thing/thing.ts:2: R16 `AstryxGizmo` is declared as an inferred type; a public object is declared as its exported interface `AstryxGizmoApi`',
  );
  expect(result.out).toContain(
    'src/testing/index.ts: R16 no double `mockGizmo()` for `AstryxGizmo` (src/thing/index.ts)',
  );
  expect(result.out).toContain(
    'src/testing/doubles.ts: R16 `mockThingCapability` returns `AstryxThingApi`; the double returns the entry interface `ThingCapabilityModule`',
  );
  expect(result.out).toContain(
    'declarations/other.json: R16 no `testing` field',
  );
  expect(result.out).toContain(
    "src/thing/index.ts: R16 the probe `isGadgetViewAvailable` has no view in /testing's `views` table",
  );
  fs.rmSync(base, {recursive: true, force: true});
});

test('R16 validates the testing field: {entry, name} with an exports key and an identifier', () => {
  const {base, root} = doublesFixture();
  writeTree(root, {
    'declarations/thing.json': JSON.stringify({
      schemaVersion: 1,
      capability: 'thing',
      testing: [
        {
          interface: {entry: './nope', name: 'Thing Module'},
          double: {entry: './testing', name: 'mockThingCapability'},
          contract: {entry: './testing'},
        },
      ],
    }),
  });
  const result = run(['--root', root]);
  expect(result.status).toBe(1);
  expect(result.out).toContain(
    'declarations/thing.json[0]: R16 testing.interface.name `Thing Module` is not an identifier',
  );
  expect(result.out).toContain(
    'declarations/thing.json[0]: R16 testing.interface.entry `./nope` is not an exports key of the package',
  );
  expect(result.out).toContain(
    'declarations/thing.json[0]: R16 testing.contract is {entry, name}',
  );
  fs.rmSync(base, {recursive: true, force: true});
});
