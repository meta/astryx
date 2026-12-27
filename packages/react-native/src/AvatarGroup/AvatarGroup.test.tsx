// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AvatarGroup. These tests check what the view tree sets (overlap, sizes, accessibility properties), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {Avatar} from '../Avatar/Avatar';
import {
  AVATAR_GROUP_RING_DP,
  AVATAR_SIZE_DP,
  groupOverlap,
} from '../Avatar/Avatar.styles';
import {resetSlotWarnings} from '../internal/composition';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {AvatarGroup} from './AvatarGroup';
import {AvatarGroupOverflow} from './AvatarGroupOverflow';
import {AVATAR_GROUP_CONTRACT} from './AvatarGroup.contract';
import {examples} from './AvatarGroup.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderGroup(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 'g'), a: a as Astryx};
}

const three = (props: Partial<React.ComponentProps<typeof Avatar>> = {}) =>
  ['a', 'b', 'c'].map(id => (
    <Avatar key={id} id={id} name={`Person ${id}`} {...props} />
  ));

describe('AvatarGroup', () => {
  beforeEach(() => resetSlotWarnings());

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: md circle by default; the group size and shape win over each child, default included', () => {
    expect(AVATAR_GROUP_CONTRACT.core.size?.default).toBe('md');
    expect(AVATAR_GROUP_CONTRACT.core.shape?.default).toBe('circle');
    const {tree, a} = renderGroup(
      <AvatarGroup id="g">{three({size: 'xl', shape: 'square'})}</AvatarGroup>,
    );
    for (const id of ['a', 'b', 'c']) {
      expect(flattenedStyle(findByTestID(tree.root, id))).toMatchObject({
        width: AVATAR_SIZE_DP.md,
        borderRadius: a.tokens.radius.full,
      });
    }
    const lg = renderGroup(
      <AvatarGroup id="g" size="lg" shape="rounded">
        {three()}
      </AvatarGroup>,
    );
    expect(flattenedStyle(findByTestID(lg.tree.root, 'b'))).toMatchObject({
      width: AVATAR_SIZE_DP.lg,
      borderRadius: lg.a.tokens.radius.element,
    });
  });

  it('overlap: every avatar slides under its neighbour; the group pads its start edge by the same amount', () => {
    for (const size of ['xsm', 'sm', 'md', 'lg', 'xl'] as const) {
      const {tree, root, a} = renderGroup(
        <AvatarGroup id="g" size={size}>
          {three()}
        </AvatarGroup>,
      );
      expect(flattenedStyle(root)).toMatchObject({
        flexDirection: 'row',
        paddingStart: groupOverlap(size),
      });
      for (const id of ['a', 'b', 'c']) {
        // Core `groupStyles.ring`: a 2 px content-box border and fill of backgroundSurface.
        expect(flattenedStyle(findByTestID(tree.root, id))).toMatchObject({
          marginStart: -groupOverlap(size),
          borderWidth: AVATAR_GROUP_RING_DP,
          borderColor: a.tokens.color.backgroundSurface,
          boxSizing: 'content-box',
        });
      }
    }
    // Core's pixel sizes work in a group too: a quarter of the size.
    const pixel = renderGroup(
      <AvatarGroup id="g" size={64}>
        {three()}
      </AvatarGroup>,
    );
    expect(flattenedStyle(pixel.root).paddingStart).toBe(16);
    expect(flattenedStyle(findByTestID(pixel.tree.root, 'b'))).toMatchObject({
      width: 64,
      height: 64,
      marginStart: -16,
    });
    // Outside a group an avatar does not overlap.
    const alone = renderGroup(<Avatar id="g" name="A" />);
    expect(flattenedStyle(alone.root).marginStart).toBeUndefined();
  });

  it('initials stay whole: an avatar the next one covers centres its letters in the part that stays visible', () => {
    // The frame (the initials' nearest host ancestor) gives up the covered strip at its end edge: the overlap less its own
    // ring, which the next avatar covers first.
    const frameOf = (root: ReactTestInstance, id: string) => {
      let node = findByText(findByTestID(root, id), /^P[ABC]$/).parent;
      while (node !== null && typeof node.type !== 'string') {
        node = node.parent;
      }
      return flattenedStyle(node!);
    };
    for (const size of ['xsm', 'sm', 'md', 'lg', 'xl'] as const) {
      const {tree} = renderGroup(
        <AvatarGroup id="g" size={size}>
          {three()}
        </AvatarGroup>,
      );
      const covered = groupOverlap(size) - AVATAR_GROUP_RING_DP;
      expect(frameOf(tree.root, 'a').paddingEnd).toBe(covered);
      expect(frameOf(tree.root, 'b').paddingEnd).toBe(covered);
      // The last avatar is the front one: nothing covers it, its initials stay centred.
      expect(frameOf(tree.root, 'c').paddingEnd).toBeUndefined();
      expect(AVATAR_SIZE_DP[size] - covered).toBeGreaterThan(
        AVATAR_SIZE_DP[size] / 2,
      );
    }
    // A following overflow chip covers the last avatar too; the chip itself is the front.
    const withChip = renderGroup(
      <AvatarGroup id="g">
        {three()}
        <AvatarGroupOverflow count={4} />
      </AvatarGroup>,
    );
    expect(frameOf(withChip.tree.root, 'c').paddingEnd).toBe(
      groupOverlap('md') - AVATAR_GROUP_RING_DP,
    );
    // Outside a group an avatar's initials are centred in the whole frame.
    const alone = renderWithTheme(<Avatar id="solo" name="Person A" />);
    expect(frameOf(alone.root, 'solo').paddingEnd).toBeUndefined();
  });

  it('renders exactly the children it is given, in order (it never slices)', () => {
    const many = ['a', 'b', 'c', 'd', 'e', 'f', 'g2'].map(id => (
      <Avatar key={id} id={id} name={id} />
    ));
    const {tree} = renderGroup(<AvatarGroup id="g">{many}</AvatarGroup>);
    expect(
      tree.root
        .findAll(
          node =>
            typeof node.type === 'string' &&
            typeof node.props.testID === 'string' &&
            node.props.testID !== 'g',
        )
        .map(node => node.props.testID),
    ).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g2']);
  });

  it('warns once in development when a child is known not to be an Avatar part; an app wrapper passes', () => {
    resetSlotWarnings();
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    function TeamAvatar() {
      return <Avatar id="t" name="Team" />;
    }
    renderGroup(
      <AvatarGroup id="g">
        <TeamAvatar />
      </AvatarGroup>,
    );
    expect(warn).not.toHaveBeenCalled();
    renderGroup(
      <AvatarGroup id="g">
        <View />
      </AvatarGroup>,
    );
    renderGroup(
      <AvatarGroup id="g">
        <View />
      </AvatarGroup>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]![0])).toMatch(
      /AvatarGroup: the children slot holds View/,
    );
    warn.mockRestore();
  });

  it('accessibility: the row is not an element; each avatar keeps its own name', () => {
    const {tree, root} = renderGroup(
      <AvatarGroup id="g">{three()}</AvatarGroup>,
    );
    expect(root.props.accessible).toBe(false);
    expect(root.props.accessibilityLabel).toBeUndefined();
    expect(findByTestID(tree.root, 'b').props.accessibilityLabel).toBe(
      'Person b',
    );
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      renderGroup(<AvatarGroup id="g">{three()}</AvatarGroup>).root.props
        .nativeID,
    ).toBe('g');
    const hidden = renderGroup(
      <AvatarGroup id="g" isHidden>
        {three()}
      </AvatarGroup>,
    ).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<AvatarGroup>{three()}</AvatarGroup>);
    act(() =>
      tree.update(
        themedElement(<AvatarGroup size="lg">{three()}</AvatarGroup>),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    // Overlap and frame sizes derive from core's avatar pixel sizes, identical under every theme.
    expectTwoThemes(
      <AvatarGroup id="g">{three()}</AvatarGroup>,
      root => [findByTestID(root, 'g'), findByTestID(root, 'a')],
      {
        allowEqual: [
          'paddingStart',
          'paddingVertical',
          'width',
          'height',
          'marginStart',
          'outlineWidth',
        ],
      },
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<AvatarGroup id="g">{three()}</AvatarGroup>);
    });
    expect(findByTestID(tree!.root, 'g')).toBeTruthy();
  });
});
