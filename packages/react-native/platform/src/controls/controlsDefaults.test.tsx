// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native controls' defaults (R1#29, principle 8): `<NativeButton label onPress />` and `<NativeTextField value
 * onChangeText />` are the hello worlds — the styling props default (primary, md, standard, content; core's TextInput
 * defaults), the tint and the colour scheme come from the `PlatformAppearanceProvider`, and the accessible name from
 * the label or placeholder. Render-model facts over a scripted host; the controls themselves are simulator evidence.
 */
import React from 'react';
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

test('NativeButton: label and onPress are enough; the styling props default and the accessible name is the label', () => {
  const tree = mount(<NativeButton label="Save" onPress={jest.fn()} />);
  const host = tree.root.findAll(
    node => node.type === (BUTTON_HOST as unknown),
  )[0]!;
  expect(host.props).toMatchObject({
    title: 'Save',
    variant: 'primary',
    size: 'md',
    buttonStyle: 'standard',
    loading: false,
    enabled: true,
    axLabel: 'Save',
    axLink: false,
    dark: false,
  });
  expect(host.props.tint).toBeUndefined();
  expect(host.props.tintForeground).toBeUndefined();
  expect(host.props.appearance).toEqual({
    colorScheme: '',
    themeName: '',
    radius: 0,
  });
});

test('NativeButton and NativeTextField take the tint and the colour scheme from the PlatformAppearanceProvider; an own prop wins', () => {
  const tree = mount(
    <PlatformAppearanceProvider
      value={{
        colorScheme: 'dark',
        themeName: 'astryx',
        accent: '#102030',
        radius: 8,
      }}>
      <NativeButton label="Save" onPress={jest.fn()} />
      <NativeTextField value="" onChangeText={jest.fn()} placeholder="Name" />
      <NativeTextField
        value=""
        onChangeText={jest.fn()}
        tint="#ff0000"
        colorScheme="light"
        accessibilityLabel="Email"
      />
    </PlatformAppearanceProvider>,
  );
  const button = tree.root.findAll(
    node => node.type === (BUTTON_HOST as unknown),
  )[0]!;
  expect(button.props).toMatchObject({tint: '#102030', dark: true});
  expect(button.props.appearance).toMatchObject({
    colorScheme: 'dark',
    themeName: 'astryx',
    radius: 8,
  });
  const [first, second] = tree.root.findAll(
    node => node.type === (FIELD_HOST as unknown),
  );
  expect(first!.props).toMatchObject({
    tint: '#102030',
    dark: true,
    axLabel: 'Name',
    size: 'md',
    secure: false,
    keyboard: 'default',
    contentType: 'none',
    capitalize: 'sentences',
    autoCorrect: true,
    clearButton: false,
    editable: true,
    enabled: true,
    autoFocus: false,
  });
  expect(second!.props).toMatchObject({
    tint: '#ff0000',
    dark: false,
    axLabel: 'Email',
  });
});
