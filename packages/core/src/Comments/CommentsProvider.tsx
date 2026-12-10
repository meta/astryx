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
 * - /packages/core/src/Comments/index.ts (exports)
 * - /packages/core/src/Comments/CommentsProvider.doc.mjs
 */

import {use, type ReactNode, type RefObject} from 'react';
import {createSharedContext} from '../utils/sharedContext';
import {useCommentsController} from './CommentsContext';
import {
  CommentsContextProvider,
  useOptionalCommentsContext,
} from './CommentsScope';
import type {CommentsProviderProps} from './CommentsTypes';

const DialogsContext = createSharedContext<ReactNode>(
  'CommentsDialogsContext',
  1,
  null,
);
DialogsContext.displayName = 'DialogsContext';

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
    return <DialogsContext value={null}>{children}</DialogsContext>;
  }
  return (
    <OwnScope behavior={behavior} rootRef={rootRef}>
      {children}
    </OwnScope>
  );
}

/** The delete confirmation and edit history of the scope this part owns. */
export function CommentsDialogsOutlet(): ReactNode {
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
