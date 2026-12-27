// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatSystemMessage. These tests check what the view tree sets (variants, words, divider, icon), not what VoiceOver or
 * TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {Divider} from '../Divider/Divider';
import {Icon} from '../Icon/Icon';
import {Text} from '../Text/Text';
import {ChatSystemMessage} from './ChatSystemMessage';
import {CHAT_SYSTEM_MESSAGE_CONTRACT} from './ChatSystemMessage.contract';
import {examples} from './ChatSystemMessage.examples';

describe('ChatSystemMessage', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children, variant (default "default"), icon; xstyle web-only', () => {
    expect(Object.keys(CHAT_SYSTEM_MESSAGE_CONTRACT.core)).toEqual([
      'children',
      'variant',
      'icon',
    ]);
    expect(CHAT_SYSTEM_MESSAGE_CONTRACT.core.variant).toMatchObject({
      values: ['default', 'divider'],
      default: 'default',
    });
    expect(CHAT_SYSTEM_MESSAGE_CONTRACT.webOnly).toEqual(['xstyle']);
  });

  it('default: centred supporting secondary words, no Divider; icon before the words', () => {
    const tree = renderWithTheme(
      <ChatSystemMessage icon={<Icon icon="check" />}>
        Joined
      </ChatSystemMessage>,
    );
    expect(tree.root.findAllByType(Divider)).toHaveLength(0);
    const words = findByText(tree.root, 'Joined');
    expect(flattenedStyle(words).textAlign).toBe('center');
    expect(tree.root.findByType(Icon)).toBeTruthy();
  });

  it('divider: words become the Divider label; the icon is not drawn (as core)', () => {
    const tree = renderWithTheme(
      <ChatSystemMessage variant="divider" icon={<Icon icon="check" />}>
        Today
      </ChatSystemMessage>,
    );
    expect(tree.root.findByType(Divider).props.label).toBe('Today');
    expect(tree.root.findAllByType(Icon)).toHaveLength(0);
  });

  it('divider with element children: lines on both sides around the content', () => {
    const tree = renderWithTheme(
      <ChatSystemMessage variant="divider">
        <Text>Yesterday</Text>
      </ChatSystemMessage>,
    );
    expect(tree.root.findAllByType(Divider)).toHaveLength(2);
    expect(findByText(tree.root, 'Yesterday')).toBeTruthy();
  });

  it('accessibility: words read as text; nothing is announced', () => {
    const tree = renderWithTheme(<ChatSystemMessage>Notice</ChatSystemMessage>);
    expect(
      findByText(tree.root, 'Notice').props.accessibilityElementsHidden,
    ).toBeUndefined();
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('base props: id → testID + nativeID on the row; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(<ChatSystemMessage id="s">x</ChatSystemMessage>).root,
        's',
      ).props.nativeID,
    ).toBe('s');
    const hidden = findByTestID(
      renderWithTheme(
        <ChatSystemMessage id="s" variant="divider" isHidden>
          x
        </ChatSystemMessage>,
      ).root,
      's',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ChatSystemMessage id="s">Notice</ChatSystemMessage>,
      root => [findByText(root, 'Notice'), findByTestID(root, 's')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<ChatSystemMessage id="s">x</ChatSystemMessage>);
    });
    expect(findByTestID(tree!.root, 's')).toBeTruthy();
  });
});
