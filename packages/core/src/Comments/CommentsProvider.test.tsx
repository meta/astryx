// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useState} from 'react';
import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {Comment} from './Comment';
import {CommentComposer} from './CommentComposer';
import {CommentList} from './CommentList';
import {CommentsProvider} from './CommentsProvider';
import {CommentThread} from './CommentThread';
import type {
  CommentData,
  CommentThreadData,
  CommentUser,
} from './CommentsTypes';

const VIEWER: CommentUser = {id: 'avery', name: 'Avery Kim'};
const OTHER: CommentUser = {id: 'maya', name: 'Maya Chen'};

const LIKE = {
  key: 'like',
  emoji: '👍',
  label: 'Like',
  count: 1,
  isSelected: false,
};

const COMMENT: CommentData = {
  id: 'one',
  author: VIEWER,
  body: 'Ship it on Friday.',
  createdAt: '2026-09-30T19:00:00Z',
  reactions: [LIKE],
};

const THREAD: CommentThreadData = {
  id: 'root',
  author: OTHER,
  body: 'Should this say three days?',
  createdAt: '2026-09-30T19:00:00Z',
  reactions: [LIKE],
};

const SECOND_THREAD: CommentThreadData = {
  id: 'second',
  author: OTHER,
  body: 'The chart needs a legend.',
  createdAt: '2026-09-30T19:30:00Z',
};

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeAll(() => {
  HTMLElement.prototype.showPopover = vi.fn();
  HTMLElement.prototype.hidePopover = vi.fn();
});

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  Element.prototype.scrollIntoView = () => {};
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function click(element: Element) {
  await act(async () => {
    fireEvent.click(element);
    await Promise.resolve();
  });
}

async function typeInto(name: string, text: string) {
  const input = screen.getByRole('textbox', {name});
  await act(async () => {
    input.textContent = text;
    fireEvent.input(input);
    await Promise.resolve();
  });
}

async function post(name: string) {
  const composer = screen
    .getByRole('textbox', {name})
    .closest<HTMLElement>('.astryx-comment-composer');
  await click(within(composer!).getByRole('button', {name: 'Send'}));
}

function articleBy(name: string): HTMLElement {
  return screen.getByRole('article', {name: new RegExp(`^${name} `)});
}

/** The controls a comment offers: none when it gets no behavior. */
function actionsOf(article: HTMLElement) {
  return {
    react: within(article).queryByRole('button', {name: 'Add reaction'}),
    reply: within(article).queryByRole('button', {name: 'Reply'}),
    more: within(article).queryByRole('button', {
      name: /^Actions for .*'s comment$/,
    }),
  };
}

