// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AvatarStatusDot. These tests check what the view tree sets (colours, sizes, accessibility properties), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID} from '../../test/tree';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Avatar} from './Avatar';
import {AvatarStatusDot} from './AvatarStatusDot';
import {AVATAR_STATUS_DOT_CONTRACT} from './AvatarStatusDot.contract';
import {examples} from './AvatarStatusDot.examples';
import {STATUS_DOT_DIAMETER} from './AvatarStatusDot.styles';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderDot(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, dot: findByTestID(tree.root, 'dot'), a: a as Astryx};
}

describe('AvatarStatusDot', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: success by default; each variant pairs a colour with a shape', () => {
    expect(AVATAR_STATUS_DOT_CONTRACT.core.variant?.default).toBe('success');
    const success = renderDot(<AvatarStatusDot id="dot" />);
    expect(flattenedStyle(success.dot).backgroundColor).toBe(
      success.a.tokens.color.success,
    );
    expect(
      success.dot.findAll(node => typeof node.type === 'string'),
    ).toHaveLength(1);
    const neutral = renderDot(<AvatarStatusDot id="dot" variant="neutral" />);
    const ring = neutral.dot.findAll(
      node =>
        typeof node.type === 'string' &&
        node !== neutral.dot &&
        node.props.style !== undefined,
    );
    // Core AvatarStatusDot `styles.neutral`: the ring glyph paints textSecondary (web parity fix, was iconSecondary).
    expect(flattenedStyle(ring[0]!).borderColor).toBe(
      neutral.a.tokens.color.textSecondary,
    );
    const error = renderDot(<AvatarStatusDot id="dot" variant="error" />);
    expect(flattenedStyle(error.dot).backgroundColor).toBe(
      error.a.tokens.color.error,
    );
    const bar = error.dot.findAll(
      node =>
        typeof node.type === 'string' &&
        node !== error.dot &&
        node.props.style !== undefined,
    );
    expect(flattenedStyle(bar[0]!).backgroundColor).toBe(
      error.a.tokens.color.onError,
    );
  });

  it('reads the avatar size; md alone', () => {
    const alone = renderDot(<AvatarStatusDot id="dot" />);
    expect(flattenedStyle(alone.dot).width).toBe(STATUS_DOT_DIAMETER.md);
    for (const size of ['xsm', 'sm', 'md', 'lg', 'xl'] as const) {
      const inAvatar = renderDot(
        <Avatar name="J D" size={size} status={<AvatarStatusDot id="dot" />} />,
      );
      expect(flattenedStyle(inAvatar.dot).width).toBe(
        STATUS_DOT_DIAMETER[size],
      );
    }
    // A pixel size takes the dot of the nearest named size (64 → lg 48, 96 → xl 128, 16 → xsm 20).
    expect(STATUS_DOT_DIAMETER[64]).toBe(STATUS_DOT_DIAMETER.lg);
    expect(STATUS_DOT_DIAMETER[96]).toBe(STATUS_DOT_DIAMETER.xl);
    expect(STATUS_DOT_DIAMETER[16]).toBe(STATUS_DOT_DIAMETER.xsm);
    expect(STATUS_DOT_DIAMETER[36]).toBe(STATUS_DOT_DIAMETER.md);
    const pixel = renderDot(
      <Avatar name="J D" size={64} status={<AvatarStatusDot id="dot" />} />,
    );
    expect(flattenedStyle(pixel.dot).width).toBe(STATUS_DOT_DIAMETER.lg);
  });

  it('accessibility: alone it is one image named by its label; in an avatar it is hidden and the avatar says it', () => {
    const alone = renderDot(<AvatarStatusDot id="dot" label="Online" />);
    expectAccessible(alone.dot, {
      role: 'image',
      label: 'Online',
      accessible: true,
    });
    const unnamed = renderDot(<AvatarStatusDot id="dot" />);
    expect(unnamed.dot.props.accessible).toBe(false);
    const inAvatar = renderDot(
      <Avatar
        id="avatar"
        name="Jane Doe"
        status={<AvatarStatusDot id="dot" label="Online" />}
      />,
    );
    expect(inAvatar.dot.props.accessibilityElementsHidden).toBe(true);
    expectAccessible(findByTestID(inAvatar.tree.root, 'avatar'), {
      role: 'image',
      label: 'Jane Doe, Online',
    });
  });

  it('reports through context, so a wrapper of the caller still reaches the avatar; the label follows changes', () => {
    function Wrapper({label}: {label: string}) {
      return <AvatarStatusDot variant="neutral" label={label} />;
    }
    const tree = renderWithTheme(
      <Avatar id="avatar" name="Jane Doe" status={<Wrapper label="Away" />} />,
    );
    expect(findByTestID(tree.root, 'avatar').props.accessibilityLabel).toBe(
      'Jane Doe, Away',
    );
    act(() =>
      tree.update(
        themedElement(
          <Avatar
            id="avatar"
            name="Jane Doe"
            status={<Wrapper label="Online" />}
          />,
        ),
      ),
    );
    expect(findByTestID(tree.root, 'avatar').props.accessibilityLabel).toBe(
      'Jane Doe, Online',
    );
    act(() =>
      tree.update(themedElement(<Avatar id="avatar" name="Jane Doe" />)),
    );
    expect(findByTestID(tree.root, 'avatar').props.accessibilityLabel).toBe(
      'Jane Doe',
    );
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(renderDot(<AvatarStatusDot id="dot" />).dot.props.nativeID).toBe(
      'dot',
    );
    const hidden = renderDot(
      <AvatarStatusDot id="dot" label="Online" isHidden />,
    ).dot;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing when the status changes', () => {
    const tree = renderWithTheme(<AvatarStatusDot label="Online" />);
    act(() =>
      tree.update(
        themedElement(<AvatarStatusDot variant="error" label="Busy" />),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    // Diameters are this library's proportional reading of core's avatar sizes, identical under every theme.
    expectTwoThemes(
      <AvatarStatusDot id="dot" variant="error" />,
      root => [findByTestID(root, 'dot')],
      {allowEqual: ['width', 'height']},
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<AvatarStatusDot id="dot" />);
    });
    expect(findByTestID(tree!.root, 'dot')).toBeTruthy();
  });
});
