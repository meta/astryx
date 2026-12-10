// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PasteButton: on iOS 16+ the system paste control (AstryxPasteControl host, mocked) with Button's tokens and the paste
 * delivered through onPaste only; elsewhere (Android, iOS 15, a Preview project) the library Button, which reads the
 * clipboard's text on the tap and classifies it (a URL, else text). Render-model facts; what UIKit draws is the
 * simulator's.
 */
import React from 'react';
import {PixelRatio, Platform, StyleSheet, UIManager} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {AstryxClipboard} from '../../../platform/src/index';
import type {PlatformNative} from '../../../platform/src/testing/index';
import {
  NATIVE_PASTE_CONTROL_NAME,
  resetPlatformForTesting,
  resetPlatformRegistryForTesting,
  setNativeForTesting,
} from '../../../platform/src/testing/index';
import {AstryxProvider} from '../../theme/AstryxProvider';
import {AstryxCapabilitiesProvider} from '../../platform/capabilities/context';
import {neutralTheme} from '../../theme/generated/neutralTheme';
import {
  PasteButton,
  pasteValueFromText,
  resetPasteButtonWarningsForTesting,
} from './PasteButton';

const native = {
  haptics: null,
  clipboard: null,
  SymbolView: null,
  MaterialView: null,
  NativePasteControl: NATIVE_PASTE_CONTROL_NAME,
} as unknown as PlatformNative;
const hosts = (tree: renderer.ReactTestRenderer, type: string) =>
  tree.root.findAll(node => String(node.type) === type);
const mounted: renderer.ReactTestRenderer[] = [];

function mount(
  node: React.ReactElement,
  handles: Partial<PlatformNative> = native,
): renderer.ReactTestRenderer {
  setNativeForTesting(handles);
  resetPlatformRegistryForTesting();
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <AstryxProvider mode="light">{node}</AstryxProvider>,
      {createNodeMock: () => ({})},
    );
  });
  mounted.push(tree);
  return tree;
}

function onIOS(version: string) {
  jest.replaceProperty(Platform, 'OS', 'ios');
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(version);
  jest
    .spyOn(UIManager, 'hasViewManagerConfig')
    .mockImplementation(name => name === NATIVE_PASTE_CONTROL_NAME);
}

beforeEach(() => {
  jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1);
  resetPasteButtonWarningsForTesting();
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
  resetPlatformForTesting();
  delete (globalThis as {__astryxPreviewPrelude?: unknown})
    .__astryxPreviewPrelude;
});

describe('pasteValueFromText (the fallback)', () => {
  it('a URL when accepted and the text is one; else text when accepted; else nothing', () => {
    expect(
      pasteValueFromText(' https://example.com/a?b=1 ', ['url', 'text']),
    ).toEqual({type: 'url', url: 'https://example.com/a?b=1'});
    expect(pasteValueFromText('https://example.com', ['text'])).toEqual({
      type: 'text',
      text: 'https://example.com',
    });
    expect(pasteValueFromText('hello world', ['url', 'text'])).toEqual({
      type: 'text',
      text: 'hello world',
    });
    expect(pasteValueFromText('hello world', ['url'])).toBeNull();
    expect(pasteValueFromText('note:hello', ['url'])).toBeNull();
    expect(pasteValueFromText('anything', ['image'])).toBeNull();
  });
});

