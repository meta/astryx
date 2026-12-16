// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file scripts/generate-contracts.test.ts
 * The contracts file generator (scripts/generate-contracts.mjs): on this package, the committed contracts.json is what a
 * regeneration writes, fits contracts.schema.json, and lists every codegen spec exactly once; on small packages built in
 * a temporary folder, the document carries revisionEpoch 1 and refuses any revision above 1, the entries carry the spec's REVISION, the platform tables' revisions, the props, events, commands
 * and methods, a protocol row appears once its constant exists, the hashes ignore a reworded comment and see a contract
 * change, `--check` fails on a stale file (no drift, claim or hash-baseline rule: no revision bumps), the normaliser ends an arrow-typed alias at its own semicolon, a runtime row's feature table and `--from-probe`, and a
 * document the schema refuses, a spec without REVISION or with a disagreeing
 * history, and two specs of one kind with one native name fail.
 */
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {missingCode} from '../test/codeForm';

const PACKAGE = path.resolve(__dirname, '..');
const SCRIPT = path.join(PACKAGE, 'scripts/generate-contracts.mjs');
const SCHEMA = fs.readFileSync(
  path.join(PACKAGE, 'contracts.schema.json'),
  'utf8',
);

interface Contract {
  readonly name: string;
  readonly kind: 'view' | 'module' | 'protocol' | 'runtime';
  readonly host: boolean;
  readonly capability: string;
  readonly spec: string;
  readonly revision: number;
  readonly platforms: readonly string[];
  readonly revisions: Readonly<Record<string, number>>;
  readonly moduleVersion?: number;
  readonly devOnly?: true;
  readonly specHash: string;
  readonly typesHash: string;
  readonly props?: readonly string[];
  readonly events?: readonly string[];
  readonly commands?: readonly string[];
  readonly methods?: readonly string[];
  readonly features?: Readonly<
    Record<string, string | Readonly<Record<string, string>>>
  >;
}

interface Document {
  readonly schemaVersion: number;
  readonly revisionEpoch?: number;
  readonly package: {readonly name: string; readonly version: string};
  readonly generator: string;
  readonly normalizer: string;
  readonly contracts: Readonly<Record<string, Contract>>;
}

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
    const full = path.join(root, relative);
    fs.mkdirSync(path.dirname(full), {recursive: true});
    fs.writeFileSync(full, text);
  }
}

const readDocument = (root: string): Document =>
  JSON.parse(
    fs.readFileSync(path.join(root, 'contracts.json'), 'utf8'),
  ) as Document;

/** One entry of the generated file; a missing id fails the test where it is read (the lookups are typed as possibly undefined). */
function entry(root: string, id: string): Contract {
  const contract = readDocument(root).contracts[id];
  if (!contract) {
    throw new Error(`${id} is not in ${root}/contracts.json`);
  }
  return contract;
}

function specFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      specFiles(full, out);
    } else if (
      /\.ts$/.test(entry.name) &&
      !/\.(test|typecheck|d)\.ts$/.test(entry.name)
    ) {
      out.push(path.relative(PACKAGE, full).split(path.sep).join('/'));
    }
  }
  return out.sort();
}

const VIEW_SPEC = (
  history: string,
  revision: number,
  extraProp = '',
  aside = 'A view.',
) => `// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ${aside}
 *
 * Owner: fixture. Platforms: iOS, Android. Since: today. Stability: lab.
 * Version history: ${history}.
 */
import {codegenNativeCommands, codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type ThingEvent = Readonly<{reason: string}>;
export type ThingCallback<T = string> = (value: T) => void;

export interface NativeProps extends ViewProps {
  kind?: CodegenTypes.WithDefault<'a' | 'b', 'a'>;
  /** A nested prop; its members are not props of the view. */
  appearance?: Readonly<{
    colorScheme?: string;
    radius?: CodegenTypes.Float;
  }>;${extraProp}
  onOpen?: CodegenTypes.DirectEventHandler<ThingEvent>;
  onClose?: CodegenTypes.BubblingEventHandler<ThingEvent>;
}

interface NativeCommands {
  focus: (viewRef: React.ElementRef<HostComponent<NativeProps>>) => void;
}

export const Commands: NativeCommands = codegenNativeCommands<NativeCommands>({supportedCommands: ['focus']});

export const REVISION = ${revision};

export default codegenNativeComponent<NativeProps>('AstryxThing') as HostComponent<NativeProps>;
`;

