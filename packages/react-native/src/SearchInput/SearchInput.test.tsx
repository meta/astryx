// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SearchInput. These tests check what the view tree sets (the drawn field it shares with SearchField, the end slot, the
 * way out and `onCancel`, the native search field and its fallback), and that TextInput `type="search"` keeps the text
 * field's look; not what a device draws.
 */
import React from 'react';
import {Platform, TextInput as RNTextInput, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {
  createRecordingControls,
  RECORDED_NATIVE_TEXT_INPUT,
  restoreControlsPackage,
} from '../../test/nativeControls';
import {renderWithTheme, themedElement} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {AstryxCapabilitiesProvider} from '../platform/capabilities/context';
import type {NativeTextInputProps} from '../platform/presentation/controls';
import {resetPresentationWarnings} from '../platform/presentation/usePresentation';
import {SearchBox} from '../SearchField/internal/SearchBox';
import {TextInput} from '../TextInput/TextInput';
import {TextInputBody} from '../TextInput/TextInput.shared';
import {SearchInput, type SearchInputProps} from './SearchInput';
import {SEARCH_INPUT_CONTRACT} from './SearchInput.contract';
import {examples} from './SearchInput.examples';

jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

function withOS<T>(os: 'ios' | 'android', run: () => T): T {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  const select = jest
    .spyOn(Platform, 'select')
    .mockImplementation(((spec: Record<string, unknown>) =>
      os in spec ? spec[os] : spec.default) as never);
  try {
    return run();
  } finally {
    select.mockRestore();
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
}

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  restoreControlsPackage();
  jest.restoreAllMocks();
  resetPresentationWarnings();
});

function Controlled(
  props: Partial<SearchInputProps> & {onQuery?: (value: string) => void},
) {
  const [value, setValue] = React.useState(props.value ?? '');
  return (
    <SearchInput
      id="search"
      label="Search places"
      {...props}
      value={value}
      onChange={next => {
        setValue(next);
        props.onQuery?.(next);
      }}
    />
  );
}

