// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentComposerEmojiButton.tsx
 * @input Uses React, Popover, IconButton and the composer's context
 * @output Exports CommentComposerEmojiButton and
 *   CommentComposerEmojiButtonProps
 * @position The Add emoji button of a comment composer; the product's picker is
 *   its child
 */

import {type ReactNode, use, useState} from 'react';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Popover} from '@astryxdesign/core/Popover';
import {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import {useTranslator} from '@astryxdesign/core/i18n';
import {CommentIcon} from './icons';
import {ComposerContext, PickerInsertContext} from './useCommentComposer';

/* The picker's width is the Popover's, which the Popover clamps to the room
   beside its trigger; the picker fills whatever it gets. */
const PICKER_WIDTH = `calc(${spacingVars['--spacing-8']} * 11)`;

/* Clicks on these keep their own meaning inside the composer; a click anywhere
   else in it focuses the input. */

export interface CommentComposerEmojiButtonProps {
  /**
   * Your emoji picker, shown in a popover while the button is pressed. Insert
   * its pick with `useCommentComposer().insertText`, which closes the
   * popover. The popover is a fixed width with no padding, so the picker
   * brings its own.
   */
  children: ReactNode;
}

/**
 * The Add emoji button of a comment composer: it opens your emoji picker in
 * a popover above it, and inserts the picked emoji at the viewer's caret.
 * Pass it as a `CommentComposer`'s `footerActions`.
 *
 * @example
 * ```
 * function Picker() {
 *   const {insertText} = useCommentComposer();
 *   return <EmojiPicker onSelect={insertText} />;
 * }
 *
 * <CommentComposerEmojiButton><Picker /></CommentComposerEmojiButton>
 * ```
 */
export function CommentComposerEmojiButton({
  children,
}: CommentComposerEmojiButtonProps) {
  const t = useTranslator();
  const composer = use(ComposerContext);
  const [isOpen, setIsOpen] = useState(false);
  if (composer == null) {
    throw new Error(
      'Render CommentComposerEmojiButton inside a CommentComposer.',
    );
  }
  const insertAndClose = (text: string) => {
    composer.insertText(text);
    setIsOpen(false);
    composer.focusInput();
  };
  return (
    <Popover
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      placement="above"
      alignment="start"
      label={t('@astryx.commentComposer.addEmoji')}
      // The Popover's own autofocus lands on the picker's first control once
      // the Popover shows.
      width={PICKER_WIDTH}
      // The picker brings its own padding, so its content runs edge to edge.
      padding={0}
      content={
        isOpen ? (
          <PickerInsertContext value={insertAndClose}>
            {children}
          </PickerInsertContext>
        ) : null
      }>
      {triggerProps => (
        <IconButton
          ref={element => triggerProps.ref(element)}
          label={t('@astryx.commentComposer.addEmoji')}
          tooltip={t('@astryx.commentComposer.addEmoji')}
          variant="ghost"
          size="sm"
          icon={<CommentIcon name="emoji" color="inherit" />}
          isDisabled={composer.isBusy}
          aria-haspopup={triggerProps['aria-haspopup']}
          aria-expanded={triggerProps['aria-expanded']}
          aria-controls={triggerProps['aria-controls']}
          onPointerDown={composer.rememberCaret}
          onKeyDown={composer.rememberCaret}
          onClick={event => {
            if (!composer.isBusy) {
              triggerProps.onClick(event);
            }
          }}
        />
      )}
    </Popover>
  );
}

CommentComposerEmojiButton.displayName = 'CommentComposerEmojiButton';
