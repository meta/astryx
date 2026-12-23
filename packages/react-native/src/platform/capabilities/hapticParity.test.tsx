// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Haptics that match each component's iOS counterpart (README, "Haptics"): the stepped Slider's detents, the theme's
 * semantic haptic tokens (`native.haptics`), and the two settings rules — Reduce Motion never mutes haptics, and a
 * device or provider without haptics plays nothing. callSites.test.tsx covers the per-component moments themselves.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {
  createRecordingPlatform,
  type RecordingPlatform,
} from '../../../test/capabilities';
import {fakeAccessibilityInfo} from '../../../test/fakeAccessibilityInfo';
import {themedElement} from '../../../test/render';
import {findByTestID, press} from '../../../test/tree';
import {SegmentedControl} from '../../SegmentedControl/SegmentedControl';
import {SegmentedControlItem} from '../../SegmentedControl/SegmentedControlItem';
import {Slider} from '../../Slider/Slider';
import {Switch} from '../../Switch/Switch';
import {AstryxProvider} from '../../theme/AstryxProvider';
import {neutralTheme} from '../../theme/generated/themes';
import type {ThemeHaptics} from '../../theme/themeNative';
import {
  androidHapticChain,
  HAPTIC_TOKEN_DEFAULTS,
  hapticTokenFor,
  resolveHaptic,
} from './hapticMap';
import {crossesDetent, hasDetents} from '../../Slider/internal/value';
import {
  CHART_SCRUB_TICK_MAX_POINTS,
  chartScrubTicks,
} from '../../internal/chart/ChartFrame';
import type {HapticKind} from '../../../platform/src/index';
import type {ThemeHapticKind} from '../../theme/themeNative';

