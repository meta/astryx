// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TextInput's native presentation (platform/presentation): what the library hands the engine's native text box —
 * value, placeholder, keyboard (type and inputMode), content type, return key, capitalization and correction, clear,
 * start icon, loading, read-only and disabled, status colour, tint, mode and the composed accessibility name — the
 * label and status that stay Astryx's, change/focus/submit flow and the InputHandle; the fallback to the default field.
 * Render-model facts: the recorded host stands in for UITextField / TextInputLayout.
 */
import React from 'react';
import {Platform} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import type {InputHandle} from '../contract/base';
import {
  createRecordingControls,
  RECORDED_NATIVE_TEXT_INPUT,
  restoreControlsPackage,
} from '../../test/nativeControls';
import {themedElement} from '../../test/render';
import {textContent} from '../../test/tree';
import {InputGroup} from '../InputGroup/InputGroup';
import {MediaTheme} from '../theme/MediaTheme';
import {AstryxCapabilitiesProvider} from '../platform/capabilities/context';
import type {
  NativePresentationPreference,
  NativeTextInputProps,
} from '../platform/presentation/controls';
import {resetPresentationWarnings} from '../platform/presentation/usePresentation';
import {TextInput} from './TextInput';
import type {TextInputBodyProps} from './TextInput.shared';
import {TextInputBody} from './TextInput.shared';

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  restoreControlsPackage();
  jest.restoreAllMocks();
  resetPresentationWarnings();
});

/** Mounts under the recording controls package (the platform's native TextField double), unless `controls` is false. */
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
      RECORDED_NATIVE_TEXT_INPUT,
  );
function hostProps(tree: ReactTestRenderer): NativeTextInputProps {
  // The recorded host's component instance carries the props the library handed it.
  const found = nativeHosts(tree);
  expect(found).toHaveLength(1);
  return found[0]!.props as NativeTextInputProps;
}
const field = (props: Partial<TextInputBodyProps> = {}) => (
  <TextInputBody
    id="f"
    label="Email"
    value=""
    onChange={() => undefined}
    {...props}
  />
);

