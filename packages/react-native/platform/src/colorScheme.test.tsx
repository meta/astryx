// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `colorScheme` on the containers: `MaterialView` and `PresentationHostView` take an
 * optional `ColorScheme` — `light` or `dark` pins the material, `system` lets it follow the OS — defaulting to the
 * `PlatformAppearanceProvider`'s scheme, else `system`. On the wire `system` is the spec's `unspecified`; `MaterialView`
 * keeps sending `appearance` for a revision-1 binary (which can only pin a mode: the one the OS reports now). Every
 * other styling prop has a default. Render-model facts with the native registry scripted.
 */
import React from 'react';
import {Platform} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {PlatformAppearanceProvider} from './appearance';
import {MaterialView, MATERIAL_VIEW_NAME} from './material/MaterialView';
import {
  NATIVE_PRESENTATION_COMPONENT_NAME,
  NativePresentationHost,
} from './presentation/NativePresentationHost';
import {
  resetPlatformForTesting,
  setNativeForTesting,
  setViewRegisteredForTesting,
} from './testing';

const mounted: renderer.ReactTestRenderer[] = [];
beforeEach(() => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  setNativeForTesting({MaterialView: MATERIAL_VIEW_NAME as never});
  setViewRegisteredForTesting(MATERIAL_VIEW_NAME, true);
  setViewRegisteredForTesting(NATIVE_PRESENTATION_COMPONENT_NAME, true);
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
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

const material = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(node => String(node.type) === MATERIAL_VIEW_NAME)[0]!.props;
const presentation = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(
    node => String(node.type) === NATIVE_PRESENTATION_COMPONENT_NAME,
  )[0]!.props;
const hostProps = {
  kind: 'sheet' as const,
  isPresented: true,
  isModal: true,
  canDismiss: true,
  estimatedSize: {width: 390, height: 400},
  onUserDismiss: jest.fn(),
  onDismissed: jest.fn(),
};

describe('MaterialView colorScheme', () => {
  it('every styling prop has a default: glass, regular, and the colour mode follows the OS (unspecified; appearance pins what the OS reports for an older binary)', () => {
    const props = material(mount(<MaterialView />));
    expect(props).toMatchObject({
      variant: 'glass',
      intensity: 'regular',
      colorScheme: 'unspecified',
      appearance: 'light',
    });
  });

  it('light or dark pins the material; the deprecated appearance prop still pins it', () => {
    expect(material(mount(<MaterialView colorScheme="dark" />))).toMatchObject({
      colorScheme: 'dark',
      appearance: 'dark',
    });
    expect(material(mount(<MaterialView colorScheme="light" />))).toMatchObject(
      {colorScheme: 'light', appearance: 'light'},
    );
    expect(material(mount(<MaterialView appearance="dark" />))).toMatchObject({
      colorScheme: 'dark',
      appearance: 'dark',
    });
    // `colorScheme` wins over the deprecated prop.
    expect(
      material(mount(<MaterialView colorScheme="system" appearance="dark" />)),
    ).toMatchObject({colorScheme: 'unspecified'});
  });

  it('defaults to the PlatformAppearanceProvider’s scheme', () => {
    const dark = mount(
      <PlatformAppearanceProvider
        value={{colorScheme: 'dark', themeName: 'test', radius: 8}}>
        <MaterialView />
      </PlatformAppearanceProvider>,
    );
    expect(material(dark)).toMatchObject({
      colorScheme: 'dark',
      appearance: 'dark',
    });
    const system = mount(
      <PlatformAppearanceProvider
        value={{colorScheme: 'system', themeName: 'test', radius: 8}}>
        <MaterialView />
      </PlatformAppearanceProvider>,
    );
    expect(material(system)).toMatchObject({colorScheme: 'unspecified'});
  });
});

describe('PresentationHostView colorScheme', () => {
  it('is optional: omitted it is the provider’s scheme, else unspecified (the system material follows the OS)', () => {
    expect(
      presentation(
        mount(
          <NativePresentationHost {...hostProps}>
            {null}
          </NativePresentationHost>,
        ),
      ),
    ).toMatchObject({colorScheme: 'unspecified'});
    expect(
      presentation(
        mount(
          <NativePresentationHost {...hostProps} colorScheme="dark">
            {null}
          </NativePresentationHost>,
        ),
      ),
    ).toMatchObject({colorScheme: 'dark'});
    expect(
      presentation(
        mount(
          <NativePresentationHost {...hostProps} colorScheme="system">
            {null}
          </NativePresentationHost>,
        ),
      ),
    ).toMatchObject({colorScheme: 'unspecified'});
    const provided = mount(
      <PlatformAppearanceProvider
        value={{colorScheme: 'light', themeName: 'test', radius: 8}}>
        <NativePresentationHost {...hostProps}>{null}</NativePresentationHost>
      </PlatformAppearanceProvider>,
    );
    expect(presentation(provided)).toMatchObject({
      colorScheme: 'light',
      appearance: expect.objectContaining({colorScheme: 'light'}),
    });
  });
});