describe('PasteButton on iOS 16+: the system paste control', () => {
  it('maps onto the host: accepted types, the variant’s colours, the theme radius, the spoken words, the test id', () => {
    onIOS('17.4');
    const tree = mount(
      <PasteButton
        id="paste"
        variant="primary"
        acceptedTypes={['url', 'image']}
        accessibilityHint="Pastes into Link"
        onPaste={() => undefined}
      />,
    );
    const [host] = hosts(tree, NATIVE_PASTE_CONTROL_NAME);
    expect(host).toBeDefined();
    expect(host!.props).toMatchObject({
      acceptedTypes: ['url', 'image'],
      enabled: true,
      axHint: 'Pastes into Link',
      testID: 'paste-native',
    });
    expect(host!.props.axLabel).toBeUndefined();
    expect(
      tree.root.findAll(
        node =>
          node.props.testID === 'paste' && node.props.nativeID === 'paste',
      ).length,
    ).toBeGreaterThan(0);
    expect(host!.props.foregroundTint).toBeTruthy();
    expect(host!.props.backgroundTint).toBeTruthy();
    expect(host!.props.cornerRadius).toBeGreaterThanOrEqual(0);
  });

  it('a paste reaches onPaste as a typed value; an unknown kind is dropped; nothing reads the clipboard', () => {
    onIOS('16.0');
    const read = jest.spyOn(AstryxClipboard, 'getString');
    const onPaste = jest.fn();
    const tree = mount(
      <PasteButton
        acceptedTypes={['text', 'url', 'image']}
        onPaste={onPaste}
      />,
    );
    const [host] = hosts(tree, NATIVE_PASTE_CONTROL_NAME);
    act(() =>
      host!.props.onPaste({
        nativeEvent: {type: 'text', text: 'hi', uri: '', width: 0, height: 0},
      }),
    );
    act(() =>
      host!.props.onPaste({
        nativeEvent: {
          type: 'url',
          text: 'https://example.com',
          uri: '',
          width: 0,
          height: 0,
        },
      }),
    );
    act(() =>
      host!.props.onPaste({
        nativeEvent: {
          type: 'image',
          text: '',
          uri: 'file:///tmp/a.png',
          width: 20,
          height: 10,
        },
      }),
    );
    act(() =>
      host!.props.onPaste({
        nativeEvent: {type: 'file', text: '', uri: '', width: 0, height: 0},
      }),
    );
    expect(onPaste.mock.calls.map(call => call[0])).toEqual([
      {type: 'text', text: 'hi'},
      {type: 'url', url: 'https://example.com'},
      {type: 'image', uri: 'file:///tmp/a.png', width: 20, height: 10},
    ]);
    expect(read).not.toHaveBeenCalled();
  });

  it('ghost sends no clear fill (a secure control must be visibly filled): UIKit keeps its own', () => {
    onIOS('17.0');
    const tree = mount(
      <PasteButton variant="ghost" onPaste={() => undefined} />,
    );
    expect(
      hosts(tree, NATIVE_PASTE_CONTROL_NAME)[0]!.props.backgroundTint,
    ).toBeUndefined();
  });

  it.each(['light', 'dark'] as const)(
    'Neutral %s: a translucent fill token is sent opaque, composited over the page (UIKit drops a fill’s alpha)',
    mode => {
      onIOS('26.2');
      setNativeForTesting(native);
      resetPlatformRegistryForTesting();
      let tree!: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          <AstryxProvider theme={neutralTheme} mode={mode}>
            <PasteButton size="sm" onPaste={() => undefined} />
          </AstryxProvider>,
          {createNodeMock: () => ({})},
        );
      });
      mounted.push(tree);
      const props = hosts(tree, NATIVE_PASTE_CONTROL_NAME)[0]!.props;
      const colors = neutralTheme[mode].color;
      // Neutral's secondary fill is 6% black (light) / 10% white (dark): sent as its colour over backgroundBody.
      expect(String(colors.neutral)).toMatch(/^#[0-9a-f]{6}(0f|1a)$/i);
      expect(props.backgroundTint).toBe(
        mode === 'light' ? '#e3e3e3' : '#323232',
      );
      expect(props.foregroundTint).toBe(
        mode === 'light' ? '#000000' : '#ffffff',
      );
    },
  );

  it('defaults to text; disabled reaches the control', () => {
    onIOS('18.0');
    const tree = mount(<PasteButton isDisabled onPaste={() => undefined} />);
    expect(hosts(tree, NATIVE_PASTE_CONTROL_NAME)[0]!.props).toMatchObject({
      acceptedTypes: ['text'],
      enabled: false,
    });
  });

  it('size="sm": never laid out below the control’s fitting size (UIKit draws nothing and ignores taps on a smaller one)', () => {
    onIOS('26.2');
    const tree = mount(
      <PasteButton
        size="sm"
        acceptedTypes={['url', 'text']}
        onPaste={() => undefined}
      />,
    );
    const host = () => hosts(tree, NATIVE_PASTE_CONTROL_NAME)[0]!;
    // Before the first report: the estimate (87.33 × 34.33 pt rounded up) is the floor under the token height (sm is
    // 28–32 pt on the shipped themes; Yoga's minHeight wins over a smaller height).
    expect(host().props.style).toMatchObject({minWidth: 88, minHeight: 35});
    // A larger text size reports a larger fitting size: the floor follows it.
    act(() =>
      host().props.onIntrinsicSize({nativeEvent: {width: 104, height: 41}}),
    );
    expect(host().props.style).toMatchObject({
      width: 104,
      minWidth: 104,
      minHeight: 41,
    });
  });

  it('size="lg" and a fill width keep their larger size (only a smaller one is raised)', () => {
    onIOS('26.2');
    const tree = mount(
      <PasteButton size="lg" width="fill" onPaste={() => undefined} />,
    );
    const host = hosts(tree, NATIVE_PASTE_CONTROL_NAME)[0]!;
    act(() =>
      host.props.onIntrinsicSize({nativeEvent: {width: 88, height: 35}}),
    );
    const style = hosts(tree, NATIVE_PASTE_CONTROL_NAME)[0]!.props.style;
    expect(style.alignSelf).toBe('stretch');
    expect(style.width).toBeUndefined();
    expect(style.height).toBeGreaterThanOrEqual(35);
    expect(style.minHeight).toBe(35);
  });
});