/** Mounts under the recording controls package (the platform's native text field double), unless `controls` is false. */
function mountNative(
  node: React.ReactElement,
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
        <AstryxCapabilitiesProvider>{node}</AstryxCapabilitiesProvider>,
        {mode: 'light'},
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
const field = (tree: ReactTestRenderer) =>
  tree.root.findAll(node => node.type === RNTextInput)[0]!;
const avatar = <Text testID="avatar">A</Text>;

describe('SearchInput', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('declares its contract: the phone search field, defaults as documented', () => {
    expect(SEARCH_INPUT_CONTRACT.core.hasCancel).toMatchObject({default: true});
    expect(SEARCH_INPUT_CONTRACT.core.presentation).toMatchObject({
      default: 'default',
      values: ['default', 'native'],
    });
    expect(Object.keys(SEARCH_INPUT_CONTRACT.core)).toEqual(
      expect.arrayContaining([
        'label',
        'value',
        'onChange',
        'placeholder',
        'onEnter',
        'onFocus',
        'onBlur',
        'onCancel',
        'cancelLabel',
        'hasCancel',
        'hasPersistentCancel',
        'endContent',
        'isDisabled',
        'hasAutoFocus',
        'presentation',
      ]),
    );
  });

  it('iOS: Cancel replaces the end content while editing, clears, blurs and calls onCancel; the clear button does not cancel', () => {
    withOS('ios', () => {
      const onCancel = jest.fn();
      const onQuery = jest.fn();
      const tree = renderWithTheme(
        <Controlled
          onCancel={onCancel}
          onQuery={onQuery}
          endContent={avatar}
        />,
      );
      act(() => field(tree).props.onFocus());
      expect(queryByTestID(tree.root, 'avatar')).toBeNull();
      act(() => field(tree).props.onChangeText('pier'));
      // Clear: the query empties, the search stays open.
      press(findByTestID(tree.root, 'search-clear'));
      expect(onQuery).toHaveBeenLastCalledWith('');
      expect(onCancel).not.toHaveBeenCalled();
      act(() => field(tree).props.onChangeText('pier'));
      const cancel = tree.root.findAll(
        node =>
          node.props.id === 'search-cancel' &&
          typeof node.props.onClick === 'function',
      )[0]!;
      act(() => cancel.props.onClick());
      expect(onQuery).toHaveBeenLastCalledWith('');
      expect(onCancel).toHaveBeenCalledTimes(1);
    });
  });

  it('hasPersistentCancel keeps the way out while unfocused; hasCancel false offers none', () => {
    withOS('ios', () => {
      // The way out's clip takes touches only while it is shown.
      const kept = renderWithTheme(
        <Controlled hasPersistentCancel endContent={avatar} />,
      );
      expect(
        findByTestID(kept.root, 'search-cancel-clip').props.pointerEvents,
      ).toBe('box-none');
      expect(queryByTestID(kept.root, 'avatar')).toBeNull();
      const none = renderWithTheme(<Controlled hasCancel={false} />);
      act(() => field(none).props.onFocus());
      expect(
        findByTestID(none.root, 'search-cancel-clip').props.pointerEvents,
      ).toBe('none');
    });
  });

  it('a Cancel that is not shown takes no keyboard focus (laid out to measure it, or sliding away); shown, it does', () => {
    withOS('ios', () => {
      // A host the Android keyboard stops on: focusable (a Pressable is unless told otherwise), or accessible (Android
      // makes an accessible view focusable).
      const keyboardStops = (tree: ReactTestRenderer) =>
        findByTestID(tree.root, 'search-cancel-clip').findAll(
          node =>
            typeof node.type === 'string' &&
            typeof node.props.onResponderRelease === 'function' &&
            (node.props.focusable !== false || node.props.accessible === true),
        );
      const tree = renderWithTheme(<Controlled onCancel={() => undefined} />);
      // At rest: Cancel is laid out (to measure its width) but hidden; nothing in it is a keyboard stop.
      expect(
        findByTestID(tree.root, 'search-cancel-clip').props
          .importantForAccessibility,
      ).toBe('no-hide-descendants');
      expect(keyboardStops(tree)).toHaveLength(0);
      // Editing: Cancel shows and is a keyboard stop again.
      act(() => field(tree).props.onFocus());
      expect(
        findByTestID(tree.root, 'search-cancel-clip').props
          .importantForAccessibility,
      ).toBe('auto');
      expect(keyboardStops(tree)).toHaveLength(1);
    });
  });

  it('presentation native: the platform text field in its search style, with the search defaults and the way out', () => {
    withOS('ios', () => {
      const onCancel = jest.fn();
      const onQuery = jest.fn();
      const tree = mountNative(
        <Controlled
          presentation="native"
          onCancel={onCancel}
          onQuery={onQuery}
          endContent={avatar}
        />,
      );
      const hosts = nativeHosts(tree);
      expect(hosts).toHaveLength(1);
      const props = hosts[0]!.props as NativeTextInputProps;
      expect(props).toMatchObject({
        fieldStyle: 'search',
        returnKey: 'search',
        autoCapitalize: 'sentences',
        autoCorrect: false,
        textContentType: 'none',
        hasClear: true,
        placeholder: 'Search',
        accessibilityLabel: 'Search places',
      });
      expect(tree.root.findAll(node => node.type === RNTextInput)).toHaveLength(
        0,
      );
      expect(queryByTestID(tree.root, 'avatar')).not.toBeNull();
      act(() => props.onFocus());
      act(() => props.onChangeText('pier'));
      expect(onQuery).toHaveBeenLastCalledWith('pier');
      const cancel = tree.root.findAll(
        node =>
          node.props.id === 'search-cancel' &&
          typeof node.props.onClick === 'function',
      )[0]!;
      act(() => cancel.props.onClick());
      expect(onQuery).toHaveBeenLastCalledWith('');
      expect(onCancel).toHaveBeenCalledTimes(1);
      expect(queryByTestID(tree.root, 'avatar')).not.toBeNull();
    });
  });

  it('presentation native without a native host falls back to the drawn field (one development warning)', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const tree = mountNative(<Controlled presentation="native" />, false);
    expect(nativeHosts(tree)).toHaveLength(0);
    expect(tree.root.findAllByType(SearchBox)).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('TextInput type="search" (web parity)', () => {
  it('keeps the text field look: no search box, no magnifier or Cancel; the Search key and the search role', () => {
    const tree = renderWithTheme(
      <TextInput
        type="search"
        label="Search mail"
        value=""
        onChange={() => undefined}
      />,
    );
    expect(tree.root.findAllByType(SearchBox)).toHaveLength(0);
    const input = field(tree);
    expect(input.props).toMatchObject({
      enterKeyHint: 'search',
      accessibilityRole: 'search',
    });
    const plain = renderWithTheme(
      <TextInput label="Search mail" value="" onChange={() => undefined} />,
    );
    expect(field(plain).props.enterKeyHint).toBeUndefined();
    expect(field(plain).props.accessibilityRole).toBeUndefined();
    // The same box: the field's styles are the text type's.
    expect(input.props.style).toEqual(field(plain).props.style);
  });

  it('enterKeyHint still wins; tel and url bring up the phone pad and the URL keyboard', () => {
    expect(
      field(
        renderWithTheme(
          <TextInputBody
            type="search"
            enterKeyHint="go"
            label="Search"
            value=""
            onChange={() => undefined}
          />,
        ),
      ).props.enterKeyHint,
    ).toBe('go');
    expect(
      field(
        renderWithTheme(
          <TextInput
            type="tel"
            label="Phone"
            value=""
            onChange={() => undefined}
          />,
        ),
      ).props.keyboardType,
    ).toBe('phone-pad');
    expect(
      field(
        renderWithTheme(
          <TextInput
            type="url"
            label="Site"
            value=""
            onChange={() => undefined}
          />,
        ),
      ).props.keyboardType,
    ).toBe('url');
  });

  it('presentation native keeps the bordered system field for type search (no search style)', () => {
    const tree = mountNative(
      <TextInput
        type="search"
        presentation="native"
        label="Search mail"
        value=""
        onChange={() => undefined}
      />,
    );
    const props = nativeHosts(tree)[0]!.props as NativeTextInputProps;
    expect(props.fieldStyle).not.toBe('search');
    expect(props.returnKey).toBe('search');
  });
});

describe('SearchInput native field colour scheme', () => {
  it("iOS: the native field is told the theme's chrome appearance (a dark-page theme in light appearance: dark); Android: the mode", () => {
    const schemeIn = (theme: 'gothic' | 'neutral', mode: 'light' | 'dark') => {
      createRecordingControls();
      let tree!: ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          themedElement(
            <AstryxCapabilitiesProvider>
              <SearchInput
                label="Search"
                value=""
                onChange={() => undefined}
                presentation="native"
              />
            </AstryxCapabilitiesProvider>,
            {theme, mode},
          ),
        );
      });
      mounted.push(tree);
      const found = nativeHosts(tree);
      expect(found).toHaveLength(1);
      return (found[0]!.props as {colorScheme?: string}).colorScheme;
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
});
