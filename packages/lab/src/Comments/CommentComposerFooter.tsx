// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentComposerFooter.tsx
 * @input Uses React, StyleX, IconButton and the composer's context
 * @output Exports CommentComposerFooter and CommentComposerFooterProps
 * @position A comment composer's footer before Post: the attach button, then
 *   the product's controls
 */

import {type ReactNode, use} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '@astryxdesign/core';
import {IconButton} from '@astryxdesign/core/IconButton';
import {HStack} from '@astryxdesign/core/Layout';
import {mergeProps, themeProps} from '@astryxdesign/core/utils';
import {useTranslator} from '@astryxdesign/core/i18n';
import {CommentIcon} from './icons';
import {ComposerContext} from './useCommentComposer';

export interface CommentComposerFooterProps extends BaseProps<HTMLDivElement> {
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
  children,
  xstyle,
  className,
  style,
  ...rest
}: CommentComposerFooterProps) {
  const t = useTranslator();
  const composer = use(ComposerContext);
  if (composer == null) {
    throw new Error('Render CommentComposerFooter inside a CommentComposer.');
  }
  return (
    <HStack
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