jest.mock('../../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const mounted: ReactTestRenderer[] = [];
let recording: RecordingPlatform;
function mount(node: React.ReactElement): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      themedElement(<recording.Provider>{node}</recording.Provider>),
    );
  });
  mounted.push(tree);
  return tree;
}
/** A theme with its own semantic haptic tokens (the neutral theme otherwise). */
function withTokens(
  haptics: ThemeHaptics,
  node: React.ReactElement,
): React.ReactElement {
  return (
    <AstryxProvider
      theme={{...neutralTheme, native: {...neutralTheme.native, haptics}}}>
      {node}
    </AstryxProvider>
  );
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

/** Lays the slider out 200 pt long and drags its thumb (at `value`'s position) through `pages`. */
function dragSlider(
  tree: ReactTestRenderer,
  id: string,
  thumbX: number,
  pages: readonly number[],
): void {
  const control = () => findByTestID(tree.root, id);
  act(() =>
    control()
      .find(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.onLayout === 'function',
      )
      .props.onLayout({nativeEvent: {layout: {width: 200, height: 4}}}),
  );
  const at = (page: number) => ({
    nativeEvent: {locationX: thumbX, locationY: 0, pageX: page, pageY: 0},
  });
  act(() => control().props.onResponderGrant(at(pages[0]!)));
  for (const page of pages.slice(1)) {
    act(() => control().props.onResponderMove(at(page)));
  }
  act(() => control().props.onResponderRelease());
}

describe('Slider detents (UISlider ticks, picker ticks)', () => {
  it('a stepped slider (0–5) plays select at each step a drag reaches and edge at its end; prepares both on grant', () => {
    const tree = mount(
      <Slider
        id="s"
        label="Rating"
        value={0}
        min={0}
        max={5}
        step={1}
        onChange={noop}
      />,
    );
    // The thumb sits at value 0 (x = thumb/2); the drag moves 40 pt per step on a 200 pt track.
    dragSlider(tree, 's', 12, [0, 20, 45, 85, 125, 165, 205, 260]);
    expect(recording.prepared).toEqual(['impactMedium', 'selection']);
    expect(recording.moments()).toEqual([
      'select',
      'select',
      'select',
      'select',
      'edge',
    ]);
  });

  it('a fine slider with marks plays select only when the thumb reaches or passes a mark, never on plain values', () => {
    const marks = [{value: 25}, {value: 50}, {value: 75}];
    const tree = mount(
      <Slider
        id="m"
        label="Volume"
        value={0}
        min={0}
        max={100}
        step={1}
        marks={marks}
        onChange={noop}
      />,
    );
    dragSlider(tree, 'm', 12, [0, 20, 30, 40, 70, 130, 170]);
    // 0 → … → past 25 (one select), past 50 (one), past 75 (one); the plain values in between play nothing.
    expect(recording.moments()).toEqual(['select', 'select', 'select']);
  });

  it('a fine slider without marks plays no detents (only edge), so a continuous drag never buzzes per value', () => {
    const tree = mount(
      <Slider id="f" label="Brightness" value={50} onChange={noop} />,
    );
    dragSlider(tree, 'f', 112, [100, 130, 160, 190, 280]);
    expect(recording.prepared).toEqual(['impactMedium']);
    expect(recording.moments()).toEqual(['edge']);
  });
});

describe('semantic haptic tokens (theme native.haptics)', () => {
  it('a theme token changes the kind a moment plays and Android follows the kind; "none" silences a moment', () => {
    const tree = mount(
      withTokens(
        {select: 'impactSoft', toggle: 'none'},
        <>
          <SegmentedControl id="sc" label="View" value="a" onChange={noop}>
            <SegmentedControlItem id="a" value="a" label="Alpha" />
            <SegmentedControlItem id="b" value="b" label="Beta" />
          </SegmentedControl>
          <Switch id="w" label="Wi-Fi" value={false} onChange={noop} />
        </>,
      ),
    );
    press(findByTestID(tree.root, 'b'));
    press(findByTestID(tree.root, 'w'));
    expect(recording.played.map(event => event.kind)).toEqual(['impactSoft']);
    expect(recording.moments()).toEqual(['select']);
  });

  it('without theme tokens every moment keeps its native-matching default', () => {
    const tree = mount(
      <Switch id="w" label="Wi-Fi" value={false} onChange={noop} />,
    );
    press(findByTestID(tree.root, 'w'));
    expect(recording.played.map(event => event.kind)).toEqual(['impactLight']);
  });
});

describe('settings', () => {
  it('Reduce Motion does not mute haptics (UIKit controls keep theirs; the haptic then carries the event alone)', () => {
    const tree = mount(
      <Switch id="w" label="Wi-Fi" value={false} onChange={noop} />,
    );
    // Turned on after mount: the setting's change listeners run inside act() (the provider re-renders with it).
    fakeAccessibilityInfo.set('reduceMotion', true);
    press(findByTestID(tree.root, 'w'));
    expect(recording.moments()).toEqual(['toggle:on']);
  });

  it('no haptics where the module says the device has none (isSupported false: no Taptic Engine), and none under isHapticsEnabled={false}', () => {
    recording.available.haptics = false;
    const off = mount(
      <Switch id="a" label="Wi-Fi" value={false} onChange={noop} />,
    );
    press(findByTestID(off.root, 'a'));
    recording.available.haptics = true;
    const muted = mount(
      <recording.Provider isHapticsEnabled={false}>
        <Switch id="b" label="Bluetooth" value={false} onChange={noop} />
      </recording.Provider>,
    );
    press(findByTestID(muted.root, 'b'));
    expect(recording.played).toEqual([]);
  });
});

describe('the token table (pure)', () => {
  it("every moment and detail has a token, and the defaults are the native counterparts' kinds", () => {
    expect(hapticTokenFor({moment: 'threshold', armed: false})).toBe(
      'thresholdDisarm',
    );
    expect(hapticTokenFor({moment: 'outcome', outcome: 'warning'})).toBe(
      'outcomeWarning',
    );
    expect(HAPTIC_TOKEN_DEFAULTS).toEqual({
      select: 'selection',
      toggle: 'impactLight',
      edge: 'impactMedium',
      thresholdArm: 'impactLight',
      thresholdDisarm: 'impactRigid',
      commit: 'impactMedium',
      open: 'impactMedium',
      outcomeSuccess: 'notificationSuccess',
      outcomeWarning: 'notificationWarning',
      outcomeError: 'notificationError',
    });
  });

  it('resolveHaptic applies a token, "none" returns null; Android keeps the moment chain unless the kind changed', () => {
    expect(resolveHaptic({moment: 'toggle', on: true})?.kind).toBe(
      'impactLight',
    );
    expect(
      resolveHaptic({moment: 'toggle', on: true}, {toggle: 'none'}),
    ).toBeNull();
    const kept = resolveHaptic({moment: 'toggle', on: false})!;
    expect(androidHapticChain(kept).map(c => c.name)).toEqual([
      'TOGGLE_OFF',
      'CONTEXT_CLICK',
    ]);
    const changed = resolveHaptic(
      {moment: 'toggle', on: false},
      {toggle: 'selection'},
    )!;
    expect(changed.kind).toBe('selection');
    expect(androidHapticChain(changed).map(c => c.name)).toEqual([
      'SEGMENT_TICK',
      'CLOCK_TICK',
    ]);
  });

  it('detents: a stepped slider (≤ 10 steps) on every step, a fine one at marks only, never at the ends', () => {
    const stepped = {min: 0, max: 5, step: 1};
    const fine = {min: 0, max: 100, step: 1};
    expect(hasDetents(stepped)).toBe(true);
    expect(hasDetents(fine)).toBe(false);
    expect(hasDetents(fine, [{value: 0}, {value: 100}])).toBe(false);
    expect(crossesDetent(1, 2, stepped)).toBe(true);
    expect(crossesDetent(4, 5, stepped)).toBe(false);
    expect(crossesDetent(20, 30, fine, [{value: 25}])).toBe(true);
    expect(crossesDetent(25, 30, fine, [{value: 25}])).toBe(false);
    expect(crossesDetent(30, 20, fine, [{value: 25}])).toBe(true);
    expect(crossesDetent(30, 40, fine, [{value: 25}])).toBe(false);
  });
});

describe('follow-ups', () => {
  it('a chart scrub ticks per point only up to CHART_SCRUB_TICK_MAX_POINTS points (a press always ticks)', () => {
    expect(chartScrubTicks(0)).toBe(false);
    expect(chartScrubTicks(12)).toBe(true);
    expect(chartScrubTicks(CHART_SCRUB_TICK_MAX_POINTS)).toBe(true);
    expect(chartScrubTicks(CHART_SCRUB_TICK_MAX_POINTS + 1)).toBe(false);
    expect(chartScrubTicks(365)).toBe(false);
  });

  it('a screen reader adjust plays nothing on Slider (the library-wide rule)', () => {
    const tree = mount(
      <Slider
        id="a"
        label="Rating"
        value={2}
        min={0}
        max={5}
        step={1}
        onChange={noop}
      />,
    );
    act(() =>
      findByTestID(tree.root, 'a').props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    expect(recording.played).toEqual([]);
  });

  it("the theme's kind type is the platform's: ThemeHapticKind ⇔ HapticKind", () => {
    type Same<A, B> = [A] extends [B]
      ? [B] extends [A]
        ? true
        : false
      : false;
    const same: Same<ThemeHapticKind, HapticKind> = true;
    expect(same).toBe(true);
  });
});
