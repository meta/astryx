// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CommentPartContext.ts
 * @input Uses React context and DropdownMenu's option type
 * @output Exports CommentPartContext and its value type
 * @position What a Comment tells the parts inside it, such as CommentActions:
 *   which comment they belong to and what its viewer may do with it
 */

import type {CSSProperties} from 'react';
import {createSharedContext} from '@astryxdesign/core/internal/shared-context';
import type {DropdownMenuOption} from '@astryxdesign/core/DropdownMenu';
import type {ResolveAction} from './CommentActions';
import type {AnyComment} from './utils';

export interface CommentPartContextValue {
  comment: AnyComment;
  /** Whether the header shows its actions; editing and sending hide them. */
  hasActions: boolean;
  canReact: boolean;
  canReply: boolean;
  canCopyLink: boolean;
  resolveAction?: ResolveAction;
  isBusy: boolean;
  /** Edit and Delete, where the viewer may use them. */
  menuItems: readonly DropdownMenuOption[];
  onReply: () => void;
  /** Pins the revealed actions while a picker or menu is open. */
  onMenuOpenChange: (isOpen: boolean) => void;
  revealProps: {className?: string; style?: CSSProperties};
  isUnread: boolean;
}

// A shared context, so a swizzled copy of a part reads the package's comment.
export const CommentPartContext =
  createSharedContext<CommentPartContextValue | null>(
    'LabCommentPartContext',
    1,
    null,
  );
