// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Press shrink (usePressScale). These tests check the animation the view tree is handed (target, duration, easing,
 * native driver), which controls receive it and through which press signals; not what a device draws, how fast it runs
 * or how large the touch target measures on a device.
 */
import React from 'react';
import {Animated, Platform} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {selectingPlatform} from '../../test/platform';
import {findByTestID, isHost} from '../../test/tree';
import {Button} from '../Button/Button';
import {ButtonGroup} from '../ButtonGroup/ButtonGroup';
import {CheckboxInput} from '../CheckboxInput/CheckboxInput';
import {ClickableCard} from '../ClickableCard/ClickableCard';
import {ComplexSelector} from '../ComplexSelector/ComplexSelector';
import {IconButton} from '../IconButton/IconButton';
import {InputGroup} from '../InputGroup/InputGroup';
import {targetAuditRegistry} from '../internal/a11y';
import {Item} from '../Item/Item';
import {Link} from '../Link/Link';
import {MultiSelector} from '../MultiSelector/MultiSelector';
import {SelectableCard} from '../SelectableCard/SelectableCard';
import {Selector} from '../Selector/Selector';
import {Text} from '../Text/Text';
import {TextInput} from '../TextInput/TextInput';
import {Thumbnail} from '../Thumbnail/Thumbnail';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {ToggleButton} from '../ToggleButton/ToggleButton';
import {ToggleButtonGroup} from '../ToggleButton/ToggleButtonGroup';
import {PRESS_SCALE} from './constants';
import {usePressScale, type PressScale} from './usePressScale';

type TimingConfig = Animated.TimingAnimationConfig & {toValue: number};
type Timing = jest.SpyInstance<
  Animated.CompositeAnimation,
  Parameters<typeof Animated.timing>
>;

const FAST = neutralTheme.light.motion.fast;
const isPressTiming = (config: Animated.TimingAnimationConfig) =>
  config.duration === FAST &&
  (config.toValue === PRESS_SCALE || config.toValue === 1);

/**
 * Animated.timing where the press shrink's animations land on their target at once, so the value can be read after
 * each signal. Other animations (a busy Button's spinner) run as usual.
 */
function instantTiming(): Timing {
  const original = Animated.timing;
  return jest.spyOn(Animated, 'timing').mockImplementation((value, config) => {
    if (!isPressTiming(config)) {
      return original(value, config);
    }
    const animation: Animated.CompositeAnimation = {
      start: callback => {
        (value as Animated.Value).setValue((config as TimingConfig).toValue);
        callback?.({finished: true});
      },
      stop: () => {},
      reset: () => {},
    };
    return animation;
  });
}

const cleanups: Array<() => void> = [];
const afterThis = (cleanup: () => void) => cleanups.push(cleanup);
afterEach(() => cleanups.splice(0).forEach(cleanup => cleanup()));

const pressCalls = (timing: Timing) =>
  timing.mock.calls.filter(([, config]) => config.toValue === PRESS_SCALE);
const read = (value: Animated.Value) =>
  (value as unknown as {__getValue(): number}).__getValue();

function captureScale(isInactive: boolean) {
  let value: PressScale | undefined;
  function Probe({inactive}: {inactive: boolean}) {
    value = usePressScale({isInactive: inactive});
    return null;
  }
  const tree = renderWithTheme(<Probe inactive={isInactive} />);
  return {get: () => value as PressScale, tree, Probe};
}

// A responder event Pressability accepts: it persists the event, measures `currentTarget` and reads the touch.
function touch(): unknown {
  const nativeEvent = {
    changedTouches: [],
    touches: [],
    identifier: 1,
    locationX: 4,
    locationY: 4,
    pageX: 4,
    pageY: 4,
    target: 1,
    timestamp: 0,
  };
  return {
    nativeEvent,
    currentTarget: {measure: () => {}},
    target: 1,
    persist: () => {},
  };
}

