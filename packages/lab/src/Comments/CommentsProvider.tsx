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
 *   presses inside the part. Inside a provider, a part's own behavior props
 *   win over the provider's, one prop at a time.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/lab/src/Comments/index.ts (exports)
 * - /packages/lab/src/Comments/CommentsProvider.doc.mjs
 */

import {createContext, use, type ReactNode, type RefObject} from 'react';
import {useCommentsController} from './CommentsContext';
import {
  CommentsContextProvider,
  hasBehavior,
  useOptionalCommentsContext,
} from './CommentsScope';
import type {CommentsProviderProps} from './types';

const DialogsContext = createContext<ReactNode>(null);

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
 * own built from `behavior` when no provider surrounds them. Inside a
 * provider, each prop `behavior` defines wins over the provider's value.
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
    const inner = <DialogsContext value={null}>{children}</DialogsContext>;
    return hasBehavior(behavior) ? (
      <CommentsContextProvider value={outer.withBehavior(behavior)}>
        {inner}
      </CommentsContextProvider>
    ) : (
      inner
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
 * reopen), drafts, selection, and edit history. Use it when parts you place
 * apart share one scope. Every part takes the same props: with no provider
 * around it, a part holds the behavior from its own props; inside one, it
 * reads each behavior it does not get as a prop from the provider.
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
