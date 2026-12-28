// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native controls as the library draws them over the controls package (hosts/controls.tsx), its views mocked:
 * probes (a registered view manager on iOS or Android, none in Jest), the library Button's mapping onto
 * AstryxNativeButton (title, variant, size, glass hint, SF Symbol, states, tint, mode, press slop, accessibility per
 * platform), sizing from the reported fitting size, and press delivery; the TextInput box's mapping onto
 * AstryxNativeTextField (keyboard, content type, status tint, SF Symbol), controlled text with event counts, focus/blur
 * commands behind the InputHandle. Render-model facts; what UIKit and Material draw is the simulator's and the Android build's.
 */
import React from 'react';
import {
  I18nManager,
  PixelRatio,
  Platform,
  StyleSheet,
  UIManager,
} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {PRESS_SLOP} from '../../../platform/src/host';
import {Button} from '../../Button/Button';
import {TextInput} from '../../TextInput/TextInput';
import {AstryxProvider} from '../../theme/AstryxProvider';
import {iosDefaultTheme} from '../../themes/iosDefault/iosDefaultTheme';
import {isNativeControlAvailable} from './controls';
import {Slider, type SliderSingleProps} from '../../Slider/Slider';
import {
  NATIVE_BUTTON_NAME,
  NATIVE_SEGMENTED_CONTROL_NAME,
  NATIVE_SLIDER_NAME,
  NATIVE_TEXT_FIELD_NAME,
} from '../../../platform/src/testing/index';
import {SegmentedControl} from '../../SegmentedControl/SegmentedControl';
import {SegmentedControlItem} from '../../SegmentedControl/SegmentedControlItem';
import {AstryxCapabilitiesProvider} from '../capabilities/context';
import type {PlatformNative} from '../../../platform/src/nativeTypes';
import {
  resetPlatformForTesting,
  resetPlatformRegistryForTesting,
} from '../../../platform/src/testing/index';
import {setNativeForTesting} from '../../../platform/src/nativeHandles';

/** Lays mocked handles over the platform's (its objects and the controls package read them at each call). */
function withNative(native: Partial<PlatformNative>) {
  setNativeForTesting(native);
  resetPlatformRegistryForTesting();
}
afterEach(() => resetPlatformForTesting());

const mounted: renderer.ReactTestRenderer[] = [];
function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    // Host views get an instance, so the field's commands have a view to address.
    tree = renderer.create(node, {createNodeMock: () => ({})});
  });
  mounted.push(tree);
  return tree;
}
beforeEach(() => {
  // The default text size (React Native's Jest window reports a font scale of 2).
  jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1);
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
});

const textFieldCommands = {focus: jest.fn(), blur: jest.fn()};
const sliderCommands = {restoreValue: jest.fn()};
const segmentedCommands = {restoreSelectedIndex: jest.fn()};
const native = {
  haptics: null,
  clipboard: null,
  SymbolView: null,
  MaterialView: null,
  NativeButton: NATIVE_BUTTON_NAME,
  NativeTextField: NATIVE_TEXT_FIELD_NAME,
  NativeTextFieldCommands: textFieldCommands,
  NativeSlider: NATIVE_SLIDER_NAME,
  NativeSliderCommands: sliderCommands,
  NativeSegmentedControl: NATIVE_SEGMENTED_CONTROL_NAME,
  NativeSegmentedControlCommands: segmentedCommands,
} as unknown as PlatformNative;
const registerViews = (names: string[]) =>
  jest
    .spyOn(UIManager, 'hasViewManagerConfig')
    .mockImplementation(name => names.includes(name));
const hosts = (tree: renderer.ReactTestRenderer, type: string) =>
  tree.root.findAll(node => String(node.type) === type);
const os = (value: 'ios' | 'android') =>
  jest.replaceProperty(Platform, 'OS', value);

function inApp(
  node: React.ReactElement,
  handles: Partial<PlatformNative> | null = native,
  mode: 'light' | 'dark' = 'light',
) {
  if (handles !== null) {
    withNative(handles);
  }
  return <AstryxProvider mode={mode}>{node}</AstryxProvider>;
}

