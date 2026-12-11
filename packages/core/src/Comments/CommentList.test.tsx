// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useState, type ReactNode} from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as stylex from '@stylexjs/stylex';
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

// jsdom has no layout, so the measuring OverflowList is replaced by one that
// collapses exactly the comment actions a test names.
const overflowControl = vi.hoisted(() => ({
  collapsed: new Set<string>(),
  // Reports in a later commit, as the real OverflowList measures first.
  reportsLate: false,
}));
const announce = vi.hoisted(() => vi.fn());
// Records each announcement and still speaks it through the real channel, which
// other tests here read back.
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

vi.mock('../OverflowList/OverflowList', async () => {
  const React = await import('react');
  const {useLayoutEffect} = React;
  type Item = {
    child: React.ReactElement;
    index: number;
  };
  // Each action is keyed by its id; `Children.toArray` prefixes the key.
  const actionOf = (item: Item) => (item.child.key ?? '').replace(/^\.\$/, '');
  return {
    OverflowList: ({
      children,
      onOverflowChange,
      gap: _gap,
      collapseFrom: _collapseFrom,
      xstyle: _xstyle,
      ...rest
    }: {
      children: React.ReactNode;
      onOverflowChange?: (items: Item[]) => void;
      gap?: number;
      collapseFrom?: string;
      xstyle?: unknown;
    }) => {
      const items = React.Children.toArray(children).map((child, index) => ({
        child: child as Item['child'],
        index,
      }));
      const collapsed = items.filter(item =>
        overflowControl.collapsed.has(actionOf(item)),
      );
      const collapsedKey = collapsed.map(actionOf).join(',');
      useLayoutEffect(() => {
        if (overflowControl.reportsLate) {
          // A late list also reports that nothing overflows any more.
          const timer = setTimeout(() => onOverflowChange?.(collapsed), 0);
          return () => clearTimeout(timer);
        }
        if (collapsed.length > 0) {
          onOverflowChange?.(collapsed);
        }
        // Re-run only when the collapsed set changes.
        // eslint-disable-next-line @eslint-react/exhaustive-deps -- the collapsed set is keyed by collapsedKey
      }, [collapsedKey]);
      return (
        <div {...rest}>
          {items
            .filter(item => !collapsed.includes(item))
            .map(item => item.child)}
        </div>
      );
    },
  };
});

import {Card} from '../Card/Card';
import {Text} from '../Text/Text';
import {Comment} from './Comment';
import {CommentComposer} from './CommentComposer';
import {CommentLayout, type CommentLayoutProps} from './CommentLayout';
import {CommentList, type CommentListProps} from './CommentList';
import {CommentsProvider} from './CommentsProvider';
import {CommentThread, useCommentThread} from './CommentThread';
import type {CommentThreadData, CommentUser} from './CommentsTypes';
import {colorVars} from '../theme/tokens.stylex';
import {commentAnchorId} from './utils';

const VIEWER: CommentUser = {id: 'avery', name: 'Avery Kim'};
const OTHER: CommentUser = {id: 'maya', name: 'Maya Chen'};
const AGENT: CommentUser = {
  id: 'release-bot',
  name: 'Release Assistant',
  kind: 'agent',
  src: '/agent-logo.png',
};

const COMMENTS: ReadonlyArray<CommentThreadData> = [
  {
    id: 'root-1',
    author: VIEWER,
    body: 'The final states are **ready** for review.',
    createdAt: '2026-09-30T19:00:00Z',
    isEdited: true,
    reactions: [
      {
        key: 'like',
        emoji: '👍',
        label: 'Like',
        count: 2,
        isSelected: true,
        actors: [VIEWER, OTHER],
      },
    ],
    replies: [
      {
        id: 'reply-1',
        author: OTHER,
        body: 'A one-level reply',
        createdAt: '2026-09-30T19:10:00Z',
      },
    ],
  },
];

/**
 * A comments pane: the list in a CommentLayout. The list's behavior props go
 * to a CommentsProvider, so the docked composer shares them.
 */
function Pane({
  composer,
  emptyState,
  density,
  comments,
  events,
  children,
  label,
  isLoading,
  loadError,
  onRetryLoad,
  hasOlderComments,
  isLoadingOlder,
  onLoadOlder,
  ...behavior
}: CommentListProps &
  Pick<CommentLayoutProps, 'composer' | 'emptyState' | 'density'>) {
  return (
    <CommentsProvider {...behavior}>
      <CommentLayout
        composer={composer}
        emptyState={emptyState}
        density={density}>
        <CommentList
          comments={comments}
          events={events}
          label={label}
          isLoading={isLoading}
          loadError={loadError}
          onRetryLoad={onRetryLoad}
          hasOlderComments={hasOlderComments}
          isLoadingOlder={isLoadingOlder}
          onLoadOlder={onLoadOlder}>
          {children}
        </CommentList>
      </CommentLayout>
    </CommentsProvider>
  );
}

/**
 * How a screen reader hears changes to `element`: the nearest live setting
 * decides, so a composer's aria-live="off" keeps its typing out of a log.
 */
function liveness(element: Element): string {
  const container = element.closest(
    '[aria-live], [role="log"], [role="status"], [role="alert"]',
  );
  if (container == null) {
    return 'none';
  }
  return (
    container.getAttribute('aria-live') ??
    (container.getAttribute('role') === 'alert' ? 'assertive' : 'polite')
  );
}

/** An inline failure Banner by its data attribute; it carries no live role. */
/** The atomic classes a StyleX style compiles to. */
function atomsOf(style: stylex.StyleXStyles): string[] {
  return (stylex.props(style).className ?? '')
    .split(' ')
    .filter(name => name.includes('x') && !name.includes('__'));
}

/** The Banner that shows `text`. */
function bannerWith(text: string): HTMLElement {
  const banner = screen
    .getByText(text, {exact: false})
    .closest<HTMLElement>('.astryx-banner');
  if (banner == null) {
    throw new Error(`No Banner with ${text}`);
  }
  return banner;
}

function surfaceKind(surface: Element): 'card' | 'section' {
  return surface.classList.contains('astryx-section') ? 'section' : 'card';
}

/** The trigger of a comment's more menu inside `root`, or null. */
function moreMenuTrigger(root: HTMLElement): HTMLElement | null {
  return within(root).queryByRole('button', {
    name: /^Actions for /,
    hidden: true,
  });
}

const NEW_COMMENT = 'Write a comment…';

/** A composer's input, by its name: the composer's placeholder. */
function textbox(name: string): HTMLElement {
  return screen.getByRole('textbox', {name});
}

function composerOf(name: string): HTMLElement {
  const root = textbox(name).closest<HTMLElement>('.astryx-comment-composer');
  if (root == null) {
    throw new Error(`Composer not found: ${name}`);
  }
  return root;
}

/** Types a whole draft into a composer, as the contenteditable reports it. */
async function typeInto(name: string, text: string) {
  const input = textbox(name);
  await act(async () => {
    input.textContent = text;
    fireEvent.input(input);
    await Promise.resolve();
  });
}

