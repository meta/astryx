// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentAvatarColumn.tsx
 * @input Uses React, StyleX and Center
 * @output Exports CommentAvatarColumn and CommentAvatarColumnProps
 * @position The column a thread's avatars sit in, for a piece a product lines up with
 *   them
 */

import type {ReactNode, Ref} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '../BaseProps';
import {Center} from '../Center/Center';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {partStyles} from './CommentParts';

export interface CommentAvatarColumnProps extends BaseProps<HTMLDivElement> {
  /** The root element. */
  ref?: Ref<HTMLDivElement>;
  /** What lines up with the avatars, centered in the column. */
  children?: ReactNode;
}

/**
 * The column a thread's avatars sit in. Place it first in a row inside a
 * `CommentThread`, before what lines up with the comment text: what it holds
 * centers under the avatars, with no width to pass.
 *
 * @example
 * ```
 * <HStack gap={2} align="center">
 *   <CommentAvatarColumn><Icon icon="info" /></CommentAvatarColumn>
 *   <Text>Waiting for a reviewer</Text>
 * </HStack>
 * ```
 */
export function CommentAvatarColumn({
  ref,
  children,
  xstyle,
  className,
  style,
  ...rest
}: CommentAvatarColumnProps) {
  return (
    <Center
      ref={ref}
      {...rest}
      {...mergeProps(
        themeProps('comment-avatar-column'),
        stylex.props(partStyles.avatarSpacer, xstyle),
        className,
        style,
      )}>
      {children}
    </Center>
  );
}

CommentAvatarColumn.displayName = 'CommentAvatarColumn';
