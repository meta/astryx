// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Outline. These tests check what the view tree sets (entries, names, states, indent, indicator position, reported
 * callbacks), not what VoiceOver or TalkBack read or what a device animates.
 */
import React from 'react';
import {Animated} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {flattenedStyle} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findAllByRole, findByText, press} from '../../test/tree';
import {
  expectBaseProps,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  render,
} from '../Layout/__tests__/layoutTestUtils';
import {targetAuditRegistry} from '../internal/a11y';
import {resetControlledWarnings} from '../internal/controlled';
import {Outline} from './Outline';
import {OUTLINE_CONTRACT} from './Outline.contract';
import {examples} from './Outline.examples';
import {OUTLINE_RULE_WIDTH} from './Outline.styles';
import {capsuleGeometry, middleSpansCaps} from '../../test/capsule';

// The test renderer has no native animation driver (nativeAnimations.test.tsx checks the library asks for it).
jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const items = [
  {id: 'overview', label: 'Overview', level: 2},
  {id: 'install', label: 'Installation', level: 2},
  {id: 'tokens', label: 'Tokens', level: 3},
] as const;
const links = (root: ReactTestInstance) => findAllByRole(root, 'link');
const link = (root: ReactTestInstance, words: string) =>
  links(root).find(node =>
    String(node.props.accessibilityLabel).startsWith(words),
  )!;

