// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useCommentComposer.ts
 * @input Uses React context and the Comments scope
 * @output Exports useCommentComposer, its return type, and the contexts a
 *   composer gives the parts inside it
 * @position The composer state a placed piece reads: CommentComposer provides
 *   it, and its footer, emoji button and a product's picker read it
 */

import {use} from 'react';
import {createSharedContext} from '../utils/sharedContext';
import {useOptionalCommentsContext} from './CommentsScope';
import type {CommentComposerContext} from './CommentsTypes';
import {appendDraftInline} from './utils';

/** What the parts inside a composer, and `useCommentComposer`, read. */
export interface ComposerScope {
  value: string;
  setValue: (value: string) => void;
  insertText: (text: string) => void;
  submit: () => void;
  isSubmitting: boolean;
  isBusy: boolean;
  context: CommentComposerContext;
  canUploadImages: boolean;
  chooseImages: () => void;
  rememberCaret: () => void;
  focusInput: () => void;
}

export const ComposerContext = createSharedContext<ComposerScope | null>(
  'CommentComposerContext',
  1,
  null,
);
ComposerContext.displayName = 'ComposerContext';

/** Set by an emoji button around its picker: an insert closes the picker. */
export const PickerInsertContext = createSharedContext<
  ((text: string) => void) | null
>('CommentPickerInsertContext', 1, null);
PickerInsertContext.displayName = 'PickerInsertContext';

/** What `useCommentComposer` gives a piece inside a composer. */
export interface UseCommentComposerReturn {
  /** The draft. */
  value: string;
  /** Replaces the draft. */
  setValue: (value: string) => void;
  /**
   * Inserts text at the viewer's caret, or after the draft when the caret is
   * gone. Inside an emoji button's popover it also closes the popover.
   */
  insertText: (text: string) => void;
  /** Posts the draft; an empty or busy draft never posts. */
  submit: () => void;
  /** Whether a post is in flight. */
  isSubmitting: boolean;
  /** Which composer this is: a new comment, a reply, or an edit. */
  context: CommentComposerContext;
}

/**
 * The composer around the caller: its draft, an insert at the caret, and
 * posting. Call it from a piece you place in a `CommentComposer`, such as
 * the emoji picker inside its emoji button. Outside a composer but inside a
 * `CommentsProvider` or `CommentList`, it gives the new-comment draft, for an
 * input you draw yourself.
 *
 * @example
 * ```
 * const {insertText} = useCommentComposer();
 * ```
 */
export function useCommentComposer(): UseCommentComposerReturn {
  const composer = use(ComposerContext);
  const pickerInsert = use(PickerInsertContext);
  const scope = useOptionalCommentsContext();
  if (composer != null) {
    return {
      value: composer.value,
      setValue: composer.setValue,
      insertText: pickerInsert ?? composer.insertText,
      submit: composer.submit,
      isSubmitting: composer.isSubmitting,
      context: composer.context,
    };
  }
  if (scope == null) {
    throw new Error(
      'Call useCommentComposer inside a CommentComposer or a CommentsProvider.',
    );
  }
  const context: CommentComposerContext = {kind: 'comment'};
  return {
    value: scope.commentDraft,
    setValue: value => scope.changeCommentDraft(value, context),
    insertText: text =>
      scope.changeCommentDraft(
        appendDraftInline(scope.commentDraft, text),
        context,
      ),
    submit: () => scope.submitComment(scope.commentDraft, context),
    isSubmitting: scope.isSubmitting,
    context,
  };
}
