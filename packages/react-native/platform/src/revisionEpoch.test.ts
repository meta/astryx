// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file platform/src/revisionEpoch.test.ts
 * The revision epoch and named contract features: an epoch-1 binary (AstryxPlatformInfo version 1 with its components in
 * its constants) passes any present revision and answers features from its `contractFeatures` list; an earlier binary
 * keeps the earlier packages' numbers and the caller's frozen rule; a missing feature makes the library refuse
 * (`setOverride(…, {persist: false})` answers `unsupported` and saves nothing) and warns once.
 */
import {AstryxAppearance} from './appearanceOverride/appearanceOverride';
import {CONTRACT_FEATURES} from './contractFeatures.generated';
import {
  binaryRevisionEpoch,
  contractFeatures,
  hasContractFeature,
  meetsRevision,
  resetContractFeatureWarningsForTesting,
  revisionEpochOf,
  warnMissingContractFeature,
} from './revisionEpoch';
import {setPlatformInfoModuleForTesting} from './platformInfo/platformInfo';
import {mockPlatform, resetPlatformForTesting} from './testing';
import type {Spec as PlatformInfoSpec} from './specs/NativeAstryxPlatformInfo';

const info = (constants: Record<string, unknown>) =>
  ({getConstants: () => constants}) as unknown as PlatformInfoSpec;

afterEach(() => {
  resetPlatformForTesting();
  setPlatformInfoModuleForTesting(undefined);
});

test('the epoch: 1 for AstryxPlatformInfo version 1 with components in its constants; 0 for an earlier binary, a missing list or no module', () => {
  expect(revisionEpochOf(info({version: 1, components: []}))).toBe(1);
  expect(
    revisionEpochOf(
      info({
        version: 5,
        components: [{name: 'AstryxStackScreen', revision: 17}],
      }),
    ),
  ).toBe(0);
  expect(revisionEpochOf(info({version: 1}))).toBe(0);
  expect(revisionEpochOf(null)).toBe(0);
  expect(
    revisionEpochOf({
      getConstants: () => {
        throw new Error('bridge');
      },
    } as unknown as PlatformInfoSpec),
  ).toBe(0);
});

test('meetsRevision: an epoch-1 binary passes any present revision; an earlier binary its own count against the threshold', () => {
  setPlatformInfoModuleForTesting(info({version: 1, components: []}));
  expect(binaryRevisionEpoch()).toBe(1);
  expect(meetsRevision(1, 13)).toBe(true);
  expect(meetsRevision(null, 13)).toBe(false);
  expect(meetsRevision(0, 1)).toBe(false);
  // Above 1 is an earlier binary's own count, compared as before.
  expect(meetsRevision(12, 13)).toBe(false);
  expect(meetsRevision(13, 13)).toBe(true);
  setPlatformInfoModuleForTesting(info({version: 5, components: []}));
  expect(binaryRevisionEpoch()).toBe(0);
  expect(meetsRevision(1, 2)).toBe(false);
  expect(meetsRevision(2, 2)).toBe(true);
});

test("named features: an epoch-1 binary answers from its contractFeatures list (none without it); an earlier binary by the caller's frozen rule", () => {
  setPlatformInfoModuleForTesting(
    info({
      version: 1,
      components: [],
      contractFeatures: [
        'AstryxAppearance.persist-false',
        'AstryxStackHost.pop-start',
      ],
    }),
  );
  expect([...(contractFeatures() ?? [])].sort()).toEqual([
    'AstryxAppearance.persist-false',
    'AstryxStackHost.pop-start',
  ]);
  expect(hasContractFeature('AstryxAppearance', 'persist-false')).toBe(true);
  expect(hasContractFeature('AstryxStackHost', 'pop-start')).toBe(true);
  expect(
    hasContractFeature('AstryxAppearance', 'run-override', () => true),
  ).toBe(false);
  setPlatformInfoModuleForTesting(info({version: 1, components: []}));
  expect(hasContractFeature('AstryxAppearance', 'persist-false')).toBe(false);
  setPlatformInfoModuleForTesting(info({version: 5, components: []}));
  expect(
    hasContractFeature('AstryxAppearance', 'persist-false', () => true),
  ).toBe(true);
  expect(hasContractFeature('AstryxAppearance', 'persist-false')).toBe(false);
  expect(
    hasContractFeature('AstryxAppearance', 'persist-false', () => {
      throw new Error('probe');
    }),
  ).toBe(false);
});

