// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The controls' JavaScript seam forwards exactly the tokens the token-reach map lists for the platform
 * (src/theme/tokenReach.data.json): the Button's destructive tint (the theme's error colour) crosses on Android only — iOS
 * draws UIKit's systemRed — and the TextField's filled box (fill, corner radius, inset, field style) crosses on iOS
 * only — Material's outlined field draws its own. Render-model facts over a scripted host.
 */
import React from 'react';
import {Platform} from 'react-native';
import type {HostComponent} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {PlatformAppearanceProvider} from '../index';
import {
  NATIVE_BUTTON_NAME,
  NATIVE_TEXT_FIELD_NAME,
  resetPlatformForTesting,
  setViewRegisteredForTesting,
} from '../testing/index';
import {setNativeForTesting} from '../nativeHandles';
import {NativeButton} from './NativeButton';
import {NativeTextField} from './NativeTextInput';

const BUTTON_HOST = 'AstryxNativeButton' as unknown as HostComponent<object>;
const FIELD_HOST = 'AstryxNativeTextField' as unknown as HostComponent<object>;
const mounted: renderer.ReactTestRenderer[] = [];
const originalOS = Platform.OS;

beforeEach(() => {
  setNativeForTesting({
    NativeButton: BUTTON_HOST,
    NativeTextField: FIELD_HOST,
    NativeTextFieldCommands: {focus: jest.fn(), blur: jest.fn()},
  });
  setViewRegisteredForTesting(NATIVE_BUTTON_NAME, true);
  setViewRegisteredForTesting(NATIVE_TEXT_FIELD_NAME, true);
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  Platform.OS = originalOS;
  resetPlatformForTesting();
});

function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node, {createNodeMock: () => ({})});
  });
  mounted.push(tree);
  return tree;
}

const buttonHost = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(node => node.type === (BUTTON_HOST as unknown))[0]!.props;
const fieldHost = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(node => node.type === (FIELD_HOST as unknown))[0]!.props;

describe('NativeButton', () => {
  it('sends the destructive tint on Android, where the error colour reaches the Material button', () => {
    Platform.OS = 'android';
    const props = buttonHost(
      mount(
        <NativeButton
          label="Delete"
          variant="destructive"
          onPress={jest.fn()}
          tint="#102030"
          tintForeground="#ffffff"
          destructiveTint="#c42b1c"
        />,
      ),
    );
    expect(props).toMatchObject({
      tint: '#102030',
      tintForeground: '#ffffff',
      destructiveTint: '#c42b1c',
    });
  });

  it("does not send it on iOS, where the destructive variant is UIKit's systemRed (the token is not in the map)", () => {
    Platform.OS = 'ios';
    const props = buttonHost(
      mount(
        <NativeButton
          label="Delete"
          variant="destructive"
          onPress={jest.fn()}
          tint="#102030"
          tintForeground="#ffffff"
          destructiveTint="#c42b1c"
        />,
      ),
    );
    expect(props).toMatchObject({tint: '#102030', tintForeground: '#ffffff'});
    expect(props.destructiveTint).toBeUndefined();
  });

  it("sends the provider's element radius by default and 0 (the system's own shape) for cornerStyle system", () => {
    const tree = mount(
      <PlatformAppearanceProvider
        value={{
          colorScheme: 'light',
          themeName: 'astryx',
          accent: '#102030',
          radius: 10,
        }}>
        <NativeButton label="Save" onPress={jest.fn()} />
        <NativeButton label="Save" onPress={jest.fn()} cornerStyle="system" />
        <NativeButton label="Save" onPress={jest.fn()} cornerStyle="theme" />
      </PlatformAppearanceProvider>,
    );
    const [byDefault, system, theme] = tree.root
      .findAll(node => node.type === (BUTTON_HOST as unknown))
      .map(node => node.props.appearance as {radius: number; accent?: unknown});
    expect(byDefault?.radius).toBe(10);
    expect(system).toMatchObject({
      radius: 0,
      colorScheme: 'light',
      themeName: 'astryx',
    });
    expect(system?.accent).toBeDefined();
    expect(theme?.radius).toBe(10);
  });
});

describe('NativeTextField', () => {
  const filled = {
    fieldStyle: 'filled' as const,
    fill: '#eeeeee',
    cornerRadius: 10,
    insetX: 8,
  };

  it("sends the filled box on iOS: the theme's fill, element radius and inset reach the UITextField", () => {
    Platform.OS = 'ios';
    const props = fieldHost(
      mount(
        <NativeTextField
          value=""
          onChangeText={jest.fn()}
          placeholder="Name"
          {...filled}
        />,
      ),
    );
    expect(props).toMatchObject({
      fieldStyle: 'filled',
      fill: '#eeeeee',
      cornerRadius: 10,
      insetX: 8,
    });
  });

  it("sends none of it on Android, where Material's outlined field draws its own box", () => {
    Platform.OS = 'android';
    const props = fieldHost(
      mount(
        <NativeTextField
          value=""
          onChangeText={jest.fn()}
          placeholder="Name"
          {...filled}
          statusTint="#c42b1c"
          status="error"
          tint="#102030"
        />,
      ),
    );
    expect(props).toMatchObject({
      fieldStyle: 'bordered',
      tint: '#102030',
      statusTint: '#c42b1c',
      status: 'error',
    });
    expect(props.fill).toBeUndefined();
    expect(props.cornerRadius).toBeUndefined();
    expect(props.insetX).toBeUndefined();
  });
});