const MODULE_SPEC = (
  name: string,
  platforms: string,
  history: string,
  revision: number,
) => `// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A module.
 *
 * Owner: fixture. Platforms: ${platforms}. Since: today. Stability: lab.
 * Version history (getConstants().version): ${history}.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type Result = {status: string; reason: string; message: string};

export interface Spec extends TurboModule {
  getConstants(): {version: number};
  ask?(request: {prompt: string}): Promise<Result>;
}

export const REVISION = ${revision};

export default TurboModuleRegistry.get<Spec>('${name}');
`;

/** A package with core's two revision tables and one capability's registrations. */
function fixture(overrides: Record<string, string> = {}): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'contracts-'));
  write(root, {
    'package.json': JSON.stringify({
      name: '@fixture/platform',
      version: '1.2.3',
    }),
    'contracts.schema.json': SCHEMA,
    'platform/src/specs/AstryxThingNativeComponent.ts': VIEW_SPEC(
      '1 — initial',
      1,
    ),
    'platform/src/specs/NativeAstryxThing.ts': MODULE_SPEC(
      'AstryxThing',
      'iOS, Android',
      '1 — initial',
      1,
    ),
    'platform/src/specs/controls/AstryxDialNativeComponent.ts': VIEW_SPEC(
      '1 — first release',
      1,
    ).replace("'AstryxThing'", "'AstryxDial'"),
    'platform/src/specs/controls/NativeAstryxDial.ts': MODULE_SPEC(
      'AstryxDial',
      'Android (iOS draws its own)',
      '1 — first release',
      1,
    ),
    'platform/contracts/protocols.json': JSON.stringify({
      protocols: [
        {
          name: 'AstryxThingState',
          source: 'src/thing/state.ts',
          revisionConstant: 'ThingStateRevision',
          methods: ['getThingState', 'subscribeThingState'],
        },
      ],
    }),
    // The protocol's source exists from the start; it exports the revision constant only later in the tests.
    'src/thing/state.ts':
      'export function getThingState() { return 1; }\nexport const subscribeThingState = (listener: () => void) => listener;\n',
    'platform/contracts/runtime.json': JSON.stringify({
      runtimes: [
        {
          name: 'Intl',
          revision: 1,
          platforms: ['android', 'ios'],
          source: 'probe 1',
          features: {
            NumberFormat: 'required',
            'NumberFormat.formatToParts': {ios: 'absent', android: 'required'},
            PluralRules: 'absent',
          },
        },
      ],
    }),
    'platform/ios/AstryxPlatformInfoService.mm':
      '// BEGIN COMPONENT REVISIONS\nstatic NSArray *AstryxComponentRevisions(void)\n{\n  return @[\n    @[ @"AstryxThing", @1 ],\n  ];\n}\n// END COMPONENT REVISIONS\n',
    'platform/android/src/main/java/org/astryx/platform/AstryxPlatformInfoWork.kt':
      '    // BEGIN COMPONENT REVISIONS\n    internal val COMPONENT_REVISIONS: List<Pair<String, Int>> =\n        listOf(\n            "AstryxThing" to 1,\n        )\n    // END COMPONENT REVISIONS\n',
    'platform/ios/controls/AstryxPlatformControlsRevisions.mm':
      '[AstryxPlatformRegistry.shared setRevision:(NSInteger)1 forComponent:@"AstryxDial"];\n',
    'platform/android/src/controls/java/org/astryx/platform/controls/AstryxPlatformControlsPackage.kt':
      'const val DIAL_REVISION = 1\nComponentRevision("AstryxDial", DIAL_REVISION)\n',
    ...overrides,
  });
  return root;
}

