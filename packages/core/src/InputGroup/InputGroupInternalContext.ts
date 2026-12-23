// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file InputGroupInternalContext.ts
 * @input Layer-scoped React context
 * @output Package-private InputGroup state context and its value types
 * @position Internal group state; not re-exported by index.ts
 */

import {createLayerScopedContext} from '../Layer/layerScopedContext';

/** One grouped input's own rejection that its group holds. */
export interface InputGroupMemberRejection {
  memberID: string;
  message: string;
}

/** The link from a grouped input's own rejection to its group's status. */
export interface InputGroupMemberRejections {
  /** The rejections that the group holds, in tree order. */
  held: ReadonlyArray<InputGroupMemberRejection>;
  /** The member whose message the group's status shows, or null. */
  shownMemberID: string | null;
  /**
   * The type and message of the status that the group shows, or null when it
   * shows no message. The status announces itself when this changes.
   */
  statusKey: string | null;
  /**
   * Holds one member's rejection until the returned cleanup runs. `position`
   * is an element at the member's place in the tree.
   */
  hold: (memberID: string, position: Element, message: string) => () => void;
}

export interface InputGroupInternalContextValue {
  isDisabled: boolean;
  /**
   * Absent outside a group. Also absent under a group from a copy of Core
   * that has no such link.
   */
  memberRejections?: InputGroupMemberRejections;
}

export const InputGroupInternalContext =
  createLayerScopedContext<InputGroupInternalContextValue>(
    'InputGroupInternalContext',
    1,
    {isDisabled: false},
  );
InputGroupInternalContext.displayName = 'InputGroupInternalContext';
