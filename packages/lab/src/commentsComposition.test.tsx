// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file commentsComposition.test.tsx
 * @input Core's Comments parts with Lab's EmojiPicker and ChatTypingIndicator
 * @output Tests that the Lab pieces a product composes into the family work
 *   there: a typing line is announced once, and a picked emoji lands at the
 *   caret
 * @position Testing; the Lab pieces that products compose into Core's
 *   Comments parts
 */

import {useState} from 'react';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const announce = vi.hoisted(() => vi.fn());
vi.mock('@astryxdesign/core/hooks', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@astryxdesign/core/hooks')>();
  return {
    ...actual,
    useAnnounce: () => announce,
  };
});
// The full emoji set renders slowly in jsdom; the picker only needs a few.
vi.mock('./EmojiPicker/emojiData', () => ({
  EMOJI_GROUPS: [
    {
      name: 'Activities',
      emojis: [
        ['🎉', 'Party popper', 'celebration tada'],
        ['🎈', 'Balloon', 'celebration'],
      ],
    },
  ],
}));

import {
  Comment,
  CommentComposer,
  CommentComposerEmojiButton,
  CommentComposerFooter,
  CommentList,
  CommentThread,
  useCommentComposer,
  useCommentThread,
  type CommentThreadData,
  type CommentUser,
} from '@astryxdesign/core/Comments';
import {ChatTypingIndicator} from './Chat/ChatTypingIndicator';
import {EmojiPicker} from './EmojiPicker/EmojiPicker';

const VIEWER: CommentUser = {id: 'avery', name: 'Avery Kim'};
const OTHER: CommentUser = {id: 'maya', name: 'Maya Chen'};
const AGENT: CommentUser = {
  id: 'bot',
  name: 'Release Assistant',
  kind: 'agent',
};

const THREAD: CommentThreadData = {
  id: 'root',
  author: OTHER,
  body: 'Should this say three days?',
  createdAt: '2026-09-30T19:00:00Z',
};

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  announce.mockClear();
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  Element.prototype.scrollIntoView = () => {};
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    const event = new Event('toggle');
    Object.defineProperty(event, 'newState', {value: 'open'});
    this.dispatchEvent(event);
  });
  HTMLElement.prototype.hidePopover = vi.fn();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function settle() {
  await act(() => new Promise<void>(resolve => setTimeout(resolve, 0)));
}

function TypingLine() {
  const {isOpen, typingUsers} = useCommentThread();
  return isOpen && typingUsers.length > 0 ? (
    <ChatTypingIndicator names={typingUsers.map(user => user.name)} />
  ) : null;
}

function Picker() {
  const {insertText} = useCommentComposer();
  return <EmojiPicker onSelect={insertText} />;
}

describe('ChatTypingIndicator composed into a thread', () => {
  function Host({typingUsers}: {typingUsers: readonly CommentUser[]}) {
    const thread = {...THREAD, typingUsers};
    return (
      <CommentThread comment={thread} currentUser={VIEWER} isSelected>
        <Comment comment={thread} />
        <TypingLine />
      </CommentThread>
    );
  }

  it('announces each change once in a standalone thread, never for the viewer', async () => {
    const {rerender} = render(<Host typingUsers={[OTHER]} />);
    await settle();
    rerender(<Host typingUsers={[OTHER]} />);
    await settle();
    rerender(<Host typingUsers={[OTHER, AGENT, VIEWER]} />);
    await settle();
    expect(announce.mock.calls).toEqual([
      ['Maya Chen is typing…', 'polite'],
      ['Maya Chen and Release Assistant are typing…', 'polite'],
    ]);
  });

  it('stays silent inside the list, whose log delivers it', async () => {
    function ListHost() {
      const [thread] = useState({...THREAD, typingUsers: [OTHER]});
      return (
        <CommentList comments={[thread]} selectedThreadId="root">
          <CommentThread comment={thread}>
            <Comment comment={thread} />
            <TypingLine />
          </CommentThread>
        </CommentList>
      );
    }
    render(<ListHost />);
    await settle();
    const line = screen.getByText('Maya Chen is typing…');
    expect(line.closest('[role="log"]')).not.toBeNull();
    expect(announce).not.toHaveBeenCalledWith(
      'Maya Chen is typing…',
      expect.anything(),
    );
  });
});

describe('EmojiPicker composed into the emoji button', () => {
  it('inserts the picked emoji at the caret', async () => {
    function Host() {
      const [value, setValue] = useState('Ship it');
      return (
        <>
          <output data-testid="draft">{value}</output>
          <CommentComposer
            value={value}
            onChange={setValue}
            onSubmit={() => {}}>
            <CommentComposerFooter>
              <CommentComposerEmojiButton>
                <Picker />
              </CommentComposerEmojiButton>
            </CommentComposerFooter>
          </CommentComposer>
        </>
      );
    }
    render(<Host />);
    fireEvent.click(screen.getByRole('button', {name: 'Add emoji'}));
    await settle();
    fireEvent.click(
      screen.getAllByRole('button', {name: 'Party popper', hidden: true})[0],
    );
    expect(screen.getByTestId('draft').textContent).toBe('Ship it🎉');
  });
});
