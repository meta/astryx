// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatMessage. These tests check what the view tree sets (alignment, avatar side, name fallback, context), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {Avatar} from '../Avatar/Avatar';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import {ChatMessage} from './ChatMessage';
import {CHAT_MESSAGE_CONTRACT} from './ChatMessage.contract';
import {examples} from './ChatMessage.examples';
import {ChatMessageBubble} from './ChatMessageBubble';
import {
  ChatListContext,
  useChatMessage,
  type ChatMessageValue,
} from './internal/context';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}
function ReadMessage({
  onValue,
}: {
  onValue: (v: ChatMessageValue | null) => void;
}) {
  onValue(useChatMessage());
  return null;
}

describe('ChatMessage', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: sender required, density default balanced', () => {
    expect(Object.keys(CHAT_MESSAGE_CONTRACT.core)).toEqual([
      'sender',
      'children',
      'avatar',
      'name',
      'metadata',
      'density',
    ]);
    expect(CHAT_MESSAGE_CONTRACT.core.sender).toMatchObject({
      required: true,
      values: ['user', 'assistant', 'system'],
    });
    expect(CHAT_MESSAGE_CONTRACT.core.density?.default).toBe('balanced');
  });

  it('alignment: user mirrors the row (avatar at the end), assistant starts, system centres', () => {
    const user = renderWithTheme(
      <ChatMessage id="m" sender="user" avatar={<Avatar name="A B" />}>
        x
      </ChatMessage>,
    );
    expect(flattenedStyle(findByTestID(user.root, 'm')).flexDirection).toBe(
      'row-reverse',
    );
    const assistant = renderWithTheme(
      <ChatMessage id="m" sender="assistant">
        x
      </ChatMessage>,
    );
    expect(
      flattenedStyle(findByTestID(assistant.root, 'm')).flexDirection,
    ).toBe('row');
    const system = renderWithTheme(
      <ChatMessage id="m" sender="system">
        x
      </ChatMessage>,
    );
    expect(flattenedStyle(findByTestID(system.root, 'm')).justifyContent).toBe(
      'center',
    );
  });

  it('density: prop wins, then the list, then balanced; the gap follows it', () => {
    let a: Astryx | undefined;
    let seen: ChatMessageValue | null = null;
    const tree = renderWithTheme(
      <ChatListContext.Provider
        value={{density: 'spacious', isStreaming: false}}>
        <ChatMessage id="m" sender="assistant">
          <ReadMessage onValue={v => (seen = v)} />
        </ChatMessage>
        <Probe onValue={v => (a = v)} />
      </ChatListContext.Provider>,
    );
    expect(seen!.density).toBe('spacious');
    expect(flattenedStyle(findByTestID(tree.root, 'm')).gap).toBe(
      a!.tokens.space.s3,
    );
    renderWithTheme(
      <ChatListContext.Provider
        value={{density: 'spacious', isStreaming: false}}>
        <ChatMessage sender="user" density="compact">
          <ReadMessage onValue={v => (seen = v)} />
        </ChatMessage>
      </ChatListContext.Provider>,
    );
    expect(seen!).toMatchObject({density: 'compact', sender: 'user'});
  });

  it('the body measures its width and gives bubbles the max(80%, 280) cap', () => {
    let seen: ChatMessageValue | null = null;
    const tree = renderWithTheme(
      <ChatMessage sender="assistant">
        <ReadMessage onValue={v => (seen = v)} />
      </ChatMessage>,
    );
    expect(seen!.bubbleMaxWidth).toBeNull();
    const body = tree.root.findAll(
      n =>
        typeof n.props.onLayout === 'function' &&
        (n.type as unknown) === 'View',
    )[0]!;
    act(() =>
      body.props.onLayout({
        nativeEvent: {layout: {width: 500, height: 10, x: 0, y: 0}},
      }),
    );
    expect(seen!.bubbleMaxWidth).toBe(400);
    // A zero-wide layout (a shrink-wrapping parent's first pass) gives no cap, never a cap of zero.
    act(() =>
      body.props.onLayout({
        nativeEvent: {layout: {width: 0, height: 10, x: 0, y: 0}},
      }),
    );
    expect(seen!.bubbleMaxWidth).toBeNull();
  });

  it('the body grows into and shrinks to the row from its content width (no zero width: a shrink-wrapped row keeps its bubbles)', () => {
    const tree = renderWithTheme(
      <ChatMessage sender="assistant">x</ChatMessage>,
    );
    const body = tree.root.findAll(
      n =>
        typeof n.props.onLayout === 'function' &&
        (n.type as unknown) === 'View',
    )[0]!;
    const style = flattenedStyle(body);
    expect(style).toMatchObject({flexGrow: 1, flexShrink: 1, minWidth: 0});
    expect(style.width).toBeUndefined();
    expect(style.flexBasis).toBeUndefined();
  });

  it('name labels the message; without one a hidden sender word is read first (not when the first bubble names it)', () => {
    const named = renderWithTheme(
      <ChatMessage sender="assistant" name="Astra">
        x
      </ChatMessage>,
    );
    expect(findByText(named.root, 'Astra')).toBeTruthy();
    expect(named.root.findAllByType(VisuallyHidden)).toHaveLength(0);
    const fallback = renderWithTheme(
      <ChatMessage sender="user">x</ChatMessage>,
      {strings: {chatSenderUser: 'Vous'}},
    );
    expect(fallback.root.findByType(VisuallyHidden).props.children).toBe(
      'Vous',
    );
    const viaBubble = renderWithTheme(
      <ChatMessage sender="assistant">
        <ChatMessageBubble name="Astra">x</ChatMessageBubble>
      </ChatMessage>,
    );
    expect(viaBubble.root.findAllByType(VisuallyHidden)).toHaveLength(0);
    const empty = renderWithTheme(
      <ChatMessage sender="system" name="">
        x
      </ChatMessage>,
    );
    expect(empty.root.findByType(VisuallyHidden).props.children).toBe('System');
  });

  it('metadata below the body; empty slots create nothing; nothing announced', () => {
    const tree = renderWithTheme(
      <ChatMessage sender="assistant" metadata="2.1s" avatar={false}>
        x
      </ChatMessage>,
    );
    expect(findByText(tree.root, '2.1s')).toBeTruthy();
    expect(tree.root.findAllByType(Avatar)).toHaveLength(0);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('base props: id → testID + nativeID on the row; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(
          <ChatMessage id="m" sender="user">
            x
          </ChatMessage>,
        ).root,
        'm',
      ).props.nativeID,
    ).toBe('m');
    const hidden = findByTestID(
      renderWithTheme(
        <ChatMessage id="m" sender="user" isHidden>
          x
        </ChatMessage>,
      ).root,
      'm',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ChatMessage id="m" sender="assistant" name="Astra">
        <ChatMessageBubble>x</ChatMessageBubble>
      </ChatMessage>,
      root => [findByTestID(root, 'm'), findByText(root, 'Astra')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <ChatMessage id="m" sender="user">
          x
        </ChatMessage>,
      );
    });
    expect(findByTestID(tree!.root, 'm')).toBeTruthy();
  });
});
