// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Button's native presentation (platform/presentation): what the library hands the engine's native Button — the
 * variant, size, floating hint, icon, loading and disabled states, tint, mode and accessibility — and how presses,
 * links and blocked states behave; the fallback to the default button. Render-model facts: the recorded host stands in
 * for UIButton / MaterialButton; what the OS draws is the platform package's and the simulator's.
 */
import React from 'react';
import {Linking} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {
  createRecordingControls,
  RECORDED_NATIVE_BUTTON,
  restoreControlsPackage,
} from '../../test/nativeControls';
import {themedElement} from '../../test/render';
import {press} from '../../test/tree';
import {ButtonGroup} from '../ButtonGroup/ButtonGroup';
import {MediaTheme} from '../theme/MediaTheme';
import {AstryxCapabilitiesProvider} from '../platform/capabilities/context';
import type {
  NativeButtonHostProps,
  NativePresentationPreference,
} from '../platform/presentation/controls';
import {resetPresentationWarnings} from '../platform/presentation/usePresentation';
import {DropdownMenu} from '../DropdownMenu/DropdownMenu';
import {Button, type ButtonProps} from './Button';

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  restoreControlsPackage();
  jest.restoreAllMocks();
  resetPresentationWarnings();
});

/** Mounts under the recording controls package (the platform's native Button double), unless `controls` is false. */
function mount(
  node: React.ReactElement,
  preference?: NativePresentationPreference,
  mode: 'light' | 'dark' = 'light',
  controls = true,
): ReactTestRenderer {
  if (controls) {
    createRecordingControls();
  } else {
    restoreControlsPackage();
  }
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      themedElement(
        <AstryxCapabilitiesProvider
          {...(preference !== undefined
            ? {nativePresentation: preference}
            : null)}>
          {node}
        </AstryxCapabilitiesProvider>,
        {mode},
      ),
    );
  });
  mounted.push(tree);
  return tree;
}

const nativeHosts = (tree: ReactTestRenderer): ReactTestInstance[] =>
  tree.root.findAll(
    node =>
      (node.type as {displayName?: string}).displayName ===
      RECORDED_NATIVE_BUTTON,
  );
function host(tree: ReactTestRenderer): NativeButtonHostProps {
  const found = nativeHosts(tree);
  expect(found).toHaveLength(1);
  return found[0]!.props as NativeButtonHostProps;
}
function pressHost(tree: ReactTestRenderer): void {
  const props = host(tree);
  act(() => props.onPress());
}
const button = (props: Partial<ButtonProps> = {}) => (
  <Button id="b" label="Save" {...props} />
);

