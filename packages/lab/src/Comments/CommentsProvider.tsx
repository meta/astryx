// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentsProvider.tsx
 * @input Uses React context and the Comments family's controller
 * @output Exports CommentsProvider, and the scope boundary and dialogs outlet
 *   each part renders
 * @position The family's owned behavior in one place. A part that no
 *   provider surrounds holds its own scope through CommentsScopeBoundary, and
 *   renders the scope's dialogs inside its root so presses in them count as
 *   presses inside the part.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/lab/src/Comments/index.ts (exports)
 * - /packages/lab/src/Comments/CommentsProvider.doc.mjs
 */

import {use, type ReactNode, type RefObject} from 'react';
import {createSharedContext} from '@astryxdesign/core/internal/shared-context';
import {warnOnce} from '@astryxdesign/core/utils';
import {definedBehavior, useCommentsController} from './CommentsContext';
import {
  CommentsContextProvider,
  useOptionalCommentsContext,
} from './CommentsScope';
import type {CommentsProviderProps} from './types';

const DialogsContext = createSharedContext<ReactNode>(
  'LabCommentsDialogsContext',
  1,
  null,
);

function OwnScope({
  behavior,
  rootRef,
  children,
}: {
  behavior: Omit<CommentsProviderProps, 'children'>;
  rootRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const {value, dialogs} = useCommentsController({...behavior, rootRef});
  return (
    <CommentsContextProvider value={value}>
      <DialogsContext value={dialogs}>{children}</DialogsContext>
    </CommentsContextProvider>
  );
}

/**
 * Gives `children` the nearest CommentsProvider's scope, or a scope of their
 * own built from `behavior` when no provider surrounds them.
 */
export function CommentsScopeBoundary({
  behavior,
  rootRef,
  children,
}: {
  behavior: Omit<CommentsProviderProps, 'children'>;
  rootRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const outer = useOptionalCommentsContext();
  if (outer != null) {
    const {
      selectedThreadId,
      onSelectedThreadChange,
      onComposerDraftChange,
      isSubmitting,
      ...partBehavior
    } = behavior;
    if (
      selectedThreadId !== undefined ||
      onSelectedThreadChange !== undefined ||
      onComposerDraftChange !== undefined
    ) {
      warnOnce(
        'comments:part-shared-state',
        'Comments',
        'Inside a CommentsProvider the provider owns selection and drafts, so this part ignores its own selectedThreadId, onSelectedThreadChange and onComposerDraftChange.',
      );
    }
    void isSubmitting;
    const own = definedBehavior(partBehavior);
    return (
      <DialogsContext value={null}>
        {Object.keys(own).length === 0 ? (
          children
        ) : (
          <CommentsContextProvider value={outer.withPartBehavior(own)}>
            {children}
          </CommentsContextProvider>
        )}
      </DialogsContext>
    );
  }
  return (
    <OwnScope behavior={behavior} rootRef={rootRef}>
      {children}
    </OwnScope>
  );
}

/** The delete confirmation and edit history of the scope this part owns. */
export function CommentsDialogsOutlet() {
  return use(DialogsContext);
}

/**
 * Holds the Comments family's owned behavior for the parts inside it: the
 * viewer, the mode, the actions (post, edit, delete, react, retry, resolve,
 * reopen), drafts, selection, and edit history. Use it to arrange the parts
 * yourself; a `CommentList` or `CommentThread` with no provider around it
 * holds the same behavior from its own props.
 *
 * @example
 * ```
 * <CommentsProvider currentUser={viewer} onSubmit={post} onReact={react}>
 *   <CommentThread comment={thread} />
 *   <CommentComposer />
 * </CommentsProvider>
 * ```
 */
export function CommentsProvider({
  children,
  ...behavior
}: CommentsProviderProps) {
  return (
    <OwnScope behavior={behavior}>
      {children}
      <CommentsDialogsOutlet />
    </OwnScope>
  );
}

CommentsProvider.displayName = 'CommentsProvider';