describe('PasteButton display and shape on iOS 16+ (AstryxPasteControl revision 2)', () => {
  it('display: iconAndLabel by default, label sends the word-only mode', () => {
    onIOS('26.2');
    const tree = mount(<PasteButton onPaste={() => undefined} />);
    expect(hosts(tree, NATIVE_PASTE_CONTROL_NAME)[0]!.props.displayMode).toBe(
      'iconAndLabel',
    );
    const label = mount(
      <PasteButton display="label" onPaste={() => undefined} />,
    );
    expect(hosts(label, NATIVE_PASTE_CONTROL_NAME)[0]!.props.displayMode).toBe(
      'label',
    );
  });

  it('shape: theme sends the element radius; capsule sends UIKit’s capsule (-1) whatever the theme', () => {
    onIOS('26.2');
    const theme = mount(<PasteButton onPaste={() => undefined} />);
    expect(
      hosts(theme, NATIVE_PASTE_CONTROL_NAME)[0]!.props.cornerRadius,
    ).toBeGreaterThanOrEqual(0);
    const capsule = mount(
      <PasteButton
        display="label"
        shape="capsule"
        size="sm"
        onPaste={() => undefined}
      />,
    );
    expect(hosts(capsule, NATIVE_PASTE_CONTROL_NAME)[0]!.props).toMatchObject({
      cornerRadius: -1,
      displayMode: 'label',
    });
  });

  it('the floor follows the report for the mode asked for: a report for another mode is not used', () => {
    onIOS('26.2');
    const render = (display: 'iconAndLabel' | 'label') => (
      <PasteButton size="sm" display={display} onPaste={() => undefined} />
    );
    const tree = mount(render('label'));
    const host = () => hosts(tree, NATIVE_PASTE_CONTROL_NAME)[0]!;
    // Before a label report: the word-only estimate (its default-text-size fitting size, measured 67 × 35 pt).
    expect(host().props.style).toMatchObject({
      width: 67,
      minWidth: 67,
      minHeight: 35,
    });
    // A late report from the previous (icon-and-label) control is not the word-only control's size.
    act(() =>
      host().props.onIntrinsicSize({
        nativeEvent: {width: 96, height: 35, displayMode: 'iconAndLabel'},
      }),
    );
    expect(host().props.style).toMatchObject({width: 67, minWidth: 67});
    act(() =>
      host().props.onIntrinsicSize({
        nativeEvent: {width: 62, height: 35, displayMode: 'label'},
      }),
    );
    expect(host().props.style).toMatchObject({
      width: 62,
      minWidth: 62,
      minHeight: 35,
    });
    // Back to icon and label: the narrower label report would invalidate the wider control, so the estimate holds until
    // the new control reports.
    act(() =>
      tree.update(
        <AstryxProvider mode="light">{render('iconAndLabel')}</AstryxProvider>,
      ),
    );
    expect(host().props.style).toMatchObject({width: 88, minWidth: 88});
    act(() =>
      host().props.onIntrinsicSize({
        nativeEvent: {width: 90, height: 36, displayMode: 'iconAndLabel'},
      }),
    );
    expect(host().props.style).toMatchObject({
      width: 90,
      minWidth: 90,
      minHeight: 36,
    });
  });

  it('a revision 1 binary (no displayMode in its report, icon and label whatever is asked): its own report is the floor', () => {
    onIOS('26.2');
    const tree = mount(
      <PasteButton display="label" onPaste={() => undefined} />,
    );
    const host = () => hosts(tree, NATIVE_PASTE_CONTROL_NAME)[0]!;
    act(() =>
      host().props.onIntrinsicSize({nativeEvent: {width: 92, height: 35}}),
    );
    expect(host().props.style).toMatchObject({width: 92, minWidth: 92});
  });
});