test("/testing: the 'current' fakes list every declared feature; `contractFeatures: []` is a binary without any, so persist: false refuses (unsupported) and nothing is saved", async () => {
  mockPlatform({platformInfo: 'current', appearance: 'current'});
  expect(hasContractFeature('AstryxAppearance', 'persist-false')).toBe(true);
  expect(hasContractFeature('AstryxAppearance', 'run-override')).toBe(true);
  expect(hasContractFeature('AstryxStackHost', 'pop-start')).toBe(true);
  expect(
    await AstryxAppearance.setOverride('dark', {persist: false}),
  ).toMatchObject({ok: true});
  resetPlatformForTesting();

  mockPlatform({
    platformInfo: 'current',
    appearance: 'current',
    contractFeatures: [],
  });
  expect(hasContractFeature('AstryxAppearance', 'persist-false')).toBe(false);
  const before = AstryxAppearance.getOverride();
  expect(
    await AstryxAppearance.setOverride('dark', {persist: false}),
  ).toMatchObject({ok: false, reason: 'unsupported'});
  expect(AstryxAppearance.getOverride()).toBe(before);
  expect(AstryxAppearance.getRunOverride()).toBeNull();
});

test('a missing feature warns once per feature and process', () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    resetContractFeatureWarningsForTesting();
    warnMissingContractFeature(
      'AstryxStackHost',
      'pop-start',
      'a popStart listener hears nothing',
    );
    warnMissingContractFeature(
      'AstryxStackHost',
      'pop-start',
      'a popStart listener hears nothing',
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain('AstryxStackHost.pop-start');
  } finally {
    warn.mockRestore();
  }
});

test('the warning names the remedy for its host: rebuild an app, update the host app under Preview', () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const scope = globalThis as {__astryxPreviewPrelude?: unknown};
  try {
    resetContractFeatureWarningsForTesting();
    warnMissingContractFeature(
      'AstryxStackHost',
      'pop-start',
      'a popStart listener hears nothing',
    );
    expect(warn.mock.calls[0]![0]).toContain(
      'Rebuild the app with the current package.',
    );
    resetContractFeatureWarningsForTesting();
    scope.__astryxPreviewPrelude = {version: 1};
    warnMissingContractFeature(
      'AstryxStackHost',
      'pop-start',
      'a popStart listener hears nothing',
    );
    expect(warn.mock.calls[1]![0]).toContain(
      'Update the host app to its current version.',
    );
    expect(warn.mock.calls[1]![0]).not.toContain('Rebuild');
  } finally {
    delete scope.__astryxPreviewPrelude;
    resetContractFeatureWarningsForTesting();
    warn.mockRestore();
  }
});

test('the feature names are typed from platform/contracts/features.json: the generated list is the record, a misspelt name does not compile', () => {
  const record = require('../contracts/features.json') as {
    contracts: Record<string, {features?: Record<string, unknown>}>;
  };
  const declared = Object.entries(record.contracts).flatMap(([id, item]) =>
    Object.keys(item.features ?? {}).map(name => `${id.split(':')[1]}.${name}`),
  );
  expect([...CONTRACT_FEATURES]).toEqual([...new Set(declared)].sort());
  setPlatformInfoModuleForTesting(
    info({
      version: 1,
      components: [],
      contractFeatures: ['AstryxStackHost.pop-start'],
    }),
  );
  // prettier-ignore
  // @ts-expect-error a feature the contract does not declare
  expect(hasContractFeature('AstryxStackHost', 'pop-starts')).toBe(false);
  // prettier-ignore
  // @ts-expect-error a contract with no named features
  expect(hasContractFeature('AstryxPlatformInfo', 'pop-start')).toBe(false);
  expect(hasContractFeature('AstryxStackHost', 'pop-start')).toBe(true);
});
