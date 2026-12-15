// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The navigation capability's JavaScript faces (src/navigation): availability needs both stack views registered; the
 * stack views are the codegen components (the screen face sets `hasHeaderBackTitle` so absent and '' differ); the
 * `/testing` seam replaces and restores them; the names and the capability hint come from `/host`, built from the names
 * the config plugin writes. Native behaviour is the cloud-Mac evidence.
 */
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import {UIManager, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {
  isHeaderSlotHosted,
  isStackHostAvailable,
  isTabsHostAvailable,
  stackHostViews,
  tabsHostViews,
} from './index';
import {setPlatformInfoModuleForTesting} from '../platformInfo/platformInfo';
import type {Spec as PlatformInfoSpec} from '../specs/NativeAstryxPlatformInfo';
import type {StackHostViews, TabsHostViews} from './index';
import {
  HEADER_SLOT_NAME,
  NAVIGATION_CAPABILITY_HINT,
  STACK_HOST_NAME,
  STACK_SCREEN_NAME,
  TAB_ACCESSORY_NAME,
  TAB_SCREEN_NAME,
  TABS_HOST_NAME,
} from '../host';
import {
  resetPlatformRegistryForTesting,
  setNavigationHostViewsForTesting,
} from '../testing/index';
import linkNames from '../capabilityLinkNames.json';
import packages from '../platform-packages.json';

const manager = UIManager as {hasViewManagerConfig: (name: string) => boolean};
const original = manager.hasViewManagerConfig;
afterEach(() => {
  manager.hasViewManagerConfig = original;
  setPlatformInfoModuleForTesting(undefined);
  setNavigationHostViewsForTesting(undefined);
  resetPlatformRegistryForTesting();
});

function register(names: string[]) {
  manager.hasViewManagerConfig = (name: string) => names.includes(name);
}

test('the stack host is available only when both of its views are registered', () => {
  register([]);
  expect(isStackHostAvailable()).toBe(false);
  expect(stackHostViews()).toBeNull();
  resetPlatformRegistryForTesting();
  register([STACK_HOST_NAME]);
  expect(isStackHostAvailable()).toBe(false);
  resetPlatformRegistryForTesting();
  register([STACK_HOST_NAME, STACK_SCREEN_NAME, HEADER_SLOT_NAME]);
  expect(isStackHostAvailable()).toBe(true);
  const views = stackHostViews();
  expect(views).not.toBeNull();
  expect(Object.keys(views!).sort()).toEqual(['HeaderSlot', 'Host', 'Screen']);
  expect(isTabsHostAvailable()).toBe(false);
  resetPlatformRegistryForTesting();
  // A binary without the header slot: the stack works, header subtrees do not show.
  register([STACK_HOST_NAME, STACK_SCREEN_NAME]);
  expect(stackHostViews()?.HeaderSlot).toBeNull();
});

test('header slots are hosted only by a revision-2 header slot; a revision-1 binary gets none', () => {
  register([STACK_HOST_NAME, STACK_SCREEN_NAME, HEADER_SLOT_NAME]);
  const info = (revision: number) =>
    ({
      getConstants: () => ({
        version: 3,
        app: {version: '', build: '', identifier: ''},
        components: [{name: HEADER_SLOT_NAME, revision}],
      }),
    }) as unknown as PlatformInfoSpec;
  setPlatformInfoModuleForTesting(info(1));
  expect(isHeaderSlotHosted()).toBe(false);
  expect(stackHostViews()?.HeaderSlot).toBeNull();
  setPlatformInfoModuleForTesting(info(2));
  expect(isHeaderSlotHosted()).toBe(true);
  expect(stackHostViews()?.HeaderSlot).not.toBeNull();
});

test('the screen face tells an absent back title from an empty one', () => {
  register([STACK_HOST_NAME, STACK_SCREEN_NAME, HEADER_SLOT_NAME]);
  const {Screen} = stackHostViews()!;
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <>
        <Screen routeKey="a" active />
        <Screen routeKey="b" active headerBackTitle="" />
        <Screen routeKey="c" active headerBackTitle="Two" />
      </>,
    );
  });
  const screens = tree.root.findAll(
    node => (node.type as unknown) === STACK_SCREEN_NAME,
  );
  expect(
    screens.map(node => [
      node.props.routeKey,
      node.props.hasHeaderBackTitle,
      node.props.headerBackTitle,
    ]),
  ).toEqual([
    ['a', false, undefined],
    ['b', true, ''],
    ['c', true, 'Two'],
  ]);
  act(() => tree.unmount());
});

test("/testing replaces the stack views and restores the binary's", () => {
  register([]);
  const Stand: StackHostViews = {Host: View, Screen: View, HeaderSlot: View};
  setNavigationHostViewsForTesting({stack: Stand});
  expect(stackHostViews()).toBe(Stand);
  setNavigationHostViewsForTesting({stack: null});
  expect(stackHostViews()).toBeNull();
  setNavigationHostViewsForTesting(undefined);
  expect(stackHostViews()).toBeNull();
});

