// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * @file privateAttributes/commentAvatar.stylex.ts
 * @input A Comment row, and whether it shows an avatar
 * @output commentAvatarProps, which marks whether a row shows an avatar, and
 *   commentLineEndStyle, which ends a row's thread line by the next row: short
 *   of its avatar, or through the whole gap into a row without one
 * @position Owner module of the private comment-avatar attribute: the only
 *   file that writes its name. Comments/Comment.tsx marks each row and
 *   composes the style on its thread line. No package entry exports it.
 */

import * as stylex from '@stylexjs/stylex';
import type {StyleXStyles} from '@stylexjs/stylex';
import {spacingVars} from '../theme/tokens.stylex';

const COMMENT_AVATAR = 'data-astryx-comment-avatar';

/** Marks a Comment row as showing an avatar or not. */
export function commentAvatarProps(hasAvatar: boolean): {
  [COMMENT_AVATAR]: 'true' | 'false';
} {
  return {[COMMENT_AVATAR]: hasAvatar ? 'true' : 'false'};
}

const styles = stylex.create({
  lineEnd: {
    '::before': {
      // The line stops 4px short of the next avatar across the 8px row gap,
      // and crosses the whole gap into a row without an avatar or into a row
      // that is not a comment (a typing row).
      insetBlockEnd: {
        default: `calc(${spacingVars['--spacing-1']} - ${spacingVars['--spacing-2']})`,
        ':has(+ [data-astryx-comment-avatar="false"], + :not(article))': `calc(-1 * ${spacingVars['--spacing-2']})`,
      },
    },
  },
});

/**
 * Compose after the row's own thread-line `::before` style: it sets only
 * where the line ends.
 */
export const commentLineEndStyle = styles.lineEnd as StyleXStyles;