/** The host view a responder press lands on: the node itself or its nearest ancestor that takes one. */
function pressHost(node: ReactTestInstance): ReactTestInstance {
  for (
    let current: ReactTestInstance | null = node;
    current;
    current = current.parent
  ) {
    if (
      isHost(current) &&
      typeof current.props.onResponderGrant === 'function'
    ) {
      return current;
    }
  }
  throw new Error('pressHost: no responder on the node or its ancestors');
}

const pressHosts = (tree: ReactTestRenderer) =>
  tree.root.findAll(
    node => isHost(node) && typeof node.props.onResponderGrant === 'function',
    {deep: true},
  );

function signal(
  host: ReactTestInstance,
  name: 'onResponderGrant' | 'onResponderRelease' | 'onResponderTerminate',
) {
  act(() => {
    (host.props[name] as (event: unknown) => void)(touch());
  });
  // Pressability holds press-out until its minimum press duration has passed.
  act(() => {
    jest.runOnlyPendingTimers();
  });
}

/** The scale a host is drawn at: its transform's scale, 1 when it has none. */
function drawnScale(host: ReactTestInstance): number {
  const transform = flattenedStyle(host).transform as
    Array<Record<string, unknown>> | undefined;
  const entry = transform?.find(t => 'scale' in t);
  return entry === undefined ? 1 : Number(entry.scale);
}

const withoutTransform = (style: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(style).filter(([key]) => key !== 'transform'),
  );

const hasScaleTransform = (host: ReactTestInstance) =>
  (
    (flattenedStyle(host).transform as
      Array<Record<string, unknown>> | undefined) ?? []
  ).some(t => 'scale' in t);

const OPTIONS = [
  {value: 'apple', label: 'Apple'},
  {value: 'pear', label: 'Pear'},
];

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('usePressScale', () => {
  it('press-in animates toward PRESS_SCALE on the native driver (iOS) over motion.fast with the standard easing', () => {
    expect(PRESS_SCALE).toBe(0.98);
    const timing = instantTiming();
    const {get} = captureScale(false);
    const scale = get().style?.transform[0].scale as Animated.Value;
    expect(read(scale)).toBe(1);
    act(() => get().onPressIn());
    expect(timing).toHaveBeenCalledTimes(1);
    const [value, config] = timing.mock.calls[0] as [
      Animated.Value,
      TimingConfig,
    ];
    expect(value).toBe(scale);
    expect(config).toMatchObject({
      toValue: PRESS_SCALE,
      duration: FAST,
      useNativeDriver: true,
    });
    expect(config.duration).not.toBe(neutralTheme.light.motion.medium);
    expect(config.easing?.(0)).toBeCloseTo(0);
    expect(config.easing?.(1)).toBeCloseTo(1);
    expect(read(scale)).toBe(PRESS_SCALE);
  });

  it('press-out returns it to 1 over the same duration', () => {
    const timing = instantTiming();
    const {get} = captureScale(false);
    const scale = get().style?.transform[0].scale as Animated.Value;
    act(() => get().onPressIn());
    act(() => get().onPressOut());
    expect(timing.mock.calls[1]?.[1]).toMatchObject({
      toValue: 1,
      duration: FAST,
      useNativeDriver: true,
    });
    expect(read(scale)).toBe(1);
  });

  it('stays at 1 under Reduce Motion: no transform and no animation', () => {
    const timing = instantTiming();
    const {get} = captureScale(false);
    expect(get().style).not.toBeNull();
    fakeAccessibilityInfo.set('reduceMotion', true);
    expect(get().style).toBeNull();
    act(() => get().onPressIn());
    act(() => get().onPressOut());
    expect(timing).not.toHaveBeenCalled();
  });

  it('stays at 1 when inactive (disabled, busy, read-only)', () => {
    const timing = instantTiming();
    const {get} = captureScale(true);
    expect(get().style).toBeNull();
    act(() => get().onPressIn());
    expect(timing).not.toHaveBeenCalled();
  });

  it('a control that turns inactive while pressed snaps back to 1', () => {
    instantTiming();
    const {get, tree, Probe} = captureScale(false);
    const scale = get().style?.transform[0].scale as Animated.Value;
    act(() => get().onPressIn());
    expect(read(scale)).toBe(PRESS_SCALE);
    act(() => tree.update(themedElement(<Probe inactive />)));
    expect(read(scale)).toBe(1);
  });
});

