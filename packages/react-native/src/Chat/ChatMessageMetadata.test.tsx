// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatMessageMetadata. These tests check what the view tree sets (items, separators, status words, direction), not
 * what VoiceOver or TalkBack read or what a device draws.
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
  findByText,
  queryByTestID,
} from '../../test/tree';
import {Icon} from '../Icon/Icon';
import {ChatMessageMetadata} from './ChatMessageMetadata';
import {CHAT_MESSAGE_METADATA_CONTRACT} from './ChatMessageMetadata.contract';
import {examples} from './ChatMessageMetadata.examples';
import {ChatMessageContext} from './internal/context';

const separators = (root: renderer.ReactTestInstance) =>
  root.findAll(n => (n.type as unknown) === 'Text' && n.props.children === '·');

describe('ChatMessageMetadata', () => {
  it('renders every example and status state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: timestamp, footer (content slots) and status', () => {
    expect(Object.keys(CHAT_MESSAGE_METADATA_CONTRACT.core)).toEqual([
      'timestamp',
      'footer',
      'status',
    ]);
    expect(CHAT_MESSAGE_METADATA_CONTRACT.core.status?.values).toEqual([
      'sending',
      'sent',
      'delivered',
      'read',
      'error',
    ]);
  });

  it('omits the row when every slot is a non-rendering scalar and status is omitted; numeric 0 renders', () => {
    expect(
      renderWithTheme(
        <ChatMessageMetadata id="m" timestamp="" footer={false} />,
      ).toJSON(),
    ).toBeNull();
    expect(
      renderWithTheme(
        <ChatMessageMetadata id="m" timestamp={null} footer={true} />,
      ).toJSON(),
    ).toBeNull();
    const zero = renderWithTheme(<ChatMessageMetadata id="m" footer={0} />);
    expect(findByText(zero.root, '0')).toBeTruthy();
    expect(separators(zero.root)).toHaveLength(0);
  });

  it('separators only between rendering slots, hidden from screen readers', () => {
    const tree = renderWithTheme(
      <ChatMessageMetadata timestamp="9:41" footer="" status="sent" />,
    );
    const dots = separators(tree.root);
    expect(dots).toHaveLength(1);
    expect(dots[0]!.props.accessibilityElementsHidden).toBe(true);
    expect(
      separators(
        renderWithTheme(
          <ChatMessageMetadata timestamp="9:41" footer="GPT" status="sent" />,
        ).root,
      ),
    ).toHaveLength(2);
  });

  it('VA-19: each separator sits in one row with the item after it, so a wrapping row never ends on a dot', () => {
    const tree = renderWithTheme(
      <ChatMessageMetadata timestamp="Just now" status="error" />,
    );
    const dot = separators(tree.root)[0]!;
    // The dot's nearest host row also holds the status element (its word) and nothing before the dot.
    let pair = dot.parent;
    while (
      pair &&
      (typeof pair.type !== 'string' ||
        flattenedStyle(pair).flexDirection !== 'row')
    ) {
      pair = pair.parent;
    }
    expect(pair).toBeTruthy();
    expect(
      pair!.findAll(node => node.props.accessibilityLabel === 'Not delivered')
        .length,
    ).toBeGreaterThan(0);
    expect(
      pair!.findAll(node => node.props.children === 'Just now'),
    ).toHaveLength(0);
    expect(flattenedStyle(pair!).flexWrap).toBeUndefined();
  });

  it('status: localized word + decorative glyph, one text element; read is accent, error the error colour', () => {
    const tree = renderWithTheme(<ChatMessageMetadata status="error" />, {
      strings: {chatStatusError: 'Échec'},
    });
    const status = findAllByRole(tree.root, 'text').find(
      n => n.props.accessibilityLabel === 'Échec',
    )!;
    expectAccessible(status, {role: 'text', label: 'Échec'});
    expect(tree.root.findByType(Icon).props.icon).toBe('error');
    const read = renderWithTheme(<ChatMessageMetadata status="read" />);
    const sent = renderWithTheme(<ChatMessageMetadata status="sent" />);
    expect(flattenedStyle(findByText(read.root, 'Read')).color).not.toBe(
      flattenedStyle(findByText(sent.root, 'Sent')).color,
    );
    expect(read.root.findByType(Icon).props.icon).toBe('checkDouble');
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reverses the row for a user message', () => {
    const user = renderWithTheme(
      <ChatMessageContext.Provider
        value={{sender: 'user', density: 'balanced', bubbleMaxWidth: null}}>
        <ChatMessageMetadata id="m" timestamp="now" status="sent" />
      </ChatMessageContext.Provider>,
    );
    expect(flattenedStyle(findByTestID(user.root, 'm')).flexDirection).toBe(
      'row-reverse',
    );
    expect(
      flattenedStyle(
        findByTestID(
          renderWithTheme(<ChatMessageMetadata id="m" timestamp="now" />).root,
          'm',
        ),
      ).flexDirection,
    ).toBe('row');
  });

  it('plain words are supporting secondary text; element slots are drawn as given', () => {
    const tree = renderWithTheme(
      <ChatMessageMetadata
        timestamp="now"
        footer={<Text testID="custom">model</Text>}
      />,
    );
    expect(findByTestID(tree.root, 'custom')).toBeTruthy();
    expect(flattenedStyle(findByText(tree.root, 'now')).fontSize).toBeDefined();
  });

  it('base props: id → testID + nativeID on the row; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(<ChatMessageMetadata id="m" timestamp="x" />).root,
        'm',
      ).props.nativeID,
    ).toBe('m');
    const hidden = findByTestID(
      renderWithTheme(<ChatMessageMetadata id="m" isHidden timestamp="x" />)
        .root,
      'm',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
    expect(
      queryByTestID(renderWithTheme(<ChatMessageMetadata id="m" />).root, 'm'),
    ).toBeNull();
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ChatMessageMetadata timestamp="now" status="read" />,
      root => [findByText(root, 'now'), findByText(root, 'Read')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<ChatMessageMetadata id="m" timestamp="now" />);
    });
    expect(findByTestID(tree!.root, 'm')).toBeTruthy();
  });
});
