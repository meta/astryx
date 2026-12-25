// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SegmentedControlItem. These tests check what the view tree sets (role, name, checked/disabled state, the pill, the
 * words' colours, the connected-group frame), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, press, queryByTestID} from '../../test/tree';
import {Icon} from '../Icon/Icon';
import {targetAuditRegistry} from '../internal/a11y';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {SegmentedControl} from './SegmentedControl';
import {
  SegmentedControlItem,
  type SegmentedControlItemProps,
} from './SegmentedControlItem';
import {SEGMENTED_CONTROL_ITEM_CONTRACT} from './SegmentedControlItem.contract';
import {ALL_FIXTURE_THEMES} from '../../test/render';
import {themeFixtures} from '../../test/themes';
import {contrastOf, segmentedText, segmentedTextFor} from '../theme/contrast';
import {examples} from './SegmentedControlItem.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function inControl(
  item: React.ReactElement<SegmentedControlItemProps>,
  value = 'a',
  onChange: (value: string) => void = () => undefined,
) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      <SegmentedControl label="x" value={value} onChange={onChange}>
        {item}
        <SegmentedControlItem value="other" label="Other" />
      </SegmentedControl>
      <Probe onValue={next => (a = next)} />
    </>,
  );
  return {tree, a: a as Astryx};
}

function pressableOf(root: ReactTestInstance, id: string): ReactTestInstance {
  return root.find(
    node =>
      typeof node.type !== 'string' &&
      node.props.testID === id &&
      typeof node.props.onPress === 'function',
  );
}

