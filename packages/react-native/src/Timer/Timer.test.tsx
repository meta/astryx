// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Timer. These tests check what the view tree sets (words, ticks, text styles), not what VoiceOver or TalkBack read or
 * what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, textContent} from '../../test/tree';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {formatElapsed, msUntilChange} from './internal/format';
import {Timer} from './Timer';
import {TIMER_CONTRACT} from './Timer.contract';
import {examples} from './Timer.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderTimer(
  node: React.ReactElement,
  options: {locale?: string} = {},
) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
    options.locale ? {strings: {locale: options.locale}} : {},
  );
  return {
    tree,
    words: () => textContent(findByTestID(tree.root, 't')),
    root: findByTestID(tree.root, 't'),
    a: a as Astryx,
  };
}

/** One act per second: React schedules the next tick when each act ends. */
function advance(seconds: number) {
  for (let k = 0; k < seconds; k++) {
    act(() => jest.advanceTimersByTime(1000));
  }
}

const NOW = Date.parse('2026-02-19T17:00:00Z');

describe('Timer', () => {
  beforeEach(() => jest.setSystemTime(NOW));

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: elapsed, supporting, secondary; counts from mount', () => {
    expect([
      TIMER_CONTRACT.core.format?.default,
      TIMER_CONTRACT.core.type?.default,
      TIMER_CONTRACT.core.color?.default,
    ]).toEqual(['elapsed', 'supporting', 'secondary']);
    const {words, root, a, tree} = renderTimer(<Timer id="t" />);
    expect(words()).toBe('0s');
    expect(flattenedStyle(root)).toMatchObject({
      color: a.tokens.color.textSecondary,
      fontSize: a.tokens.font.supporting.size,
      fontVariant: ['tabular-nums'],
    });
    advance(5);
    expect(words()).toBe('5s');
    act(() => tree.unmount());
  });

  it('elapsed: compact units, seconds dropped from one hour; clock: m:ss then h:mm:ss', () => {
    expect(formatElapsed(65_000, 'elapsed', 'en-US')).toBe('1m 5s');
    expect(formatElapsed(120_000, 'elapsed', 'en-US')).toBe('2m');
    expect(formatElapsed(3_725_000, 'elapsed', 'en-US')).toBe('1h 2m');
    expect(formatElapsed(7_200_000, 'elapsed', 'en-US')).toBe('2h');
    expect(formatElapsed(65_000, 'clock', 'en-US')).toBe('1:05');
    expect(formatElapsed(3_725_000, 'clock', 'en-US')).toBe('1:02:05');
    expect(formatElapsed(-5000, 'clock', 'en-US')).toBe('0:00');
    expect(formatElapsed(65_000, 'elapsed', 'de-DE')).toBe(
      `${new Intl.NumberFormat('de-DE', {style: 'unit', unit: 'minute', unitDisplay: 'narrow'}).format(1)} ${new Intl.NumberFormat('de-DE', {style: 'unit', unit: 'second', unitDisplay: 'narrow'}).format(5)}`,
    );
  });

  it('ticks: each second; each minute for elapsed past an hour; clock stays second-precise', () => {
    expect(msUntilChange(1500, 'elapsed')).toBe(500);
    expect(msUntilChange(3_725_000, 'elapsed')).toBe(55_000);
    expect(msUntilChange(3_725_000, 'clock')).toBe(1000);
  });

  it('startTime: counts from an earlier start', () => {
    const {words, tree} = renderTimer(
      <Timer id="t" startTime={NOW - 3_725_000} format="clock" />,
    );
    expect(words()).toBe('1:02:05');
    advance(2);
    expect(words()).toBe('1:02:07');
    act(() => tree.unmount());
  });

  it('typography: type, size, colour and weight go to the library Text; inherit without an owner reads as body', () => {
    const prominent = renderTimer(
      <Timer id="t" type="body" size="lg" color="primary" weight="semibold" />,
    );
    expect(flattenedStyle(prominent.root)).toMatchObject({
      color: prominent.a.tokens.color.textPrimary,
      fontSize: prominent.a.tokens.font.size.lg,
    });
    const inherit = renderTimer(
      <Timer id="t" type="inherit" color="inherit" />,
    );
    expect(flattenedStyle(inherit.root)).toMatchObject({
      fontSize: inherit.a.tokens.font.body.size,
      color: inherit.a.tokens.color.textPrimary,
    });
  });

  it('accessibility: plain words, not a live region; nothing is announced as it ticks', () => {
    const {root, tree} = renderTimer(<Timer id="t" />);
    expect(root.props.accessibilityLiveRegion).toBeUndefined();
    expect(root.props.accessibilityRole).toBeUndefined();
    advance(3);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    act(() => tree.unmount());
  });

  it('base props: id → testID + nativeID on the words; isHidden hides them', () => {
    expect(renderTimer(<Timer id="t" />).root.props.nativeID).toBe('t');
    const hidden = renderTimer(<Timer id="t" isHidden />).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<Timer id="t" />, root => [findByTestID(root, 't')]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Timer id="t" />);
    });
    expect(textContent(findByTestID(tree!.root, 't'))).toBe('0s');
    act(() => tree!.unmount());
  });
});
