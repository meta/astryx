// Copyright (c) Meta Platforms, Inc. and affiliates.

/** `not-linked`: the package is installed, the app did not opt a capability's native code in. */
import {AstryxPlatform} from './platform';
import {setPlatformInfoModuleForTesting} from './platformInfo/platformInfo';
import {
  capabilityLinkState,
  linkedCapabilities,
  linkFailure,
  missingReason,
} from './capabilityLink';
import {RESERVED_CAPABILITIES} from './capabilities';
import type {Spec} from './specs/NativeAstryxPlatformInfo';

const info = (capabilities?: string[], version = 2) =>
  ({
    getConstants: () => ({
      version,
      app: {},
      ...(capabilities ? {capabilities: capabilities.join(',')} : null),
    }),
  }) as unknown as Spec;
afterEach(() => setPlatformInfoModuleForTesting(undefined));

it('is no-module without native platform code (the web, Jest)', () => {
  setPlatformInfoModuleForTesting(null);
  expect(capabilityLinkState('camera')).toBe('no-module');
  expect(missingReason('camera')).toBe('no-module');
});

it('reads the linked capabilities from AstryxPlatformInfo', () => {
  setPlatformInfoModuleForTesting(info(['media', 'web']));
  expect(AstryxPlatform.linkState('media')).toBe('linked');
  expect(AstryxPlatform.linkState('camera')).toBe('not-linked');
  expect(missingReason('camera')).toBe('not-linked');
  expect(
    linkFailure('camera', {ok: false as const, reason: 'no-module'}),
  ).toEqual({ok: false, reason: 'not-linked'});
  expect(
    linkFailure('media', {ok: false as const, reason: 'no-module'}),
  ).toEqual({ok: false, reason: 'no-module'});
});

it('treats a binary without the list as linking every capability only at version 1 (the one revision before the constant)', () => {
  setPlatformInfoModuleForTesting(info(undefined, 1));
  expect(capabilityLinkState('camera')).toBe('linked');
  expect(linkedCapabilities()).toBeNull();
  // Version 2 or later without a list is unreadable (a bad merge, a stray constants object): fail closed, never "everything linked".
  setPlatformInfoModuleForTesting(info(undefined, 2));
  expect(linkedCapabilities()).toBeUndefined();
  expect(capabilityLinkState('camera')).toBe('no-module');
  setPlatformInfoModuleForTesting({
    getConstants: () => ({version: 3, app: {}, components: []}),
  } as unknown as Spec);
  expect(capabilityLinkState('camera')).toBe('no-module');
  expect(capabilityLinkState('media')).toBe('no-module');
  expect(capabilityLinkState('core')).toBe('linked');
  // A non-list `capabilities` at a later version reads the same way.
  setPlatformInfoModuleForTesting({
    getConstants: () => ({version: 3, app: {}, capabilities: 7}),
  } as unknown as Spec);
  expect(capabilityLinkState('camera')).toBe('no-module');
  // A present list keeps linked / not-linked, whatever the version.
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 3,
      app: {},
      components: [],
      capabilities: 'camera',
    }),
  } as unknown as Spec);
  expect(capabilityLinkState('camera')).toBe('linked');
  expect(capabilityLinkState('media')).toBe('not-linked');
});

it('fails closed when the constants cannot be read: no-module for every capability (not the version-1 "no list" case); core stays linked with the module', () => {
  setPlatformInfoModuleForTesting({
    getConstants: () => {
      throw new Error('constants unavailable');
    },
  } as unknown as Spec);
  expect(linkedCapabilities()).toBeUndefined();
  expect(capabilityLinkState('camera')).toBe('no-module');
  expect(capabilityLinkState('core')).toBe('linked');
  expect(missingReason('media')).toBe('no-module');
  expect(
    linkFailure('media', {ok: false as const, reason: 'no-module'}),
  ).toEqual({ok: false, reason: 'no-module'});
  setPlatformInfoModuleForTesting({} as unknown as Spec);
  expect(capabilityLinkState('camera')).toBe('no-module');
  // A present list, as the constant (string) or a list, is read; an empty constant is a core-only binary.
  setPlatformInfoModuleForTesting(info([]));
  expect(linkedCapabilities()).toEqual([]);
  expect(capabilityLinkState('core')).toBe('linked');
  expect(capabilityLinkState('camera')).toBe('not-linked');
  setPlatformInfoModuleForTesting({
    getConstants: () => ({version: 2, capabilities: ['media', 7, 'web']}),
  } as unknown as Spec);
  expect(linkedCapabilities()).toEqual(['media', 'web']);
});