test('this package: contracts.json is what a regeneration writes, fits the schema, and lists every spec exactly once', () => {
  const result = run(PACKAGE, '--check');
  expect(result.out).toContain('contracts.json is current');
  expect(result.status).toBe(0);
  const document = readDocument(PACKAGE);
  expect(document.schemaVersion).toBe(1);
  expect(document.revisionEpoch).toBe(1);
  expect(document.normalizer).toBe('platform/contracts/normalize.mjs');
  expect(document.package.version).toBe(
    (
      JSON.parse(
        fs.readFileSync(path.join(PACKAGE, 'package.json'), 'utf8'),
      ) as {version: string}
    ).version,
  );
  const entries = Object.entries(document.contracts);
  const specs = entries
    .filter(
      ([, contract]) => contract.kind === 'view' || contract.kind === 'module',
    )
    .map(([, contract]) => contract.spec)
    .sort();
  expect(specs).toEqual(specFiles(path.join(PACKAGE, 'platform/src/specs')));
  expect(new Set(specs).size).toBe(specs.length);
  const ids = entries.map(([id]) => id);
  expect(ids).toEqual([...ids].sort((a, b) => a.localeCompare(b)));
  for (const [id, contract] of entries) {
    expect(id).toBe(`${contract.kind}:${contract.name}`);
    // Contract revisions stay at 1 (revisionEpoch 1): no contract and no binary table counts above it.
    expect(contract.revision).toBe(1);
    // Every spec has a platform that reports it (a spec no binary registers would be a dead contract), at or below the declared revision.
    expect(contract.platforms.length).toBeGreaterThan(0);
    expect(Object.keys(contract.revisions).sort()).toEqual(contract.platforms);
    for (const revision of Object.values(contract.revisions)) {
      expect(revision).toBeLessThanOrEqual(contract.revision);
    }
    if (contract.kind === 'module') {
      expect(contract.moduleVersion).toBe(contract.revision);
    }
    // The spec's REVISION constant is the revision the file carries (a protocol's constant and a runtime's row are its own).
    if (contract.kind === 'view' || contract.kind === 'module') {
      expect(
        fs.readFileSync(path.join(PACKAGE, contract.spec), 'utf8'),
      ).toContain(`export const REVISION = ${contract.revision}`);
    }
    if (contract.kind === 'runtime') {
      expect(Object.keys(contract.features ?? {}).length).toBeGreaterThan(0);
    }
  }
  // The hosts an emulator of the native side implements first.
  const hosts = entries
    .filter(([, contract]) => contract.host)
    .map(([, contract]) => contract.name)
    .sort();
  // A tree without the Preview code (the open package's export) has no project host.
  const previewHost = fs.existsSync(
    path.join(PACKAGE, 'platform/src/specs/preview'),
  )
    ? ['AstryxPreviewHost']
    : [];
  expect(hosts).toEqual(
    expect.arrayContaining([
      'AstryxPresentationHost',
      'AstryxStackHost',
      'AstryxTabsHost',
      ...previewHost,
    ]),
  );
});

