// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The contract suites (contracts/) against the `/testing` doubles — the first of their two runners (the second is the
 * doc app's on-device runner, against the real modules). Each entry runs twice: over its double (`mock<Entry>Capability`,
 * installed again before every test) and over the absent platform (nothing mocked: every object answers the absent
 * contract). The doubles return the live objects, so the suite's `api` stays valid across restores.
 */
import * as cameraEntry from '../camera/index';
import * as controlsEntry from '../controls/index';
import * as coreEntry from '../index';
import * as mediaEntry from '../media/index';
import * as microphoneEntry from '../microphone/index';
import * as navigationEntry from '../navigation/index';
import * as networkEntry from '../network/index';
import * as pdfEntry from '../pdf/index';
import * as photosEntry from '../photos/index';
import * as storageEntry from '../storage/index';
import * as updatesEntry from '../updates/index';
import * as webEntry from '../web/index';
import {
  CONTRACTS,
  mockCameraCapability,
  mockControlsCapability,
  mockCoreCapability,
  mockMediaCapability,
  mockMicrophoneCapability,
  mockNavigationCapability,
  mockNetworkCapability,
  mockPdfCapability,
  mockPhotosCapability,
  mockPlatform,
  mockStorageCapability,
  mockUpdatesCapability,
  mockWebCapability,
  resetPlatformForTesting,
  setNavigationHostViewsForTesting,
} from './index';
import type {ContractApis, ContractName} from './index';
import type {StackHostViews, TabsHostViews} from '../navigation/types';
import {expectComponent} from '../contracts/shared';
import {jestHarness} from '../contracts/types';

afterEach(() => resetPlatformForTesting());

/** The real entries (what an app imports), as each suite's `api`; the doubles install their fakes underneath. */
const ENTRIES: {readonly [N in ContractName]: ContractApis[N]} = {
  core: coreEntry,
  storage: storageEntry,
  network: networkEntry,
  updates: updatesEntry,
  camera: cameraEntry,
  media: mediaEntry,
  microphone: microphoneEntry,
  web: webEntry,
  pdf: pdfEntry,
  photos: photosEntry,
  controls: controlsEntry,
  navigation: navigationEntry,
};

const DOUBLES: {readonly [N in ContractName]: () => ContractApis[N]} = {
  core: mockCoreCapability,
  storage: mockStorageCapability,
  network: mockNetworkCapability,
  updates: mockUpdatesCapability,
  camera: mockCameraCapability,
  media: mockMediaCapability,
  microphone: mockMicrophoneCapability,
  web: mockWebCapability,
  pdf: mockPdfCapability,
  photos: mockPhotosCapability,
  controls: mockControlsCapability,
  navigation: mockNavigationCapability,
};

for (const name of Object.keys(CONTRACTS) as ContractName[]) {
  describe(`${name} contract over its double`, () => {
    beforeEach(() => {
      DOUBLES[name]();
    });
    // The double of an entry is the entry's own objects over in-memory fakes; the navigation double stands in for the hosts.
    (CONTRACTS[name] as (api: ContractApis[typeof name]) => void)(
      name === 'navigation' ? mockNavigationCapability() : ENTRIES[name],
    );
    resetPlatformForTesting();
  });
  describe(`${name} contract over the absent platform`, () => {
    (CONTRACTS[name] as (api: ContractApis[typeof name]) => void)(
      ENTRIES[name],
    );
  });
}

// A codegen host component is a STRING at runtime (`codegenNativeComponent` returns the registered view name); the Jest
// preset hands out classes, so the suites are run once over string stand-ins — what a device's navigation entry answers.
describe('navigation contract over codegen host components as a device sees them (strings)', () => {
  beforeEach(() => {
    mockPlatform({
      views: {
        AstryxStackHost: true,
        AstryxStackScreen: true,
        AstryxHeaderSlot: true,
        AstryxTabsHost: true,
        AstryxTabScreen: true,
        AstryxTabAccessory: true,
      },
    });
    setNavigationHostViewsForTesting({
      stack: {
        Host: 'AstryxStackHost',
        Screen: 'AstryxStackScreen',
        HeaderSlot: 'AstryxHeaderSlot',
      } as unknown as StackHostViews,
      tabs: {
        Host: 'AstryxTabsHost',
        Screen: 'AstryxTabScreen',
        Accessory: 'AstryxTabAccessory',
      } as unknown as TabsHostViews,
    });
  });
  CONTRACTS.navigation(navigationEntry);
});

test('expectComponent accepts a function, a forwardRef/memo object and a host component name; never null or undefined', () => {
  const harness = jestHarness();
  expectComponent(harness, () => null);
  expectComponent(harness, {$$typeof: Symbol.for('react.forward_ref')});
  expectComponent(harness, 'AstryxPdfView');
  expect(() => expectComponent(harness, null)).toThrow();
  expect(() => expectComponent(harness, undefined)).toThrow();
  expect(() => expectComponent(harness, '')).toThrow();
});
