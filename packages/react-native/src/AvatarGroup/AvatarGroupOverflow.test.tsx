// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AvatarGroupOverflow. These tests check what the view tree sets (size, words, press wiring, accessibility
 * properties), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, press} from '../../test/tree';
import {Avatar} from '../Avatar/Avatar';
import {AVATAR_SIZE_DP, groupOverlap} from '../Avatar/Avatar.styles';
import {targetAuditRegistry} from '../internal/a11y';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {AvatarGroup} from './AvatarGroup';
import {AvatarGroupOverflow} from './AvatarGroupOverflow';
import {AVATAR_GROUP_OVERFLOW_CONTRACT} from './AvatarGroupOverflow.contract';
import {examples} from './AvatarGroupOverflow.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderChip(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 'o'), a: a as Astryx};
}

describe('AvatarGroupOverflow', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: count is required; "+N" by default, the given words instead', () => {
    expect(AVATAR_GROUP_OVERFLOW_CONTRACT.core.count?.required).toBe(true);
    const plain = renderChip(<AvatarGroupOverflow id="o" count={1234} />);
    expect(findByText(plain.root, '+1,234')).toBeTruthy();
    const custom = renderChip(
      <AvatarGroupOverflow id="o" count={120} children="99+" />,
    );
    expect(findByText(custom.root, '99+')).toBeTruthy();
    // The name always comes from count.
    expect(custom.root.props.accessibilityLabel).toBe('120 more');
  });

  it('takes the group size and shape and overlaps like an avatar; md circle alone; grows into a pill', () => {
    const alone = renderChip(<AvatarGroupOverflow id="o" count={2} />);
    expect(flattenedStyle(alone.root)).toMatchObject({
      minWidth: AVATAR_SIZE_DP.md,
      height: AVATAR_SIZE_DP.md,
      borderRadius: alone.a.tokens.radius.full,
    });
    expect(flattenedStyle(alone.root).width).toBeUndefined();
    const grouped = renderChip(
      <AvatarGroup size="lg" shape="rounded">
        <Avatar name="Ada" />
        <AvatarGroupOverflow id="o" count={2} />
      </AvatarGroup>,
    );
    expect(flattenedStyle(grouped.root)).toMatchObject({
      minWidth: AVATAR_SIZE_DP.lg,
      height: AVATAR_SIZE_DP.lg,
      borderRadius: grouped.a.tokens.radius.element,
      marginStart: -groupOverlap('lg'),
    });
  });

  it('press: onClick makes a button that calls back with no argument; registered with the audit', () => {
    const onClick = jest.fn();
    const before = targetAuditRegistry.size();
    const {tree, root} = renderChip(
      <AvatarGroupOverflow id="o" count={4} onClick={onClick} />,
    );
    expectAccessible(root, {role: 'button', label: '4 more'});
    press(root);
    expect(onClick).toHaveBeenCalledWith();
    expect(targetAuditRegistry.size()).toBe(before + 1);
    expectSingleFocusable(tree.root);
    act(() => tree.unmount());
  });

  it('accessibility: without onClick one text element named by the count; localized digits', () => {
    expectAccessible(
      renderChip(<AvatarGroupOverflow id="o" count={3} />).root,
      {role: 'text', label: '3 more', accessible: true},
    );
    const de = renderWithTheme(<AvatarGroupOverflow id="o" count={1500} />, {
      strings: {locale: 'de-DE'},
    });
    expect(findByTestID(de.root, 'o').props.accessibilityLabel).toBe(
      '1.500 more',
    );
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      renderChip(<AvatarGroupOverflow id="o" count={2} />).root.props.nativeID,
    ).toBe('o');
    const hidden = renderChip(
      <AvatarGroupOverflow id="o" count={2} isHidden />,
    ).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing when the count changes', () => {
    const tree = renderWithTheme(<AvatarGroupOverflow count={2} />);
    act(() => tree.update(themedElement(<AvatarGroupOverflow count={3} />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('fill: the Avatar fallback’s gray fill, gray words and emphasized ring, so "+N" reads on a muted or dark surface', () => {
    const {root, a} = renderChip(<AvatarGroupOverflow id="o" count={2} />);
    const c = a.tokens.color;
    expect(flattenedStyle(root)).toMatchObject({
      backgroundColor: c.backgroundGray,
      borderColor: c.borderEmphasized,
      borderWidth: a.tokens.size.borderWidth,
    });
    expect(flattenedStyle(findByText(root, '+2')).color).toBe(c.textGray);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <AvatarGroupOverflow id="o" count={2} />,
      root => [findByTestID(root, 'o'), findByText(root, '+2')],
      {
        allowEqual: [
          'minWidth',
          'height',
          'paddingHorizontal',
          'fontSize',
          'lineHeight',
        ],
      },
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<AvatarGroupOverflow id="o" count={2} />);
    });
    expect(findByTestID(tree!.root, 'o')).toBeTruthy();
  });
});