test('a fixture package: entries carry the revisions, the platform tables, the names and the kinds; a protocol appears once its constant exists', () => {
  const root = fixture();
  const result = run(root);
  expect(result.out).toContain('contracts.json written (5 contracts)');
  expect(result.status).toBe(0);
  const document = readDocument(root);
  expect(document.package).toEqual({
    name: '@fixture/platform',
    version: '1.2.3',
  });
  expect(Object.keys(document.contracts)).toEqual([
    'module:AstryxDial',
    'module:AstryxThing',
    'runtime:Intl',
    'view:AstryxDial',
    'view:AstryxThing',
  ]);
  const view = entry(root, 'view:AstryxThing');
  expect(view).toMatchObject({
    name: 'AstryxThing',
    kind: 'view',
    host: false,
    capability: 'core',
    spec: 'platform/src/specs/AstryxThingNativeComponent.ts',
    revision: 1,
    // The file says what each binary reports.
    platforms: ['android', 'ios'],
    revisions: {android: 1, ios: 1},
    props: ['appearance', 'kind'],
    events: ['onClose', 'onOpen'],
    commands: ['focus'],
  });
  expect(view.methods).toBeUndefined();
  expect(view.moduleVersion).toBeUndefined();
  expect(view.specHash).toMatch(/^sha256:[0-9a-f]{64}$/);
  expect(view.typesHash).toMatch(/^sha256:[0-9a-f]{64}$/);
  expect(entry(root, 'view:AstryxDial')).toMatchObject({
    capability: 'controls',
    revision: 1,
    platforms: ['android', 'ios'],
    revisions: {android: 1, ios: 1},
  });
  const module = entry(root, 'module:AstryxThing');
  expect(module).toMatchObject({
    kind: 'module',
    host: false,
    revision: 1,
    moduleVersion: 1,
    platforms: ['android', 'ios'],
    revisions: {android: 1, ios: 1},
    methods: ['ask', 'getConstants'],
  });
  expect(module.props).toBeUndefined();
  // A module's platforms come from its header; an aside in parentheses is not a platform.
  expect(entry(root, 'module:AstryxDial')).toMatchObject({
    revision: 1,
    platforms: ['android'],
    revisions: {android: 1},
  });
  // The second run is a no-op and `--check` passes.
  expect(run(root).out).toContain('was current');
  expect(run(root, '--check').status).toBe(0);
  // The protocol row yields an entry only once its source exports the constant (`as const` included); a listed method
  // it lacks is an error, and so is a source that is not in the tree.
  write(root, {
    'src/thing/state.ts':
      'export const ThingStateRevision = 1 as const;\nexport function getThingState() { return 1; }\n',
  });
  const missing = run(root);
  expect(missing.status).toBe(1);
  expect(missing.out).toContain(
    'src/thing/state.ts does not export subscribeThingState',
  );
  write(root, {
    'src/thing/state.ts':
      'export type ThingState = {path: string};\nexport const ThingStateRevision = 1 as const;\nexport function getThingState(): ThingState { return {path: "/"}; }\nexport const subscribeThingState = (listener: () => void) => listener;\n',
  });
  expect(run(root).out).toContain('written (6 contracts)');
  expect(entry(root, 'protocol:AstryxThingState')).toMatchObject({
    kind: 'protocol',
    name: 'AstryxThingState',
    capability: 'core',
    spec: 'src/thing/state.ts',
    revision: 1,
    platforms: ['android', 'ios'],
    revisions: {android: 1, ios: 1},
    methods: ['getThingState', 'subscribeThingState'],
  });
  fs.rmSync(path.join(root, 'src/thing/state.ts'));
  const moved = run(root);
  expect(moved.status).toBe(1);
  expect(moved.out).toContain(
    "platform/contracts/protocols.json: AstryxThingState's source src/thing/state.ts is not in the tree",
  );
  fs.rmSync(root, {recursive: true, force: true});
});

test("a spec whose header says `Stability: dev-only` is flagged devOnly (the frame recorder's kind); every other contract carries no flag", () => {
  const root = fixture({
    'platform/src/specs/NativeAstryxRecorder.ts': MODULE_SPEC(
      'AstryxRecorder',
      'iOS',
      '1 — first release',
      1,
    ).replace('Stability: lab.', 'Stability: dev-only.'),
  });
  expect(run(root).status).toBe(0);
  expect(entry(root, 'module:AstryxRecorder')).toMatchObject({
    kind: 'module',
    devOnly: true,
    platforms: ['ios'],
  });
  expect(entry(root, 'module:AstryxThing').devOnly).toBeUndefined();
  expect(entry(root, 'view:AstryxThing').devOnly).toBeUndefined();
  expect(run(root, '--check').status).toBe(0);
  fs.rmSync(root, {recursive: true, force: true});
});

test('the hashes ignore a reworded comment and see a contract change; a registration-only change moves specHash alone', () => {
  const base = fixture();
  const reworded = fixture({
    'platform/src/specs/AstryxThingNativeComponent.ts': VIEW_SPEC(
      '1 — initial',
      1,
      '',
      'A view, described differently.',
    ),
  });
  const widened = fixture({
    'platform/src/specs/AstryxThingNativeComponent.ts': VIEW_SPEC(
      '1 — initial',
      1,
      '\n  isOn?: boolean;',
    ),
  });
  const registered = fixture({
    'platform/src/specs/AstryxThingNativeComponent.ts': VIEW_SPEC(
      '1 — initial',
      1,
    ).replace("('AstryxThing')", "('AstryxThing', {interfaceOnly: true})"),
  });
  for (const root of [base, reworded, widened, registered]) {
    expect(run(root).status).toBe(0);
  }
  const view = (root: string) => entry(root, 'view:AstryxThing');
  expect(view(reworded).specHash).toBe(view(base).specHash);
  expect(view(reworded).typesHash).toBe(view(base).typesHash);
  expect(view(widened).specHash).not.toBe(view(base).specHash);
  expect(view(widened).typesHash).not.toBe(view(base).typesHash);
  expect(view(widened).props).toEqual(['appearance', 'isOn', 'kind']);
  expect(view(registered).specHash).not.toBe(view(base).specHash);
  expect(view(registered).typesHash).toBe(view(base).typesHash);
  for (const root of [base, reworded, widened, registered]) {
    fs.rmSync(root, {recursive: true, force: true});
  }
});