async function postFrom(name: string) {
  await click(within(composerOf(name)).getByRole('button', {name: 'Send'}));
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

function articleByAuthor(name: string): HTMLElement {
  const article = Array.from(document.querySelectorAll('article')).find(
    candidate => {
      const [authorId] = (
        candidate.getAttribute('aria-labelledby') ?? ''
      ).split(' ');
      return document.getElementById(authorId)?.textContent === name;
    },
  );
  if (article == null) {
    throw new Error(`Article not found: ${name}`);
  }
  return article;
}

function threadSurface(threadId: string): HTMLElement {
  // The nearest Card or Section around the thread's toggle.
  const surface = document
    .getElementById(commentAnchorId(threadId))
    ?.closest('.astryx-comment-thread')
    ?.querySelector('button[aria-pressed]')
    ?.closest<HTMLElement>('.astryx-card, .astryx-section');
  if (surface == null) {
    throw new Error(`Thread not found: ${threadId}`);
  }
  return surface;
}

/** A thread's toggle, which reports whether the thread is selected. */
function threadToggle(threadId: string): HTMLElement {
  const toggle = threadSurface(threadId).querySelector<HTMLElement>(
    'button[aria-pressed]',
  );
  if (toggle == null) {
    throw new Error(`Thread toggle not found: ${threadId}`);
  }
  return toggle;
}

async function flush() {
  await act(async () => new Promise<void>(resolve => setTimeout(resolve, 0)));
}

async function click(element: Element) {
  await act(async () => {
    fireEvent.click(element);
    await Promise.resolve();
  });
}

function menuItem(name: string): HTMLElement {
  // Menus sit in a [popover] that jsdom never shows, so query with `hidden`.
  const item = screen
    .getAllByRole('menuitem', {hidden: true})
    .find(candidate => candidate.textContent?.includes(name));
  if (item == null) {
    throw new Error(`Menu item not found: ${name}`);
  }
  return item;
}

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

const writeText = vi.fn();

// jsdom lacks the Popover API: track each popover's open state and dispatch
// the toggle events Astryx listens for.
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
      // showModal below marks the dialog open; jsdom has no modal top layer.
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

beforeEach(() => {
  announce.mockClear();
  overflowControl.collapsed = new Set();
  overflowControl.reportsLate = false;
  writeText.mockReset();
  writeText.mockResolvedValue(undefined);
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  vi.stubGlobal('IntersectionObserver', IntersectionObserverStub);
  Object.defineProperty(globalThis.navigator, 'clipboard', {
    configurable: true,
    value: {writeText},
  });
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

function Sized({children}: {children: ReactNode}) {
  return <div style={{height: 600}}>{children}</div>;
}

describe('Comments rendering', () => {
  it('renders threads, Markdown bodies, reactions, and a collapsed reply', () => {
    render(
      <Sized>
        <Pane comments={COMMENTS} currentUser={VIEWER} />
      </Sized>,
    );

    expect(screen.getByRole('region', {name: 'Comments'})).toBeTruthy();
    const article = articleByAuthor('Avery Kim');
    expect(within(article).getByText('ready').tagName).toBe('STRONG');
    expect(
      within(article).getByRole('button', {name: 'Like: 2'}),
    ).toHaveAttribute('aria-pressed', 'true');
    // Replies start hidden behind the disclosure link.
    expect(screen.getByText('View 1 reply')).toBeTruthy();
    expect(screen.queryByText('A one-level reply')).toBeNull();
  });

  it('renders the empty state when there is nothing to show', () => {
    render(
      <Sized>
        <Pane
          composer={<CommentComposer />}
          comments={[]}
          currentUser={VIEWER}
          onSubmit={vi.fn()}
        />
      </Sized>,
    );
    expect(screen.getByText('No comments yet')).toBeTruthy();
    expect(
      screen.getByText('Start the discussion with a comment.'),
    ).toBeTruthy();
  });

  it('interleaves activity events with threads by time', () => {
    render(
      <Sized>
        <Pane
          comments={[
            {
              id: 'early',
              author: OTHER,
              body: 'First',
              createdAt: '2026-09-30T19:00:00Z',
            },
            {
              id: 'late',
              author: VIEWER,
              body: 'Third',
              createdAt: '2026-09-30T19:20:00Z',
            },
          ]}
          events={[
            {
              id: 'status',
              label: 'Status changed to Ready for review',
              createdAt: '2026-09-30T19:10:00Z',
            },
          ]}
        />
      </Sized>,
    );
    const order = Array.from(
      document.querySelectorAll<HTMLElement>(
        '.astryx-comment-thread, [id^="comments-event-"]',
      ),
    ).map(element =>
      element.id.startsWith('comments-event-')
        ? element.id.slice('comments-event-'.length)
        : element.querySelector('article')?.id.slice('comment-'.length),
    );
    expect(order).toEqual(['early', 'status', 'late']);
  });

  it('marks agents with a badge and shows a comment still being written as its progress', () => {
    render(
      <Sized>
        <Pane
          composer={<CommentComposer />}
          comments={[
            {
              id: 'agent-root',
              author: AGENT,
              body: '',
              createdAt: '2026-09-30T19:00:00Z',
              progress: {
                label: 'Checking the rollout…',
                link: {label: 'Open session', href: '#session'},
              },
            },
          ]}
          currentUser={VIEWER}
          onSubmit={vi.fn()}
          onReact={vi.fn()}
        />
      </Sized>,
    );
    const article = articleByAuthor('Release Assistant');
    expect(within(article).getByText('Agent')).toBeTruthy();
    // The label carries no live role; the chat log around it delivers it.
    const progressLabel = within(article).getByText('Checking the rollout…');
    expect(progressLabel).not.toHaveAttribute('role');
    expect(within(article).queryByRole('status')).toBeNull();
    expect(
      within(article).getByRole('link', {name: 'Open session'}),
    ).toBeTruthy();
    // A comment still being written takes no replies or reactions.
    expect(within(article).queryByRole('button', {name: 'Reply'})).toBeNull();
    expect(
      within(article).queryByRole('button', {name: 'Add reaction'}),
    ).toBeNull();
  });

  it('removes the fading New badge from layout when its animation ends', () => {
    render(
      <Sized>
        <Pane comments={[{...COMMENTS[0], isUnread: true, replies: []}]} />
      </Sized>,
    );
    // The badge's wrapper fades it, and leaves when its own animation ends.
    const badge = screen.getByText('New').closest('.astryx-badge');
    fireEvent.animationEnd(badge?.parentElement as Element);
    expect(screen.queryByText('New')).toBeNull();
  });

  it('reveals unread replies without selecting, focusing, or opening a composer', () => {
    const onSelectedThreadChange = vi.fn();
    render(
      <Sized>
        <Pane
          comments={[
            {
              ...COMMENTS[0],
              replies: [
                {
                  id: 'unread-reply',
                  author: OTHER,
                  body: 'A new unseen reply.',
                  createdAt: '2026-09-30T19:10:00Z',
                  isUnread: true,
                },
              ],
            },
          ]}
          currentUser={VIEWER}
          onSubmit={vi.fn()}
          onSelectedThreadChange={onSelectedThreadChange}
        />
      </Sized>,
    );

    expect(threadToggle('root-1').getAttribute('aria-pressed')).toBe('false');
    const reveal = articleByAuthor('Maya Chen');
    expect(within(reveal).getByText('A new unseen reply.')).toBeTruthy();
    expect(within(reveal).getByText('New')).toBeTruthy();
    expect(screen.queryByText('Hide replies')).toBeNull();
    expect(
      screen.queryByRole('textbox', {name: /^Reply to /, hidden: true}),
    ).toBeNull();
    expect(onSelectedThreadChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(document.body);
  });

  it('shows read-only reactions but no control that changes data', () => {
    render(
      <Sized>
        <Pane
          composer={<CommentComposer />}
          comments={COMMENTS}
          currentUser={VIEWER}
          mode="read-only"
          onSubmit={vi.fn()}
          onReact={vi.fn()}
          onSaveEdit={vi.fn()}
          onDelete={vi.fn()}
        />
      </Sized>,
    );
    const article = articleByAuthor('Avery Kim');
    expect(
      within(article).getByRole('button', {name: 'Like: 2'}),
    ).toHaveAttribute('aria-disabled', 'true');
    expect(within(article).queryByRole('button', {name: 'Reply'})).toBeNull();
    expect(
      within(article).queryByRole('button', {
        name: "Actions for Avery Kim's comment",
      }),
    ).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('keeps reply and react in non-editable mode, without edit or delete', () => {
    render(
      <Sized>
        <Pane
          composer={<CommentComposer />}
          comments={COMMENTS}
          currentUser={VIEWER}
          mode="non-editable"
          onSubmit={vi.fn()}
          onReact={vi.fn()}
          onSaveEdit={vi.fn()}
          onDelete={vi.fn()}
        />
      </Sized>,
    );
    const article = articleByAuthor('Avery Kim');
    expect(within(article).getByRole('button', {name: 'Reply'})).toBeTruthy();
    expect(
      within(article).getByRole('button', {name: 'Add reaction'}),
    ).toBeTruthy();
    expect(
      within(article).queryByRole('button', {
        name: "Actions for Avery Kim's comment",
      }),
    ).toBeNull();
  });

  it('derives divider-bounded Sections from a surrounding Card', () => {
    render(
      <Sized>
        <Card padding={0}>
          <Pane comments={COMMENTS} />
        </Card>
      </Sized>,
    );
    expect(surfaceKind(threadSurface('root-1'))).toBe('section');
  });

  it('renders embedded at content height as a labelled log, without the chat layout', () => {
    render(
      <Card padding={0}>
        <CommentList comments={COMMENTS} />
      </Card>,
    );
    const region = screen.getByRole('region', {name: 'Comments'});
    expect(region.getAttribute('data-layout')).toBe('embedded');
    expect(region.querySelector('.astryx-chat-message-list')).toBeNull();
    const log = within(region).getByRole('log', {name: 'Threads in Comments'});
    expect(liveness(articleByAuthor('Avery Kim'))).toBe('polite');
    expect(log.contains(articleByAuthor('Avery Kim'))).toBe(true);
  });

  it('keeps an embedded log mounted while empty, holding the empty state', () => {
    render(
      <CommentList comments={[]} currentUser={VIEWER} onSubmit={vi.fn()} />,
    );
    const log = screen.getByRole('log', {name: 'Threads in Comments'});
    expect(within(log).getByText('No comments yet')).toBeTruthy();
  });

  it('keeps the typing in a composer placed in an embedded list out of its log', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('offline'));
    render(
      <CommentList comments={COMMENTS} currentUser={VIEWER} onSubmit={onSubmit}>
        <CommentComposer />
        {COMMENTS.map(thread => (
          <CommentThread key={thread.id} comment={thread} />
        ))}
      </CommentList>,
    );
    const input = textbox(NEW_COMMENT);
    expect(liveness(input)).toBe('off');
    await typeInto(NEW_COMMENT, 'Draft that nobody hears');
    expect(announce).not.toHaveBeenCalled();
    // The composer's own failure is not the log's to deliver: it is
    // announced once through the shared channel.
    await postFrom(NEW_COMMENT);
    await flush();
    expect(announce.mock.calls).toEqual([
      [
        expect.stringContaining("Your comment couldn't be posted."),
        'assertive',
      ],
    ]);
  });

  it('delivers a new comment through an embedded log, and announces nothing itself', async () => {
    function Host() {
      const [threads, setThreads] =
        useState<readonly CommentThreadData[]>(COMMENTS);
      return (
        <CommentList
          comments={threads}
          currentUser={VIEWER}
          onSubmit={body =>
            setThreads(current => [
              ...current,
              {
                id: 'posted',
                author: OTHER,
                body,
                createdAt: '2026-09-30T20:00:00Z',
              },
            ])
          }>
          <CommentComposer />
          {threads.map(thread => (
            <CommentThread key={thread.id} comment={thread} />
          ))}
        </CommentList>
      );
    }
    render(<Host />);
    const log = screen.getByRole('log', {name: 'Threads in Comments'});
    await typeInto(NEW_COMMENT, 'A new thread');
    await postFrom(NEW_COMMENT);
    await flush();
    const added = within(log).getByText('A new thread');
    expect(liveness(added)).toBe('polite');
    expect(announce).not.toHaveBeenCalled();
  });

  it('shows the loading shape while loading, and keeps the docked composer', () => {
    render(
      <Sized>
        <Pane
          composer={<CommentComposer />}
          comments={[]}
          isLoading
          currentUser={VIEWER}
          onSubmit={vi.fn()}
        />
      </Sized>,
    );
    expect(screen.getByText('Loading comments')).toBeTruthy();
    expect(textbox(NEW_COMMENT)).toBeTruthy();
  });
});

describe('Comments live collaboration seams', () => {
  it('shows a typing line composed into a thread once it opens, without the viewer or repeats', async () => {
    const thread: CommentThreadData = {
      ...COMMENTS[0],
      replies: [],
      typingUsers: [VIEWER, OTHER, OTHER, AGENT],
    };
    render(
      <Sized>
        <Pane comments={[thread]} currentUser={VIEWER}>
          <CommentThread comment={thread}>
            <Comment comment={thread} />
            <TypingLine />
          </CommentThread>
        </Pane>
      </Sized>,
    );

    expect(
      screen.queryByText('Maya Chen and Release Assistant are typing…'),
    ).toBeNull();

    await click(screen.getByRole('button', {name: 'Thread by Avery Kim'}));
    const typingStatus = screen.getByText(
      'Maya Chen and Release Assistant are typing…',
    );
    expect(typingStatus).not.toHaveAttribute('role');
    // The thread lines the dots up with the avatars; nothing passes a width.
    expect(
      (typingStatus?.parentElement as HTMLElement).style.getPropertyValue(
        '--astryx-chat-typing-indicator-dots-column-width',
      ),
    ).not.toBe('');
    // The list's log delivers the line; nothing announces it again.
    expect(typingStatus?.closest('[role="log"]')).not.toBeNull();
    expect(announce).not.toHaveBeenCalledWith(
      'Maya Chen and Release Assistant are typing…',
      expect.anything(),
    );
  });

  it('reports a new-comment draft with its anchor and clears it after posting', async () => {
    const onComposerDraftChange = vi.fn();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const anchor = {quote: 'The rollout completes on Friday.'};
    render(
      <Sized>
        <Pane
          composer={<CommentComposer anchor={anchor} />}
          comments={COMMENTS}
          currentUser={VIEWER}
          onSubmit={onSubmit}
          onComposerDraftChange={onComposerDraftChange}
        />
      </Sized>,
    );

    await typeInto(NEW_COMMENT, 'New comment body');
    expect(onComposerDraftChange).toHaveBeenLastCalledWith('New comment body', {
      kind: 'comment',
      anchor,
    });
    await postFrom(NEW_COMMENT);
    await flush();
    expect(onComposerDraftChange).toHaveBeenLastCalledWith('', {
      kind: 'comment',
      anchor,
    });
  });

  it('restores a failed draft without reporting a false clear', async () => {
    const onComposerDraftChange = vi.fn();
    render(
      <Sized>
        <Pane
          composer={<CommentComposer />}
          comments={COMMENTS}
          currentUser={VIEWER}
          onSubmit={vi.fn().mockRejectedValue(new Error('offline'))}
          onComposerDraftChange={onComposerDraftChange}
        />
      </Sized>,
    );

    await typeInto(NEW_COMMENT, 'New comment body');
    await postFrom(NEW_COMMENT);
    await flush();
    expect(onComposerDraftChange).toHaveBeenLastCalledWith('New comment body', {
      kind: 'comment',
    });
    expect(onComposerDraftChange).not.toHaveBeenCalledWith('', {
      kind: 'comment',
    });
  });
});

describe('Comments threads', () => {
  it('opens a pressed thread into its reply composer and shows its replies', async () => {
    render(
      <Sized>
        <Pane
          composer={<CommentComposer />}
          comments={COMMENTS}
          currentUser={VIEWER}
          onSubmit={vi.fn()}
        />
      </Sized>,
    );
    await click(screen.getByRole('button', {name: 'Thread by Avery Kim'}));
    expect(threadToggle('root-1').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('A one-level reply')).toBeTruthy();
    expect(textbox('Reply to Avery Kim…')).toBeTruthy();
  });

  it('keeps one thread selected at a time', async () => {
    render(
      <Sized>
        <Pane
          comments={[
            {
              id: 'a',
              author: OTHER,
              body: 'First',
              createdAt: '2026-09-30T19:00:00Z',
            },
            {
              id: 'b',
              author: VIEWER,
              body: 'Second',
              createdAt: '2026-09-30T19:05:00Z',
            },
          ]}
        />
      </Sized>,
    );
    await click(screen.getByRole('button', {name: 'Thread by Maya Chen'}));
    expect(threadToggle('a').getAttribute('aria-pressed')).toBe('true');
    await click(screen.getByRole('button', {name: 'Thread by Avery Kim'}));
    expect(threadToggle('a').getAttribute('aria-pressed')).toBe('false');
    expect(threadToggle('b').getAttribute('aria-pressed')).toBe('true');
  });

  it('posts a reply to a reply under the thread, seeded by getReplyMention', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onComposerDraftChange = vi.fn();
    render(
      <Sized>
        <Pane
          composer={<CommentComposer />}
          comments={COMMENTS}
          currentUser={VIEWER}
          onSubmit={onSubmit}
          onComposerDraftChange={onComposerDraftChange}
          getReplyMention={author => `@${author.id} `}
        />
      </Sized>,
    );
    await click(screen.getByText('View 1 reply'));
    await click(
      within(articleByAuthor('Maya Chen')).getByRole('button', {name: 'Reply'}),
    );
    expect(textbox('Reply to Maya Chen…').textContent).toBe('@maya ');
    const replyContext = {
      kind: 'reply' as const,
      parentCommentId: 'root-1',
      repliedToCommentId: 'reply-1',
    };
    expect(onComposerDraftChange).toHaveBeenLastCalledWith(
      '@maya ',
      replyContext,
    );
    await typeInto('Reply to Maya Chen…', '@maya Reply body');
    expect(onComposerDraftChange).toHaveBeenLastCalledWith(
      '@maya Reply body',
      replyContext,
    );
    await postFrom('Reply to Maya Chen…');
    await flush();
    expect(onSubmit).toHaveBeenCalledWith('@maya Reply body', 'root-1');
    expect(onComposerDraftChange).toHaveBeenLastCalledWith('', replyContext);
    expect(
      screen.queryByRole('textbox', {name: 'Reply to Maya Chen…'}),
    ).toBeNull();
  });

  it('posts a new comment and clears the draft', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <Sized>
        <Pane
          composer={<CommentComposer />}
          comments={COMMENTS}
          currentUser={VIEWER}
          onSubmit={onSubmit}
        />
      </Sized>,
    );
    await typeInto(NEW_COMMENT, 'New comment body');
    await postFrom(NEW_COMMENT);
    await flush();
    expect(onSubmit).toHaveBeenCalledWith('New comment body', undefined);
    expect(textbox(NEW_COMMENT).textContent).toBe('');
  });

  it('restores a rejected draft and shows a generic error', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('backend detail'));
    render(
      <Sized>
        <Pane
          composer={<CommentComposer />}
          comments={COMMENTS}
          currentUser={VIEWER}
          onSubmit={onSubmit}
        />
      </Sized>,
    );
    await typeInto(NEW_COMMENT, 'New comment body');
    await postFrom(NEW_COMMENT);
    await flush();
    expect(textbox(NEW_COMMENT).textContent).toBe('New comment body');
    expect(bannerWith("Your comment couldn't be posted.")).toBeTruthy();
    expect(document.body.textContent).not.toContain('backend detail');
  });

  it('edits the viewer’s own comment from the more menu', async () => {
    const onSaveEdit = vi.fn().mockResolvedValue(undefined);
    const onComposerDraftChange = vi.fn();
    render(
      <Sized>
        <Pane
          comments={COMMENTS}
          currentUser={VIEWER}
          onSaveEdit={onSaveEdit}
          onComposerDraftChange={onComposerDraftChange}
          onDelete={vi.fn()}
        />
      </Sized>,
    );
    await click(
      within(articleByAuthor('Avery Kim')).getByRole('button', {
        name: "Actions for Avery Kim's comment",
      }),
    );
    await flush();
    await click(menuItem('Edit'));
    const editContext = {kind: 'edit' as const, commentId: 'root-1'};
    expect(onComposerDraftChange).toHaveBeenLastCalledWith(
      COMMENTS[0].body,
      editContext,
    );
    await typeInto('Edit comment', 'Edited comment body');
    expect(onComposerDraftChange).toHaveBeenLastCalledWith(
      'Edited comment body',
      editContext,
    );
    await postFrom('Edit comment');
    await flush();
    expect(onSaveEdit).toHaveBeenCalledWith('root-1', 'Edited comment body');
    expect(onComposerDraftChange).toHaveBeenLastCalledWith('', editContext);
    expect(screen.queryByRole('textbox', {name: 'Edit comment'})).toBeNull();
  });

  it('confirms a deletion before calling the host', async () => {
    const onDelete = vi.fn().mockResolvedValue(undefined);
    render(
      <Sized>
        <Pane comments={COMMENTS} currentUser={VIEWER} onDelete={onDelete} />
      </Sized>,
    );
    await click(
      within(articleByAuthor('Avery Kim')).getByRole('button', {
        name: "Actions for Avery Kim's comment",
      }),
    );
    await flush();
    await click(menuItem('Delete'));
    expect(onDelete).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain(
      'This action cannot be undone.',
    );
    const dialog = document.querySelector('dialog[open]');
    if (!(dialog instanceof HTMLDialogElement)) {
      throw new Error('Delete confirmation not found');
    }
    await click(within(dialog).getByRole('button', {name: 'Delete'}));
    await flush();
    expect(onDelete).toHaveBeenCalledWith('root-1');
  });

  it('toggles a reaction and picks a new one from Add reaction', async () => {
    const onReact = vi.fn().mockResolvedValue(undefined);
    render(
      <Sized>
        <Pane comments={COMMENTS} currentUser={VIEWER} onReact={onReact} />
      </Sized>,
    );
    const article = articleByAuthor('Avery Kim');
    await click(within(article).getByRole('button', {name: 'Like: 2'}));
    expect(onReact).toHaveBeenCalledWith('root-1', 'like', undefined);
    await flush();
    await click(within(article).getByRole('button', {name: 'Add reaction'}));
    // Popover content sits in a closed [popover] for jsdom's accessibility
    // tree, so it is queried with `hidden`.
    await click(screen.getByRole('button', {name: 'Celebrate', hidden: true}));
    expect(onReact).toHaveBeenLastCalledWith(
      'root-1',
      'celebrate',
      expect.objectContaining({key: 'celebrate', emoji: '🎉'}),
    );
  });

  it('shows a failed reaction as an error Banner whose Retry reacts again', async () => {
    const onReact = vi
      .fn()
      .mockRejectedValueOnce(new Error('nope'))
      .mockResolvedValue(undefined);
    render(
      <Sized>
        <Pane comments={COMMENTS} currentUser={VIEWER} onReact={onReact} />
      </Sized>,
    );
    await click(
      within(articleByAuthor('Avery Kim')).getByRole('button', {
        name: 'Like: 2',
      }),
    );
    await flush();
    const banner = bannerWith("Your reaction couldn't be saved.");
    expect(banner).not.toHaveAttribute('role');
    expect(banner.textContent).toContain("Your reaction couldn't be saved.");
    await click(within(banner).getByRole('button', {name: 'Retry'}));
    await flush();
    expect(onReact).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("Your reaction couldn't be saved.")).toBeNull();
  });

  it('copies a link to the comment', async () => {
    render(
      <Sized>
        <Pane comments={[{...COMMENTS[0], replies: []}]} currentUser={OTHER} />
      </Sized>,
    );
    await click(screen.getByRole('button', {name: 'Copy comment link'}));
    await flush();
    expect(writeText).toHaveBeenCalledWith(
      expect.stringMatching(/#comment-root-1$/),
    );
    expect(
      screen.getByRole('button', {name: 'Comment link copied'}),
    ).toBeTruthy();
  });

  it('names, shows and announces a failed link copy', async () => {
    writeText.mockRejectedValueOnce(new Error('clipboard denied'));
    render(
      <Sized>
        <Pane comments={[{...COMMENTS[0], replies: []}]} currentUser={OTHER} />
      </Sized>,
    );
    await click(screen.getByRole('button', {name: 'Copy comment link'}));
    await flush();
    expect(
      screen.getByRole('button', {name: 'Failed to copy value to clipboard.'}),
    ).toBeTruthy();
    // A failure is an error, so it goes to the assertive region.
    await waitFor(() =>
      expect(
        document.querySelector('[data-astryx-live-region="assertive"]'),
      ).toHaveTextContent('Failed to copy value to clipboard.'),
    );
  });

  it('stops the failed-copy reset when the comment unmounts', async () => {
    vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
    const setTimer = vi.spyOn(globalThis, 'setTimeout');
    const clearTimer = vi.spyOn(globalThis, 'clearTimeout');
    try {
      writeText.mockRejectedValueOnce(new Error('clipboard denied'));
      const {unmount} = render(
        <Sized>
          <Pane
            comments={[{...COMMENTS[0], replies: []}]}
            currentUser={OTHER}
          />
        </Sized>,
      );
      await click(screen.getByRole('button', {name: 'Copy comment link'}));
      await act(async () => vi.advanceTimersByTimeAsync(0));
      expect(
        screen.getByRole('button', {
          name: 'Failed to copy value to clipboard.',
        }),
      ).toBeTruthy();
      unmount();
      // The failure shows for two seconds, as a copied link does. After the
      // unmount, only the shared live region's own two-second clear may still
      // be pending: the comment's reset is stopped.
      const cleared = new Set(clearTimer.mock.calls.map(call => call[0]));
      const pending = setTimer.mock.calls.flatMap((call, index) => {
        const id = setTimer.mock.results[index]?.value;
        return call[1] === 2000 && !cleared.has(id) ? [id] : [];
      });
      expect(pending.length).toBeLessThanOrEqual(1);
    } finally {
      setTimer.mockRestore();
      clearTimer.mockRestore();
      vi.useRealTimers();
    }
  });

  it('keeps the copied label for the full time after a second copy', async () => {
    vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
    const wait = async (ms: number) =>
      act(async () => vi.advanceTimersByTimeAsync(ms));
    const copyButton = (name: string) => screen.getByRole('button', {name});
    try {
      render(
        <Sized>
          <Pane
            comments={[{...COMMENTS[0], replies: []}]}
            currentUser={OTHER}
          />
        </Sized>,
      );
      await click(copyButton('Copy comment link'));
      await wait(0);
      expect(copyButton('Comment link copied')).toBeTruthy();

      await wait(1500);
      await click(copyButton('Comment link copied'));
      await wait(0);
      // 2.5 s after the first copy and 1 s after the second one.
      await wait(1000);
      expect(writeText).toHaveBeenCalledTimes(2);
      expect(copyButton('Comment link copied')).toBeTruthy();

      await wait(1000);
      expect(copyButton('Copy comment link')).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('collapses header actions into the more menu when space runs low', async () => {
    overflowControl.collapsed = new Set(['reply', 'link']);
    const onSubmit = vi.fn();
    render(
      <Sized>
        <Pane
          composer={<CommentComposer />}
          comments={[{...COMMENTS[0], replies: []}]}
          currentUser={OTHER}
          onSubmit={onSubmit}
        />
      </Sized>,
    );
    await flush();
    const article = articleByAuthor('Avery Kim');
    expect(within(article).queryByRole('button', {name: 'Reply'})).toBeNull();
    await click(
      within(article).getByRole('button', {
        name: "Actions for Avery Kim's comment",
      }),
    );
    await flush();
    expect(menuItem('Reply')).toBeTruthy();
    expect(menuItem('Copy comment link')).toBeTruthy();
  });

  it('loads and shows the edit history', async () => {
    const loadVersions = vi.fn().mockResolvedValue([
      {
        id: 'current',
        body: 'Current wording',
        editedAt: '2026-09-30T19:00:00Z',
        isCurrent: true,
      },
      {
        id: 'previous',
        body: 'Previous wording',
        editedAt: '2026-09-30T18:00:00Z',
      },
    ]);
    render(
      <Sized>
        <Pane comments={COMMENTS} loadVersions={loadVersions} />
      </Sized>,
    );
    await click(screen.getByRole('button', {name: 'View edit history'}));
    await flush();
    expect(loadVersions).toHaveBeenCalledWith('root-1');
    expect(document.body.textContent).toContain('Previous wording');
    expect(document.body.textContent).toContain('Current version');
  });

  it('announces the history load through the shared dialog channel, then clears it (AST-086 FR8, FR14)', async () => {
    const loadVersions = vi.fn(async () => new Promise<never>(() => {}));
    render(
      <Sized>
        <Pane comments={COMMENTS} loadVersions={loadVersions} />
      </Sized>,
    );
    await click(screen.getByRole('button', {name: 'View edit history'}));
    await flush();
    const dialog = screen.getByRole('dialog');
    const region = await waitFor(() => {
      const regions = dialog.querySelectorAll(
        ':scope > [data-astryx-modal-live-region="polite"]',
      );
      expect(regions).toHaveLength(1);
      expect(regions[0]).toHaveTextContent('Loading edit history');
      return regions[0];
    });
    await new Promise(resolve => setTimeout(resolve, 2100));
    expect(region).toBeEmptyDOMElement();
    expect(within(dialog).getByText('Loading edit history')).toBeVisible();
  });

  it('retries a comment that failed to send', async () => {
    const onRetryComment = vi.fn().mockResolvedValue(undefined);
    render(
      <Sized>
        <Pane
          comments={[
            {
              id: 'failed',
              author: VIEWER,
              body: 'Kept text',
              createdAt: '2026-09-30T19:00:00Z',
              status: 'error',
              errorMessage: "Couldn't post this comment.",
            },
          ]}
          currentUser={VIEWER}
          onRetryComment={onRetryComment}
        />
      </Sized>,
    );
    const banner = bannerWith("Couldn't post this comment.");
    expect(banner).not.toHaveAttribute('role');
    expect(banner.textContent).toContain("Couldn't post this comment.");
    await click(within(banner).getByRole('button', {name: 'Retry'}));
    await flush();
    expect(onRetryComment).toHaveBeenCalledWith('failed');
  });

  it('loads earlier comments, and offers Retry when that fails', async () => {
    const onLoadOlder = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(undefined);
    render(
      <Sized>
        <Pane comments={COMMENTS} hasOlderComments onLoadOlder={onLoadOlder} />
      </Sized>,
    );
    await click(screen.getByRole('button', {name: 'Load earlier comments'}));
    await flush();
    const banner = bannerWith("Earlier comments couldn't load");
    expect(banner).not.toHaveAttribute('role');
    expect(banner.textContent).toContain("Earlier comments couldn't load");
    await click(within(banner).getByRole('button', {name: 'Retry'}));
    await flush();
    expect(onLoadOlder).toHaveBeenCalledTimes(2);
    expect(
      screen.getByRole('button', {name: 'Load earlier comments'}),
    ).toBeTruthy();
  });
});

describe('Comments resolved and inline threads', () => {
  it('resolves an open thread and reopens a resolved one', async () => {
    const onResolveThread = vi.fn().mockResolvedValue(undefined);
    const onReopenThread = vi.fn().mockResolvedValue(undefined);
    render(
      <Sized>
        <Pane
          comments={[
            {
              id: 'open',
              author: OTHER,
              body: 'Open thread',
              createdAt: '2026-09-30T19:00:00Z',
            },
            {
              id: 'done',
              author: OTHER,
              body: 'Resolved thread',
              createdAt: '2026-09-30T19:05:00Z',
              isResolved: true,
              resolvedBy: VIEWER,
            },
          ]}
          currentUser={VIEWER}
          onResolveThread={onResolveThread}
          onReopenThread={onReopenThread}
        />
      </Sized>,
    );
    await click(
      within(threadSurface('open')).getByRole('button', {
        name: 'Mark as resolved',
      }),
    );
    expect(onResolveThread).toHaveBeenCalledWith('open');
    const resolved = threadSurface('done');
    expect(within(resolved).getByText('Resolved')).toBeTruthy();
    await click(within(resolved).getByRole('button', {name: 'Reopen'}));
    expect(onReopenThread).toHaveBeenCalledWith('done');
  });

  it('hands focus to Reopen after a keyboard resolve, and back after Reopen', async () => {
    const user = userEvent.setup();
    function Host() {
      const [isResolved, setIsResolved] = useState(false);
      return (
        <Sized>
          <Pane
            comments={[
              {
                id: 'open',
                author: OTHER,
                body: 'Open thread',
                createdAt: '2026-09-30T19:00:00Z',
                isResolved,
              },
            ]}
            currentUser={VIEWER}
            onResolveThread={() => setIsResolved(true)}
            onReopenThread={() => setIsResolved(false)}
          />
        </Sized>
      );
    }
    render(<Host />);
    within(threadSurface('open'))
      .getByRole('button', {name: 'Mark as resolved'})
      .focus();
    await user.keyboard('{Enter}');
    await flush();
    expect(
      within(threadSurface('open')).getByRole('button', {name: 'Reopen'}),
    ).toHaveFocus();
    await user.keyboard('{Enter}');
    await flush();
    expect(
      within(threadSurface('open')).getByRole('button', {
        name: 'Mark as resolved',
      }),
    ).toHaveFocus();
  });

  it('hands focus to the more menu trigger when Reopen collapses into it', async () => {
    overflowControl.collapsed = new Set(['reopen', 'reply', 'link']);
    const user = userEvent.setup();
    function Host() {
      const [isResolved, setIsResolved] = useState(false);
      return (
        <Sized>
          <Pane
            comments={[
              {
                id: 'open',
                author: OTHER,
                body: 'Open thread',
                createdAt: '2026-09-30T19:00:00Z',
                isResolved,
              },
            ]}
            currentUser={VIEWER}
            onResolveThread={() => setIsResolved(true)}
            onReopenThread={() => setIsResolved(false)}
          />
        </Sized>
      );
    }
    render(<Host />);
    const surface = threadSurface('open');
    within(surface).getByRole('button', {name: 'Mark as resolved'}).focus();
    await user.keyboard('{Enter}');
    await flush();
    expect(within(surface).queryByRole('button', {name: 'Reopen'})).toBeNull();
    const more = moreMenuTrigger(surface);
    expect(more).not.toBeNull();
    expect(more).toHaveFocus();
    expect(more).toHaveAttribute('aria-expanded', 'false');
  });

  it('hands focus to Mark as resolved after Reopen is picked from the more menu', async () => {
    // Only Reopen collapses, so the more menu empties and unmounts once Mark
    // as resolved replaces it in the header.
    overflowControl.collapsed = new Set(['reopen']);
    const user = userEvent.setup();
    function Host() {
      const [isResolved, setIsResolved] = useState(true);
      return (
        <Sized>
          <Pane
            comments={[
              {
                id: 'open',
                author: OTHER,
                body: 'Open thread',
                createdAt: '2026-09-30T19:00:00Z',
                isResolved,
              },
            ]}
            currentUser={VIEWER}
            onResolveThread={() => setIsResolved(true)}
            onReopenThread={() => setIsResolved(false)}
          />
        </Sized>
      );
    }
    render(<Host />);
    const surface = threadSurface('open');
    const more = moreMenuTrigger(surface);
    expect(more).not.toBeNull();
    await user.click(more!);
    await user.click(
      await screen.findByRole('menuitem', {name: 'Reopen', hidden: true}),
    );
    await flush();
    expect(moreMenuTrigger(surface)).toBeNull();
    expect(
      within(surface).getByRole('button', {name: 'Mark as resolved'}),
    ).toHaveFocus();
  });

  it('hands focus to Mark as resolved after a menu pick when the list reports a commit later', async () => {
    // Reopen, Reply and Copy link start in the more menu. Reopening frees
    // the header's room, and the list reports that a commit after Mark as
    // resolved attaches, so the emptied menu leaves a commit later.
    overflowControl.collapsed = new Set(['reopen', 'reply', 'link']);
    overflowControl.reportsLate = true;
    const user = userEvent.setup();
    function Host() {
      const [isResolved, setIsResolved] = useState(true);
      return (
        <Sized>
          <Pane
            comments={[
              {
                id: 'open',
                author: OTHER,
                body: 'Open thread',
                createdAt: '2026-09-30T19:00:00Z',
                isResolved,
              },
            ]}
            currentUser={VIEWER}
            onResolveThread={() => setIsResolved(true)}
            onReopenThread={() => {
              overflowControl.collapsed = new Set();
              setIsResolved(false);
            }}
          />
        </Sized>
      );
    }
    render(<Host />);
    await flush();
    const surface = threadSurface('open');
    const more = moreMenuTrigger(surface);
    expect(more).not.toBeNull();
    await user.click(more!);
    await user.click(
      await screen.findByRole('menuitem', {name: 'Reopen', hidden: true}),
    );
    await flush();
    expect(moreMenuTrigger(surface)).toBeNull();
    expect(
      within(surface).getByRole('button', {name: 'Mark as resolved'}),
    ).toHaveFocus();
  });

  it('returns focus to the more menu trigger when the menu stays after a pick', async () => {
    overflowControl.collapsed = new Set(['reopen', 'reply', 'link']);
    const user = userEvent.setup();
    function Host() {
      const [isResolved, setIsResolved] = useState(true);
      return (
        <Sized>
          <Pane
            comments={[
              {
                id: 'open',
                author: OTHER,
                body: 'Open thread',
                createdAt: '2026-09-30T19:00:00Z',
                isResolved,
              },
            ]}
            currentUser={VIEWER}
            onResolveThread={() => setIsResolved(true)}
            onReopenThread={() => setIsResolved(false)}
          />
        </Sized>
      );
    }
    render(<Host />);
    const surface = threadSurface('open');
    const more = moreMenuTrigger(surface);
    await user.click(more!);
    await user.click(
      await screen.findByRole('menuitem', {name: 'Reopen', hidden: true}),
    );
    await flush();
    expect(more).toHaveFocus();
  });

  it('hands focus to the more menu trigger inside a shadow root', async () => {
    overflowControl.collapsed = new Set(['reopen', 'reply', 'link']);
    function Host() {
      const [isResolved, setIsResolved] = useState(false);
      return (
        <Sized>
          <Pane
            comments={[
              {
                id: 'open',
                author: OTHER,
                body: 'Open thread',
                createdAt: '2026-09-30T19:00:00Z',
                isResolved,
              },
            ]}
            currentUser={VIEWER}
            onResolveThread={() => setIsResolved(true)}
            onReopenThread={() => setIsResolved(false)}
          />
        </Sized>
      );
    }
    const shadowHost = document.createElement('div');
    document.body.append(shadowHost);
    const shadow = shadowHost.attachShadow({mode: 'open'});
    const container = document.createElement('div');
    shadow.append(container);
    render(<Host />, {container});
    const resolve = within(container).getByRole('button', {
      name: 'Mark as resolved',
    });
    resolve.focus();
    expect(shadow.activeElement).toBe(resolve);
    fireEvent.click(resolve);
    await flush();
    const more = moreMenuTrigger(container);
    expect(more).not.toBeNull();
    expect(shadow.activeElement).toBe(more);
    shadowHost.remove();
  });

  it('moves no focus when the host resolves a thread whose control did not have focus', async () => {
    overflowControl.collapsed = new Set(['reopen', 'reply', 'link']);
    let resolve = () => {};
    function Host() {
      const [isResolved, setIsResolved] = useState(false);
      resolve = () => setIsResolved(true);
      return (
        <Sized>
          <Pane
            comments={[
              {
                id: 'open',
                author: OTHER,
                body: 'Open thread',
                createdAt: '2026-09-30T19:00:00Z',
                isResolved,
              },
            ]}
            currentUser={VIEWER}
            onResolveThread={() => {}}
            onReopenThread={() => {}}
          />
        </Sized>
      );
    }
    render(<Host />);
    expect(document.body).toHaveFocus();
    await act(async () => {
      resolve();
    });
    await flush();
    expect(document.body).toHaveFocus();
  });

  it('leaves focus where the viewer moved it when the host resolves later', async () => {
    const user = userEvent.setup();
    let finishResolve = () => {};
    function Host() {
      const [isResolved, setIsResolved] = useState(false);
      return (
        <Sized>
          <Pane
            comments={[
              {
                id: 'open',
                author: OTHER,
                body: 'Open thread',
                createdAt: '2026-09-30T19:00:00Z',
                isResolved,
              },
            ]}
            currentUser={VIEWER}
            onResolveThread={async () =>
              new Promise<void>(resolve => {
                finishResolve = () => {
                  setIsResolved(true);
                  resolve();
                };
              })
            }
            onReopenThread={() => {}}
          />
          <button type="button">Elsewhere</button>
        </Sized>
      );
    }
    render(<Host />);
    within(threadSurface('open'))
      .getByRole('button', {name: 'Mark as resolved'})
      .focus();
    await user.keyboard('{Enter}');
    const elsewhere = screen.getByRole('button', {name: 'Elsewhere'});
    elsewhere.focus();
    await act(async () => finishResolve());
    await flush();
    expect(
      within(threadSurface('open')).getByRole('button', {name: 'Reopen'}),
    ).toBeTruthy();
    expect(elsewhere).toHaveFocus();
  });

  it('quotes anchored passages and marks orphaned ones Outdated', () => {
    render(
      <Sized>
        <Pane
          highlightColor="blue"
          comments={[
            {
              id: 'inline',
              author: OTHER,
              body: 'Should this say three days?',
              createdAt: '2026-09-30T19:00:00Z',
              anchor: {quote: 'The rollout completes in two days.'},
            },
            {
              id: 'orphaned',
              author: VIEWER,
              body: 'Typo.',
              createdAt: '2026-09-30T19:05:00Z',
              anchor: {quote: 'Teh query runs hourly.', status: 'orphaned'},
            },
          ]}
        />
      </Sized>,
    );
    const blueRule = atomsOf(
      stylex.create({
        rule: {borderInlineStartColor: colorVars['--color-border-blue']},
      }).rule,
    );
    const ruleOf = (quote: string) =>
      screen.getByText(quote).closest('blockquote');
    expect(ruleOf('The rollout completes in two days.')).toHaveClass(
      ...blueRule,
    );
    const orphaned = threadSurface('orphaned');
    expect(within(orphaned).getByText('Outdated')).toBeTruthy();
    expect(ruleOf('Teh query runs hourly.')).not.toHaveClass(...blueRule);
  });

  it('lets the host own selection for highlight sync', async () => {
    function Host() {
      const [selected, setSelected] = useState<string | null>(null);
      return (
        <Sized>
          <button type="button" onClick={() => setSelected('root-1')}>
            Select from document
          </button>
          <output data-testid="selected">{selected ?? 'none'}</output>
          <Pane
            composer={<CommentComposer />}
            comments={COMMENTS}
            currentUser={VIEWER}
            selectedThreadId={selected}
            onSelectedThreadChange={setSelected}
            onSubmit={vi.fn()}
          />
        </Sized>
      );
    }
    render(<Host />);
    await click(screen.getByText('Select from document'));
    await flush();
    expect(threadToggle('root-1').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('A one-level reply')).toBeTruthy();
    await click(screen.getByRole('button', {name: 'Thread by Avery Kim'}));
    expect(screen.getByTestId('selected').textContent).toBe('none');
  });

  it('quotes the composer anchor and lets the viewer remove it', async () => {
    const onDismiss = vi.fn();
    render(
      <Sized>
        <Pane
          composer={
            <CommentComposer
              anchor={{quote: 'Guardrail alerts page within five minutes.'}}
              onAnchorDismiss={onDismiss}
            />
          }
          comments={[]}
          currentUser={VIEWER}
          onSubmit={vi.fn()}
        />
      </Sized>,
    );
    expect(
      screen.getByText('Guardrail alerts page within five minutes.'),
    ).toBeTruthy();
    await click(screen.getByRole('button', {name: 'Remove quoted text'}));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

/** Lets a requested focus land: rows move it a frame after the commit. */
async function nextFrame() {
  await act(
    async () =>
      new Promise<void>(resolve =>
        requestAnimationFrame(() => setTimeout(resolve, 0)),
      ),
  );
}

describe('Comments keyboard and focus', () => {
  it('opens a thread selected at mount without taking focus', async () => {
    render(
      <Sized>
        <Pane
          composer={<CommentComposer />}
          comments={COMMENTS}
          currentUser={VIEWER}
          onSubmit={vi.fn()}
          selectedThreadId="root-1"
          onSelectedThreadChange={vi.fn()}
        />
      </Sized>,
    );
    await nextFrame();
    expect(threadToggle('root-1').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('A one-level reply')).toBeTruthy();
    expect(document.body).toHaveFocus();
  });

  it('opens a thread from the keyboard, leaving focus on it', async () => {
    const user = userEvent.setup();
    render(
      <Sized>
        <Pane
          composer={<CommentComposer />}
          comments={COMMENTS}
          currentUser={VIEWER}
          onSubmit={vi.fn()}
        />
      </Sized>,
    );
    const toggle = screen.getByRole('button', {name: 'Thread by Avery Kim'});
    toggle.focus();
    await user.keyboard('{Enter}');
    await nextFrame();
    expect(threadToggle('root-1').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('A one-level reply')).toBeTruthy();
    expect(toggle).toHaveFocus();
  });

  it('returns focus to the comment’s actions when an edit is cancelled', async () => {
    const user = userEvent.setup();
    render(
      <Sized>
        <Pane
          comments={COMMENTS}
          currentUser={VIEWER}
          onSaveEdit={vi.fn()}
          onDelete={vi.fn()}
        />
      </Sized>,
    );
    const actions = within(articleByAuthor('Avery Kim')).getByRole('button', {
      name: "Actions for Avery Kim's comment",
    });
    await click(actions);
    await flush();
    await click(menuItem('Edit'));
    await user.click(within(composerOf('Edit comment')).getByText('Cancel'));
    await nextFrame();
    expect(screen.queryByRole('textbox', {name: 'Edit comment'})).toBeNull();
    // The header remounts after the edit; its new actions button has focus.
    expect(
      within(articleByAuthor('Avery Kim')).getByRole('button', {
        name: "Actions for Avery Kim's comment",
      }),
    ).toHaveFocus();
  });

  it('announces a failed delete once when no chat log wraps the row', async () => {
    const onDelete = vi.fn().mockRejectedValue(new Error('offline'));
    render(
      <Sized>
        <CommentList
          comments={COMMENTS}
          currentUser={OTHER}
          onDelete={onDelete}
          selectedThreadId="root-1"
          onSelectedThreadChange={vi.fn()}
        />
      </Sized>,
    );
    await click(
      within(articleByAuthor('Maya Chen')).getByRole('button', {
        name: "Actions for Maya Chen's comment",
      }),
    );
    await flush();
    await click(menuItem('Delete'));
    const dialog = document.querySelector('dialog[open]');
    if (!(dialog instanceof HTMLDialogElement)) {
      throw new Error('Delete confirmation not found');
    }
    announce.mockClear();
    await click(within(dialog).getByRole('button', {name: 'Delete'}));
    await flush();
    await nextFrame();

    // The dialog owns the announcement; the row's stored failure is silent.
    const deleteAnnouncements = announce.mock.calls.filter(([message]) =>
      /couldn't be deleted/.test(message),
    );
    expect(deleteAnnouncements).toEqual([
      ["This comment couldn't be deleted. Try again.", 'assertive'],
    ]);
  });

  it('announces a failed delete once when onDelete throws synchronously', async () => {
    const onDelete = vi.fn(() => {
      throw new Error('offline');
    });
    render(
      <Sized>
        <CommentList
          comments={COMMENTS}
          currentUser={OTHER}
          onDelete={onDelete}
          selectedThreadId="root-1"
          onSelectedThreadChange={vi.fn()}
        />
      </Sized>,
    );
    await click(
      within(articleByAuthor('Maya Chen')).getByRole('button', {
        name: "Actions for Maya Chen's comment",
      }),
    );
    await flush();
    await click(menuItem('Delete'));
    const dialog = document.querySelector('dialog[open]');
    if (!(dialog instanceof HTMLDialogElement)) {
      throw new Error('Delete confirmation not found');
    }
    announce.mockClear();
    await click(within(dialog).getByRole('button', {name: 'Delete'}));
    await flush();
    await nextFrame();

    // The dialog owns the announcement; the row's stored failure is silent.
    const deleteAnnouncements = announce.mock.calls.filter(([message]) =>
      /couldn't be deleted/.test(message),
    );
    expect(deleteAnnouncements).toEqual([
      ["This comment couldn't be deleted. Try again.", 'assertive'],
    ]);
  });

  it('announces a failed delete of a failed post once', async () => {
    const onDelete = vi.fn().mockRejectedValue(new Error('offline'));
    render(
      <Sized>
        <CommentList
          comments={[
            {
              id: 'failed',
              author: VIEWER,
              body: 'Kept text',
              createdAt: '2026-09-30T19:00:00Z',
              status: 'error',
              errorMessage: "Couldn't post this comment.",
            },
          ]}
          currentUser={VIEWER}
          onDelete={onDelete}
        />
      </Sized>,
    );
    await click(
      within(articleByAuthor('Avery Kim')).getByRole('button', {
        name: "Actions for Avery Kim's comment",
      }),
    );
    await flush();
    await click(menuItem('Delete'));
    const dialog = document.querySelector('dialog[open]');
    if (!(dialog instanceof HTMLDialogElement)) {
      throw new Error('Delete confirmation not found');
    }
    announce.mockClear();
    await click(within(dialog).getByRole('button', {name: 'Delete'}));
    await flush();
    await nextFrame();

    // The dialog owns the announcement; the failed post's Banner shows the
    // failure as its description without saying it a second time.
    const deleteAnnouncements = announce.mock.calls.filter(([message]) =>
      /couldn't be deleted/.test(message),
    );
    expect(deleteAnnouncements).toEqual([
      ["This comment couldn't be deleted. Try again.", 'assertive'],
    ]);
  });

  it('moves focus to the thread after deleting a reply, and announces a failure once', async () => {
    const onDelete = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(undefined);
    render(
      <Sized>
        <Pane
          comments={COMMENTS}
          currentUser={OTHER}
          onDelete={onDelete}
          selectedThreadId="root-1"
          onSelectedThreadChange={vi.fn()}
        />
      </Sized>,
    );
    const openDialog = async () => {
      await click(
        within(articleByAuthor('Maya Chen')).getByRole('button', {
          name: "Actions for Maya Chen's comment",
        }),
      );
      await flush();
      await click(menuItem('Delete'));
      const dialog = document.querySelector('dialog[open]');
      if (!(dialog instanceof HTMLDialogElement)) {
        throw new Error('Delete confirmation not found');
      }
      return dialog;
    };
    const dialog = await openDialog();
    await click(within(dialog).getByRole('button', {name: 'Delete'}));
    await flush();
    const failure = "This comment couldn't be deleted. Try again.";
    expect(dialog.textContent).toContain(failure);
    const assertive = document.querySelector(
      '[data-astryx-live-region="assertive"]',
    );
    await waitFor(() => expect(assertive?.textContent).toContain(failure));
    // The retry succeeds; focus lands on the thread's first comment.
    await click(within(dialog).getByRole('button', {name: 'Delete'}));
    await flush();
    await nextFrame();
    expect(onDelete).toHaveBeenCalledTimes(2);
    expect(articleByAuthor('Avery Kim')).toHaveFocus();
  });

  it('keeps focus on the earlier-comments control as it turns into Retry and back', async () => {
    const user = userEvent.setup();
    const onLoadOlder = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(undefined);
    render(
      <Sized>
        <Pane comments={COMMENTS} hasOlderComments onLoadOlder={onLoadOlder} />
      </Sized>,
    );
    screen.getByRole('button', {name: 'Load earlier comments'}).focus();
    await user.keyboard('{Enter}');
    await flush();
    const banner = screen
      .getByText("Earlier comments couldn't load")
      .closest<HTMLElement>('.astryx-banner');
    if (banner == null) {
      throw new Error('Earlier-comments failure not found');
    }
    expect(within(banner).getByRole('button', {name: 'Retry'})).toHaveFocus();
    await user.keyboard('{Enter}');
    await flush();
    expect(onLoadOlder).toHaveBeenCalledTimes(2);
    expect(
      screen.getByRole('button', {name: 'Load earlier comments'}),
    ).toHaveFocus();
  });
});

describe('Comments status announcements (spec:AST-086)', () => {
  const FAILED_COMMENT = {
    id: 'failed',
    author: VIEWER,
    body: 'Kept text',
    createdAt: '2026-09-30T19:00:00Z',
    status: 'error' as const,
    errorMessage: "Couldn't post this comment.",
  };

  it('announces a load failure once, assertively, and the Banner has no live role', async () => {
    const {rerender} = render(
      <Sized>
        <Pane comments={[]} loadError="Server unreachable" />
      </Sized>,
    );
    await flush();
    // Only the shared channel's own region is an alert; the Banner is not.
    expect(
      document.querySelectorAll(
        '[role="alert"]:not([data-astryx-live-region])',
      ),
    ).toHaveLength(0);
    expect(screen.getByText('Server unreachable')).toBeTruthy();
    expect(announce.mock.calls).toEqual([
      ["Comments couldn't load Server unreachable", 'assertive'],
    ]);

    rerender(
      <Sized>
        <Pane comments={[]} loadError="Server unreachable" />
      </Sized>,
    );
    await flush();
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it('leaves an in-timeline failure to the chat log', async () => {
    render(
      <Sized>
        <Pane comments={[FAILED_COMMENT]} currentUser={VIEWER} />
      </Sized>,
    );
    const banner = bannerWith("Couldn't post this comment.");
    expect(banner.closest('[role="log"]')).not.toBeNull();
    expect(announce).not.toHaveBeenCalled();
  });

  it('leaves an in-timeline failure to the log of a list on its own', async () => {
    render(
      <Sized>
        <CommentList comments={[FAILED_COMMENT]} currentUser={VIEWER} />
      </Sized>,
    );
    const banner = bannerWith("Couldn't post this comment.");
    expect(banner.closest('[role="log"]')).not.toBeNull();
    expect(announce).not.toHaveBeenCalled();
  });

  it('announces a failure itself when no chat log wraps it', async () => {
    render(
      <Sized>
        <CommentThread comment={FAILED_COMMENT} currentUser={VIEWER} />
      </Sized>,
    );
    const banner = bannerWith("Couldn't post this comment.");
    expect(banner.closest('[role="log"]')).toBeNull();
    expect(announce.mock.calls).toEqual([
      [expect.stringContaining("Couldn't post this comment."), 'assertive'],
    ]);
  });

  it('does not repeat a failure when a retry starts, and announces each failed retry', async () => {
    const onRetryComment = vi.fn().mockRejectedValue(new Error('offline'));
    render(
      <Sized>
        <CommentThread
          comment={FAILED_COMMENT}
          currentUser={VIEWER}
          onRetryComment={onRetryComment}
        />
      </Sized>,
    );
    await flush();
    const first = ["Couldn't post this comment.", 'assertive'];
    const failed = [
      "Couldn't post this comment. Retrying didn't work.",
      'assertive',
    ];
    expect(announce.mock.calls).toEqual([first]);

    const banner = () => bannerWith("Couldn't post this comment.");
    const retry = () => within(banner()).getByRole('button', {name: 'Retry'});
    await click(retry());
    await flush();
    expect(announce.mock.calls).toEqual([first, failed]);

    // Starting a retry says nothing; its failure, a new occasion, speaks.
    await click(retry());
    await flush();
    expect(announce.mock.calls).toEqual([first, failed, failed]);
  });

  it('does not repeat a failure when an unrelated post settles', async () => {
    let finishPost!: () => void;
    const onSubmit = vi.fn(
      async () => new Promise<void>(r => (finishPost = r)),
    );
    render(
      <Sized>
        <CommentsProvider currentUser={VIEWER} onSubmit={onSubmit}>
          <CommentThread comment={FAILED_COMMENT} />
          <CommentComposer />
        </CommentsProvider>
      </Sized>,
    );
    await typeInto(NEW_COMMENT, 'New comment body');
    await postFrom(NEW_COMMENT);
    await act(async () => finishPost());
    await flush();
    expect(announce.mock.calls).toEqual([
      ["Couldn't post this comment.", 'assertive'],
    ]);
  });

  it('announces a comment still being written, politely, outside a chat log', async () => {
    render(
      <Sized>
        <CommentThread
          comment={{
            id: 'agent',
            author: AGENT,
            body: '',
            createdAt: '2026-09-30T19:00:00Z',
            progress: {label: 'Checking the rollout…'},
          }}
          currentUser={VIEWER}
        />
      </Sized>,
    );
    await flush();
    expect(announce.mock.calls).toEqual([['Checking the rollout…', 'polite']]);
  });

  it('delivers a history failure through an alert slot that exists before the Banner', async () => {
    let rejectVersions!: (error: Error) => void;
    const loadVersions = vi.fn(
      async () => new Promise<never>((_, reject) => (rejectVersions = reject)),
    );
    render(
      <Sized>
        <Pane comments={COMMENTS} loadVersions={loadVersions} />
      </Sized>,
    );
    await click(screen.getByRole('button', {name: 'View edit history'}));
    await flush();
    // While the history loads, the slot is already mounted, and empty.
    const slot = document.querySelector<HTMLElement>('dialog [role="alert"]');
    if (slot == null) {
      throw new Error('History alert slot not found while loading');
    }
    expect(slot.textContent).toBe('');

    await act(async () => {
      rejectVersions(new Error('nope'));
    });
    await flush();
    // The failure lands in that slot; the Banner has no live role of its own.
    expect(document.querySelector('dialog [role="alert"]')).toBe(slot);
    expect(slot.textContent).toContain("Edit history couldn't load");
    expect(slot.querySelector('[role]')).toBeNull();
  });
});