test('the tabs host is available only when its host and screen views are registered', () => {
  register([TABS_HOST_NAME]);
  expect(isTabsHostAvailable()).toBe(false);
  expect(tabsHostViews()).toBeNull();
  resetPlatformRegistryForTesting();
  register([TABS_HOST_NAME, TAB_SCREEN_NAME, TAB_ACCESSORY_NAME]);
  expect(isTabsHostAvailable()).toBe(true);
  const views = tabsHostViews()!;
  expect(Object.keys(views).sort()).toEqual(['Accessory', 'Host', 'Screen']);
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <views.Host navigatorKey="tabs" selectedRouteKey="a" selectionNonce={1}>
        <views.Screen
          routeKey="a"
          title="Home"
          tabBarIcon={{sf: 'house'}}
          tabBarRepeatedPressBehavior="none"
        />
        <views.Screen
          routeKey="b"
          title="Search"
          tabBarRole="search"
          tabBarSelectionEnabled={false}
        />
        <views.Accessory />
      </views.Host>,
    );
  });
  // The codegen components, under the native names the binary registers.
  expect(
    tree.root.findAll(node => (node.type as unknown) === TABS_HOST_NAME),
  ).toHaveLength(1);
  expect(
    tree.root
      .findAll(node => (node.type as unknown) === TAB_SCREEN_NAME)
      .map(node => node.props.routeKey),
  ).toEqual(['a', 'b']);
  expect(
    tree.root.findAll(node => (node.type as unknown) === TAB_ACCESSORY_NAME),
  ).toHaveLength(1);
  act(() => tree.unmount());
  resetPlatformRegistryForTesting();
  // A binary with the tabs host but not the accessory: the accessory renders nothing.
  register([TABS_HOST_NAME, TAB_SCREEN_NAME]);
  const Accessory = tabsHostViews()!.Accessory;
  act(() => {
    tree = renderer.create(<Accessory />);
  });
  expect(tree.toJSON()).toBeNull();
  act(() => tree.unmount());
});

test("/testing replaces the tabs views and restores the binary's", () => {
  register([]);
  const Stand: TabsHostViews = {Host: View, Screen: View, Accessory: View};
  setNavigationHostViewsForTesting({tabs: Stand});
  expect(tabsHostViews()).toBe(Stand);
  setNavigationHostViewsForTesting(undefined);
  expect(tabsHostViews()).toBeNull();
});

test('the names and the capability hint come from /host, with the names the plugin writes', () => {
  expect([STACK_HOST_NAME, STACK_SCREEN_NAME, HEADER_SLOT_NAME]).toEqual([
    'AstryxStackHost',
    'AstryxStackScreen',
    'AstryxHeaderSlot',
  ]);
  expect([TABS_HOST_NAME, TAB_SCREEN_NAME, TAB_ACCESSORY_NAME]).toEqual([
    'AstryxTabsHost',
    'AstryxTabScreen',
    'AstryxTabAccessory',
  ]);
  expect(NAVIGATION_CAPABILITY_HINT).toContain(packages.core);
  expect(NAVIGATION_CAPABILITY_HINT).toContain(linkNames.podfileHelper);
  expect(NAVIGATION_CAPABILITY_HINT).toContain(linkNames.gradleProperty);
  // The plugin reads the same file (one source).
  expect(
    fs.readFileSync(path.join(__dirname, '../../plugin/index.js'), 'utf8'),
  ).toContain("require('../src/capabilityLinkNames.json')");
});

test("bar item images keep the Preview boundary: loaded through core's icon cache, never a session or file read of their own", () => {
  const source = fs.readFileSync(
    path.join(__dirname, '../../ios/navigation/AstryxNavigationIcon.mm'),
    'utf8',
  );
  expect(source).toContain('[AstryxIconCache mayLoadURI:uri inNamespace:ns]');
  expect(source).toContain('loadURI:uri');
  for (const forbidden of [
    'NSURLSession',
    'sharedSession',
    'dataWithContentsOfURL',
    'imageWithContentsOfFile',
    'imageNamed:',
  ]) {
    expect(source).not.toContain(forbidden);
  }
  const chrome = fs.readFileSync(
    path.join(__dirname, '../../ios/navigation/AstryxStackScreenChrome.mm'),
    'utf8',
  );
  expect(chrome).toContain('[self runtimeNamespace]');
  // The namespace comes from the shared rule (the registry, and a project on a lookup miss inside a project host).
  expect(chrome).toContain('AstryxNavigationRuntimeNamespace(_view)');
  expect(source).toContain('AstryxPlatformRegistry.shared.namespaceForView');
});