test('a runtime row is the declaration: sorted feature table, per-platform statuses, row hash; --from-probe replaces the table and keeps the revision (no revision bumps)', () => {
  const root = fixture();
  expect(run(root).status).toBe(0);
  const intl = entry(root, 'runtime:Intl');
  expect(intl).toMatchObject({
    kind: 'runtime',
    host: false,
    name: 'Intl',
    capability: 'core',
    spec: 'platform/contracts/runtime.json',
    revision: 1,
    platforms: ['android', 'ios'],
    revisions: {android: 1, ios: 1},
  });
  expect(Object.keys(intl.features!)).toEqual([
    'NumberFormat',
    'NumberFormat.formatToParts',
    'PluralRules',
  ]);
  expect(intl.features!['NumberFormat.formatToParts']).toEqual({
    android: 'required',
    ios: 'absent',
  });
  expect(intl.typesHash).toBeUndefined();
  expect(intl.methods).toBeUndefined();
  expect(intl.specHash).toMatch(/^sha256:[0-9a-f]{64}$/);
  // The same table from a probe (any key order) leaves the row alone; a changed status moves the hash at the same revision.
  const same = path.join(root, 'probe-same.json');
  fs.writeFileSync(
    same,
    JSON.stringify({
      name: 'Intl',
      source: 'probe 1',
      features: {
        PluralRules: 'absent',
        'NumberFormat.formatToParts': {android: 'required', ios: 'absent'},
        NumberFormat: 'required',
      },
    }),
  );
  expect(run(root, '--from-probe', same).out).toContain(
    'Intl unchanged (revision 1)',
  );
  expect(entry(root, 'runtime:Intl').specHash).toBe(intl.specHash);
  const polyfilled = path.join(root, 'probe-polyfilled.json');
  fs.writeFileSync(
    polyfilled,
    JSON.stringify({
      name: 'Intl',
      source: 'probe 2 on Hermes 0.14',
      features: {
        NumberFormat: 'required',
        'NumberFormat.formatToParts': {android: 'required', ios: 'absent'},
        PluralRules: 'polyfilled',
      },
    }),
  );
  expect(run(root, '--from-probe', polyfilled).out).toContain(
    'Intl updated (revision 1)',
  );
  const bumped = entry(root, 'runtime:Intl');
  expect(bumped.revision).toBe(1);
  expect(bumped.features!.PluralRules).toBe('polyfilled');
  expect(bumped.specHash).not.toBe(intl.specHash);
  expect(
    (
      JSON.parse(
        fs.readFileSync(
          path.join(root, 'platform/contracts/runtime.json'),
          'utf8',
        ),
      ) as {runtimes: Array<{source: string}>}
    ).runtimes[0]!.source,
  ).toBe('probe 2 on Hermes 0.14');
  expect(run(root, '--check').status).toBe(0);
  // A new runtime starts at revision 1; a status outside the vocabulary and a per-platform value naming another platform fail.
  const temporal = path.join(root, 'probe-temporal.json');
  fs.writeFileSync(
    temporal,
    JSON.stringify({
      name: 'Temporal',
      source: 'probe 2',
      platforms: ['ios'],
      features: {Now: 'absent'},
    }),
  );
  expect(run(root, '--from-probe', temporal).out).toContain(
    'Temporal updated (revision 1)',
  );
  expect(entry(root, 'runtime:Temporal')).toMatchObject({
    revision: 1,
    platforms: ['ios'],
    revisions: {ios: 1},
    features: {Now: 'absent'},
  });
  const bad = path.join(root, 'probe-bad.json');
  fs.writeFileSync(
    bad,
    JSON.stringify({
      name: 'Intl',
      source: 'probe 3',
      features: {NumberFormat: 'present'},
    }),
  );
  const badResult = run(root, '--from-probe', bad);
  expect(badResult.status).toBe(1);
  expect(badResult.out).toContain(
    'NumberFormat has status "present", not one of required, absent, polyfilled',
  );
  write(root, {
    'platform/contracts/runtime.json': JSON.stringify({
      runtimes: [
        {
          name: 'Intl',
          revision: 1,
          platforms: ['ios'],
          source: 'x',
          features: {NumberFormat: {android: 'required', ios: 'absent'}},
        },
      ],
    }),
  });
  const mismatch = run(root);
  expect(mismatch.status).toBe(1);
  expect(mismatch.out).toContain(
    'NumberFormat names platforms android, ios, not ios',
  );
  fs.rmSync(root, {recursive: true, force: true});
});

