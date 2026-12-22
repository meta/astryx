// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file partBehaviorOverProvider.test.tsx
 * @input Comment, CommentThread, CommentList and CommentComposer inside a
 *   CommentsProvider
 * @output One table that checks every behavior prop a part shares with its
 *   provider: inside the provider the part's own value wins for that part
 *   (spec:AST-145 FR4), and the provider's is used where the part passes none
 * @position The FR4 sweep for every shared prop; the per-part suites test
 *   each prop's visible behavior
 */

import {act, fireEvent, render, screen, within} from '@testing-library/react';
import type {ReactNode} from 'react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

import {Comment} from './Comment';
import {CommentComposer} from './CommentComposer';
import {CommentList} from './CommentList';
import {CommentsProvider} from './CommentsProvider';
import {useCommentsContext} from './CommentsScope';
import {CommentThread} from './CommentThread';
import type {
  CommentData,
  CommentsBehaviorProps,
  CommentThreadData,
  CommentUser,
} from './types';

const VIEWER: CommentUser = {id: 'avery', name: 'Avery Kim'};
const OTHER: CommentUser = {id: 'jordan', name: 'Jordan Lee'};

const COMMENT: CommentData = {
  id: 'c-1',
  author: OTHER,
  body: 'Ship the guardrail first.',
  createdAt: '2026-12-21T10:00:00Z',
};

const THREAD: CommentThreadData = {...COMMENT, id: 't-1', replies: []};

