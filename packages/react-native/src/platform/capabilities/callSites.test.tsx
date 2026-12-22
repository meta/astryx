// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Haptics call sites: each wired component plays its moment (capabilities/hapticMap) through the platform's
 * `AstryxHaptics`, once, at the documented point, and plain taps play nothing. The platform's module is scripted
 * (`test/capabilities`) and the provider's `onHaptic` records what was sent; these are responder- and render-model
 * facts, not feel (that is a device run, research §5.1 H6).
 */
import React from 'react';
import {Dimensions, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {
  createRecordingPlatform,
  type RecordingPlatform,
} from '../../../test/capabilities';
import {themedElement} from '../../../test/render';
import {finger} from '../../../test/responder';
import {findByTestID, findByText, press} from '../../../test/tree';
import {BottomSheet} from '../../BottomSheet/BottomSheet';
import {Button} from '../../Button/Button';
import {CheckboxInput} from '../../CheckboxInput/CheckboxInput';
import {ContextMenu} from '../../ContextMenu/ContextMenu';
import {IconButton} from '../../IconButton/IconButton';
import {Item} from '../../Item/Item';
import type {ItemSwipeAction} from '../../Item/itemSwipe';
import {SegmentedControl} from '../../SegmentedControl/SegmentedControl';
import {SegmentedControlItem} from '../../SegmentedControl/SegmentedControlItem';
import {Selector} from '../../Selector/Selector';
import {Slider} from '../../Slider/Slider';
import {Switch} from '../../Switch/Switch';
import {AstryxCapabilitiesProvider} from './context';
import {Tab} from '../../TabList/Tab';
import {TabList} from '../../TabList/TabList';
import {Toast} from '../../Toast/Toast';
import {ToggleButton} from '../../ToggleButton/ToggleButton';
import {TOOLTIP_LONG_PRESS_MS} from '../../Tooltip/Tooltip.styles';
// The test renderer has no native animation driver: a natively driven value never re-renders the view it moves.
jest.mock('../../internal/nativeDriver', () => ({
  ...jest.requireActual('../../internal/nativeDriver'),
  USE_NATIVE_DRIVER: false,
}));

const mounted: ReactTestRenderer[] = [];
let recording: RecordingPlatform;
function mount(
  node: React.ReactElement,
  options: Parameters<typeof themedElement>[1] = {},
): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      themedElement(<recording.Provider>{node}</recording.Provider>, options),
    );
  });
  mounted.push(tree);
  return tree;
}
beforeEach(() => {
  recording = createRecordingPlatform();
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  recording.restore();
  jest.restoreAllMocks();
});
const noop = () => undefined;

describe('plain taps never play', () => {
  it('Button, IconButton and a checkbox toggle play nothing', () => {
    const tree = mount(
      <>
        <Button id="b" label="Save" onClick={noop} />
        <IconButton id="ib" label="Close" icon="close" onClick={noop} />
        <CheckboxInput id="cb" label="Agree" value={false} onChange={noop} />
      </>,
    );
    press(findByTestID(tree.root, 'b'));
    press(findByTestID(tree.root, 'ib'));
    press(findByTestID(tree.root, 'cb'));
    expect(recording.played).toEqual([]);
  });
});