describe('TextInput native presentation', () => {
  it('stays the default field unless asked; native, adaptive-native and the provider opt in', () => {
    expect(nativeHosts(mount(field()))).toHaveLength(0);
    expect(
      nativeHosts(mount(field({presentation: 'default'}), 'all')),
    ).toHaveLength(0);
    expect(nativeHosts(mount(field({presentation: 'native'})))).toHaveLength(1);
    expect(
      nativeHosts(mount(field({presentation: 'adaptive-native'}))),
    ).toHaveLength(1);
    expect(
      nativeHosts(mount(field(), {TextInput: 'adaptive-native'})),
    ).toHaveLength(1);
    expect(
      nativeHosts(
        mount(
          <TextInput
            label="Name"
            value=""
            onChange={() => undefined}
            presentation="native"
          />,
        ),
      ),
    ).toHaveLength(1);
  });

  it('maps the field props onto the native box', () => {
    const props = hostProps(
      mount(
        field({
          presentation: 'native',
          type: 'email',
          value: 'a@b.c',
          placeholder: 'you@example.com',
          size: 'lg',
          enterKeyHint: 'send',
          hasClear: true,
          startIcon: 'search',
          isLoading: true,
          hasAutoFocus: true,
        }),
      ),
    );
    expect(props).toMatchObject({
      value: 'a@b.c',
      placeholder: 'you@example.com',
      size: 'lg',
      secureTextEntry: false,
      keyboardType: 'email',
      textContentType: 'emailAddress',
      returnKey: 'send',
      autoCapitalize: 'none',
      autoCorrect: false,
      hasClear: true,
      // The Astryx icon name is resolved to its SF Symbol on the library side (hosts/controls.tsx).
      startSymbolName: 'magnifyingglass',
      isLoading: true,
      editable: true,
      isDisabled: false,
      autoFocus: true,
      colorScheme: 'light',
      testID: 'f',
    });
    expect(props.status).toBeUndefined();
    const password = hostProps(
      mount(
        field({presentation: 'native', type: 'password', inputMode: 'numeric'}),
        undefined,
        'dark',
      ),
    );
    expect(password).toMatchObject({
      secureTextEntry: true,
      textContentType: 'password',
      keyboardType: 'numeric',
      colorScheme: 'dark',
    });
    const words = hostProps(
      mount(
        field({
          presentation: 'native',
          autoCapitalize: 'words',
          hasAutoCorrect: true,
          hasSpellCheck: false,
        }),
      ),
    );
    expect(words).toMatchObject({
      keyboardType: 'default',
      textContentType: 'none',
      autoCapitalize: 'words',
      autoCorrect: true,
      spellCheck: false,
    });
  });

  it('read-only, disabled and status reach the box; the label and message stay Astryx text', () => {
    expect(
      hostProps(mount(field({presentation: 'native', isReadOnly: true}))),
    ).toMatchObject({editable: false, isDisabled: false});
    expect(
      hostProps(mount(field({presentation: 'native', isDisabled: true}))),
    ).toMatchObject({editable: false, isDisabled: true});
    const tree = mount(
      field({
        presentation: 'native',
        status: {type: 'error', message: 'Enter a valid email'},
        statusVariant: 'tooltip',
        description: 'Work address',
      }),
    );
    const props = hostProps(tree);
    expect(props.status).toBe('error');
    expect(props.statusTint).toBeTruthy();
    expect(props.statusTint).not.toBe(props.tint);
    expect(props.accessibilityLabel).toMatch(/Email/);
    const words = textContent(tree.root);
    expect(words).toContain('Email');
    expect(words).toContain('Work address');
    // The OS box has no status icon to carry a tooltip, so the message is drawn below (detached).
    expect(words).toContain('Enter a valid email');
  });

  it('changes, focus, blur and submit flow through; the InputHandle forwards to the native box', () => {
    const onChange = jest.fn();
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    const onEnter = jest.fn();
    const ref = React.createRef<InputHandle>();
    const tree = mount(
      <TextInputBody
        ref={ref}
        label="Email"
        value=""
        onChange={onChange}
        onFocus={onFocus}
        onBlur={onBlur}
        onEnter={onEnter}
        presentation="native"
      />,
    );
    const props = hostProps(tree);
    act(() => props.onChangeText('a'));
    expect(onChange).toHaveBeenCalledWith('a');
    act(() => props.onSubmit());
    expect(onEnter).toHaveBeenCalledTimes(1);
    act(() => ref.current?.focus());
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(ref.current?.isFocused()).toBe(true);
    act(() => ref.current?.blur());
    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(ref.current?.isFocused()).toBe(false);
  });

  it('on a media surface the native box takes the media side (MediaTheme)', () => {
    expect(
      hostProps(
        mount(
          <MediaTheme mode="dark">
            {field({presentation: 'native'})}
          </MediaTheme>,
        ),
      ).colorScheme,
    ).toBe('dark');
    expect(
      hostProps(
        mount(
          <MediaTheme mode="light">
            {field({presentation: 'native'})}
          </MediaTheme>,
          undefined,
          'dark',
        ),
      ).colorScheme,
    ).toBe('light');
  });

  it("iOS: the native field is told the theme's chrome appearance (a dark-page theme in light appearance: dark); Android: the mode", () => {
    const schemeIn = (theme: 'gothic' | 'neutral', mode: 'light' | 'dark') => {
      createRecordingControls();
      let tree!: ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          themedElement(
            <AstryxCapabilitiesProvider>
              {field({presentation: 'native'})}
            </AstryxCapabilitiesProvider>,
            {theme, mode},
          ),
        );
      });
      mounted.push(tree);
      return hostProps(tree).colorScheme;
    };
    expect(schemeIn('gothic', 'light')).toBe('dark');
    expect(schemeIn('gothic', 'dark')).toBe('dark');
    expect(schemeIn('neutral', 'light')).toBe('light');
    expect(schemeIn('neutral', 'dark')).toBe('dark');
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      expect(schemeIn('gothic', 'light')).toBe('light');
    } finally {
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    }
  });

  it('ignores edits when read-only', () => {
    const onChange = jest.fn();
    const props = hostProps(
      mount(field({presentation: 'native', isReadOnly: true, onChange})),
    );
    act(() => props.onChangeText('x'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('falls back to the default field with one warning when no engine is available; stays default in a group', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    expect(
      nativeHosts(
        mount(field({presentation: 'native'}), undefined, 'light', false),
      ),
    ).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(1);
    const grouped = mount(
      <InputGroup label="Search">
        <TextInput
          label="Query"
          value=""
          onChange={() => undefined}
          presentation="native"
        />
      </InputGroup>,
    );
    expect(nativeHosts(grouped)).toHaveLength(0);
  });
});
