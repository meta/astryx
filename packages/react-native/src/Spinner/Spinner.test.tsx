// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Spinner. These tests check what the view tree sets (ring styles, accessibility properties, whether the rotation
 * starts), not what VoiceOver or TalkBack read or what a device animates.
 */
import React from 'react';
import {Animated} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {EN_US_STRINGS} from '../i18n/strings';
import {SurroundingText} from '../internal/surroundingText';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Spinner} from './Spinner';
import {SPINNER_CONTRACT} from './Spinner.contract';
import {examples} from './Spinner.examples';
import {SPINNER_RING} from './Spinner.styles';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

/** The ring: the rotating frame and its three layers (track, arc, arc turned 45°). */
function ringOf(root: ReactTestInstance) {
  const frame = root.findAll(
    node => (node.type as unknown) === 'View' && node.children.length === 3,
    {deep: true},
  )[0]!;
  const [track, arc, second] = frame.children as ReactTestInstance[];
  return {frame, track: track!, arc: arc!, second: second!};
}

function renderSpinner(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  const root = findByTestID(tree.root, 's');
  return {tree, root, ...ringOf(root), a: a as Astryx};
}

describe('Spinner', () => {
  it('web parity: the ring and its label are space.s2 apart (core Spinner wrapper)', () => {
    const {root, a} = renderSpinner(<Spinner id="s" label="Loading" />);
    expect(flattenedStyle(root).gap).toBe(a.tokens.space.s2);
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: md and default shade — accent arc over the track, 135° of arc', () => {
    expect(SPINNER_CONTRACT.core.size?.default).toBe('md');
    expect(SPINNER_CONTRACT.core.shade?.default).toBe('default');
    const {frame, track, arc, second, a} = renderSpinner(<Spinner id="s" />);
    expect(flattenedStyle(frame)).toMatchObject({
      width: SPINNER_RING.md.diameter,
      height: SPINNER_RING.md.diameter,
    });
    expect(flattenedStyle(track)).toMatchObject({
      borderColor: a.tokens.color.track,
      borderWidth: SPINNER_RING.md.stroke,
      borderRadius: SPINNER_RING.md.diameter / 2,
    });
    expect(flattenedStyle(arc)).toMatchObject({
      borderTopColor: a.tokens.color.accent,
      borderColor: 'transparent',
    });
    expect(flattenedStyle(second).transform).toEqual([{rotate: '45deg'}]);
  });

  it('contract: every size and shade', () => {
    for (const size of ['sm', 'md', 'lg', 'xl'] as const) {
      const {frame, track} = renderSpinner(<Spinner id="s" size={size} />);
      expect(flattenedStyle(frame).width).toBe(SPINNER_RING[size].diameter);
      expect(flattenedStyle(track).borderWidth).toBe(SPINNER_RING[size].stroke);
    }
    const subtle = renderSpinner(<Spinner id="s" shade="subtle" />);
    expect(flattenedStyle(subtle.arc).borderTopColor).toBe(
      subtle.a.tokens.color.textSecondary,
    );
    const media = renderSpinner(<Spinner id="s" shade="onMedia" />);
    expect(flattenedStyle(media.arc).borderTopColor).toBe(
      media.a.tokens.color.onDark,
    );
    expect(flattenedStyle(media.track).borderColor).toBe(
      `${media.a.tokens.color.onDark.slice(0, 7)}4d`,
    );
    const inherit = renderSpinner(
      <SurroundingText color="#336699ff">
        <Spinner id="s" shade="inherit" />
      </SurroundingText>,
    );
    expect(flattenedStyle(inherit.arc).borderTopColor).toBe('#336699ff');
    expect(flattenedStyle(inherit.track).borderColor).toBe('#3366994d');
    const bare = renderSpinner(<Spinner id="s" shade="inherit" />);
    expect(flattenedStyle(bare.arc).borderTopColor).toBe(
      bare.a.tokens.color.textPrimary,
    );
  });

  it('rotates with the motion setting; holds a static arc under Reduce Motion', () => {
    const start = jest.fn();
    const stop = jest.fn();
    const loop = jest
      .spyOn(Animated, 'loop')
      .mockReturnValue({start, stop, reset: jest.fn()});
    renderSpinner(<Spinner id="s" />);
    expect(start).toHaveBeenCalledTimes(1);
    fakeAccessibilityInfo.set('reduceMotion', true);
    expect(stop).toHaveBeenCalledTimes(1);
    expect(loop).toHaveBeenCalledTimes(1);
    loop.mockRestore();
  });

  it('onMedia: the label takes the on-dark ink, like the ring; other shades keep the secondary words', () => {
    const media = renderSpinner(
      <Spinner id="s" shade="onMedia" label="Uploading" />,
    );
    expect(flattenedStyle(findByText(media.tree.root, 'Uploading')).color).toBe(
      media.a.tokens.color.onDark,
    );
    const plain = renderSpinner(<Spinner id="s" label="Uploading" />);
    expect(flattenedStyle(findByText(plain.tree.root, 'Uploading')).color).toBe(
      plain.a.tokens.color.textSecondary,
    );
  });

  it('accessibility: one progress element, busy, named by its label or the localized loading word', () => {
    const plain = renderSpinner(<Spinner id="s" />);
    expectAccessible(plain.root, {
      role: 'progressbar',
      label: EN_US_STRINGS.loading,
      state: {busy: true},
      accessible: true,
    });
    expectSingleFocusable(plain.tree.root);
    const labelled = renderSpinner(<Spinner id="s" label="Fetching updates" />);
    expectAccessible(labelled.root, {label: 'Fetching updates'});
    expect(findByText(labelled.tree.root, 'Fetching updates')).toBeTruthy();
    expectSingleFocusable(labelled.tree.root);
    const localized = renderWithTheme(<Spinner id="s" />, {
      strings: {loading: 'Chargement'},
    });
    expectAccessible(findByTestID(localized.root, 's'), {label: 'Chargement'});
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(renderSpinner(<Spinner id="s" />).root.props.nativeID).toBe('s');
    const hidden = renderSpinner(<Spinner id="s" isHidden />).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing itself (owners announce loading)', () => {
    const tree = renderWithTheme(<Spinner />);
    act(() => tree.update(themedElement(<Spinner label="Done soon" />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ (ring metrics are core px in every theme); renders with no provider', () => {
    expectTwoThemes(
      <Spinner id="s" label="Loading files" />,
      root => {
        const ring = ringOf(findByTestID(root, 's'));
        return [ring.track, ring.arc, findByText(root, 'Loading files')];
      },
      {allowEqual: ['width', 'height', 'borderWidth', 'borderRadius']},
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Spinner id="s" />);
    });
    expect(findByTestID(tree!.root, 's')).toBeTruthy();
  });
});
