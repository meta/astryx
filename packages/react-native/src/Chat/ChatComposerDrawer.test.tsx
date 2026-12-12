// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatComposerDrawer. These tests check what the view tree sets (toggle name and state, summary, items), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  press,
  queryByTestID,
} from '../../test/tree';
import {Badge} from '../Badge/Badge';
import {ChatComposerDrawer} from './ChatComposerDrawer';
import {CHAT_COMPOSER_DRAWER_CONTRACT} from './ChatComposerDrawer.contract';
import {examples} from './ChatComposerDrawer.examples';

const item = <Text testID="item">a.pdf</Text>;

describe('ChatComposerDrawer', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: label default "Items", defaultIsCollapsed false', () => {
    expect(CHAT_COMPOSER_DRAWER_CONTRACT.core.label?.default).toBe('Items');
    expect(CHAT_COMPOSER_DRAWER_CONTRACT.core.defaultIsCollapsed?.default).toBe(
      false,
    );
  });

  it('without count: items only, no toggle', () => {
    const tree = renderWithTheme(
      <ChatComposerDrawer isCollapsed onCollapsedChange={() => undefined}>
        {item}
      </ChatComposerDrawer>,
    );
    expect(findAllByRole(tree.root, 'button')).toHaveLength(0);
    expect(findByTestID(tree.root, 'item')).toBeTruthy();
  });

  it('with count: a toggle named "<count>, <label>" that collapses (uncontrolled) and reports the change', () => {
    const changes: boolean[] = [];
    const tree = renderWithTheme(
      <ChatComposerDrawer count={3} onCollapsedChange={v => changes.push(v)}>
        {item}
      </ChatComposerDrawer>,
    );
    const toggle = findAllByRole(tree.root, 'button')[0]!;
    expectAccessible(toggle, {
      role: 'button',
      label: '3, Items',
      state: {expanded: true},
    });
    press(toggle);
    expect(changes).toEqual([true]);
    expect(queryByTestID(tree.root, 'item')).toBeNull();
    expect(tree.root.findByType(Badge).props).toMatchObject({
      label: '3',
      variant: 'neutral',
    });
    expect(
      findAllByRole(tree.root, 'button')[0]!.props.accessibilityState,
    ).toEqual({expanded: false});
  });

  it('controlled: isCollapsed wins; the toggle asks; collapsedSummary replaces the badge while collapsed', () => {
    const changes: boolean[] = [];
    const tree = renderWithTheme(
      <ChatComposerDrawer
        count={2}
        label="Attachments"
        isCollapsed
        collapsedSummary={<Text testID="summary">two files</Text>}
        onCollapsedChange={v => changes.push(v)}>
        {item}
      </ChatComposerDrawer>,
    );
    expect(findByTestID(tree.root, 'summary')).toBeTruthy();
    expect(tree.root.findAllByType(Badge)).toHaveLength(0);
    press(findAllByRole(tree.root, 'button')[0]!);
    expect(changes).toEqual([false]);
    expect(queryByTestID(tree.root, 'item')).toBeNull();
    expect(
      findAllByRole(tree.root, 'button')[0]!.props.accessibilityLabel,
    ).toBe('2, Attachments');
  });

  it('defaultIsCollapsed starts collapsed; de-DE count digits; nothing announced', () => {
    const tree = renderWithTheme(
      <ChatComposerDrawer count={1200} defaultIsCollapsed>
        {item}
      </ChatComposerDrawer>,
      {strings: {locale: 'de-DE'}},
    );
    expect(queryByTestID(tree.root, 'item')).toBeNull();
    expect(tree.root.findByType(Badge).props.label).toBe('1.200');
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('base props: id → testID + nativeID on the panel; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(<ChatComposerDrawer id="d">{item}</ChatComposerDrawer>)
          .root,
        'd',
      ).props.nativeID,
    ).toBe('d');
    const hidden = findByTestID(
      renderWithTheme(
        <ChatComposerDrawer id="d" isHidden>
          {item}
        </ChatComposerDrawer>,
      ).root,
      'd',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ChatComposerDrawer id="d" count={1}>
        {item}
      </ChatComposerDrawer>,
      root => [findByTestID(root, 'd')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <ChatComposerDrawer id="d">{item}</ChatComposerDrawer>,
      );
    });
    expect(findByTestID(tree!.root, 'd')).toBeTruthy();
  });
});