test('the normaliser: an exported alias with an arrow type or a defaulted type parameter ends at its own semicolon', () => {
  const root = fixture();
  expect(run(root).status).toBe(0);
  const view = entry(root, 'view:AstryxThing');
  // Adding an unrelated exported alias after the arrow-typed one changes typesHash (it is seen), and removing the
  // arrow-typed alias changes it too (it is hashed on its own, not as "the rest of the file").
  const spec = VIEW_SPEC('1 — initial', 1);
  write(root, {
    'platform/src/specs/AstryxThingNativeComponent.ts': spec.replace(
      'export interface NativeProps',
      'export type ThingSize = {width: number};\n\nexport interface NativeProps',
    ),
  });
  // The type surface moves under the same revision (no revision bumps): the hashes show it.
  expect(run(root).status).toBe(0);
  const withSize = entry(root, 'view:AstryxThing');
  expect(withSize.typesHash).not.toBe(view.typesHash);
  expect(withSize.props).toEqual(view.props);
  write(root, {
    'platform/src/specs/AstryxThingNativeComponent.ts': spec.replace(
      'export type ThingCallback<T = string> = (value: T) => void;\n',
      '',
    ),
  });
  expect(run(root).status).toBe(0);
  expect(entry(root, 'view:AstryxThing').typesHash).not.toBe(view.typesHash);
  expect(entry(root, 'view:AstryxThing').props).toEqual(view.props);
  fs.rmSync(root, {recursive: true, force: true});
});

test('contract revisions stay at 1: a spec REVISION, a native table row, a protocol constant or a runtime row above 1 fails and writes nothing; the document carries revisionEpoch 1', () => {
  const root = fixture();
  expect(run(root).status).toBe(0);
  expect(readDocument(root).revisionEpoch).toBe(1);
  const cases: Array<[Record<string, string>, string]> = [
    [
      {
        'platform/src/specs/NativeAstryxThing.ts': MODULE_SPEC(
          'AstryxThing',
          'iOS, Android',
          '1 — initial; 2 — `ask`',
          2,
        ),
      },
      'platform/src/specs/NativeAstryxThing.ts: revision 2 is above 1',
    ],
    [
      {
        'platform/ios/AstryxPlatformInfoService.mm':
          '// BEGIN COMPONENT REVISIONS\n  return @[\n    @[ @"AstryxThing", @2 ],\n  ];\n// END COMPONENT REVISIONS\n',
      },
      'view:AstryxThing: ios reports revision 2, above 1',
    ],
    [
      {
        'src/thing/state.ts':
          'export const ThingStateRevision = 2;\nexport function getThingState() { return 1; }\nexport const subscribeThingState = (listener: () => void) => listener;\n',
      },
      'src/thing/state.ts: revision 2 is above 1',
    ],
    [
      {
        'platform/contracts/runtime.json': JSON.stringify({
          runtimes: [
            {
              name: 'Intl',
              revision: 2,
              platforms: ['ios'],
              source: 'x',
              features: {NumberFormat: 'required'},
            },
          ],
        }),
      },
      'platform/contracts/runtime.json (Intl): revision 2 is above 1',
    ],
  ];
  for (const [files, message] of cases) {
    const bumped = fixture(files);
    const result = run(bumped);
    expect(result.status).toBe(1);
    expect(result.out).toContain(message);
    expect(fs.existsSync(path.join(bumped, 'contracts.json'))).toBe(false);
    fs.rmSync(bumped, {recursive: true, force: true});
  }
  fs.rmSync(root, {recursive: true, force: true});
});

