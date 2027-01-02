// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentComposer.tsx
 * @input Uses React, StyleX, ChatComposer, ChatComposerInput, Button, the
 *   component translator
 * @output Exports CommentComposer and CommentComposerProps
 * @position ChatComposer with comment wording: a box named "Comment" and a
 *   primary "Post" button, on the container radius with no shadow.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Comments/index.ts (exports)
 * - /packages/core/src/Comments/Comments.doc.mjs
 * - /apps/storybook/stories/CommentParts.stories.tsx
 */

import type {ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {StyleXStyles} from '@stylexjs/stylex';
import {radiusVars} from '../theme/tokens.stylex';
import type {BaseProps} from '../BaseProps';
import {Button} from '../Button/Button';
import {ChatComposer} from '../Chat/ChatComposer';
import {ChatComposerInput} from '../Chat/ChatComposerInput';
import {useChatComposerContext} from '../Chat/ChatContext';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/Comments/CommentComposer.generated';

registerEnglishFallback(english);

export interface CommentComposerProps extends Omit<
  BaseProps<HTMLDivElement>,
  'onChange' | 'onSubmit'
> {
  ref?: React.Ref<HTMLDivElement>;
  /** The text, when the product controls it. */
  value?: string;
  /** Called with the text on every change. */
  onChange?: (value: string) => void;
  /** Called with the text when the person posts it. */
  onSubmit: (value: string) => void;
  /** @default 'Add a comment' */
  placeholder?: string;
  /** The box's accessible name. @default 'Comment' */
  label?: string;
  /** The button's words, for example "Save" when editing. @default 'Post' */
  submitLabel?: string;
  isDisabled?: boolean;
  /** Your buttons, at the start of the footer. */
  footerActions?: ReactNode;
  /** Padding step. @default 'compact' */
  density?: 'compact' | 'balanced';
}

const styles = stylex.create({
  root: {
    '--_chat-composer-radius': radiusVars['--radius-container'],
  },
  // Concentric with the composer: its radius less its padding.
  submit: {
    borderRadius:
      'calc(var(--_chat-composer-radius) - var(--_chat-composer-padding))',
  },
});

function SubmitButton({label}: {label: string}) {
  const composer = useChatComposerContext();
  if (composer == null) {
    return null;
  }
  const {value, onSubmit, canSend, isDisabled} = composer;
  return (
    <Button
      label={label}
      variant="primary"
      size="sm"
      isDisabled={isDisabled || !canSend}
      onClick={() => onSubmit(value)}
      xstyle={styles.submit}
    />
  );
}

/**
 * A box to write a comment or a reply, and a button that posts it. Pass
 * `submitLabel="Save"` for an edit box.
 *
 * @example
 * ```
 * <CommentComposer onSubmit={text => post(text)} />
 * ```
 */
export function CommentComposer({
  ref,
  value,
  onChange,
  onSubmit,
  placeholder,
  label,
  submitLabel,
  isDisabled,
  footerActions,
  density = 'compact',
  xstyle,
  ...rest
}: CommentComposerProps) {
  const t = useComponentTranslator();
  return (
    <ChatComposer
      {...rest}
      ref={ref}
      value={value}
      onChange={onChange}
      onSubmit={onSubmit}
      placeholder={placeholder ?? t('@astryx.commentComposer.placeholder')}
      isDisabled={isDisabled}
      footerActions={footerActions}
      density={density}
      elevation="none"
      // ChatComposer reads its private radius variable on its own root.
      xstyle={[styles.root, xstyle] as StyleXStyles}
      input={
        <ChatComposerInput
          label={label ?? t('@astryx.commentComposer.label')}
        />
      }
      sendButton={
        <SubmitButton
          label={submitLabel ?? t('@astryx.commentComposer.submit')}
        />
      }
    />
  );
}

CommentComposer.displayName = 'CommentComposer';