describe('Button native presentation', () => {
  it('a native Button with aria-haspopup alone draws the Astryx button and says the menu word', () => {
    const tree = mount(
      <Button
        id="share"
        label="Share"
        presentation="native"
        aria-haspopup="menu"
        onClick={() => {}}
      />,
    );
    expect(nativeHosts(tree)).toHaveLength(0);
    const node = tree.root.findAll(
      n =>
        typeof n.type === 'string' &&
        n.props.testID === 'share' &&
        n.props.accessibilityRole === 'button',
    )[0]!;
    expect(node.props.accessibilityHint).toBe('Menu');
  });

  it('a menu trigger given aria-expanded draws the Astryx button, which says the state', () => {
    const tree = mount(
      <DropdownMenu
        id="m"
        presentation="popover"
        items={[{label: 'Name'}, {label: 'Date'}]}
        renderTrigger={t => (
          <Button id="sort" label="Sort" presentation="native" {...t} />
        )}
      />,
    );
    expect(nativeHosts(tree)).toHaveLength(0);
    const pressable = () =>
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.testID === 'sort' &&
          node.props.accessibilityRole === 'button',
      )[0]!;
    expect(pressable().props.accessibilityState.expanded).toBe(false);
    expect(pressable().props.accessibilityHint).toBe('Menu');
    press(pressable());
    expect(pressable().props.accessibilityState.expanded).toBe(true);
    expect(
      nativeHosts(
        mount(button({presentation: 'native', 'aria-expanded': false})),
      ),
    ).toHaveLength(0);
    expect(nativeHosts(mount(button({presentation: 'native'})))).toHaveLength(
      1,
    );
  });

  it('hands the engine accessibilityLabel and accessibilityHint in place of the label and the tooltip hint', () => {
    const props = host(
      mount(
        button({
          presentation: 'native',
          label: 'Approve',
          accessibilityLabel: "Approve Ana's request",
          accessibilityHint: 'Gives Ana edit access',
          tooltip: 'Approve',
        }),
      ),
    );
    expect(props).toMatchObject({
      label: 'Approve',
      accessibilityLabel: "Approve Ana's request",
      accessibilityHint: 'Gives Ana edit access',
    });
  });

  it('stays the default button unless asked', () => {
    expect(nativeHosts(mount(button()))).toHaveLength(0);
    expect(
      nativeHosts(mount(button({presentation: 'default'}), 'all')),
    ).toHaveLength(0);
  });

  it('draws the native host for native, adaptive-native and a provider opt-in', () => {
    expect(nativeHosts(mount(button({presentation: 'native'})))).toHaveLength(
      1,
    );
    expect(
      nativeHosts(mount(button({presentation: 'adaptive-native'}))),
    ).toHaveLength(1);
    expect(
      nativeHosts(mount(button(), {Button: 'adaptive-native'})),
    ).toHaveLength(1);
    expect(nativeHosts(mount(button(), 'all'))).toHaveLength(1);
  });

  it('hands the platform control the variant, size, the icon as its SF Symbol, states, width and the floating hint', () => {
    const props = host(
      mount(
        button({
          presentation: 'native',
          variant: 'primary',
          size: 'lg',
          icon: 'check',
          isLoading: true,
          width: 'fill',
          elevation: 'med',
        }),
      ),
    );
    // The Astryx icon name is resolved to its SF Symbol on the library side (hosts/controls.tsx); the control never sees `icon`.
    // While loading, the busy word is the element's value (the platform's button carries no words of its own).
    expect(props).toMatchObject({
      label: 'Save',
      variant: 'primary',
      size: 'lg',
      symbolName: 'checkmark',
      isLoading: true,
      isDisabled: false,
      width: 'fill',
      buttonStyle: 'glass',
      accessibilityRole: 'button',
      accessibilityValue: {text: 'loading'},
      testID: 'b',
      nativeID: 'b',
    });
    expect(props).not.toHaveProperty('icon');
    const plain = host(mount(button({presentation: 'native'})));
    expect(plain).toMatchObject({
      variant: 'secondary',
      size: 'md',
      buttonStyle: 'standard',
      width: 'content',
      isLoading: false,
    });
    expect(plain).not.toHaveProperty('accessibilityValue');
    expect(plain).not.toHaveProperty('symbolName');
  });

  it('tints with the theme accent and error colours and follows the Astryx mode', () => {
    const light = host(mount(button({presentation: 'native'})));
    const dark = host(
      mount(button({presentation: 'native'}), undefined, 'dark'),
    );
    expect(light.colorScheme).toBe('light');
    expect(dark.colorScheme).toBe('dark');
    expect(light.tint).toBeTruthy();
    expect(light.destructiveTint).toBeTruthy();
    expect(light.tint).not.toBe(light.destructiveTint);
  });

  it('on a media surface the native button takes the media side and its tokens (MediaTheme)', () => {
    const plain = host(mount(button({presentation: 'native'})));
    const onDark = host(
      mount(
        <MediaTheme mode="dark">{button({presentation: 'native'})}</MediaTheme>,
      ),
    );
    expect(plain.colorScheme).toBe('light');
    expect(onDark.colorScheme).toBe('dark');
    // MediaTheme's on-dark overrides turn the accent into the on-colour, and the label onto it.
    expect(onDark.tint).not.toBe(plain.tint);
    const onLight = host(
      mount(
        <MediaTheme mode="light">
          {button({presentation: 'native'})}
        </MediaTheme>,
        undefined,
        'dark',
      ),
    );
    expect(onLight.colorScheme).toBe('light');
  });

  it('presses call onClick; disabled and busy presses are ignored unless interruptible', () => {
    const onClick = jest.fn();
    pressHost(mount(button({presentation: 'native', onClick})));
    expect(onClick).toHaveBeenCalledTimes(1);
    pressHost(
      mount(button({presentation: 'native', onClick, isDisabled: true})),
    );
    pressHost(
      mount(button({presentation: 'native', onClick, isLoading: true})),
    );
    expect(onClick).toHaveBeenCalledTimes(1);
    pressHost(
      mount(
        button({
          presentation: 'native',
          onClick,
          isLoading: true,
          isInterruptible: true,
        }),
      ),
    );
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('opens an accepted href as a link; the tooltip becomes the hint', () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const props = host(
      mount(
        button({
          presentation: 'native',
          href: 'https://example.com',
          tooltip: 'Saves the draft',
        }),
      ),
    );
    expect(props.accessibilityRole).toBe('link');
    expect(props.accessibilityHint).toBe('Saves the draft');
    act(() => props.onPress());
    expect(open).toHaveBeenCalledWith('https://example.com');
  });

  it('falls back to the default button with one warning when the platform has no native button; adaptive-native stays silent', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const tree = mount(
      button({presentation: 'native'}),
      undefined,
      'light',
      false,
    );
    expect(nativeHosts(tree)).toHaveLength(0);
    expect(
      tree.root.findAll(
        node => node.props.testID === 'b' && typeof node.type === 'string',
      ).length,
    ).toBeGreaterThan(0);
    expect(warn).toHaveBeenCalledTimes(1);
    mount(button({presentation: 'adaptive-native'}), undefined, 'light', false);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('stays default inside a connected group, which owns its members seams', () => {
    const tree = mount(
      <ButtonGroup label="Actions">
        <Button label="One" presentation="native" />
        <Button label="Two" presentation="native" />
      </ButtonGroup>,
    );
    expect(nativeHosts(tree)).toHaveLength(0);
  });
});
