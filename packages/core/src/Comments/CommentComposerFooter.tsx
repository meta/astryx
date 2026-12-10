// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentComposerFooter.tsx
 * @input Uses React, StyleX, FileInput, IconButton and the composer's context
 * @output Exports CommentComposerFooter and CommentComposerFooterProps
 * @position A comment composer's footer before Post: the attach button, then the
 *   product's controls
 */

import {use, type ReactNode, type Ref} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '../BaseProps';
import {IconButton} from '../IconButton/IconButton';
import {HStack} from '../HStack/HStack';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import {CommentIcon} from './icons';
import english from '../i18n/generated-english/Comments/CommentComposerFooter.generated';
import {ComposerContext} from './useCommentComposer';

registerEnglishFallback(english);

export interface CommentComposerFooterProps extends BaseProps<HTMLDivElement> {
  /** The root element. */
  ref?: Ref<HTMLDivElement>;
  /**
   * Your own controls after the attach button, such as an emoji button or a
   * choice the host reads when the comment posts. Keep them short: the footer
   * does not wrap.
   */
  children?: ReactNode;
}

/**
 * A comment composer's footer, before Post: the attach button when the
 * composer uploads images, then your own controls. Place it as the
 * `CommentComposer`'s child.
 *
 * @example
 * ```
 * <CommentComposer>
 *   <CommentComposerFooter>
 *     <Switch label="Notify the team" value={notify} onChange={setNotify} />
 *   </CommentComposerFooter>
 * </CommentComposer>
 * ```
 */
export function CommentComposerFooter({
  ref,
  children,
  xstyle,
  className,
  style,
  ...rest
}: CommentComposerFooterProps) {
  const t = useComponentTranslator();
  const composer = use(ComposerContext);
  if (composer == null) {
    throw new Error('Render CommentComposerFooter inside a CommentComposer.');
  }
  return (
    <HStack
      ref={ref}
      gap={0.5}
      align="center"
      {...rest}
      {...mergeProps(
        themeProps('comment-composer-footer'),
        stylex.props(xstyle),
        className,
        style,
      )}>
      {composer.canUploadImages && (
        <IconButton
          label={t('@astryx.commentComposer.attachImages')}
          tooltip={t('@astryx.commentComposer.attachImages')}
          variant="ghost"
          size="sm"
          icon={<CommentIcon name="attach" color="inherit" />}
          isDisabled={composer.isBusy}
          onClick={composer.chooseImages}
        />
      )}
      {children}
    </HStack>
  );
}

CommentComposerFooter.displayName = 'CommentComposerFooter';
