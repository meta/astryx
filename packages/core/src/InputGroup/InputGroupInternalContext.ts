// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file InputGroupInternalContext.ts
 * @input Layer-scoped React context
 * @output Package-private InputGroup state context, and useIsMemberInvalid
 *   for a member's aria-invalid
 * @position Internal group state; not re-exported by index.ts
 */

import {use} from 'react';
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
   * The group's `role="group"` cannot carry `aria-invalid`. Its members
   * carry it.
   */
  isInvalid?: boolean;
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
    {isDisabled: false, isInvalid: false},
  );
InputGroupInternalContext.displayName = 'InputGroupInternalContext';

/**
 * Whether a field is invalid for `aria-invalid`: its own status decides when
 * it has one; otherwise a group error makes it invalid.
 */
export function useIsMemberInvalid(
  status: {type: string} | undefined,
): boolean {
  const {isInvalid} = use(InputGroupInternalContext);
  return status != null ? status.type === 'error' : isInvalid;
}