describe('toggle', () => {
  it('IconButton isPressed (gap wave 3): a toggle plays toggle with the new state, as ToggleButton; a plain IconButton plays nothing', () => {
    const tree = mount(
      <IconButton
        id="like"
        label="Like"
        icon="heart"
        variant="ghost"
        isPressed={false}
        onPressedChange={noop}
      />,
    );
    press(findByTestID(tree.root, 'like'));
    expect(recording.moments()).toEqual(['toggle:on']);
    const on = mount(
      <IconButton
        id="liked"
        label="Like"
        icon="heart"
        variant="ghost"
        isPressed
        onPressedChange={noop}
      />,
    );
    press(findByTestID(on.root, 'liked'));
    expect(recording.moments()).toEqual(['toggle:on', 'toggle:off']);
  });

  const rnSwitch = (root: ReactTestInstance) =>
    root.find(
      node =>
        typeof node.type !== 'string' &&
        typeof node.props.onValueChange === 'function',
    );

  it('Switch (system control, a native opt-in): a row tap plays toggle with the new state; flicking the system switch plays nothing extra (UISwitch plays its own)', () => {
    const tree = mount(
      <AstryxCapabilitiesProvider
        nativePresentation={{Switch: 'adaptive-native'}}>
        <Switch id="sw" label="Wi-Fi" value={false} onChange={noop} />
      </AstryxCapabilitiesProvider>,
    );
    press(findByTestID(tree.root, 'sw'));
    expect(recording.moments()).toEqual(['toggle:on']);
    act(() => rnSwitch(tree.root).props.onValueChange(true));
    expect(recording.moments()).toEqual(['toggle:on']);
  });

  it('Switch (token-drawn, the default): a row tap plays toggle with the new state, on pill themes and under Y2K', () => {
    for (const theme of ['neutral', 'matcha', 'y2k'] as const) {
      const tree = mount(
        <Switch
          id={`d-${theme}`}
          label="Wi-Fi"
          value={false}
          onChange={noop}
        />,
        {theme},
      );
      expect(findByTestID(tree.root, `d-${theme}-track`)).toBeTruthy();
      press(findByTestID(tree.root, `d-${theme}`));
    }
    expect(recording.moments()).toEqual([
      'toggle:on',
      'toggle:on',
      'toggle:on',
    ]);
  });

  it('Switch (token-drawn, Y2K): a row tap plays toggle; a screen reader activate plays nothing; disabled plays nothing', () => {
    const tree = mount(<Switch id="sw" label="Wi-Fi" value onChange={noop} />, {
      theme: 'y2k',
    });
    press(findByTestID(tree.root, 'sw'));
    expect(recording.moments()).toEqual(['toggle:off']);
    act(() =>
      findByTestID(tree.root, 'sw-track').props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    expect(recording.moments()).toEqual(['toggle:off']);
    const disabled = mount(
      <Switch id="sd" label="Off" value={false} onChange={noop} isDisabled />,
      {theme: 'y2k'},
    );
    press(findByTestID(disabled.root, 'sd'));
    expect(recording.moments()).toEqual(['toggle:off']);
  });

  it('ToggleButton plays toggle with the new pressed state', () => {
    const tree = mount(
      <ToggleButton
        id="tb"
        label="Bold"
        isPressed={false}
        onPressedChange={noop}
      />,
    );
    press(findByTestID(tree.root, 'tb'));
    expect(recording.moments()).toEqual(['toggle:on']);
  });
});

describe('select', () => {
  it('SegmentedControl plays select on a change, not on the selected segment', () => {
    const tree = mount(
      <SegmentedControl id="sc" label="View" value="a" onChange={noop}>
        <SegmentedControlItem id="a" value="a" label="Alpha" />
        <SegmentedControlItem id="b" value="b" label="Beta" />
      </SegmentedControl>,
    );
    press(findByTestID(tree.root, 'a'));
    expect(recording.played).toEqual([]);
    press(findByTestID(tree.root, 'b'));
    expect(recording.moments()).toEqual(['select']);
  });

  it('TabList plays select on a tab change', () => {
    const tree = mount(
      <TabList id="list" value="one" onChange={noop}>
        <Tab id="one" value="one" label="One" />
        <Tab id="two" value="two" label="Two" />
      </TabList>,
    );
    press(findByTestID(tree.root, 'two'));
    expect(recording.moments()).toEqual(['select']);
  });

  it('Selector plays select when a different option is picked, nothing when the current one is', () => {
    const options = [
      {value: 'apple', label: 'Apple'},
      {value: 'orange', label: 'Orange'},
    ];
    const tree = mount(
      <Selector
        id="f"
        label="Fruit"
        options={options}
        value="apple"
        onChange={noop}
      />,
    );
    const box = () => {
      for (
        let node = findByTestID(tree.root, 'f').parent;
        node;
        node = node.parent
      ) {
        if (
          typeof node.type !== 'string' &&
          'onLongPress' in node.props &&
          'hitSlop' in node.props
        ) {
          return node;
        }
      }
      throw new Error('no control box');
    };
    act(() => box().props.onPress?.());
    press(findByTestID(tree.root, 'f-option-apple'));
    expect(recording.played).toEqual([]);
    act(() => box().props.onPress?.());
    press(findByTestID(tree.root, 'f-option-orange'));
    expect(recording.moments()).toEqual(['select']);
  });

  it('BottomSheet plays select when a drag settles on another detent; not when it springs back', () => {
    const tree = mount(
      <BottomSheet
        id="s"
        label="Route"
        isOpen
        onOpenChange={noop}
        height="tall"
        snapPoints={[0.5]}
        detentIndex={0}>
        <Text>Body</Text>
      </BottomSheet>,
    );
    act(() => jest.runAllTimers());
    const half = Dimensions.get('window').height * 0.5;
    finger(findByTestID(tree.root, 's-handle'), 200, 100)
      .drag(200, 110, 600)
      .release();
    act(() => jest.runAllTimers());
    expect(recording.played).toEqual([]);
    finger(findByTestID(tree.root, 's-handle'), 200, 100)
      .drag(200, 100 + half, 1200)
      .release();
    act(() => jest.runAllTimers());
    expect(recording.moments()).toEqual(['select']);
  });
});

describe('edge', () => {
  it('Slider plays edge once when a thumb drag reaches max, prepares on grant; a track tap plays nothing', () => {
    const tree = mount(
      <Slider id="s" label="Volume" value={50} onChange={noop} />,
    );
    const control = () => findByTestID(tree.root, 's');
    act(() =>
      control()
        .find(
          node =>
            typeof node.type === 'string' &&
            typeof node.props.onLayout === 'function',
        )
        .props.onLayout({nativeEvent: {layout: {width: 200, height: 4}}}),
    );
    const thumbAt = control().props;
    const onThumb = (page: number) => ({
      nativeEvent: {locationX: 100 + 12, locationY: 0, pageX: page, pageY: 0},
    });
    act(() => thumbAt.onResponderGrant(onThumb(100)));
    // `edge` warms impactMedium (hapticMap).
    expect(recording.prepared).toEqual(['impactMedium']);
    act(() => control().props.onResponderMove(onThumb(150)));
    act(() => control().props.onResponderMove(onThumb(260)));
    act(() => control().props.onResponderMove(onThumb(280)));
    act(() => control().props.onResponderRelease());
    expect(recording.moments()).toEqual(['edge']);
    const tap = {
      nativeEvent: {locationX: 12, locationY: 0, pageX: 0, pageY: 0},
    };
    act(() => control().props.onResponderGrant(tap));
    act(() => control().props.onResponderRelease());
    expect(recording.moments()).toEqual(['edge']);
  });
});

describe('threshold and commit', () => {
  const ROW = 300;
  const PANEL = 144;
  const layoutEvent = (width: number) => ({
    nativeEvent: {layout: {x: 0, y: 0, width, height: 48}},
  });
  function layout(tree: ReactTestRenderer) {
    act(() =>
      findByTestID(tree.root, 'i-swipe').props.onLayout(layoutEvent(ROW)),
    );
    const panel = findByTestID(tree.root, 'i-swipe-trailing');
    act(() =>
      panel
        .findAll(
          node =>
            typeof node.type === 'string' &&
            typeof node.props.onLayout === 'function',
        )[0]!
        .props.onLayout(layoutEvent(PANEL)),
    );
  }
  const swipeActions = (fired: string[]): {trailing: ItemSwipeAction[]} => ({
    trailing: [
      {
        label: 'Archive',
        variant: 'destructive',
        onActivate: () => {
          fired.push('archive');
        },
      },
    ],
  });

  it('Item swipe arms past the commit point (threshold), disarms back, and a release past it commits once', () => {
    const fired: string[] = [];
    const tree = mount(
      <Item id="i" label="Report" swipeActions={swipeActions(fired)} />,
    );
    layout(tree);
    const touch = finger(findByText(tree.root, 'Report'), 250, 100);
    touch.drag(250 - 230, 100, 900); // past max(panel + 48, half the row) = 192
    expect(recording.moments()).toEqual(['threshold:armed']);
    // `threshold` warms impactLight (hapticMap).
    expect(recording.prepared).toEqual(['impactLight']);
    touch.drag(250 - 100, 100, 900);
    expect(recording.moments()).toEqual([
      'threshold:armed',
      'threshold:disarmed',
    ]);
    touch.drag(250 - 230, 100, 900);
    touch.release();
    act(() => jest.advanceTimersByTime(3000));
    expect(recording.moments()).toEqual([
      'threshold:armed',
      'threshold:disarmed',
      'threshold:armed',
      'commit',
    ]);
    expect(fired).toEqual(['archive']);
  });

  it('a short swipe that springs back plays nothing', () => {
    const tree = mount(
      <Item id="i" label="Report" swipeActions={swipeActions([])} />,
    );
    layout(tree);
    finger(findByText(tree.root, 'Report'), 200, 100)
      .drag(160, 100, 600)
      .release();
    act(() => jest.advanceTimersByTime(3000));
    expect(recording.played).toEqual([]);
  });
});

describe('open', () => {
  it('ContextMenu plays open when a long press opens it; a short touch plays nothing', () => {
    const tree = mount(
      <ContextMenu id="c" items={[{label: 'Edit'}]}>
        <Text>Long-press here</Text>
      </ContextMenu>,
    );
    const area = findByTestID(tree.root, 'c');
    const hold = (ms: number) => {
      act(() =>
        area.props.onTouchStart({
          nativeEvent: {pageX: 50, pageY: 80, touches: [{}]},
        }),
      );
      act(() => jest.advanceTimersByTime(ms));
      act(() => area.props.onTouchEnd({nativeEvent: {}}));
    };
    hold(TOOLTIP_LONG_PRESS_MS - 1);
    expect(recording.played).toEqual([]);
    hold(TOOLTIP_LONG_PRESS_MS);
    expect(recording.moments()).toEqual(['open']);
  });
});

describe('outcome', () => {
  it('an error Toast plays outcome(error) once on appear; an info Toast plays nothing; dismissal plays nothing', () => {
    const tree = mount(
      <Toast id="t" body="Could not save" type="error" onDismiss={noop} />,
    );
    act(() => jest.runOnlyPendingTimers());
    expect(recording.moments()).toEqual(['outcome:error']);
    press(findByTestID(tree.root, 't-dismiss'));
    act(() => jest.runAllTimers());
    expect(recording.moments()).toEqual(['outcome:error']);
    mount(<Toast id="u" body="Saved" onDismiss={noop} />);
    act(() => jest.runOnlyPendingTimers());
    expect(recording.moments()).toEqual(['outcome:error']);
  });
});