describe('SegmentedControlItem', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: label shown by default; the icon slot declared ahead of upstream (A1)', () => {
    expect(SEGMENTED_CONTROL_ITEM_CONTRACT.core.isLabelHidden?.default).toBe(
      false,
    );
    expect(SEGMENTED_CONTROL_ITEM_CONTRACT.divergesFromUpstream).toEqual([
      'icon',
    ]);
  });

  it('web parity: medium words (semibold selected), supporting size at sm, space.s3 at lg, concentric radius', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <SegmentedControl
          label="x"
          value="a"
          onChange={() => undefined}
          size="sm">
          <SegmentedControlItem id="s" value="a" label="Small" />
          <SegmentedControlItem value="b" label="Other" />
        </SegmentedControl>
        <SegmentedControl
          label="y"
          value="d"
          onChange={() => undefined}
          size="lg">
          <SegmentedControlItem id="l" value="d" label="Large" />
        </SegmentedControl>
        <Probe onValue={next => (a = next)} />
      </>,
      {theme: 'coreDefaults'},
    );
    const t = (a as Astryx).tokens;
    expect(flattenedStyle(findByText(tree.root, 'Small'))).toMatchObject({
      fontSize: t.font.supporting.size,
      fontWeight: String(t.font.weight.semibold),
    });
    expect(flattenedStyle(findByText(tree.root, 'Other')).fontWeight).toBe(
      String(t.font.weight.medium),
    );
    expect(flattenedStyle(pressableOf(tree.root, 'l')).paddingHorizontal).toBe(
      t.space.s3,
    );
    const pill = findByTestID(tree.root, 'l').findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).position === 'absolute' &&
        flattenedStyle(node).backgroundColor === t.color.backgroundSurface,
    );
    expect(flattenedStyle(pill[0]!).borderRadius).toBe(
      Math.max(0, t.radius.element - t.space.s0_5),
    );
  });

  it('selected: the raised pill and primary words; unselected: secondary words (primary where secondary misses 4.5:1 on the track), no pill', () => {
    const {tree, a} = inControl(
      <SegmentedControlItem id="i" value="a" label="Alpha" />,
    );
    const pill = findByTestID(tree.root, 'i').findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).position === 'absolute' &&
        flattenedStyle(node).backgroundColor ===
          a.tokens.color.backgroundSurface,
    );
    expect(pill).toHaveLength(1);
    expect(flattenedStyle(findByText(tree.root, 'Alpha')).color).toBe(
      a.tokens.color.textPrimary,
    );
    expect(flattenedStyle(findByText(tree.root, 'Other')).color).toBe(
      segmentedText(a),
    );
  });

  it('unselected words keep 4.5:1 on the track (neutral over the page and a surface) in every theme, light, dark and increased contrast', () => {
    const over = (top: string, bottom: string): string => {
      const at = (hex: string, i: number) =>
        parseInt(hex.slice(1 + i, 3 + i), 16) / 255;
      const alpha = top.length === 9 ? at(top, 6) : 1;
      const mix = (i: number) =>
        Math.round((at(top, i) * alpha + at(bottom, i) * (1 - alpha)) * 255)
          .toString(16)
          .padStart(2, '0');
      return `#${mix(0)}${mix(2)}${mix(4)}`;
    };
    const failures: string[] = [];
    const check = (
      name: string,
      color: (typeof themeFixtures)[keyof typeof themeFixtures]['light']['color'],
    ) => {
      const words = segmentedTextFor(color) as string;
      for (const ground of [
        color.backgroundBody,
        color.backgroundSurface,
      ] as string[]) {
        const ratio = contrastOf(words, over(color.neutral as string, ground));
        if (ratio === null || ratio < 4.5) {
          failures.push(
            `${name}: ${words} on ${color.neutral} over ${ground} = ${ratio?.toFixed(2)}`,
          );
        }
      }
    };
    for (const name of ALL_FIXTURE_THEMES) {
      const theme = themeFixtures[name];
      check(`${name} light`, theme.light.color);
      check(`${name} dark`, theme.dark.color);
      for (const mode of ['light', 'dark'] as const) {
        const raised = theme.increasedContrast?.[mode]?.color;
        if (raised) {
          check(`${name} ${mode} increased contrast`, {
            ...theme[mode].color,
            ...raised,
          } as typeof theme.light.color);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('under a theme that prefers platform controls (iOS Default) the drawn track and pill are capsules; an Astryx theme keeps its radius', () => {
    const shapes = (theme?: 'iosDefault') => {
      const tree = renderWithTheme(
        <SegmentedControl id="sc" label="View" value="a" onChange={() => {}}>
          <SegmentedControlItem id="i" value="a" label="Alpha" />
          <SegmentedControlItem value="b" label="Other" />
        </SegmentedControl>,
        theme !== undefined ? {theme} : {},
      );
      const track = findByTestID(tree.root, 'sc').findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).flexDirection === 'row',
      )[0]!;
      const pill = findByTestID(tree.root, 'i').findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).position === 'absolute' &&
          flattenedStyle(node).backgroundColor !== undefined,
      )[0]!;
      return {
        track: flattenedStyle(track).borderRadius,
        pill: flattenedStyle(pill).borderRadius,
      };
    };
    expect(shapes('iosDefault')).toEqual({track: 9999, pill: 9999});
    const astryx = shapes();
    expect(astryx.track).not.toBe(9999);
    expect(astryx.pill).not.toBe(9999);
  });

  it('a tap selects it through the control; disabled alone blocks it and draws textDisabled words', () => {
    const onChange = jest.fn();
    const {tree} = inControl(
      <SegmentedControlItem id="i" value="b" label="Beta" />,
      'a',
      onChange,
    );
    press(findByTestID(tree.root, 'i'));
    expect(onChange).toHaveBeenCalledWith('b');
    const disabled = inControl(
      <SegmentedControlItem id="i" value="b" label="Beta" isDisabled />,
      'a',
      onChange,
    );
    expect(pressableOf(disabled.tree.root, 'i').props.disabled).toBe(true);
    expect(flattenedStyle(findByText(disabled.tree.root, 'Beta')).color).toBe(
      disabled.a.tokens.color.textDisabled,
    );
  });

  it('under the control’s flush connected group a segment draws no border or radius of its own', () => {
    const {tree} = inControl(
      <SegmentedControlItem id="i" value="b" label="Beta" />,
    );
    expect(flattenedStyle(findByTestID(tree.root, 'i'))).toMatchObject({
      borderRadius: 0,
      borderWidth: 0,
    });
  });

  it('icon before the words; isLabelHidden draws only the icon and the label still names it; wraps, never truncates', () => {
    const {tree} = inControl(
      <SegmentedControlItem
        id="i"
        value="a"
        label="Calendar"
        icon="calendar"
        isLabelHidden
      />,
    );
    expect(findByTestID(tree.root, 'i').findAllByType(Icon)).toHaveLength(1);
    expect(() =>
      findByText(findByTestID(tree.root, 'i'), 'Calendar'),
    ).toThrow();
    expectAccessible(findByTestID(tree.root, 'i'), {
      role: 'radio',
      label: 'Calendar',
      state: {checked: true},
    });
    const words = inControl(
      <SegmentedControlItem value="a" label="A long label" />,
    );
    // Never cut: no line limit and no ellipsis; a long label wraps.
    expect(
      findByText(words.tree.root, 'A long label').props.numberOfLines,
    ).toBeUndefined();
    expect(
      findByText(words.tree.root, 'A long label').props.ellipsizeMode,
    ).toBeUndefined();
  });

  it('outside a SegmentedControl it is unselected and inert; one radio element', () => {
    const tree = renderWithTheme(
      <SegmentedControlItem id="i" value="a" label="Alone" />,
    );
    expect(findByTestID(tree.root, 'i').props.accessibilityState).toMatchObject(
      {checked: false},
    );
    act(() => pressableOf(tree.root, 'i').props.onPress());
    expectSingleFocusable(tree.root);
  });

  it('hit floor and audit: each segment registers a press target', () => {
    const before = targetAuditRegistry.size();
    const {tree} = inControl(<SegmentedControlItem value="a" label="x" />);
    expect(targetAuditRegistry.size()).toBe(before + 2);
    act(() => tree.unmount());
    expect(targetAuditRegistry.size()).toBe(before);
  });

  it('base props: id → testID + nativeID on the segment; isHidden hides it', () => {
    expect(
      findByTestID(
        inControl(<SegmentedControlItem id="i" value="a" label="x" />).tree
          .root,
        'i',
      ).props.nativeID,
    ).toBe('i');
    const hidden = findByTestID(
      inControl(<SegmentedControlItem id="i" value="a" label="x" isHidden />)
        .tree.root,
      'i',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing when selected', () => {
    const {tree} = inControl(
      <SegmentedControlItem id="i" value="b" label="x" />,
    );
    press(findByTestID(tree.root, 'i'));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <SegmentedControl label="x" value="a" onChange={() => undefined}>
        <SegmentedControlItem id="i" value="a" label="Words" />
      </SegmentedControl>,
      root => [findByText(root, 'Words'), findByTestID(root, 'i')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <SegmentedControlItem id="i" value="a" label="x" />,
      );
    });
    expect(queryByTestID(tree!.root, 'i')).toBeTruthy();
  });
});