describe('every behavior prop is optional', () => {
  describe('Comment', () => {
    it('renders read-only with only its content', () => {
      render(<Comment comment={COMMENT} />);
      const {react, more} = actionsOf(articleBy('Avery Kim'));
      expect(react).toBeNull();
      expect(more).toBeNull();
      expect(screen.getByText('Ship it on Friday.')).toBeTruthy();
    });

    it('offers only the action whose prop it gets', async () => {
      const onReact = vi.fn();
      render(<Comment comment={COMMENT} onReact={onReact} />);
      const {react, more} = actionsOf(articleBy('Avery Kim'));
      expect(react).not.toBeNull();
      expect(more).toBeNull();
      await click(screen.getByRole('button', {name: 'Like: 1'}));
      expect(onReact).toHaveBeenCalledWith('one', 'like', undefined);
    });

    it('gains every behavior from a provider with no props of its own', () => {
      render(
        <CommentsProvider
          currentUser={VIEWER}
          onReact={vi.fn()}
          onSaveEdit={vi.fn()}
          onDelete={vi.fn()}>
          <Comment comment={COMMENT} />
        </CommentsProvider>,
      );
      const {react, more} = actionsOf(articleBy('Avery Kim'));
      expect(react).not.toBeNull();
      expect(more).not.toBeNull();
    });

    it('uses its own prop over the provider’s, and the rest from the provider', async () => {
      const providerReact = vi.fn();
      const ownReact = vi.fn();
      render(
        <CommentsProvider
          currentUser={VIEWER}
          onReact={providerReact}
          onSaveEdit={vi.fn()}>
          <Comment comment={COMMENT} onReact={ownReact} />
        </CommentsProvider>,
      );
      await click(screen.getByRole('button', {name: 'Like: 1'}));
      expect(ownReact).toHaveBeenCalledWith('one', 'like', undefined);
      expect(providerReact).not.toHaveBeenCalled();
      // Edit still comes from the provider's viewer and onSaveEdit.
      expect(actionsOf(articleBy('Avery Kim')).more).not.toBeNull();
    });
  });

  describe('CommentThread', () => {
    it('renders read-only with only its content', () => {
      render(<CommentThread comment={THREAD} />);
      const {react, reply} = actionsOf(articleBy('Maya Chen'));
      expect(react).toBeNull();
      expect(reply).toBeNull();
    });

    it('offers only the action whose prop it gets', () => {
      render(<CommentThread comment={THREAD} onSubmit={vi.fn()} />);
      const {react, reply} = actionsOf(articleBy('Maya Chen'));
      expect(reply).not.toBeNull();
      expect(react).toBeNull();
    });

    it('gains every behavior from a provider with no props of its own', () => {
      render(
        <CommentsProvider onSubmit={vi.fn()} onReact={vi.fn()}>
          <CommentThread comment={THREAD} />
        </CommentsProvider>,
      );
      const {react, reply} = actionsOf(articleBy('Maya Chen'));
      expect(reply).not.toBeNull();
      expect(react).not.toBeNull();
    });

    it('uses its own prop over the provider’s, and the rest from the provider', () => {
      render(
        <CommentsProvider onSubmit={vi.fn()} onReact={vi.fn()}>
          <CommentThread comment={THREAD} mode="read-only" />
          <CommentThread comment={SECOND_THREAD} />
        </CommentsProvider>,
      );
      // The read-only thread drops its controls; its neighbor keeps the
      // provider's.
      const own = actionsOf(
        screen.getByText(THREAD.body).closest<HTMLElement>('article')!,
      );
      expect(own.reply).toBeNull();
      expect(own.react).toBeNull();
      const neighbor = actionsOf(
        screen.getByText(SECOND_THREAD.body).closest<HTMLElement>('article')!,
      );
      expect(neighbor.reply).not.toBeNull();
      expect(neighbor.react).not.toBeNull();
    });

    it('posts a reply through its own onSubmit, with the provider’s viewer', async () => {
      const providerSubmit = vi.fn();
      const ownSubmit = vi.fn();
      render(
        <CommentsProvider currentUser={VIEWER} onSubmit={providerSubmit}>
          <CommentThread comment={THREAD} onSubmit={ownSubmit} />
        </CommentsProvider>,
      );
      await click(
        within(articleBy('Maya Chen')).getByRole('button', {name: 'Reply'}),
      );
      await typeInto('Reply to Maya Chen…', 'Three days.');
      await post('Reply to Maya Chen…');
      expect(ownSubmit).toHaveBeenCalledWith('Three days.', 'root');
      expect(providerSubmit).not.toHaveBeenCalled();
    });
  });

  describe('CommentList', () => {
    it('renders read-only with only its content', () => {
      render(<CommentList comments={[THREAD]} />);
      expect(screen.getByRole('log')).toBeTruthy();
      const {react, reply} = actionsOf(articleBy('Maya Chen'));
      expect(react).toBeNull();
      expect(reply).toBeNull();
    });

    it('offers only the action whose prop it gets', () => {
      render(<CommentList comments={[THREAD]} onReact={vi.fn()} />);
      const {react, reply} = actionsOf(articleBy('Maya Chen'));
      expect(react).not.toBeNull();
      expect(reply).toBeNull();
    });

    it('gains every behavior from a provider with no props of its own', () => {
      render(
        <CommentsProvider onSubmit={vi.fn()} onReact={vi.fn()}>
          <CommentList comments={[THREAD]} />
        </CommentsProvider>,
      );
      const {react, reply} = actionsOf(articleBy('Maya Chen'));
      expect(react).not.toBeNull();
      expect(reply).not.toBeNull();
    });

    it('uses its own prop over the provider’s, and the rest from the provider', async () => {
      const providerReact = vi.fn();
      const ownReact = vi.fn();
      render(
        <CommentsProvider onSubmit={vi.fn()} onReact={providerReact}>
          <CommentList comments={[THREAD]} onReact={ownReact} />
        </CommentsProvider>,
      );
      await click(screen.getByRole('button', {name: 'Like: 1'}));
      expect(ownReact).toHaveBeenCalledWith('root', 'like', undefined);
      expect(providerReact).not.toHaveBeenCalled();
      expect(actionsOf(articleBy('Maya Chen')).reply).not.toBeNull();
    });
  });

  describe('CommentComposer', () => {
    it('renders an input with only its content', () => {
      render(<CommentComposer />);
      expect(
        screen.getByRole('textbox', {name: 'Write a comment…'}),
      ).toBeTruthy();
    });

    it('posts through the props it gets on its own', async () => {
      const onSubmit = vi.fn();
      function Host() {
        const [draft, setDraft] = useState('');
        return (
          <CommentComposer
            value={draft}
            onChange={setDraft}
            onSubmit={onSubmit}
          />
        );
      }
      render(<Host />);
      await typeInto('Write a comment…', 'On its own');
      await post('Write a comment…');
      expect(onSubmit).toHaveBeenCalledWith('On its own');
    });

    it('gains every behavior from a provider with no props of its own', async () => {
      const onSubmit = vi.fn();
      render(
        <CommentsProvider
          onSubmit={onSubmit}
          composerPlaceholder="Ask the team…">
          <CommentComposer />
        </CommentsProvider>,
      );
      await typeInto('Ask the team…', 'From the provider');
      await post('Ask the team…');
      expect(onSubmit).toHaveBeenCalledWith('From the provider', undefined);
    });

    it('uses its own prop over the provider’s, and the rest from the provider', async () => {
      const providerSubmit = vi.fn();
      const ownSubmit = vi.fn();
      render(
        <CommentsProvider
          onSubmit={providerSubmit}
          composerPlaceholder="Ask the team…">
          <CommentComposer onSubmit={ownSubmit} />
        </CommentsProvider>,
      );
      // The placeholder still comes from the provider.
      await typeInto('Ask the team…', 'My own post');
      await post('Ask the team…');
      expect(ownSubmit).toHaveBeenCalledWith('My own post');
      expect(providerSubmit).not.toHaveBeenCalled();
    });
  });

  describe('selection and drafts have one owner inside a provider', () => {
    const MAYA: CommentUser = {id: 'maya', name: 'Maya Chen'};
    const NOAH: CommentUser = {id: 'noah', name: 'Noah Williams'};
    const A: CommentThreadData = {
      id: 'a',
      author: MAYA,
      body: 'Thread A',
      createdAt: '2026-09-30T19:00:00Z',
    };
    const B: CommentThreadData = {
      id: 'b',
      author: NOAH,
      body: 'Thread B',
      createdAt: '2026-09-30T19:30:00Z',
    };
    const isOpen = (name: string) =>
      screen
        .getByRole('button', {name: `Thread by ${name}`})
        .getAttribute('aria-pressed');

    function silenceWarnings() {
      return vi.spyOn(console, 'warn').mockImplementation(() => {});
    }

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('keeps one thread open when a thread passes its own isSelected', async () => {
      render(
        <CommentsProvider currentUser={VIEWER} onSubmit={vi.fn()}>
          <CommentThread comment={A} isSelected onSelectedChange={vi.fn()} />
          <CommentThread comment={B} />
        </CommentsProvider>,
      );
      // The provider owns selection, so A's own isSelected opens nothing.
      expect(isOpen('Maya Chen')).toBe('false');
      await click(
        screen.getByRole('button', {name: 'Thread by Noah Williams'}),
      );
      expect(isOpen('Noah Williams')).toBe('true');
      expect(isOpen('Maya Chen')).toBe('false');
    });

    it('keeps a half-written reply when a thread’s own isSelected changes', async () => {
      const {rerender} = render(
        <CommentsProvider currentUser={VIEWER} onSubmit={vi.fn()}>
          <CommentThread comment={A} />
          <CommentThread comment={B} />
        </CommentsProvider>,
      );
      await click(
        within(
          screen.getByText('Thread A').closest<HTMLElement>('article')!,
        ).getByRole('button', {name: 'Reply'}),
      );
      await typeInto('Reply to Maya Chen…', 'Half-written reply');
      // The host tries to close A from the part: the provider keeps it open,
      // with the draft.
      rerender(
        <CommentsProvider currentUser={VIEWER} onSubmit={vi.fn()}>
          <CommentThread
            comment={A}
            isSelected={false}
            onSelectedChange={vi.fn()}
          />
          <CommentThread comment={B} />
        </CommentsProvider>,
      );
      expect(isOpen('Maya Chen')).toBe('true');
      expect(
        screen.getByRole('textbox', {name: 'Reply to Maya Chen…'}).textContent,
      ).toBe('Half-written reply');
    });

    it('warns once in development about selection props it ignores', () => {
      const warn = silenceWarnings();
      const {rerender} = render(
        <CommentsProvider>
          <CommentThread comment={A} isSelected />
          <CommentList comments={[B]} selectedThreadId="b" />
        </CommentsProvider>,
      );
      rerender(
        <CommentsProvider>
          <CommentThread comment={A} isSelected={false} />
          <CommentList comments={[B]} selectedThreadId={null} />
        </CommentsProvider>,
      );
      const messages = warn.mock.calls.map(call => String(call[0]));
      expect(
        messages.filter(message =>
          message.startsWith(
            'CommentThread: `isSelected` and `onSelectedChange` are ignored inside a CommentsProvider',
          ),
        ),
      ).toHaveLength(1);
      expect(
        messages.filter(message =>
          message.startsWith(
            'CommentList: `selectedThreadId` and `onSelectedThreadChange` are ignored inside a CommentsProvider',
          ),
        ),
      ).toHaveLength(1);
    });

    it('does not warn about selection props with no provider around the part', () => {
      const warn = silenceWarnings();
      render(
        <CommentThread comment={A} isSelected onSelectedChange={vi.fn()} />,
      );
      expect(warn).not.toHaveBeenCalled();
      expect(isOpen('Maya Chen')).toBe('true');
    });
  });

  it('keeps one scope: a part’s own prop does not split the provider’s drafts', async () => {
    render(
      <CommentsProvider currentUser={VIEWER} onSubmit={vi.fn()}>
        <CommentComposer placeholder="First composer" />
        <CommentComposer />
      </CommentsProvider>,
    );
    await typeInto('First composer', 'Shared draft');
    expect(
      screen.getByRole('textbox', {name: 'Write a comment…'}).textContent,
    ).toBe('Shared draft');
  });
});