test("named contract features: a contract whose hashes moved off the revision-1 baseline needs a features.json change at its current hashes (a declared feature it adds, or noBehaviourChange), and every declared feature is in each platform's native table", () => {
  const root = fixture();
  expect(run(root).status).toBe(0);
  const baseline = {
    contracts: Object.fromEntries(
      Object.entries(readDocument(root).contracts).map(([id, entry]) => [
        id,
        entry.typesHash === undefined
          ? {specHash: entry.specHash}
          : {specHash: entry.specHash, typesHash: entry.typesHash},
      ]),
    ),
  };
  write(root, {'platform/contracts/baseline.json': JSON.stringify(baseline)});
  expect(run(root, '--check').status).toBe(0);
  // The view gains a prop: changed since the baseline, nothing recorded.
  write(root, {
    'platform/src/specs/AstryxThingNativeComponent.ts': VIEW_SPEC(
      '1 — initial',
      1,
      '\n  isOn?: boolean;',
    ),
  });
  const unrecorded = run(root);
  expect(unrecorded.status).toBe(1);
  expect(unrecorded.out).toContain(
    'view:AstryxThing: changed since the revision-1 baseline',
  );
  const generated = JSON.parse(
    spawnSync(
      process.execPath,
      [
        '-e',
        `import(${JSON.stringify(SCRIPT)}).then(m => console.log(JSON.stringify(m.generate(${JSON.stringify(root)}).contracts['view:AstryxThing'])))`,
      ],
      {encoding: 'utf8'},
    ).stdout,
  ) as Contract;
  const change = {
    specHash: generated.specHash,
    typesHash: generated.typesHash,
    adds: ['on-switch'],
  };
  // Declared but in no native table: refused on both platforms.
  write(root, {
    'platform/contracts/features.json': JSON.stringify({
      contracts: {
        'view:AstryxThing': {
          features: {'on-switch': {what: 'isOn'}},
          changes: [change],
        },
      },
    }),
  });
  const untabled = run(root);
  expect(untabled.status).toBe(1);
  expect(untabled.out).toContain(
    'view:AstryxThing: feature on-switch is missing from the ios native feature table',
  );
  expect(untabled.out).toContain(
    'view:AstryxThing: feature on-switch is missing from the android native feature table',
  );
  // In both tables (core's): passes; a native feature the record does not declare is refused.
  write(root, {
    'platform/ios/AstryxPlatformInfoService.mm':
      '// BEGIN COMPONENT REVISIONS\n  return @[\n    @[ @"AstryxThing", @1 ],\n  ];\n// END COMPONENT REVISIONS\n// BEGIN CONTRACT FEATURES\n  return @[ @"AstryxThing.on-switch" ];\n// END CONTRACT FEATURES\n',
    'platform/android/src/main/java/org/astryx/platform/AstryxPlatformInfoWork.kt':
      '    // BEGIN COMPONENT REVISIONS\n        listOf("AstryxThing" to 1)\n    // END COMPONENT REVISIONS\n    // BEGIN CONTRACT FEATURES\n        listOf("AstryxThing.on-switch", "AstryxThing.stray")\n    // END CONTRACT FEATURES\n',
  });
  const stray = run(root);
  expect(stray.status).toBe(1);
  expect(stray.out).toContain(
    'android native feature AstryxThing.stray is not declared',
  );
  write(root, {
    'platform/android/src/main/java/org/astryx/platform/AstryxPlatformInfoWork.kt':
      '    // BEGIN COMPONENT REVISIONS\n        listOf("AstryxThing" to 1)\n    // END COMPONENT REVISIONS\n    // BEGIN CONTRACT FEATURES\n        listOf("AstryxThing.on-switch")\n    // END CONTRACT FEATURES\n',
  });
  expect(run(root).status).toBe(0);
  // The typed vocabulary is written beside the record and held to it by --check.
  const typesFile = path.join(
    root,
    'platform/src/contractFeatures.generated.ts',
  );
  const types = fs.readFileSync(typesFile, 'utf8');
  // Formatted with the settings Prettier finds, so read as code (normalised tokens: test/codeForm.ts).
  expect(
    missingCode(types, [
      "readonly AstryxThing: 'on-switch';",
      "export type ContractFeature = 'AstryxThing.on-switch';",
    ]),
  ).toEqual([]);
  expect(run(root, '--check').status).toBe(0);
  const misspelt = types.replace(
    /(['"])AstryxThing\.on-switch\1/,
    '$1AstryxThing.on-swtich$1',
  );
  expect(misspelt).not.toBe(types);
  fs.writeFileSync(typesFile, misspelt);
  const staleTypes = run(root, '--check');
  expect(staleTypes.status).toBe(1);
  expect(staleTypes.out).toContain(
    'platform/src/contractFeatures.generated.ts is out of date',
  );
  expect(run(root).status).toBe(0);
  // A change with neither a feature nor a reason is refused; noBehaviourChange passes.
  write(root, {
    'platform/contracts/features.json': JSON.stringify({
      contracts: {
        'view:AstryxThing': {
          features: {'on-switch': {what: 'isOn'}},
          changes: [{specHash: change.specHash, typesHash: change.typesHash}],
        },
      },
    }),
  });
  expect(run(root).out).toContain(
    'neither adds a feature nor says noBehaviourChange',
  );
  write(root, {
    'platform/contracts/features.json': JSON.stringify({
      contracts: {
        'view:AstryxThing': {
          features: {'on-switch': {what: 'isOn'}},
          changes: [
            {
              specHash: change.specHash,
              typesHash: change.typesHash,
              noBehaviourChange: 'a prop older binaries ignore',
            },
          ],
        },
      },
    }),
  });
  expect(run(root).status).toBe(0);
  fs.rmSync(root, {recursive: true, force: true});
});

test('--check fails on a stale file; a document the schema refuses, a spec without REVISION or with a history that disagrees, and two specs of one kind with one name fail; `as const` and typed constants are read', () => {
  const stale = fixture({'contracts.json': '{}\n'});
  const staleResult = run(stale, '--check');
  expect(staleResult.status).toBe(1);
  expect(staleResult.out).toContain('contracts.json is out of date');
  expect(fs.readFileSync(path.join(stale, 'contracts.json'), 'utf8')).toBe(
    '{}\n',
  );

  const refused = fixture({
    'contracts.schema.json': SCHEMA.replace(
      '"revision": {\n          "type": "integer",\n          "minimum": 1,',
      '"revision": {\n          "type": "integer",\n          "minimum": 9,',
    ),
  });
  const refusedResult = run(refused);
  expect(refusedResult.status).toBe(1);
  expect(refusedResult.out).toContain('does not fit contracts.schema.json');
  expect(refusedResult.out).toContain('revision: is below 9');

  const unversioned = fixture({
    'platform/src/specs/controls/NativeAstryxDial.ts': MODULE_SPEC(
      'AstryxDial',
      'Android',
      '1 — first release',
      1,
    ).replace(/export const REVISION = 1;\n\n/, ''),
  });
  const unversionedResult = run(unversioned);
  expect(unversionedResult.status).toBe(1);
  expect(unversionedResult.out).toContain(
    'platform/src/specs/controls/NativeAstryxDial.ts exports no REVISION constant',
  );

  const disagreeing = fixture({
    'platform/src/specs/controls/NativeAstryxDial.ts': MODULE_SPEC(
      'AstryxDial',
      'Android',
      '1 — first release; 2 — `ask`',
      1,
    ),
  });
  const disagreeingResult = run(disagreeing);
  expect(disagreeingResult.status).toBe(1);
  expect(disagreeingResult.out).toContain(
    'REVISION is 1 but the Version history ends at 2',
  );

  // `REVISION = 1 as const` and `REVISION: number = 1` are read like the bare form.
  const asConst = fixture({
    'platform/src/specs/controls/NativeAstryxDial.ts': MODULE_SPEC(
      'AstryxDial',
      'Android',
      '1 — first release',
      1,
    ).replace(
      'export const REVISION = 1;',
      'export const REVISION = 1 as const;',
    ),
    'platform/src/specs/NativeAstryxThing.ts': MODULE_SPEC(
      'AstryxThing',
      'iOS, Android',
      '1 — initial',
      1,
    ).replace(
      'export const REVISION = 1;',
      'export const REVISION: number = 1;',
    ),
  });
  expect(run(asConst).status).toBe(0);
  expect(entry(asConst, 'module:AstryxDial').revision).toBe(1);
  expect(entry(asConst, 'module:AstryxThing').revision).toBe(1);

  const twice = fixture({
    'platform/src/specs/controls/AstryxThingAgainNativeComponent.ts': VIEW_SPEC(
      '1 — first release',
      1,
    ),
  });
  const twiceResult = run(twice);
  expect(twiceResult.status).toBe(1);
  expect(twiceResult.out).toContain(
    'two sources declare the same contract: view:AstryxThing',
  );

  for (const root of [
    stale,
    refused,
    unversioned,
    disagreeing,
    asConst,
    twice,
  ]) {
    fs.rmSync(root, {recursive: true, force: true});
  }
});