describe('PasteButton fallback: the library Button reading the clipboard on the tap', () => {
  function pressFallback(tree: renderer.ReactTestRenderer) {
    const pressable = tree.root.find(
      node =>
        typeof node.props.onPress === 'function' &&
        node.props.accessibilityRole === 'button',
    );
    act(() => pressable.props.onPress());
  }

  it('iOS 15 (no UIPasteControl): a Button with the word Paste; a tap reads the text and delivers it typed', async () => {
    onIOS('15.7');
    jest.spyOn(AstryxClipboard, 'isAvailable').mockReturnValue(true);
    jest
      .spyOn(AstryxClipboard, 'getString')
      .mockResolvedValue({ok: true, value: 'https://example.com'});
    const onPaste = jest.fn();
    const tree = mount(
      <PasteButton acceptedTypes={['url', 'text']} onPaste={onPaste} />,
    );
    expect(hosts(tree, NATIVE_PASTE_CONTROL_NAME)).toHaveLength(0);
    pressFallback(tree);
    await act(async () => undefined);
    expect(onPaste).toHaveBeenCalledWith({
      type: 'url',
      url: 'https://example.com',
    });
  });

  it('isPlatformEnabled={false}: the fallback stays enabled and a tap delivers the clipboard’s text (it reads AstryxClipboard itself)', async () => {
    onIOS('17.0');
    jest.spyOn(AstryxClipboard, 'isAvailable').mockReturnValue(true);
    const read = jest
      .spyOn(AstryxClipboard, 'getString')
      .mockResolvedValue({ok: true, value: 'https://example.com/off'});
    const onPaste = jest.fn();
    const tree = mount(
      <AstryxCapabilitiesProvider isPlatformEnabled={false}>
        <PasteButton acceptedTypes={['url', 'text']} onPaste={onPaste} />
      </AstryxCapabilitiesProvider>,
    );
    expect(hosts(tree, NATIVE_PASTE_CONTROL_NAME)).toHaveLength(0);
    const pressable = tree.root.find(
      node =>
        node.props.accessibilityRole === 'button' &&
        node.props.accessibilityState !== undefined,
    );
    expect(pressable.props.accessibilityState.disabled).toBeFalsy();
    pressFallback(tree);
    await act(async () => undefined);
    expect(read).toHaveBeenCalledTimes(1);
    expect(onPaste).toHaveBeenCalledWith({
      type: 'url',
      url: 'https://example.com/off',
    });
  });

  it('isPlatformEnabled={false} without the AstryxClipboard module: disabled (nothing could be read)', () => {
    onIOS('17.0');
    const tree = mount(
      <AstryxCapabilitiesProvider isPlatformEnabled={false}>
        <PasteButton onPaste={() => undefined} />
      </AstryxCapabilitiesProvider>,
    );
    const pressable = tree.root.find(
      node =>
        node.props.accessibilityRole === 'button' &&
        node.props.accessibilityState !== undefined,
    );
    expect(pressable.props.accessibilityState.disabled).toBe(true);
  });

  it('a Preview project never gets the system control; a refused read pastes nothing', async () => {
    onIOS('17.0');
    (globalThis as {__astryxPreviewPrelude?: unknown}).__astryxPreviewPrelude =
      {version: 1};
    jest.spyOn(AstryxClipboard, 'isAvailable').mockReturnValue(true);
    jest.spyOn(AstryxClipboard, 'getString').mockResolvedValue({
      ok: false,
      reason: 'not-allowed',
      message: 'Declined',
    });
    const onPaste = jest.fn();
    const tree = mount(<PasteButton onPaste={onPaste} />);
    expect(hosts(tree, NATIVE_PASTE_CONTROL_NAME)).toHaveLength(0);
    pressFallback(tree);
    await act(async () => undefined);
    expect(onPaste).not.toHaveBeenCalled();
  });

  it.each([
    ['iconAndLabel', 'paste'],
    ['label', undefined],
  ] as const)(
    'Android, display=%s: the Button with the paste glyph and the word, or the word only',
    (display, icon) => {
      jest.replaceProperty(Platform, 'OS', 'android');
      jest.spyOn(AstryxClipboard, 'isAvailable').mockReturnValue(true);
      const tree = mount(
        <PasteButton display={display} onPaste={() => undefined} />,
      );
      const [button] = tree.root.findAll(
        node => node.props.label === 'Paste' && typeof node.type === 'function',
      );
      expect(button!.props.icon).toBe(icon);
      const pressable = tree.root.find(
        node =>
          node.props.accessibilityRole === 'button' &&
          node.props.accessibilityState !== undefined,
      );
      expect(pressable.props.accessibilityLabel).toBe('Paste');
    },
  );

  it('shape="capsule" in the fallback: fully rounded ends (the Astryx button), whatever the theme radius', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.spyOn(AstryxClipboard, 'isAvailable').mockReturnValue(true);
    const radius = (tree: renderer.ReactTestRenderer) => {
      const pressable = tree.root.find(
        node =>
          node.props.accessibilityRole === 'button' &&
          node.props.accessibilityState !== undefined,
      );
      return StyleSheet.flatten(pressable.props.style).borderRadius as number;
    };
    const capsule = mount(
      <PasteButton
        display="label"
        shape="capsule"
        size="sm"
        onPaste={() => undefined}
      />,
    );
    expect(radius(capsule)).toBeGreaterThanOrEqual(9999);
    const theme = mount(
      <PasteButton display="label" size="sm" onPaste={() => undefined} />,
    );
    expect(radius(theme)).toBeLessThan(100);
  });

  it('Android: image-only cannot paste here, so the button is disabled and a development warning says why', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.spyOn(AstryxClipboard, 'isAvailable').mockReturnValue(true);
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const tree = mount(
      <PasteButton acceptedTypes={['image']} onPaste={() => undefined} />,
    );
    const pressable = tree.root.find(
      node =>
        node.props.accessibilityRole === 'button' &&
        node.props.accessibilityState !== undefined,
    );
    expect(pressable.props.accessibilityState.disabled).toBe(true);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/needs iOS 16/);
  });
});