beforeAll(() => {
  // jsdom has no modal top layer: showModal only marks the dialog open.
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

type Scope = ReturnType<typeof useCommentsContext>;

let seen: Scope | null = null;

/** Records the scope a part's content sees. */
function Probe() {
  seen = useCommentsContext();
  return <span>probe</span>;
}

type PartRender = (own: CommentsBehaviorProps, probe: ReactNode) => ReactNode;

const PARTS: ReadonlyArray<readonly [string, PartRender]> = [
  [
    'Comment',
    (own, probe) => (
      <Comment comment={COMMENT} {...own}>
        {probe}
      </Comment>
    ),
  ],
  [
    'CommentThread',
    (own, probe) => (
      <CommentThread comment={THREAD} {...own}>
        {probe}
      </CommentThread>
    ),
  ],
  [
    'CommentList',
    (own, probe) => (
      <CommentList comments={[THREAD]} {...own}>
        {probe}
      </CommentList>
    ),
  ],
];

/** A value the provider passes and a different one the part passes. */
type ValueRow = readonly [
  keyof CommentsBehaviorProps,
  unknown,
  unknown,
  (scope: Scope) => unknown,
];

const plugin = (name: string) => ({name}) as never;

const VALUE_ROWS: readonly ValueRow[] = [
  ['currentUser', VIEWER, OTHER, s => s.currentUser],
  ['mode', 'interactive', 'read-only', s => s.mode],
  ['composerPlaceholder', 'Provider', 'Own', s => s.composerPlaceholder],
  ['highlightColor', 'blue', 'green', s => s.highlightColor],
  [
    'reactionOptions',
    [{key: 'like', emoji: '👍', label: 'Like'}],
    [{key: 'ok', emoji: '👌', label: 'OK'}],
    s => s.reactionOptions,
  ],
  [
    'agentCommands',
    [{command: 'ask', agent: {id: 'a', name: 'A', kind: 'agent'}}],
    [{command: 'fix', agent: {id: 'b', name: 'B', kind: 'agent'}}],
    s => s.agentCommands,
  ],
  [
    'composerTriggers',
    [plugin('provider')],
    [plugin('own')],
    s => s.composerTriggers,
  ],
  [
    'markdownPlugins',
    [plugin('provider')],
    [plugin('own')],
    s => s.markdownPlugins,
  ],
  [
    'markdownInlinePlugins',
    [plugin('provider')],
    [plugin('own')],
    s => s.markdownInlinePlugins,
  ],
  ['onUploadImages', vi.fn(), vi.fn(), s => s.onUploadImages],
  ['isSubmitting', false, true, s => s.isSubmitting],
];

/** A handler the provider passes and the part passes, and how to run it. */
type HandlerRow = readonly [
  keyof CommentsBehaviorProps,
  (scope: Scope) => unknown,
];

const HANDLER_ROWS: readonly HandlerRow[] = [
  ['onSubmit', s => s.submitComment('Hello', {kind: 'comment'})],
  ['onSaveEdit', s => s.saveEdit(COMMENT, 'Edited')],
  [
    'onReact',
    s => s.react(COMMENT, 'like', {key: 'like', emoji: '👍', label: 'Like'}),
  ],
  ['onResolveThread', s => s.resolve(THREAD)],
  ['onReopenThread', s => s.reopen(THREAD)],
  ['onRetryComment', s => s.retry(COMMENT)],
  ['loadVersions', s => s.openHistory(COMMENT)],
  ['getReplyMention', s => s.startReply(THREAD.id, COMMENT)],
];

function renderIn(
  provider: CommentsBehaviorProps,
  part: PartRender,
  own: CommentsBehaviorProps,
) {
  seen = null;
  render(
    <CommentsProvider currentUser={VIEWER} {...provider}>
      {part(own, <Probe />)}
    </CommentsProvider>,
  );
  if (seen == null) {
    throw new Error('the part did not render its content');
  }
  return seen as Scope;
}

describe('a part’s own behavior props inside a provider (AST-145 FR4)', () => {
  for (const [partName, part] of PARTS) {
    describe(partName, () => {
      it.each(VALUE_ROWS)(
        'its own %s wins over the provider’s',
        (key, providerValue, ownValue, read) => {
          const scope = renderIn(
            {[key]: providerValue} as CommentsBehaviorProps,
            part,
            {[key]: ownValue} as CommentsBehaviorProps,
          );
          expect(read(scope)).toStrictEqual(ownValue);
        },
      );

      it.each(VALUE_ROWS)(
        'without its own %s it uses the provider’s',
        (key, providerValue, _ownValue, read) => {
          const scope = renderIn(
            {[key]: providerValue} as CommentsBehaviorProps,
            part,
            {},
          );
          expect(read(scope)).toStrictEqual(providerValue);
        },
      );

      it.each(HANDLER_ROWS)(
        'its own %s runs instead of the provider’s',
        async (key, run) => {
          // A history loader answers with versions, a mention with text.
          const answer = () => (key === 'loadVersions' ? [] : '');
          const fromProvider = vi.fn(answer);
          const fromPart = vi.fn(answer);
          const scope = renderIn(
            {[key]: fromProvider} as CommentsBehaviorProps,
            part,
            {[key]: fromPart} as CommentsBehaviorProps,
          );
          await act(async () => {
            run(scope);
            await Promise.resolve();
          });
          expect(fromPart).toHaveBeenCalled();
          expect(fromProvider).not.toHaveBeenCalled();
        },
      );

      it('its own onDelete is the one a confirmed delete runs', async () => {
        const fromProvider = vi.fn();
        const fromPart = vi.fn();
        const scope = renderIn({onDelete: fromProvider}, part, {
          onDelete: fromPart,
        });
        expect(scope.can.delete).toBe(true);
        act(() => scope.requestDelete(COMMENT));
        const dialog = document.querySelector('dialog[open]');
        if (!(dialog instanceof HTMLDialogElement)) {
          throw new Error('Delete confirmation not found');
        }
        await act(async () => {
          fireEvent.click(within(dialog).getByRole('button', {name: 'Delete'}));
          await Promise.resolve();
        });
        expect(fromPart).toHaveBeenCalledWith(COMMENT.id);
        expect(fromProvider).not.toHaveBeenCalled();
      });
    });
  }
});

describe('a composer’s own props inside a provider (AST-145 FR4)', () => {
  it('runs its own onRetry while its own error shows, though the provider’s post failed', async () => {
    const onRetry = vi.fn();
    const onSubmit = vi.fn(() => Promise.reject(new Error('offline')));
    render(
      <CommentsProvider currentUser={VIEWER} onSubmit={onSubmit}>
        <CommentComposer error="Own error" onRetry={onRetry} />
      </CommentsProvider>,
    );
    const input = screen.getByRole('textbox');
    await act(async () => {
      input.textContent = 'Hello';
      fireEvent.input(input);
      await Promise.resolve();
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', {name: 'Send'}));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const banner = document.querySelector<HTMLElement>(
      '[data-composer-error="banner"]',
    );
    expect(banner?.textContent).toContain('Own error');
    await act(async () => {
      fireEvent.click(within(banner!).getByRole('button', {name: 'Retry'}));
      await Promise.resolve();
    });
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
