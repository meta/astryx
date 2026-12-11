// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useState} from 'react';
import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const announce = vi.hoisted(() => vi.fn());
vi.mock('../hooks/useAnnounce', async importOriginal => {
  const actual = await importOriginal<typeof import('../hooks/useAnnounce')>();
  return {
    ...actual,
    useAnnounce: () => {
      const speak = actual.useAnnounce();
      return (message: string, politeness?: 'polite' | 'assertive') => {
        announce(message, politeness);
        speak(message, politeness);
      };
    },
  };
});

import {Card} from '../Card/Card';
import {LayerDepthProvider} from '../Layer/LayerDepthContext';
import {Text} from '../Text/Text';
import * as core from '../index';
import {Comment} from './Comment';
import {CommentActions} from './CommentActions';
import {CommentComposer} from './CommentComposer';
import {CommentComposerFooter} from './CommentComposerFooter';
import {useCommentComposer} from './useCommentComposer';
import {CommentLayout} from './CommentLayout';
import {CommentList} from './CommentList';
import {CommentAvatarColumn} from './CommentAvatarColumn';
import {CommentEvent} from './CommentEvent';
import {CommentHistoryVersion} from './CommentHistoryVersion';
import {CommentQuote} from './CommentQuote';
import {CommentsProvider} from './CommentsProvider';
import {CommentThread, useCommentThread} from './CommentThread';
import {useCommentHistory} from './useCommentHistory';
import type {
  CommentData,
  CommentThreadData,
  CommentUser,
} from './CommentsTypes';

const VIEWER: CommentUser = {id: 'avery', name: 'Avery Kim'};
const OTHER: CommentUser = {id: 'maya', name: 'Maya Chen'};
const AGENT: CommentUser = {
  id: 'bot',
  name: 'Release Assistant',
  kind: 'agent',
};

const COMMENT: CommentData = {
  id: 'one',
  author: OTHER,
  body: 'Ship it on **Friday**.',
  createdAt: '2026-09-30T19:00:00Z',
};

const THREAD: CommentThreadData = {
  id: 'root',
  author: OTHER,
  body: 'Should this say three days?',
  createdAt: '2026-09-30T19:00:00Z',
  replies: [
    {
      id: 'reply-1',
      author: VIEWER,
      body: 'Good catch.',
      createdAt: '2026-09-30T19:20:00Z',
    },
    {
      id: 'reply-2',
      author: VIEWER,
      body: 'Updated.',
      createdAt: '2026-09-30T19:21:00Z',
    },
  ],
};

const originalMatches = HTMLElement.prototype.matches;
const popoverOpenState = new WeakMap<HTMLElement, boolean>();

beforeAll(() => {
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    popoverOpenState.set(this, true);
    const event = new Event('toggle');
    Object.defineProperty(event, 'newState', {value: 'open'});
    this.dispatchEvent(event);
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    popoverOpenState.set(this, false);
    const event = new Event('toggle');
    Object.defineProperty(event, 'newState', {value: 'closed'});
    this.dispatchEvent(event);
  });
  Object.defineProperty(HTMLElement.prototype, 'matches', {
    configurable: true,
    writable: true,
    value(this: HTMLElement, selector: string): boolean {
      if (selector === ':popover-open') {
        return popoverOpenState.get(this) ?? false;
      }
      if (selector === ':modal') {
        return this instanceof HTMLDialogElement && this.open;
      }
      return originalMatches.call(this, selector);
    },
  });
});

afterAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'matches', {
    configurable: true,
    writable: true,
    value: originalMatches,
  });
});

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

class IntersectionObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