describe('Outline', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; items are portable records; scrollContainerRef web-only', () => {
    const core = OUTLINE_CONTRACT.core;
    expect([
      core.label?.default,
      core.density?.default,
      core.offset?.default,
      core.hasScrollOnClick?.default,
    ]).toEqual(['Table of contents', 'default', 0, true]);
    expect(core.items?.required).toBe(true);
    expect(OUTLINE_CONTRACT.webOnly).toEqual(['scrollContainerRef', 'xstyle']);
  });

  it('uncontrolled: the first entry starts active; a press activates another and reports start, change, end in order', () => {
    const calls: string[] = [];
    const {tree} = render(
      <Outline
        items={items}
        onNavigateStart={id => calls.push(`start ${id}`)}
        onActiveIdChange={id => calls.push(`change ${id}`)}
        onNavigateEnd={id => calls.push(`end ${id}`)}
      />,
    );
    expectAccessible(link(tree.root, 'Overview'), {
      role: 'link',
      label: 'Overview, current section',
      state: {selected: true},
    });
    press(link(tree.root, 'Tokens'));
    expect(calls).toEqual(['start tokens', 'change tokens', 'end tokens']);
    expectAccessible(link(tree.root, 'Tokens'), {
      label: 'Tokens, current section',
      state: {selected: true},
    });
    expectAccessible(link(tree.root, 'Overview'), {
      label: 'Overview',
      state: {selected: false},
    });
    calls.length = 0;
    press(link(tree.root, 'Tokens'));
    expect(calls).toEqual(['start tokens', 'end tokens']);
  });

  it('controlled: activeId decides; a press only reports', () => {
    const onActiveIdChange = jest.fn();
    const {tree} = render(
      <Outline
        items={items}
        activeId="install"
        onActiveIdChange={onActiveIdChange}
      />,
    );
    press(link(tree.root, 'Tokens'));
    expect(onActiveIdChange).toHaveBeenCalledWith('tokens');
    expect(link(tree.root, 'Installation').props.accessibilityState).toEqual({
      selected: true,
    });
  });

  it('warns once in development when activeId comes without onActiveIdChange', () => {
    resetControlledWarnings();
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    render(<Outline items={items} activeId="install" />);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('indent follows the level below the shallowest heading; density sets the block padding; active words are emphasized', () => {
    const {tree, a} = render(<Outline items={items} density="compact" />);
    // Core indentStyles: level1 space.s3, level2 space.s7.
    expect(flattenedStyle(link(tree.root, 'Overview')).paddingStart).toBe(
      a.tokens.space.s3,
    );
    expect(flattenedStyle(link(tree.root, 'Tokens')).paddingStart).toBe(
      a.tokens.space.s7,
    );
    expect(flattenedStyle(link(tree.root, 'Tokens')).paddingVertical).toBe(
      a.tokens.space.s1,
    );
    expect(flattenedStyle(findByText(tree.root, 'Overview')).color).toBe(
      a.tokens.color.textPrimary,
    );
    expect(flattenedStyle(findByText(tree.root, 'Overview')).fontWeight).toBe(
      a.fonts.resolve(a.tokens.font.family.body, a.tokens.font.weight.semibold)
        .fontWeight,
    );
    expect(flattenedStyle(findByText(tree.root, 'Tokens')).color).toBe(
      a.tokens.color.textSecondary,
    );
  });

  it('web parity: body words in normal weight, radius.element entries, space.s2 default block padding', () => {
    const {tree, a} = render(<Outline items={items} />);
    expect(flattenedStyle(findByText(tree.root, 'Tokens'))).toMatchObject({
      fontSize: a.tokens.font.body.size,
      fontWeight: a.fonts.resolve(
        a.tokens.font.family.body,
        a.tokens.font.weight.normal,
      ).fontWeight,
    });
    expect(flattenedStyle(link(tree.root, 'Tokens'))).toMatchObject({
      borderRadius: a.tokens.radius.element,
      paddingVertical: a.tokens.space.s2,
    });
  });

  it('indicator: appears beside the active entry once measured and moves with the motion duration', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const {tree, a} = render(<Outline id="outline" items={items} />);
    const entries = links(tree.root);
    act(() =>
      entries.forEach((node, index) =>
        node.props.onLayout({
          nativeEvent: {layout: {x: 0, y: index * 30, width: 100, height: 30}},
        }),
      ),
    );
    // One indicator: a native capsule (round caps, a middle scaled between them) at the rule's start, in the primary icon colour.
    const indicator = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.testID === 'outline-indicator',
    );
    expect(indicator).toHaveLength(1);
    expect(flattenedStyle(indicator[0]!)).toMatchObject({
      start: 0,
      width: OUTLINE_RULE_WIDTH,
      backgroundColor: 'transparent',
    });
    expect(
      indicator[0]!.children.map(
        piece => flattenedStyle(piece as ReactTestInstance).backgroundColor,
      ),
    ).toEqual([
      a.tokens.color.iconPrimary,
      a.tokens.color.iconPrimary,
      a.tokens.color.iconPrimary,
    ]);
    const at = capsuleGeometry(indicator[0]!, OUTLINE_RULE_WIDTH);
    expect([at.offset, at.length]).toEqual([0, 30]);
    expect(middleSpansCaps(at, OUTLINE_RULE_WIDTH)).toBe(true);
    press(link(tree.root, 'Tokens'));
    expect(timing).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({toValue: 60, duration: a.tokens.motion.medium}),
    );
    act(() => jest.advanceTimersByTime(1000));
    const moved = capsuleGeometry(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.testID === 'outline-indicator',
      )[0]!,
      OUTLINE_RULE_WIDTH,
    );
    expect([moved.offset, moved.length]).toEqual([60, 30]);
    timing.mockRestore();
  });

  it('accessibility: a leading region name; entries are separate links', () => {
    const {tree} = render(<Outline items={items} label="On this page" />);
    expect(findByText(tree.root, 'On this page')).toBeTruthy();
    expect(links(tree.root)).toHaveLength(3);
  });

  it('hit floor and audit: each entry registers a press target', () => {
    const before = targetAuditRegistry.size();
    const {tree} = render(<Outline items={items} />);
    expect(targetAuditRegistry.size()).toBe(before + 3);
    act(() => tree.unmount());
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it without unmounting', () => {
    expectBaseProps(base => (
      <Outline
        items={[{id: 'k', label: 'Kept', level: 2}]}
        label="Contents"
        {...base}
      />
    ));
  });

  it('announces nothing when the active entry changes', () => {
    expectNoAnnouncement(
      <Outline
        items={items}
        activeId="overview"
        onActiveIdChange={jest.fn()}
      />,
      <Outline items={items} activeId="tokens" onActiveIdChange={jest.fn()} />,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<Outline items={items} />, root => [
      findByText(root, 'Overview'),
      findByText(root, 'Tokens'),
    ]);
    expectRendersWithoutProvider(<Outline id="x" items={items} />);
  });
});
