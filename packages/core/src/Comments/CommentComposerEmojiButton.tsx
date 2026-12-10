// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentComposerEmojiButton.tsx
 * @input Uses React, Popover, IconButton and the composer's context
 * @output Exports CommentComposerEmojiButton and CommentComposerEmojiButtonProps
 * @position The Add emoji button of a comment composer; the product's picker is its
 *   child
 */

import {use, useState, type ReactNode, type Ref} from 'react';
import type {BaseProps} from '../BaseProps';
import {IconButton} from '../IconButton/IconButton';
import {spacingVars} from '../theme/tokens.stylex';
import {Popover} from '../Popover/Popover';
import {useMergedRefs} from '../hooks/useMergedRefs';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import {CommentIcon} from './icons';
import english from '../i18n/generated-english/Comments/CommentComposerEmojiButton.generated';
import {ComposerContext, PickerInsertContext} from './useCommentComposer';

registerEnglishFallback(english);

const PICKER_WIDTH = `calc(${spacingVars['--spacing-8']} * 11)`;

export interface CommentComposerEmojiButtonProps extends Omit<
  BaseProps<HTMLButtonElement>,
  'children'
> {
  /** The button. */
  ref?: Ref<HTMLButtonElement>;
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
 * Place it in a `CommentComposerFooter`.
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
  ref,
  xstyle,
  className,
  style,
  ...rest
}: CommentComposerEmojiButtonProps) {
  const t = useComponentTranslator();
  const composer = use(ComposerContext);
  const [isOpen, setIsOpen] = useState(false);
  const forwardButtonRef = useMergedRefs(ref);
  if (composer == null) {
    throw new Error(
      'Render CommentComposerEmojiButton inside a CommentComposer.',
    );
  }
  // eslint-disable-next-line @eslint-react/no-unstable-context-value -- the parts inside read this render's state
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
          {...rest}
          ref={element => {
            triggerProps.ref(element);
            forwardButtonRef(element);
          }}
          xstyle={xstyle}
          className={className}
          style={style}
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