describe('press shrink through the responder (Button)', () => {
  it('shrinks on press-in and lets go on release', () => {
    const timing = instantTiming();
    const tree = renderWithTheme(<Button id="b" label="Save" />);
    const host = findByTestID(tree.root, 'b');
    signal(host, 'onResponderGrant');
    expect(pressCalls(timing)).toHaveLength(1);
    expect(drawnScale(findByTestID(tree.root, 'b'))).toBe(PRESS_SCALE);
    signal(host, 'onResponderRelease');
    expect(timing.mock.calls.at(-1)?.[1]).toMatchObject({
      toValue: 1,
      useNativeDriver: true,
    });
    expect(drawnScale(findByTestID(tree.root, 'b'))).toBe(1);
  });

  it('Android (A2): Button, IconButton, ToggleButton and a Selector trigger shrink on the JS driver; the buttons keep their ripple', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    // The ripple drives the view through View commands, which React Native's Jest mocks do not define.
    const viewNative = jest.requireMock<{Commands?: unknown}>(
      'react-native/Libraries/Components/View/ViewNativeComponent',
    );
    const commands = viewNative.Commands;
    viewNative.Commands = {hotspotUpdate: jest.fn(), setPressed: jest.fn()};
    afterThis(() => {
      viewNative.Commands = commands;
    });
    selectingPlatform('android', () => {
      const timing = instantTiming();
      const tree = renderWithTheme(
        <>
          <Button id="b" label="Save" />
          <IconButton id="i" label="Close" icon="close" />
          <ToggleButton
            id="t"
            label="Bold"
            isPressed={false}
            onPressedChange={() => undefined}
          />
          <Selector
            id="s"
            label="Fruit"
            variant="secondary"
            options={OPTIONS}
            value="apple"
            onChange={() => undefined}
          />
        </>,
      );
      for (const id of ['b', 'i', 't', 's']) {
        const host = pressHost(findByTestID(tree.root, id));
        // Button, IconButton and ToggleButton keep their ripple (the Selector trigger draws none of its own).
        if (id !== 's') {
          expect(
            host.props.nativeForegroundAndroid ??
              host.props.nativeBackgroundAndroid,
          ).toBeDefined();
        }
        signal(host, 'onResponderGrant');
        expect(drawnScale(pressHost(findByTestID(tree.root, id)))).toBe(
          PRESS_SCALE,
        );
        signal(host, 'onResponderRelease');
        expect(drawnScale(pressHost(findByTestID(tree.root, id)))).toBe(1);
      }
      expect(timing.mock.calls.length).toBeGreaterThan(0);
      expect(
        timing.mock.calls.every(
          ([, config]) => config.useNativeDriver === false,
        ),
      ).toBe(true);
    });
  });

  it('lets go when the responder is terminated (the touch becomes a scroll)', () => {
    const timing = instantTiming();
    const onClick = jest.fn();
    const tree = renderWithTheme(
      <Button id="b" label="Save" onClick={onClick} />,
    );
    const host = findByTestID(tree.root, 'b');
    signal(host, 'onResponderGrant');
    expect(drawnScale(findByTestID(tree.root, 'b'))).toBe(PRESS_SCALE);
    signal(host, 'onResponderTerminate');
    expect(timing.mock.calls.at(-1)?.[1]).toMatchObject({toValue: 1});
    expect(drawnScale(findByTestID(tree.root, 'b'))).toBe(1);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('keeps the layout box, the hitSlop and the audit registry while pressed', () => {
    instantTiming();
    const tree = renderWithTheme(
      <IconButton id="b" label="Close" icon="close" size="sm" />,
    );
    const before = findByTestID(tree.root, 'b');
    const layoutBefore = withoutTransform(flattenedStyle(before));
    const hitSlopBefore: unknown = before.props.hitSlop;
    const auditedBefore = targetAuditRegistry.size();
    signal(before, 'onResponderGrant');
    const after = findByTestID(tree.root, 'b');
    expect(drawnScale(after)).toBe(PRESS_SCALE);
    expect(withoutTransform(flattenedStyle(after))).toEqual(layoutBefore);
    expect(after.props.hitSlop).toEqual(hitSlopBefore);
    // The audit entry holds the same hitSlop the Pressable gets; pressing registers nothing new.
    expect(targetAuditRegistry.size()).toBe(auditedBefore);
  });

  it('stays at 1 when disabled, busy or in a ButtonGroup', () => {
    const timing = instantTiming();
    const cases = [
      <Button
        key="disabled"
        id="b"
        label="Save"
        isDisabled
        tooltip="Saving is off"
      />,
      <Button key="busy" id="b" label="Save" isLoading />,
      <ButtonGroup key="group" label="Edit">
        <Button id="b" label="Save" />
      </ButtonGroup>,
    ];
    for (const node of cases) {
      const tree = renderWithTheme(node);
      const host = findByTestID(tree.root, 'b');
      expect(hasScaleTransform(host)).toBe(false);
      signal(host, 'onResponderGrant');
      expect(hasScaleTransform(findByTestID(tree.root, 'b'))).toBe(false);
      act(() => tree.unmount());
    }
    expect(pressCalls(timing)).toHaveLength(0);
  });

  it('an interruptible busy Button still shrinks (core: busy-only blocks only a fire-once action)', () => {
    instantTiming();
    const tree = renderWithTheme(
      <Button id="b" label="Save" isLoading isInterruptible />,
    );
    signal(findByTestID(tree.root, 'b'), 'onResponderGrant');
    expect(drawnScale(findByTestID(tree.root, 'b'))).toBe(PRESS_SCALE);
  });
});

describe('which controls shrink', () => {
  const scaled: Array<[string, React.ReactElement, string]> = [
    ['Button', <Button key="b" id="t" label="Save" />, 't'],
    [
      'IconButton',
      <IconButton key="i" id="t" label="Close" icon="close" />,
      't',
    ],
    ['ToggleButton', <ToggleButton key="t" id="t" label="Bold" />, 't'],
    [
      'ToggleButton in a ToggleButtonGroup',
      <ToggleButtonGroup
        key="g"
        label="Style"
        type="multiple"
        value={[]}
        onChange={() => {}}>
        <ToggleButton id="t" label="Bold" value="bold" />
      </ToggleButtonGroup>,
      't',
    ],
    [
      'Button addon in an InputGroup',
      <InputGroup key="ig" label="Search">
        <TextInput label="Query" value="" onChange={() => {}} />
        <Button id="t" label="Go" />
      </InputGroup>,
      't',
    ],
    [
      'Selector (ghost)',
      <Selector
        key="s"
        id="t"
        label="Fruit"
        options={OPTIONS}
        value="apple"
        onChange={() => {}}
        variant="ghost"
      />,
      't',
    ],
    [
      'Selector (secondary)',
      <Selector
        key="s2"
        id="t"
        label="Fruit"
        options={OPTIONS}
        value="apple"
        onChange={() => {}}
        variant="secondary"
      />,
      't',
    ],
    [
      'MultiSelector (ghost)',
      <MultiSelector
        key="m"
        id="t"
        label="Fruit"
        options={OPTIONS}
        value={[]}
        onChange={() => {}}
        variant="ghost"
      />,
      't',
    ],
    [
      'ComplexSelector (secondary)',
      <ComplexSelector
        key="c"
        id="t"
        label="Range"
        value="7d"
        onChange={() => {}}
        triggerLabel="Last 7 days"
        variant="secondary">
        <Text>Panel</Text>
      </ComplexSelector>,
      't',
    ],
  ];

  it.each(scaled)('%s shrinks while pressed', (_name, node, id) => {
    instantTiming();
    const tree = renderWithTheme(node);
    const host = pressHost(findByTestID(tree.root, id));
    expect(drawnScale(host)).toBe(1);
    signal(host, 'onResponderGrant');
    expect(drawnScale(pressHost(findByTestID(tree.root, id)))).toBe(
      PRESS_SCALE,
    );
  });

  const still: Array<[string, React.ReactElement]> = [
    [
      'ToggleButton in a ButtonGroup',
      <ButtonGroup key="g" label="Edit">
        <ToggleButton id="t" label="Bold" />
      </ButtonGroup>,
    ],
    [
      'disabled ToggleButton',
      <ToggleButton key="t" id="t" label="Bold" isDisabled />,
    ],
    [
      'Selector (input)',
      <Selector
        key="s"
        id="t"
        label="Fruit"
        options={OPTIONS}
        value="apple"
        onChange={() => {}}
      />,
    ],
    [
      'disabled Selector (ghost)',
      <Selector
        key="sd"
        id="t"
        label="Fruit"
        options={OPTIONS}
        value="apple"
        onChange={() => {}}
        variant="ghost"
        isDisabled
      />,
    ],
    [
      'read-only Selector (ghost)',
      <Selector
        key="sr"
        id="t"
        label="Fruit"
        options={OPTIONS}
        value="apple"
        onChange={() => {}}
        variant="ghost"
        isReadOnly
      />,
    ],
    [
      'MultiSelector (input)',
      <MultiSelector
        key="m"
        id="t"
        label="Fruit"
        options={OPTIONS}
        value={[]}
        onChange={() => {}}
      />,
    ],
    [
      'ComplexSelector (input)',
      <ComplexSelector
        key="c"
        id="t"
        label="Range"
        value="7d"
        onChange={() => {}}
        triggerLabel="Last 7 days">
        <Text>Panel</Text>
      </ComplexSelector>,
    ],
    // Core does not shrink these pressables.
    ['Item', <Item key="i" id="t" label="Inbox" onClick={() => {}} />],
    [
      'ClickableCard',
      <ClickableCard key="cc" id="t" label="Plan" onClick={() => {}}>
        <Text>Plan</Text>
      </ClickableCard>,
    ],
    [
      'SelectableCard',
      <SelectableCard
        key="sc"
        id="t"
        label="Plan"
        isSelected={false}
        onChange={() => {}}>
        <Text>Plan</Text>
      </SelectableCard>,
    ],
    [
      'Thumbnail',
      <Thumbnail
        key="th"
        id="t"
        src="https://example.com/a.png"
        alt="A"
        onClick={() => {}}
        onRemove={() => {}}
      />,
    ],
    [
      'CheckboxInput',
      <CheckboxInput
        key="cb"
        id="t"
        label="Agree"
        value={false}
        onChange={() => {}}
      />,
    ],
    [
      'Link',
      <Link key="l" id="t" href="https://example.com" onClick={() => {}}>
        Docs
      </Link>,
    ],
  ];

  it.each(still)('%s does not shrink', (_name, node) => {
    const timing = instantTiming();
    const tree = renderWithTheme(node);
    const hosts = pressHosts(tree);
    expect(hosts.length).toBeGreaterThan(0);
    for (const host of hosts) {
      signal(host, 'onResponderGrant');
    }
    expect(pressCalls(timing)).toHaveLength(0);
    expect(pressHosts(tree).some(hasScaleTransform)).toBe(false);
  });
});