describe('controls probes', () => {
  it('is unavailable in Jest by default, so Button keeps the default control', () => {
    resetPlatformRegistryForTesting();
    expect(isNativeControlAvailable('Button')).toBe(false);
    const tree = mount(
      inApp(<Button label="Save" presentation="adaptive-native" />, null),
    );
    expect(hosts(tree, NATIVE_BUTTON_NAME)).toHaveLength(0);
  });

  it('supports Button where its view manager is registered, on iOS and Android', () => {
    registerViews([NATIVE_BUTTON_NAME]);
    for (const platform of ['ios', 'android'] as const) {
      os(platform);
      withNative(native);
      expect(isNativeControlAvailable('Button')).toBe(true);
      expect(isNativeControlAvailable('TextInput')).toBe(false);
      expect(isNativeControlAvailable('Slider')).toBe(false);
    }
  });
});

describe('native Button mapping', () => {
  beforeEach(() => {
    registerViews([NATIVE_BUTTON_NAME]);
  });

  it('maps the Astryx props onto the iOS host, with the SF Symbol and UIButton accessibility', () => {
    os('ios');
    const tree = mount(
      inApp(
        <Button
          id="b"
          label="Delete"
          variant="destructive"
          size="sm"
          icon="trash"
          elevation="low"
          isLoading
          tooltip="Deletes it"
          presentation="native"
        />,
      ),
    );
    const [host] = hosts(tree, NATIVE_BUTTON_NAME);
    expect(host!.props).toMatchObject({
      title: 'Delete',
      variant: 'destructive',
      size: 'sm',
      buttonStyle: 'glass',
      systemImage: 'trash',
      loading: true,
      enabled: true,
      dark: false,
      pressSlop: PRESS_SLOP,
      axLabel: 'Delete',
      axHint: 'Deletes it',
      axLink: false,
      axBusy: true,
      testID: 'b',
    });
    // iOS keeps the system red for destructive; the host view itself is not an accessibility element.
    expect(host!.props.destructiveTint).toBeUndefined();
    expect(host!.props.accessible).toBeUndefined();
    expect(host!.props.tint).toBeTruthy();
  });

  it('on Android uses the standard accessibility props and the theme error colour, and draws no icon', () => {
    os('android');
    const tree = mount(
      inApp(
        <Button
          label="Delete"
          variant="destructive"
          icon="trash"
          isDisabled
          presentation="native"
        />,
        undefined,
        'dark',
      ),
    );
    const [host] = hosts(tree, NATIVE_BUTTON_NAME);
    expect(host!.props).toMatchObject({
      enabled: false,
      dark: true,
      accessible: true,
      accessibilityRole: 'button',
      accessibilityLabel: 'Delete',
      accessibilityState: {disabled: true, busy: false},
    });
    expect(host!.props.systemImage).toBeUndefined();
    expect(host!.props.destructiveTint).toBeTruthy();
  });

  it('sizes the view from the reported fitting size; fill keeps the stretch and takes only the height', () => {
    os('ios');
    const tree = mount(inApp(<Button label="Save" presentation="native" />));
    let [host] = hosts(tree, NATIVE_BUTTON_NAME);
    expect(StyleSheet.flatten(host!.props.style)).toMatchObject({height: 35});
    act(() =>
      host!.props.onIntrinsicSize({nativeEvent: {width: 72, height: 35}}),
    );
    [host] = hosts(tree, NATIVE_BUTTON_NAME);
    expect(StyleSheet.flatten(host!.props.style)).toMatchObject({
      width: 72,
      height: 35,
      maxWidth: '100%',
    });
    const fill = mount(
      inApp(<Button label="Save" width="fill" presentation="native" />),
    );
    const [filled] = hosts(fill, NATIVE_BUTTON_NAME);
    act(() =>
      filled!.props.onIntrinsicSize({nativeEvent: {width: 72, height: 35}}),
    );
    const style = StyleSheet.flatten(
      hosts(fill, NATIVE_BUTTON_NAME)[0]!.props.style,
    );
    expect(style.width).toBeUndefined();
    expect(style).toMatchObject({height: 35, alignSelf: 'stretch'});
  });

  it('a later mount of the same button starts at the size it reported, not the estimate (no settle a frame later)', () => {
    os('ios');
    const first = mount(
      inApp(
        <Button label="Press me" variant="primary" presentation="native" />,
      ),
    );
    expect(
      StyleSheet.flatten(hosts(first, NATIVE_BUTTON_NAME)[0]!.props.style),
    ).toMatchObject({width: 35 + 8 * 8, height: 35});
    act(() =>
      hosts(first, NATIVE_BUTTON_NAME)[0]!.props.onIntrinsicSize({
        nativeEvent: {width: 95, height: 35},
      }),
    );
    act(() => first.unmount());
    // Drawn again (a Default | Native switch): exact from its first render.
    const again = mount(
      inApp(
        <Button label="Press me" variant="primary" presentation="native" />,
      ),
    );
    expect(
      StyleSheet.flatten(hosts(again, NATIVE_BUTTON_NAME)[0]!.props.style),
    ).toMatchObject({width: 95, height: 35});
    // Another label is another size: the estimate until it reports.
    const other = mount(
      inApp(<Button label="Save" variant="primary" presentation="native" />),
    );
    expect(
      StyleSheet.flatten(hosts(other, NATIVE_BUTTON_NAME)[0]!.props.style),
    ).toMatchObject({width: 35 + 4 * 8, height: 35});
  });

  it('the estimate before the first report scales with the text size', () => {
    os('ios');
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1.5);
    const tree = mount(
      inApp(<Button label="Save" size="lg" presentation="native" />),
    );
    expect(
      StyleSheet.flatten(hosts(tree, NATIVE_BUTTON_NAME)[0]!.props.style),
    ).toMatchObject({height: 77});
  });

  it('delivers a native press to onClick', () => {
    os('ios');
    const onClick = jest.fn();
    const tree = mount(
      inApp(<Button label="Save" presentation="native" onClick={onClick} />),
    );
    act(() =>
      hosts(tree, NATIVE_BUTTON_NAME)[0]!.props.onNativePress({
        nativeEvent: {count: 1},
      }),
    );
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe('native TextInput mapping', () => {
  beforeEach(() => {
    registerViews([NATIVE_TEXT_FIELD_NAME]);
    textFieldCommands.focus.mockClear();
    textFieldCommands.blur.mockClear();
  });

  it('maps the field onto the iOS host, with the SF Symbol, status tint and UITextField accessibility', () => {
    os('ios');
    const tree = mount(
      inApp(
        <TextInput
          id="f"
          label="Password"
          type="password"
          value=""
          onChange={() => undefined}
          placeholder="Required"
          startIcon="search"
          hasClear
          status={{type: 'error', message: 'Too short'}}
          presentation="native"
        />,
      ),
    );
    const [host] = hosts(tree, NATIVE_TEXT_FIELD_NAME);
    expect(host!.props).toMatchObject({
      text: '',
      mostRecentEventCount: 0,
      placeholder: 'Required',
      size: 'md',
      secure: true,
      keyboard: 'default',
      contentType: 'password',
      returnKey: 'default',
      capitalize: 'none',
      autoCorrect: false,
      spellCheck: 'default',
      clearButton: true,
      startSystemImage: 'magnifyingglass',
      loading: false,
      editable: true,
      enabled: true,
      status: 'error',
      dark: false,
      testID: 'f',
    });
    expect(host!.props.statusTint).toBeTruthy();
    expect(host!.props.axLabel).toMatch(/Password/);
  });

  it('draws the bordered system field by default, and the filled box under a theme that fills its fields (iOS Default)', () => {
    os('ios');
    const field = (
      <TextInput label="Name" value="" onChange={() => undefined} />
    );
    const bordered = mount(
      inApp(
        <TextInput
          label="Name"
          value=""
          onChange={() => undefined}
          presentation="native"
        />,
      ),
    );
    expect(hosts(bordered, NATIVE_TEXT_FIELD_NAME)[0]!.props.fieldStyle).toBe(
      'bordered',
    );
    withNative(native);
    const filled = mount(
      <AstryxProvider theme={iosDefaultTheme} mode="dark">
        {field}
      </AstryxProvider>,
    );
    const [host] = hosts(filled, NATIVE_TEXT_FIELD_NAME);
    const dark = iosDefaultTheme.dark;
    expect(host!.props).toMatchObject({
      fieldStyle: 'filled',
      cornerRadius: dark.radius.element,
      insetX: dark.space.s2,
      dark: true,
    });
    // iOS Default's fill is the system's own (`textFieldFill: 'system'`): no colour crosses.
    expect(host!.props.fill).toBeUndefined();
    // The drawn box's height is the floor (the system field reports its own): elementMd, scaled with the text (Jest's
    // window font scale is 2).
    expect(StyleSheet.flatten(host!.props.style).minHeight).toBe(
      dark.size.elementMd * 2,
    );
  });

  it('echoes the latest event count with the controlled text, and sizes from the reported height', () => {
    os('ios');
    function Controlled() {
      const [value, setValue] = React.useState('');
      return (
        <TextInput
          label="Name"
          value={value.toUpperCase()}
          onChange={setValue}
          presentation="native"
        />
      );
    }
    const tree = mount(inApp(<Controlled />));
    act(() =>
      hosts(tree, NATIVE_TEXT_FIELD_NAME)[0]!.props.onTextChange({
        nativeEvent: {text: 'ab', eventCount: 2},
      }),
    );
    let [host] = hosts(tree, NATIVE_TEXT_FIELD_NAME);
    expect(host!.props).toMatchObject({text: 'AB', mostRecentEventCount: 2});
    expect(StyleSheet.flatten(host!.props.style)).toMatchObject({height: 35});
    act(() =>
      host!.props.onIntrinsicSize({nativeEvent: {width: 0, height: 36}}),
    );
    [host] = hosts(tree, NATIVE_TEXT_FIELD_NAME);
    expect(StyleSheet.flatten(host!.props.style)).toMatchObject({
      height: 36,
      alignSelf: 'stretch',
    });
  });

  it('routes the InputHandle to the focus/blur commands and focus events to onFocus/onBlur', () => {
    os('android');
    const ref = React.createRef<{
      focus(): void;
      blur(): void;
      isFocused(): boolean;
    }>();
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    const onEnter = jest.fn();
    const tree = mount(
      inApp(
        <TextInput
          ref={ref}
          label="Name"
          value=""
          onChange={() => undefined}
          onFocus={onFocus}
          onBlur={onBlur}
          onEnter={onEnter}
          startIcon="search"
          presentation="native"
        />,
      ),
    );
    const [host] = hosts(tree, NATIVE_TEXT_FIELD_NAME);
    expect(host!.props.startSystemImage).toBeUndefined();
    act(() => ref.current?.focus());
    expect(textFieldCommands.focus).toHaveBeenCalledTimes(1);
    act(() => host!.props.onFocusChange({nativeEvent: {focused: true}}));
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(ref.current?.isFocused()).toBe(true);
    act(() => host!.props.onReturn({nativeEvent: {text: ''}}));
    expect(onEnter).toHaveBeenCalledTimes(1);
    act(() => ref.current?.blur());
    expect(textFieldCommands.blur).toHaveBeenCalledTimes(1);
    act(() => host!.props.onFocusChange({nativeEvent: {focused: false}}));
    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});

describe('appearance across the bridge', () => {
  it('Button and TextInput send names and a mode (the theme name, its radius, the processed accent) beside the legacy props', () => {
    registerViews([NATIVE_BUTTON_NAME, NATIVE_TEXT_FIELD_NAME]);
    os('ios');
    withNative(native);
    const tree = mount(
      <AstryxProvider theme={iosDefaultTheme} mode="dark">
        <Button label="Save" presentation="native" />
        <TextInput
          label="Name"
          value=""
          onChange={() => undefined}
          presentation="native"
        />
      </AstryxProvider>,
    );
    const button = hosts(tree, NATIVE_BUTTON_NAME)[0]!;
    const field = hosts(tree, NATIVE_TEXT_FIELD_NAME)[0]!;
    for (const host of [button, field]) {
      expect(host.props.appearance).toEqual({
        colorScheme: 'dark',
        themeName: iosDefaultTheme.name,
        radius: expect.any(Number),
        accent: expect.any(Number),
      });
      // The legacy props stay for an older binary; native prefers `appearance` once it carries a mode.
      expect(host.props.dark).toBe(true);
    }
    expect(field.props.appearance.radius).toBeGreaterThan(0);
  });
});

describe('native Slider (iOS UISlider)', () => {
  beforeEach(() => {
    registerViews([NATIVE_SLIDER_NAME]);
    os('ios');
    sliderCommands.restoreValue.mockClear();
  });

  function volume(props: Partial<SliderSingleProps> = {}) {
    return (
      <AstryxCapabilitiesProvider nativePresentation={{Slider: 'native'}}>
        <Slider
          id="vol"
          label="Volume"
          value={30}
          min={0}
          max={100}
          step={5}
          valueDisplay="text"
          valueText="30 percent"
          onChange={() => undefined}
          {...props}
        />
      </AstryxCapabilitiesProvider>
    );
  }

  it('maps the Slider onto the host: range, step, the value words, the accessibility step, the accent fill', () => {
    const tree = mount(inApp(volume({accessibilityStep: 10})));
    const [host] = hosts(tree, NATIVE_SLIDER_NAME);
    expect(host!.props).toMatchObject({
      value: 30,
      minimumValue: 0,
      maximumValue: 100,
      step: 5,
      changeInterval: 100,
      enabled: true,
      layoutDirection: 'ltr',
      axValueText: '30 percent',
      axStep: 10,
      testID: 'vol-native',
    });
    expect(host!.props.axLabel).toContain('Volume');
    expect(host!.props.minimumTrackTint).toBeTruthy();
  });

  it('throttled values reach onChange, the release reaches onChangeEnd; a value the caller keeps snaps the thumb back', () => {
    const onChange = jest.fn();
    const onChangeEnd = jest.fn();
    const tree = mount(inApp(volume({onChange, onChangeEnd})));
    const [host] = hosts(tree, NATIVE_SLIDER_NAME);
    act(() => host!.props.onSlidingChange({nativeEvent: {sliding: true}}));
    act(() => host!.props.onValueChange({nativeEvent: {value: 45}}));
    expect(onChange).toHaveBeenLastCalledWith(45);
    act(() => host!.props.onSlidingChange({nativeEvent: {sliding: false}}));
    act(() => host!.props.onValueCommit({nativeEvent: {value: 50}}));
    // The caller kept 30: the end reports it and the thumb goes back.
    expect(onChangeEnd.mock.calls).toEqual([[30]]);
    expect(sliderCommands.restoreValue).toHaveBeenCalledTimes(1);
    expect(sliderCommands.restoreValue.mock.calls[0]![1]).toBe(30);
  });

  type Apply = (update: () => void) => void;
  const atOnce: Apply = update => update();
  const inTransition: Apply = update => React.startTransition(update);
  const afterPromise: Apply = update => {
    Promise.resolve().then(update);
  };

  /** A native slider at 30 whose owner answers with `answer`, when `apply` says. */
  function owned(
    apply: Apply,
    answer: (next: number, kept: number) => number = next => next,
  ) {
    const onChangeEnd = jest.fn();
    function Owner() {
      const [value, setValue] = React.useState(30);
      return volume({
        value,
        onChange: next => apply(() => setValue(kept => answer(next, kept))),
        onChangeEnd,
      });
    }
    const tree = mount(inApp(<Owner />));
    const host = () => hosts(tree, NATIVE_SLIDER_NAME)[0]!.props;
    const settle = () => act(async () => {});
    const change = (value: number) =>
      host().onValueChange({nativeEvent: {value}});
    const commit = (value: number) =>
      host().onValueCommit({nativeEvent: {value}});
    const slide = (sliding: boolean) =>
      host().onSlidingChange({nativeEvent: {sliding}});
    return {
      onChangeEnd,
      host,
      settle,
      /** The events of one VoiceOver step, with a render after each, or with both before the next render. */
      step: (value: number, isBatched = false) => {
        if (isBatched) {
          act(() => {
            change(value);
            commit(value);
          });
        } else {
          act(() => change(value));
          act(() => commit(value));
        }
      },
      /** The events of one touch (a cancelled one sends the same), all but the first before the next render. */
      touch: (value: number) => {
        act(() => slide(true));
        act(() => {
          change(value);
          slide(false);
          commit(value);
        });
      },
    };
  }

  it.each([
    ['in a transition', inTransition],
    ['after a promise', afterPromise],
  ])(
    'a VoiceOver step reports the value it sent when the owner updates it %s; a touch reports the value shown',
    async (_name, apply) => {
      const {onChangeEnd, host, settle, step, touch} = owned(apply);
      step(50, true);
      await settle();
      expect(host().value).toBe(50);
      expect(onChangeEnd.mock.calls).toEqual([[50]]);
      touch(70);
      await settle();
      expect(host().value).toBe(70);
      expect(onChangeEnd.mock.calls).toEqual([[50], [50]]);
      step(75, true);
      await settle();
      expect(onChangeEnd.mock.calls).toEqual([[50], [50], [75]]);
    },
  );

  it.each([
    ['with a render after each event', false],
    ['with one render for both events', true],
  ])(
    'a VoiceOver step reports the clamped value, or the value sent when the owner rejects it: %s',
    (_name, isBatched) => {
      const clamped = owned(atOnce, next => Math.min(next, 40));
      clamped.step(50, isBatched);
      expect(clamped.host().value).toBe(40);
      expect(clamped.onChangeEnd.mock.calls).toEqual([[40]]);
      const rejected = owned(atOnce, (_next, kept) => kept);
      rejected.step(50, isBatched);
      expect(rejected.host().value).toBe(30);
      expect(rejected.onChangeEnd.mock.calls).toEqual([[50]]);
    },
  );

  it("the tooltip value: native with no bubble under iOS Default, the drawn bubble under an Astryx theme, Material's value indicator on Android", () => {
    const iosDefault = mount(
      inApp(
        <AstryxProvider theme={iosDefaultTheme}>
          <Slider
            label="Brightness"
            value={30}
            min={0}
            max={100}
            onChange={() => undefined}
          />
        </AstryxProvider>,
      ),
    );
    const [host] = hosts(iosDefault, NATIVE_SLIDER_NAME);
    expect(host!.props).toMatchObject({showsValueIndicator: true});
    expect(host!.props.minimumTrackTint).toBeUndefined();
    const astryx = mount(inApp(volume({valueDisplay: 'tooltip'})));
    expect(hosts(astryx, NATIVE_SLIDER_NAME)).toHaveLength(0);
    os('android');
    withNative(native);
    const android = mount(inApp(volume({valueDisplay: 'tooltip'}), null));
    expect(
      hosts(android, NATIVE_SLIDER_NAME)[0]!.props.showsValueIndicator,
    ).toBe(true);
  });

  it('mirrors in a right-to-left layout', () => {
    jest.replaceProperty(I18nManager, 'isRTL', true);
    const tree = mount(inApp(volume()));
    expect(hosts(tree, NATIVE_SLIDER_NAME)[0]!.props.layoutDirection).toBe(
      'rtl',
    );
  });

  it('keeps the drawn slider for the shapes UISlider lacks: marks, vertical, a disabled reason; and without an opt-in', () => {
    for (const props of [
      {marks: [{value: 50}]},
      {orientation: 'vertical' as const},
      {isDisabled: true, disabledMessage: 'Locked'},
    ]) {
      const tree = mount(inApp(volume(props)));
      expect([
        Object.keys(props)[0],
        hosts(tree, NATIVE_SLIDER_NAME).length,
      ]).toEqual([Object.keys(props)[0], 0]);
    }
    const plain = mount(
      inApp(
        <Slider
          label="Volume"
          value={30}
          onChange={() => undefined}
          valueDisplay="text"
        />,
      ),
    );
    expect(hosts(plain, NATIVE_SLIDER_NAME)).toHaveLength(0);
  });
});

describe('native SegmentedControl (iOS UISegmentedControl)', () => {
  beforeEach(() => {
    registerViews([NATIVE_SEGMENTED_CONTROL_NAME]);
    os('ios');
  });

  // The default text size (Jest's window reports a font scale of 2, which is AX-large: the drawn segments wrap there).
  function appearance(
    onChange: (value: string) => void = () => undefined,
    props: Partial<React.ComponentProps<typeof SegmentedControl>> = {},
    textScale = 1,
  ) {
    return (
      <AstryxProvider textScaleOverride={textScale}>
        <AstryxCapabilitiesProvider
          nativePresentation={{SegmentedControl: 'native'}}>
          <SegmentedControl
            label="Appearance"
            value="light"
            onChange={onChange}
            {...props}>
            <SegmentedControlItem value="auto" label="Automatic" />
            <SegmentedControlItem value="light" label="Light" isDisabled />
            <SegmentedControlItem
              value="dark"
              label="Dark"
              icon="trash"
              isLabelHidden
            />
          </SegmentedControl>
        </AstryxCapabilitiesProvider>
      </AstryxProvider>
    );
  }

  it('is available only where its view is registered (iOS); Android keeps the drawn segments', () => {
    withNative(native);
    expect(isNativeControlAvailable('SegmentedControl')).toBe(true);
    os('android');
    withNative({
      ...native,
      NativeSegmentedControl: null,
      NativeSegmentedControlCommands: null,
    } as unknown as PlatformNative);
    expect(isNativeControlAvailable('SegmentedControl')).toBe(false);
  });

  it('maps the items onto the host: titles, the hidden label as its SF Symbol, per-segment disabled, the selected index; a tap selects by index', () => {
    const onChange = jest.fn();
    const tree = mount(inApp(appearance(onChange)));
    const [host] = hosts(tree, NATIVE_SEGMENTED_CONTROL_NAME);
    expect(host!.props).toMatchObject({
      selectedIndex: 1,
      layout: 'hug',
      size: 'md',
      enabled: true,
      segments: [
        {
          title: 'Automatic',
          titleHidden: false,
          systemImage: '',
          enabled: true,
          axLabel: 'Automatic',
        },
        {
          title: 'Light',
          titleHidden: false,
          systemImage: '',
          enabled: false,
          axLabel: 'Light',
        },
        {
          title: 'Dark',
          titleHidden: true,
          systemImage: 'trash',
          enabled: true,
          axLabel: 'Dark',
        },
      ],
    });
    act(() => host!.props.onNativeChange({nativeEvent: {index: 2}}));
    expect(onChange).toHaveBeenCalledWith('dark');
    // The group's name is read first, as the drawn control's.
    expect(JSON.stringify(tree.toJSON())).toContain('Appearance');
  });

  it('an onChange that keeps the old value snaps the control back to its segment (restoreSelectedIndex); a followed change sends nothing', () => {
    segmentedCommands.restoreSelectedIndex.mockClear();
    const tree = mount(inApp(appearance(() => undefined)));
    const [host] = hosts(tree, NATIVE_SEGMENTED_CONTROL_NAME);
    act(() => host!.props.onNativeChange({nativeEvent: {index: 0}}));
    expect(segmentedCommands.restoreSelectedIndex).toHaveBeenCalledTimes(1);
    expect(segmentedCommands.restoreSelectedIndex.mock.calls[0]![1]).toBe(1);
    function Followed() {
      const [value, setValue] = React.useState('light');
      return appearance(setValue, {value});
    }
    segmentedCommands.restoreSelectedIndex.mockClear();
    const followed = mount(inApp(<Followed />));
    act(() =>
      hosts(followed, NATIVE_SEGMENTED_CONTROL_NAME)[0]!.props.onNativeChange({
        nativeEvent: {index: 0},
      }),
    );
    expect(
      hosts(followed, NATIVE_SEGMENTED_CONTROL_NAME)[0]!.props.selectedIndex,
    ).toBe(0);
    expect(segmentedCommands.restoreSelectedIndex).not.toHaveBeenCalled();
  });

  it('reads items inside fragments; another element among them keeps the drawn track (it would drop what that renders)', () => {
    const fragment = mount(
      inApp(
        <AstryxProvider textScaleOverride={1}>
          <AstryxCapabilitiesProvider
            nativePresentation={{SegmentedControl: 'native'}}>
            <SegmentedControl
              label="Range"
              value="w"
              onChange={() => undefined}>
              <>
                <SegmentedControlItem value="d" label="Day" />
                <SegmentedControlItem value="w" label="Week" />
              </>
            </SegmentedControl>
          </AstryxCapabilitiesProvider>
        </AstryxProvider>,
      ),
    );
    expect(
      hosts(fragment, NATIVE_SEGMENTED_CONTROL_NAME)[0]!.props.segments.map(
        (segment: {title: string}) => segment.title,
      ),
    ).toEqual(['Day', 'Week']);
    // The drawn track warns once about the wrapper (slot children); that warning is not this test's subject.
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    function Wrapped() {
      return <SegmentedControlItem value="m" label="Month" />;
    }
    const wrapped = mount(
      inApp(
        <AstryxProvider textScaleOverride={1}>
          <AstryxCapabilitiesProvider
            nativePresentation={{SegmentedControl: 'native'}}>
            <SegmentedControl
              label="Range"
              value="d"
              onChange={() => undefined}>
              <SegmentedControlItem value="d" label="Day" />
              <Wrapped />
            </SegmentedControl>
          </AstryxCapabilitiesProvider>
        </AstryxProvider>,
      ),
    );
    expect(hosts(wrapped, NATIVE_SEGMENTED_CONTROL_NAME)).toHaveLength(0);
  });

  it('draws its own segments when the titles do not fit the room (UIKit would cut them), and stays so', () => {
    const tree = mount(inApp(appearance()));
    const [host] = hosts(tree, NATIVE_SEGMENTED_CONTROL_NAME);
    const room = tree.root.findAll(
      node =>
        typeof node.props.onLayout === 'function' &&
        String(node.type) === 'View',
    )[0]!;
    act(() =>
      room.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 32}},
      }),
    );
    act(() =>
      host!.props.onIntrinsicSize({nativeEvent: {width: 260, height: 32}}),
    );
    expect(hosts(tree, NATIVE_SEGMENTED_CONTROL_NAME)).toHaveLength(0);
    expect(
      tree.root.findAll(
        node =>
          node.props.accessibilityRole === 'radio' &&
          typeof node.type === 'string',
      ).length,
    ).toBe(3);
  });

  it('draws its own segments at large text (AX1 and up: they wrap, never cut) and with a disabled reason', () => {
    const large = mount(inApp(appearance(undefined, {}, 1.6)));
    expect(hosts(large, NATIVE_SEGMENTED_CONTROL_NAME)).toHaveLength(0);
    const reasoned = mount(
      inApp(
        appearance(undefined, {
          isDisabled: true,
          disabledMessage: 'Set by your organization',
        }),
      ),
    );
    expect(hosts(reasoned, NATIVE_SEGMENTED_CONTROL_NAME)).toHaveLength(0);
  });

  it('keeps the drawn segments without an opt-in', () => {
    const tree = mount(
      inApp(
        <AstryxProvider textScaleOverride={1}>
          <SegmentedControl
            label="Appearance"
            value="light"
            onChange={() => undefined}>
            <SegmentedControlItem value="light" label="Light" />
            <SegmentedControlItem value="dark" label="Dark" />
          </SegmentedControl>
        </AstryxProvider>,
      ),
    );
    expect(hosts(tree, NATIVE_SEGMENTED_CONTROL_NAME)).toHaveLength(0);
  });
});