beforeEach(() => {
  announce.mockClear();
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  vi.stubGlobal('IntersectionObserver', IntersectionObserverStub);
  Element.prototype.scrollIntoView = () => {};
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute('open');
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function settle() {
  await act(async () => new Promise<void>(resolve => setTimeout(resolve, 0)));
}

/**
 * The surface of the thread inside `root`: the nearest Card or Section around
 * its toggle. It is a Section on a card and an outlined Card on the page.
 */
function threadSurfaceIn(root: ParentNode = document): HTMLElement | null {
  return (
    root
      .querySelector('.astryx-comment-thread button[aria-pressed]')
      ?.closest<HTMLElement>('.astryx-card, .astryx-section') ?? null
  );
}

function articleNamed(name: RegExp): HTMLElement {
  return screen.getByRole('article', {name});
}

/** The absolute creation time an article's name carries, as Timestamp words it. */
function absoluteTime(article: HTMLElement): string {
  const ids = (article.getAttribute('aria-labelledby') ?? '').split(' ');
  return document.getElementById(ids[1] ?? '')?.textContent ?? '';
}

/** A product's typing line in a thread, from the people `useCommentThread` gives. */
function TypingLine() {
  const {isOpen, typingUsers} = useCommentThread();
  return isOpen && typingUsers.length > 0 ? (
    <Text type="supporting" color="secondary">
      {typingUsers.map(user => user.name).join(' and ')}{' '}
      {typingUsers.length === 1 ? 'is' : 'are'} typing…
    </Text>
  ) : null;
}

describe('the family exports its parts and hooks', () => {
  it('names each part for what it renders, and drops the old list name', () => {
    for (const name of [
      'Comment',
      'CommentThread',
      'CommentList',
      'CommentLayout',
      'CommentComposer',
      'CommentsProvider',
      'CommentActions',
      'CommentQuote',
      'CommentEvent',
      'CommentHistoryVersion',
      'CommentAvatarColumn',
      'CommentComposerFooter',
      'CommentComposerEmojiButton',
      'useCommentThread',
      'useCommentComposer',
      'useCommentHistory',
    ]) {
      expect(core).toHaveProperty(name);
    }
    expect(core).not.toHaveProperty('Comments');
  });

  it('takes no layout or composer position on the list', () => {
    // @ts-expect-error The shell is CommentLayout; a list alone is embedded.
    void (<CommentList layout="pane" />);
    // @ts-expect-error A composer before the list is its first child.
    void (<CommentList composerPosition="top" />);
    // @ts-expect-error The composer slot belongs to CommentLayout.
    void (<CommentList composer={null} />);
  });
});

describe('Comment on its own', () => {
  it('renders one comment as an article named by its author and absolute time', () => {
    render(<Comment comment={COMMENT} />);
    const article = articleNamed(/^Maya Chen /);
    expect(within(article).getByText('Friday').tagName).toBe('STRONG');
    const time = absoluteTime(article);
    expect(time).not.toBe('');
    expect(article).toHaveAccessibleName(`Maya Chen ${time}`);
    // The live relative label stays out of the name.
    expect(article.getAttribute('aria-labelledby')).not.toContain('relative');
  });

  it('offers no action without callbacks, and only the actions it receives', () => {
    const {rerender} = render(<Comment comment={COMMENT} />);
    expect(screen.queryByRole('button', {name: 'Add reaction'})).toBeNull();
    expect(screen.queryByRole('button', {name: 'Reply'})).toBeNull();
    rerender(
      <Comment comment={COMMENT} currentUser={VIEWER} onReact={vi.fn()} />,
    );
    expect(screen.getByRole('button', {name: 'Add reaction'})).toBeTruthy();
    // Replies belong to a thread; a comment on its own has no composer.
    expect(screen.queryByRole('button', {name: 'Reply'})).toBeNull();
  });

  it('shows a body the product draws as its child, with its actions', () => {
    render(
      <Comment comment={COMMENT} onReact={vi.fn()}>
        <CommentActions />
        <Text>A product body</Text>
      </Comment>,
    );
    const article = articleNamed(/^Maya Chen/);
    expect(within(article).getByText('A product body')).toBeTruthy();
    expect(within(article).queryByText('Friday')).toBeNull();
    expect(
      within(article).getByRole('button', {name: 'Add reaction'}),
    ).toBeTruthy();
  });
});

describe('every comment is a distinctly named article', () => {
  it('names comments by author and minute in a thread and in the list', async () => {
    render(
      <CommentList comments={[THREAD]} selectedThreadId="root">
        <CommentThread comment={THREAD} />
      </CommentList>,
    );
    await settle();
    const replies = screen
      .getAllByRole('article')
      .filter(article => article.textContent?.includes('Avery Kim'));
    expect(replies).toHaveLength(2);
    const [first, second] = replies.map(
      article => article.getAttribute('aria-labelledby') ?? '',
    );
    expect(first).not.toBe(second);
    const names = replies.map(article => `Avery Kim ${absoluteTime(article)}`);
    expect(names[0]).not.toBe(names[1]);
    expect(replies[0]).toHaveAccessibleName(names[0]);
  });

  it('names an agent and an edited comment the same way', () => {
    render(
      <>
        <Comment comment={{...COMMENT, id: 'agent', author: AGENT}} />
        <Comment comment={{...COMMENT, id: 'edited', isEdited: true}} />
      </>,
    );
    expect(articleNamed(/^Release Assistant /)).toBeTruthy();
    expect(screen.getAllByRole('article', {name: /^Maya Chen /})).toHaveLength(
      1,
    );
  });
});

describe('larger parts compose smaller ones', () => {
  it('renders a thread arranged by hand the same as the default thread', async () => {
    const {container: byDefault} = render(
      <CommentThread
        comment={THREAD}
        currentUser={VIEWER}
        onSubmit={vi.fn()}
      />,
    );
    const {container: byHand} = render(
      <CommentThread comment={THREAD} currentUser={VIEWER} onSubmit={vi.fn()}>
        <Comment comment={THREAD} />
        {THREAD.replies?.map(reply => (
          <Comment key={reply.id} comment={reply} />
        ))}
        <CommentComposer />
      </CommentThread>,
    );
    await settle();
    const normalize = (root: HTMLElement) =>
      root.innerHTML
        .replace(/_r_[0-9a-z]+_/g, 'id')
        .replace(/«r[0-9a-z]+»/g, 'id');
    expect(normalize(byHand)).toBe(normalize(byDefault));
  });

  it('keeps the thread behavior in a hand arrangement: replies open on a press', async () => {
    render(
      <CommentThread comment={THREAD} currentUser={VIEWER} onSubmit={vi.fn()}>
        <Comment comment={THREAD} />
        {THREAD.replies?.map(reply => (
          <Comment key={reply.id} comment={reply} />
        ))}
        <CommentComposer />
      </CommentThread>,
    );
    expect(screen.queryByText('Good catch.')).toBeNull();
    fireEvent.click(screen.getByText('View 2 replies'));
    await settle();
    expect(screen.getByText('Good catch.')).toBeTruthy();
    expect(
      screen.getByRole('textbox', {name: 'Reply to Maya Chen…'}),
    ).toBeTruthy();
  });
});

describe('behavior lives in hooks the parts share', () => {
  it('gives each typing person once, without the viewer', async () => {
    const seen = vi.fn();
    function Spy() {
      seen(useCommentThread().typingUsers.map(user => user.id));
      return null;
    }
    render(
      <CommentThread
        comment={{...THREAD, typingUsers: [VIEWER, OTHER, OTHER, AGENT]}}
        currentUser={VIEWER}>
        <Comment comment={THREAD} />
        <Spy />
      </CommentThread>,
    );
    expect(seen).toHaveBeenLastCalledWith(['maya', 'bot']);
  });

  it('opens a history that answers at once with no loading state', async () => {
    const loadVersions = vi.fn(() => [
      {
        id: 'v2',
        body: 'Now',
        editedAt: '2026-09-30T19:30:00Z',
        isCurrent: true,
      },
      {id: 'v1', body: 'Before', editedAt: '2026-09-30T19:00:00Z'},
    ]);
    function OpenHistory() {
      const {canOpen, open} = useCommentHistory();
      return canOpen ? (
        <button type="button" onClick={() => open(COMMENT)}>
          History
        </button>
      ) : null;
    }
    render(
      <CommentsProvider loadVersions={loadVersions}>
        <OpenHistory />
      </CommentsProvider>,
    );
    fireEvent.click(screen.getByText('History'));
    await settle();
    expect(loadVersions).toHaveBeenCalledWith('one');
    expect(screen.queryByText('Loading edit history')).toBeNull();
    expect(screen.getByText('Before')).toBeTruthy();
  });
});

describe('a product piece is a child of its part', () => {
  it('adds a product action inside a comment’s actions (renderAdditionalActions)', () => {
    render(
      <Comment comment={COMMENT} onReact={vi.fn()}>
        <CommentActions>
          <button type="button">Flag</button>
        </CommentActions>
      </Comment>,
    );
    const header = document.querySelector('.astryx-comment-actions');
    expect(within(header as HTMLElement).getByText('Flag')).toBeTruthy();
  });

  it('quotes a passage with CommentQuote (renderAnchor)', () => {
    render(
      <Comment comment={COMMENT}>
        <CommentActions />
        <CommentQuote anchor={{quote: 'Two days', status: 'orphaned'}} />
        <Text>Body</Text>
      </Comment>,
    );
    expect(screen.getByText('Two days')).toBeTruthy();
    expect(screen.getByText('Outdated')).toBeTruthy();
  });

  it('draws a version body as the child of CommentHistoryVersion (renderVersionBody)', () => {
    render(
      <CommentHistoryVersion
        version={{
          id: 'v1',
          body: 'Markdown',
          editedAt: '2026-09-30T19:00:00Z',
        }}>
        <Text>A product version body</Text>
      </CommentHistoryVersion>,
    );
    expect(screen.getByText('A product version body')).toBeTruthy();
    expect(screen.queryByText('Markdown')).toBeNull();
  });

  it('places a product control after the composer footer (composerControls, controls)', () => {
    render(
      <CommentsProvider onSubmit={vi.fn()}>
        <CommentComposer
          controls={<button type="button">Pin to moment</button>}
        />
      </CommentsProvider>,
    );
    const pin = screen.getByRole('button', {name: 'Pin to moment'});
    const post = screen.getByRole('button', {name: 'Send'});
    expect(pin.closest('.astryx-comment-composer')).not.toBeNull();
    expect(
      pin.compareDocumentPosition(post) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('places a product piece in the composer footer', () => {
    render(
      <CommentsProvider onSubmit={vi.fn()}>
        <CommentComposer>
          <CommentComposerFooter>
            <button type="button">Pin to moment</button>
          </CommentComposerFooter>
        </CommentComposer>
      </CommentsProvider>,
    );
    expect(screen.getByRole('button', {name: 'Pin to moment'})).toBeTruthy();
  });

  it('posts from a product input built on useCommentComposer (renderComposer)', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    function ProductInput() {
      const {value, setValue, submit} = useCommentComposer();
      return (
        <>
          <input
            aria-label="Product input"
            value={value}
            onChange={event => setValue(event.currentTarget.value)}
          />
          <button type="button" onClick={submit}>
            Post it
          </button>
        </>
      );
    }
    render(
      <CommentsProvider onSubmit={onSubmit}>
        <ProductInput />
      </CommentsProvider>,
    );
    fireEvent.change(screen.getByLabelText('Product input'), {
      target: {value: 'From my input'},
    });
    fireEvent.click(screen.getByText('Post it'));
    await settle();
    expect(onSubmit).toHaveBeenCalledWith('From my input', undefined);
  });

  it('docks the layout’s composer after the log, or leaves it out (composerPosition bottom, none)', () => {
    const {rerender} = render(
      <CommentsProvider onSubmit={vi.fn()}>
        <CommentLayout composer={<CommentComposer />}>
          <CommentList comments={[THREAD]} />
        </CommentLayout>
      </CommentsProvider>,
    );
    const textbox = screen.getByRole('textbox', {name: 'Write a comment…'});
    const log = screen.getByRole('log');
    expect(textbox.closest('[role="log"]')).toBeNull();
    expect(
      log.compareDocumentPosition(textbox) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    rerender(
      <CommentsProvider onSubmit={vi.fn()}>
        <CommentLayout>
          <CommentList comments={[THREAD]} />
        </CommentLayout>
      </CommentsProvider>,
    );
    expect(
      screen.queryByRole('textbox', {name: 'Write a comment…'}),
    ).toBeNull();
  });

  it('places a composer before the threads as the list’s first child (composerPosition top)', () => {
    const onSubmit = vi.fn();
    render(
      <CommentList comments={[THREAD]} onSubmit={onSubmit}>
        <CommentComposer />
        <CommentThread comment={THREAD} />
      </CommentList>,
    );
    const textbox = screen.getByRole('textbox', {name: 'Write a comment…'});
    const thread = screen
      .getByText(THREAD.body)
      .closest('.astryx-comment-thread');
    expect(
      textbox.compareDocumentPosition(thread as Node) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // The viewer's typing stays out of the list's log.
    expect(
      textbox.closest('[aria-live], [role="log"]')?.getAttribute('aria-live'),
    ).toBe('off');
  });

  it('is a log in a layout, which scrolls it, and on its own at its content height (layout)', () => {
    const {rerender} = render(
      <CommentLayout>
        <CommentList comments={[THREAD]} />
      </CommentLayout>,
    );
    const region = screen.getByRole('region', {name: 'Comments'});
    expect(within(region).getByRole('log')).toBeTruthy();
    expect(region.getAttribute('data-layout')).toBe('pane');
    rerender(<CommentList comments={[THREAD]} />);
    const alone = screen.getByRole('region', {name: 'Comments'});
    expect(within(alone).getByRole('log')).toBeTruthy();
    expect(alone.getAttribute('data-layout')).toBe('embedded');
  });

  it('shows the layout’s empty state while the list is empty (emptyState)', () => {
    const {rerender} = render(
      <CommentLayout emptyState={<Text>Nothing to review</Text>}>
        <CommentList comments={[]} />
      </CommentLayout>,
    );
    expect(screen.getByText('Nothing to review')).toBeTruthy();
    expect(screen.queryByText('No comments yet')).toBeNull();
    rerender(
      <CommentLayout emptyState={null}>
        <CommentList comments={[]} />
      </CommentLayout>,
    );
    expect(screen.queryByText('Nothing to review')).toBeNull();
    expect(screen.queryByText('No comments yet')).toBeNull();
    rerender(
      <CommentLayout emptyState={<Text>Nothing to review</Text>}>
        {null}
      </CommentLayout>,
    );
    expect(screen.getByText('Nothing to review')).toBeTruthy();
  });

  it('draws an activity row as CommentEvent’s child (renderEvent)', () => {
    const event = {id: 'status', label: 'Status changed', createdAt: 1};
    render(
      <CommentList>
        <CommentEvent event={event}>
          <Text>A product row</Text>
        </CommentEvent>
      </CommentList>,
    );
    const row = document.getElementById('comments-event-status');
    expect(within(row as HTMLElement).getByText('A product row')).toBeTruthy();
  });

  it('derives Sections from a surrounding layer, such as a Popover (container)', () => {
    render(
      <LayerDepthProvider>
        <CommentThread comment={THREAD} />
      </LayerDepthProvider>,
    );
    expect(threadSurfaceIn()).toHaveClass('astryx-section');
  });

  it('derives Sections from a surrounding Card (container)', () => {
    const {rerender} = render(<CommentThread comment={THREAD} />);
    expect(threadSurfaceIn()).toHaveClass('astryx-card');
    rerender(
      <Card padding={0}>
        <CommentThread comment={THREAD} />
      </Card>,
    );
    expect(threadSurfaceIn()).toHaveClass('astryx-section');
  });

  it('lines a child up with the avatars through CommentAvatarColumn', () => {
    render(
      <CommentThread comment={THREAD}>
        <Comment comment={THREAD} />
        <CommentAvatarColumn data-testid="column">•</CommentAvatarColumn>
      </CommentThread>,
    );
    expect(screen.getByTestId('column').className).toContain(
      'astryx-comment-avatar-column',
    );
  });
});

describe('a composed typing line is announced once', () => {
  function Host({typingUsers}: {typingUsers: ReadonlyArray<CommentUser>}) {
    const thread = {...THREAD, replies: [], typingUsers};
    return (
      <CommentThread comment={thread} currentUser={VIEWER} isSelected>
        <Comment comment={thread} />
        <TypingLine />
      </CommentThread>
    );
  }

  it('leaves a standalone thread’s typing words to the piece that shows them', async () => {
    const {rerender} = render(<Host typingUsers={[OTHER]} />);
    await settle();
    expect(screen.getByText('Maya Chen is typing…')).not.toHaveAttribute(
      'role',
    );
    rerender(<Host typingUsers={[OTHER, AGENT, VIEWER]} />);
    await settle();
    expect(
      screen.getByText('Maya Chen and Release Assistant are typing…'),
    ).toBeTruthy();
    expect(announce).not.toHaveBeenCalled();
  });

  it('leaves a typing line inside the list to the list’s log', async () => {
    function ListHost() {
      const [thread] = useState({...THREAD, replies: [], typingUsers: [OTHER]});
      return (
        <div style={{height: 600}}>
          <CommentLayout>
            <CommentList comments={[thread]} selectedThreadId="root">
              <CommentThread comment={thread}>
                <Comment comment={thread} />
                <TypingLine />
              </CommentThread>
            </CommentList>
          </CommentLayout>
        </div>
      );
    }
    render(<ListHost />);
    await settle();
    const line = screen.getByText('Maya Chen is typing…');
    expect(line.closest('[role="log"]')).not.toBeNull();
    expect(announce).not.toHaveBeenCalled();
  });
});
