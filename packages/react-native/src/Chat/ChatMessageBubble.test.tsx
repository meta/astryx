// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatMessageBubble. These tests check what the view tree sets (fill, corners, padding, cap, Markdown content), not
 * what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Linking, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findAllByRole, findByTestID, findByText} from '../../test/tree';
import {Markdown} from '../Markdown/Markdown';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {ChatMessageBubble} from './ChatMessageBubble';
import {CHAT_MESSAGE_BUBBLE_CONTRACT} from './ChatMessageBubble.contract';
import {chatBubbleCap} from './ChatMessageBubble.styles';
import {examples} from './ChatMessageBubble.examples';
import {
  ChatListContext,
  ChatMessageContext,
  ChatRowContext,
  type ChatMessageValue,
} from './internal/context';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

/** The painted bubble: the column's child that holds the content. */
const bubbleOf = (root: renderer.ReactTestInstance, id: string) =>
  findByTestID(root, id).children.filter(
    c => typeof c !== 'string',
  )[0] as renderer.ReactTestInstance;
const hostBubble = (root: renderer.ReactTestInstance, id: string) => {
  let node = bubbleOf(root, id);
  while (typeof node.type !== 'string') {
    node = node.children[0] as renderer.ReactTestInstance;
  }
  return node;
};

function inMessage(
  node: React.ReactElement,
  value: Partial<ChatMessageValue> = {},
) {
  return (
    <ChatMessageContext.Provider
      value={{
        sender: 'assistant',
        density: 'balanced',
        bubbleMaxWidth: null,
        ...value,
      }}>
      {node}
    </ChatMessageContext.Provider>
  );
}