it('answers no-module when the module cannot answer (a throwing getConstants is not the version-1 case)', () => {
  setPlatformInfoModuleForTesting({
    getConstants: () => {
      throw new Error('boom');
    },
  } as unknown as Spec);
  expect(capabilityLinkState('camera')).toBe('no-module');
});

it('navigation links where the binary lists it; its entry is internal (no capability object); the declaration is active and holds no names back', () => {
  setPlatformInfoModuleForTesting(info(['navigation', 'media']));
  expect(capabilityLinkState('navigation')).toBe('linked');
  setPlatformInfoModuleForTesting(info(['media']));
  expect(capabilityLinkState('navigation')).toBe('not-linked');
  expect(missingReason('navigation')).toBe('not-linked');
  setPlatformInfoModuleForTesting(null);
  expect(capabilityLinkState('navigation')).toBe('no-module');
  // The entry stays internal: the library's navigators reach it through `/host`; the router owns `/navigation`.
  expect(AstryxPlatform.capability('navigation')).toBeNull();
  const declaration = require('../declarations/navigation.json') as {
    status?: string;
    reserved?: unknown;
    ios: {privacy: {accessedApiTypes: unknown[]}} & Record<string, unknown>;
    android: Record<string, unknown[]>;
  };
  // Part of core: every app links it, so a binary without it predates the package (the probe stays the same).
  expect(declaration.status).toBe('core');
  // Lane L2 shipped the tabs host: its views are declared by their specs, so nothing is held for a later lane.
  expect(declaration.reserved).toBeUndefined();
  const fs = require('node:fs') as typeof import('node:fs');
  const path = require('node:path') as typeof import('node:path');
  // Its views (stack and tabs) are specs of the package's one codegen library.
  const pkg = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', '..', 'package.json'), 'utf8'),
  ) as {codegenConfig?: {name?: string}};
  expect(pkg.codegenConfig?.name).toBe('AstryxPlatformSpec');
  for (const name of [
    'AstryxStackHost',
    'AstryxStackScreen',
    'AstryxHeaderSlot',
    'AstryxTabsHost',
    'AstryxTabScreen',
    'AstryxTabAccessory',
  ]) {
    expect([
      name,
      fs.existsSync(
        path.join(
          __dirname,
          'specs',
          'navigation',
          `${name}NativeComponent.ts`,
        ),
      ),
    ]).toEqual([name, true]);
  }
  // It declares nothing of its own (the privacy block declares no required-reason API either): the libraries its hosts
  // build on (Material 3 bars, fragments for the stack, AndroidX transitions) are core's, and it declares no
  // permission, component or feature.
  const {privacy, ...iosLists} = declaration.ios;
  expect(
    Object.values(iosLists).every(
      list => Array.isArray(list) && list.length === 0,
    ),
  ).toBe(true);
  expect(privacy.accessedApiTypes).toEqual([]);
  expect(
    Object.values(declaration.android).every(list => list.length === 0),
  ).toBe(true);
  const core = require('../declarations/core.json') as {
    android: {libraries: string[]};
  };
  for (const library of [
    'com.google.android.material:material',
    'androidx.fragment:fragment-ktx',
    'androidx.transition:transition',
  ]) {
    expect([library, core.android.libraries.includes(library)]).toEqual([
      library,
      true,
    ]);
  }
  expect(RESERVED_CAPABILITIES).toEqual([]);
});
