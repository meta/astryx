// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * IconBadge. These tests check what the view tree sets (badge shape, drawn and spoken words, token colours, placement,
 * merged labels and press wiring), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text, View} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findAllByRole, findByTestID, findByText, press} from '../../test/tree';
import {targetAuditRegistry} from '../internal/a11y';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {IconBadge} from './IconBadge';
import {ICON_BADGE_CONTRACT} from './IconBadge.contract';
import {examples} from './IconBadge.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderBadge(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 'b'), a: a as Astryx};
}

const anchor = <View testID="anchor" />;
const badgeOf = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      flattenedStyle(node).position === 'absolute',
  )[0];

describe('IconBadge', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: max 99, error variant, top-end by default', () => {
    expect(ICON_BADGE_CONTRACT.core.max?.default).toBe(99);
    expect(ICON_BADGE_CONTRACT.core.variant?.default).toBe('error');
    expect(ICON_BADGE_CONTRACT.core.placement?.default).toBe('top-end');
  });

  it('count: a pill with the count in on-colour words on the variant fill; top-end corner', () => {
    const {root, a} = renderBadge(
      <IconBadge id="b" count={3}>
        {anchor}
      </IconBadge>,
    );
    const badge = badgeOf(root) as ReactTestInstance;
    expect(flattenedStyle(badge)).toMatchObject({
      backgroundColor: a.tokens.color.error,
      borderColor: a.tokens.color.backgroundSurface,
      borderRadius: a.tokens.radius.full,
      top: -a.tokens.space.s1,
      end: -a.tokens.space.s1,
    });
    expect(flattenedStyle(findByText(badge, '3')).color).toBe(
      a.tokens.color.onError,
    );
    expect(flattenedStyle(badge).minHeight).toBe(
      a.scaled(a.tokens.space.s4) + a.tokens.size.borderWidth * 4,
    );
  });

  it('above max: draws "{max}+" (display only) and says the exact count', () => {
    const {root} = renderBadge(
      <IconBadge id="b" count={120} label="Messages">
        {anchor}
      </IconBadge>,
    );
    expect(findByText(root, '99+')).toBeTruthy();
    expectAccessible(root, {role: 'text', label: 'Messages, 120 new'});
    const capped = renderBadge(
      <IconBadge id="b" count={12} max={9}>
        {anchor}
      </IconBadge>,
    ).root;
    expect(findByText(capped, '9+')).toBeTruthy();
  });

  it('zero or negative draws no badge; the anchor stays', () => {
    const {root} = renderBadge(
      <IconBadge id="b" count={0} label="Messages">
        {anchor}
      </IconBadge>,
    );
    expect(badgeOf(root)).toBeUndefined();
    expect(findByTestID(root, 'anchor')).toBeTruthy();
    expectAccessible(root, {role: 'text', label: 'Messages'});
  });

  it('dot and glyph: shape, default and custom words', () => {
    const dot = renderBadge(
      <IconBadge id="b" isDot label="Ada">
        {anchor}
      </IconBadge>,
    );
    expect(
      flattenedStyle(badgeOf(dot.root) as ReactTestInstance),
    ).toMatchObject({
      width: dot.a.tokens.space.s2 + dot.a.tokens.size.borderWidth * 4,
      top: -dot.a.tokens.space.s0_5,
    });
    expectAccessible(dot.root, {label: 'Ada, New'});
    const glyph = renderBadge(
      <IconBadge
        id="b"
        glyph="check"
        variant="success"
        badgeLabel="Downloaded"
        label="Album">
        {anchor}
      </IconBadge>,
    );
    expect(
      flattenedStyle(badgeOf(glyph.root) as ReactTestInstance).backgroundColor,
    ).toBe(glyph.a.tokens.color.success);
    expectAccessible(glyph.root, {label: 'Album, Downloaded'});
  });

  it('placements are logical corners', () => {
    const {root, a} = renderBadge(
      <IconBadge id="b" count={1} placement="bottom-start">
        {anchor}
      </IconBadge>,
    );
    expect(flattenedStyle(badgeOf(root) as ReactTestInstance)).toMatchObject({
      bottom: -a.tokens.space.s1,
      start: -a.tokens.space.s1,
    });
  });

  it('with label: one element; the anchor and badge are hidden inside it', () => {
    const {root} = renderBadge(
      <IconBadge id="b" count={1} label="Messages">
        {anchor}
      </IconBadge>,
    );
    expectAccessible(root, {role: 'text', label: 'Messages, 1 new'});
    let wrapper = findByTestID(root, 'anchor').parent;
    while (wrapper && wrapper.props.importantForAccessibility === undefined)
      wrapper = wrapper.parent;
    expect(wrapper?.props.importantForAccessibility).toBe(
      'no-hide-descendants',
    );
    expect(wrapper).not.toBe(root);
    expect(
      (badgeOf(root) as ReactTestInstance).props.importantForAccessibility,
    ).toBe('no-hide-descendants');
  });

  it('without label: the anchor keeps its semantics and the badge words are their own text element', () => {
    const {root} = renderBadge(
      <IconBadge id="b" count={2}>
        <Text accessibilityRole="button">Inbox</Text>
      </IconBadge>,
    );
    expect(root.props.accessible).toBe(false);
    expectAccessible(badgeOf(root) as ReactTestInstance, {
      role: 'text',
      label: '2 new',
    });
  });

  it('onClick: one button named by label and the badge words; press calls back with no argument; target registered', () => {
    const onClick = jest.fn();
    const before = targetAuditRegistry.size();
    const {tree} = renderBadge(
      <IconBadge id="b" count={4} label="Notifications" onClick={onClick}>
        {anchor}
      </IconBadge>,
    );
    const [button] = findAllByRole(tree.root, 'button');
    expectAccessible(button as ReactTestInstance, {
      role: 'button',
      label: 'Notifications, 4 new',
    });
    press(button as ReactTestInstance);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick.mock.calls[0]).toEqual([]);
    expect(targetAuditRegistry.size()).toBeGreaterThan(before);
  });

  it('base props: id → testID/nativeID; isHidden hides it', () => {
    expect(
      renderBadge(
        <IconBadge id="b" count={1}>
          {anchor}
        </IconBadge>,
      ).root.props.nativeID,
    ).toBe('b');
    expect(
      flattenedStyle(
        renderBadge(
          <IconBadge id="b" count={1} isHidden>
            {anchor}
          </IconBadge>,
        ).root,
      ).display,
    ).toBe('none');
  });

  it('two themes: the badge reads the theme', () => {
    expectTwoThemes(
      <IconBadge id="b" count={3}>
        {anchor}
      </IconBadge>,
      root => [badgeOf(findByTestID(root, 'b')) as ReactTestInstance],
    );
  });
});