describe('ChatMessageBubble', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults and the width projection', () => {
    expect(Object.keys(CHAT_MESSAGE_BUBBLE_CONTRACT.core)).toEqual([
      'children',
      'variant',
      'name',
      'metadata',
      'group',
      'width',
      'tone',
      'hasTail',
    ]);
    expect(CHAT_MESSAGE_BUBBLE_CONTRACT.divergesFromUpstream).toEqual([
      'tone',
      'hasTail',
    ]);
    expect(CHAT_MESSAGE_BUBBLE_CONTRACT.core.variant).toMatchObject({
      values: ['filled', 'ghost'],
      default: 'filled',
    });
    expect(CHAT_MESSAGE_BUBBLE_CONTRACT.projections).toEqual({
      width: {fill: '100%'},
    });
  });

  describe('tone and hasTail (library additions)', () => {
    const render = (
      node: React.ReactElement,
      sender: 'user' | 'assistant' | 'system' = 'assistant',
    ) => {
      let a: Astryx | undefined;
      const tree = renderWithTheme(
        <>
          {inMessage(node, {sender})}
          <Probe onValue={value => (a = value)} />
        </>,
      );
      return {tree, a: a as Astryx};
    };

    it('neutral by default for both senders (core); accent paints color.accent with onAccent words', () => {
      const plain = render(
        <ChatMessageBubble id="b">Hi</ChatMessageBubble>,
        'user',
      );
      expect(
        flattenedStyle(hostBubble(plain.tree.root, 'b')).backgroundColor,
      ).toBe(plain.a.tokens.color.neutral);
      const accent = render(
        <ChatMessageBubble id="b" tone="accent">
          Hi
        </ChatMessageBubble>,
      );
      expect(
        flattenedStyle(hostBubble(accent.tree.root, 'b')).backgroundColor,
      ).toBe(accent.a.tokens.color.accent);
      const words = accent.tree.root
        .findAll(
          node => node.type === Text && typeof node.props.style !== 'undefined',
        )
        .map(node => flattenedStyle(node).color);
      expect(words).toContain(accent.a.tokens.color.onAccent);
    });

    it('sender: the user’s bubble in the accent, the other side’s neutral; a ghost stays transparent', () => {
      const mine = render(
        <ChatMessageBubble id="b" tone="sender">
          Yes
        </ChatMessageBubble>,
        'user',
      );
      expect(
        flattenedStyle(hostBubble(mine.tree.root, 'b')).backgroundColor,
      ).toBe(mine.a.tokens.color.accent);
      const theirs = render(
        <ChatMessageBubble id="b" tone="sender">
          Hi
        </ChatMessageBubble>,
        'assistant',
      );
      expect(
        flattenedStyle(hostBubble(theirs.tree.root, 'b')).backgroundColor,
      ).toBe(theirs.a.tokens.color.neutral);
      const ghost = render(
        <ChatMessageBubble id="b" tone="accent" variant="ghost">
          Hi
        </ChatMessageBubble>,
      );
      expect(
        flattenedStyle(hostBubble(ghost.tree.root, 'b')).backgroundColor,
      ).toBe('transparent');
    });

    it('hasTail: a triangle in the fill outside the bottom sender-side corner (logical edge), whose corner goes square', () => {
      const mine = render(
        <ChatMessageBubble id="b" tone="sender" hasTail>
          Yes
        </ChatMessageBubble>,
        'user',
      );
      const tail = flattenedStyle(findByTestID(mine.tree.root, 'b-tail'));
      expect(tail).toMatchObject({
        position: 'absolute',
        bottom: 0,
        end: -mine.a.tokens.space.s2,
        borderBottomColor: mine.a.tokens.color.accent,
        borderEndColor: 'transparent',
      });
      expect(tail.start).toBeUndefined();
      const theirs = render(
        <ChatMessageBubble id="b" hasTail>
          Hi
        </ChatMessageBubble>,
        'assistant',
      );
      expect(
        flattenedStyle(findByTestID(theirs.tree.root, 'b-tail')),
      ).toMatchObject({
        start: -theirs.a.tokens.space.s2,
        borderBottomColor: theirs.a.tokens.color.neutral,
      });
      const corner = flattenedStyle(
        theirs.tree.root.findAll(
          node =>
            typeof node.type === 'string' &&
            flattenedStyle(node).borderBottomStartRadius === 0,
        )[0]!,
      );
      expect(corner.backgroundColor).toBe(theirs.a.tokens.color.neutral);
    });

    it('no tail on a ghost or system bubble, or without hasTail', () => {
      for (const [node, sender] of [
        [
          <ChatMessageBubble key="g" id="b" hasTail variant="ghost">
            x
          </ChatMessageBubble>,
          'assistant',
        ],
        [
          <ChatMessageBubble key="s" id="b" hasTail>
            x
          </ChatMessageBubble>,
          'system',
        ],
        [
          <ChatMessageBubble key="n" id="b">
            x
          </ChatMessageBubble>,
          'user',
        ],
      ] as const) {
        expect(
          render(node, sender).tree.root.findAll(
            found => found.props.testID === 'b-tail',
          ),
        ).toHaveLength(0);
      }
    });
  });

  it('a string renders through B16 Markdown; elements are drawn as given', () => {
    const tree = renderWithTheme(
      <ChatMessageBubble>{'**bold** text'}</ChatMessageBubble>,
    );
    expect(tree.root.findByType(Markdown).props.children).toBe('**bold** text');
    const custom = renderWithTheme(
      <ChatMessageBubble>
        <Text testID="own">mine</Text>
      </ChatMessageBubble>,
    );
    expect(custom.root.findAllByType(Markdown)).toHaveLength(0);
    expect(findByTestID(custom.root, 'own')).toBeTruthy();
  });

  it('links go through the app opener; a rejected href is drawn as words (B16 + isAcceptedHref)', () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const tree = renderWithTheme(
      <ChatMessageBubble>
        {'See [docs](https://example.com) and [bad](javascript:alert(1)) now.'}
      </ChatMessageBubble>,
    );
    const links = findAllByRole(tree.root, 'link');
    expect(links).toHaveLength(1);
    act(() => links[0]!.props.onPress());
    expect(open).toHaveBeenCalledWith('https://example.com');
    open.mockRestore();
  });

  it('filled paints color.neutral; ghost is transparent and drops the vertical padding', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <ChatMessageBubble id="f">x</ChatMessageBubble>
        <ChatMessageBubble id="g" variant="ghost">
          y
        </ChatMessageBubble>
        <Probe onValue={v => (a = v)} />
      </>,
    );
    const filled = flattenedStyle(hostBubble(tree.root, 'f'));
    const ghost = flattenedStyle(hostBubble(tree.root, 'g'));
    expect(filled.backgroundColor).toBe(a!.tokens.color.neutral);
    expect(filled.borderRadius).toBe(a!.tokens.radius.chat);
    expect(ghost.backgroundColor).toBe('transparent');
    expect(ghost.paddingVertical).toBe(0);
    expect(ghost.paddingHorizontal).toBe(filled.paddingHorizontal);
  });

  it('group corners shrink on the sender side: start for assistant, end for user (logical edges)', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        {inMessage(
          <ChatMessageBubble id="a" group="first">
            x
          </ChatMessageBubble>,
        )}
        {inMessage(
          <ChatMessageBubble id="u" group="middle">
            x
          </ChatMessageBubble>,
          {sender: 'user'},
        )}
        <Probe onValue={v => (a = v)} />
      </>,
    );
    const assistant = flattenedStyle(hostBubble(tree.root, 'a'));
    expect(assistant.borderBottomStartRadius).toBe(a!.tokens.radius.inner);
    expect(assistant.borderTopStartRadius).toBeUndefined();
    const user = flattenedStyle(hostBubble(tree.root, 'u'));
    expect(user.borderTopEndRadius).toBe(a!.tokens.radius.inner);
    expect(user.borderBottomEndRadius).toBe(a!.tokens.radius.inner);
    expect(user.borderBottomLeftRadius).toBeUndefined();
  });

  it('density sets padding and compact uses the container radius', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        {inMessage(<ChatMessageBubble id="c">x</ChatMessageBubble>, {
          density: 'compact',
        })}
        {inMessage(<ChatMessageBubble id="s">x</ChatMessageBubble>, {
          density: 'spacious',
        })}
        <Probe onValue={v => (a = v)} />
      </>,
    );
    expect(flattenedStyle(hostBubble(tree.root, 'c')).borderRadius).toBe(
      a!.tokens.radius.container,
    );
    // Core ChatMessageBubble `paddingCompact`: block s3, inline s4 (web parity fix, was s2/s3).
    expect(flattenedStyle(hostBubble(tree.root, 'c'))).toMatchObject({
      paddingHorizontal: a!.tokens.space.s4,
      paddingVertical: a!.tokens.space.s3,
    });
    expect(flattenedStyle(hostBubble(tree.root, 's')).paddingHorizontal).toBe(
      a!.tokens.space.s5,
    );
  });

  it('width cap: max(80%, 280) of the column; width="fill" spans it; user aligns to the end', () => {
    expect(chatBubbleCap(1000)).toBe(800);
    expect(chatBubbleCap(320)).toBe(280);
    expect(chatBubbleCap(200)).toBe(200);
    const tree = renderWithTheme(
      <>
        {inMessage(<ChatMessageBubble id="u">x</ChatMessageBubble>, {
          sender: 'user',
          bubbleMaxWidth: 300,
        })}
        {inMessage(
          <ChatMessageBubble id="w" width="fill">
            x
          </ChatMessageBubble>,
          {bubbleMaxWidth: 300},
        )}
      </>,
    );
    expect(flattenedStyle(findByTestID(tree.root, 'u'))).toMatchObject({
      maxWidth: 300,
      alignSelf: 'flex-end',
    });
    expect(flattenedStyle(findByTestID(tree.root, 'w'))).toMatchObject({
      width: '100%',
      alignSelf: 'stretch',
    });
    expect(
      flattenedStyle(findByTestID(tree.root, 'w')).maxWidth,
    ).toBeUndefined();
  });

  it('streams Markdown only for the newest assistant bubble while the list streams', () => {
    const streaming = (latest: boolean, sender: 'assistant' | 'user') =>
      renderWithTheme(
        <ChatListContext.Provider
          value={{density: 'balanced', isStreaming: true}}>
          <ChatRowContext.Provider value={{isLatest: latest}}>
            {inMessage(<ChatMessageBubble>x</ChatMessageBubble>, {sender})}
          </ChatRowContext.Provider>
        </ChatListContext.Provider>,
      ).root.findByType(Markdown).props.isStreaming;
    expect(streaming(true, 'assistant')).toBe(true);
    expect(streaming(false, 'assistant')).toBe(false);
    expect(streaming(true, 'user')).toBe(false);
  });

  it('name above and metadata below; non-rendering scalars omit their wrapper, 0 stays', () => {
    const tree = renderWithTheme(
      <ChatMessageBubble id="b" name="Astra" metadata={0}>
        x
      </ChatMessageBubble>,
    );
    expect(findByText(tree.root, 'Astra')).toBeTruthy();
    expect(findByText(tree.root, '0')).toBeTruthy();
    const empty = renderWithTheme(
      <ChatMessageBubble id="b" name="" metadata={false}>
        x
      </ChatMessageBubble>,
    );
    expect(findByTestID(empty.root, 'b').children).toHaveLength(1);
  });

  it('no element of its own; nothing announced', () => {
    const tree = renderWithTheme(
      <ChatMessageBubble id="b">x</ChatMessageBubble>,
    );
    expect(findByTestID(tree.root, 'b').props.accessible).toBeUndefined();
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('base props: id → testID + nativeID on the column; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(<ChatMessageBubble id="b">x</ChatMessageBubble>).root,
        'b',
      ).props.nativeID,
    ).toBe('b');
    const hidden = findByTestID(
      renderWithTheme(
        <ChatMessageBubble id="b" isHidden>
          x
        </ChatMessageBubble>,
      ).root,
      'b',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ChatMessageBubble id="b">words</ChatMessageBubble>,
      root => [hostBubble(root, 'b')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<ChatMessageBubble id="b">x</ChatMessageBubble>);
    });
    expect(findByTestID(tree!.root, 'b')).toBeTruthy();
  });
});
