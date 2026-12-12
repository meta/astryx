// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file MenuBottomSheet.tsx
 * @input Uses BottomSheet and useSheetPresence
 * @output Internal action-sheet host for menu content; nothing of the sheet renders while it is closed
 * @position Shared by DropdownMenu and ContextMenu adaptive presentations
 */

import type {ReactNode, RefObject} from 'react';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {useSheetPresence} from '../BottomSheet/useSheetPresence';

interface MenuBottomSheetProps {
  finalFocusRef?: RefObject<HTMLElement | null>;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  label: string;
  children: ReactNode;
}

/**
 * The sheet renders nothing at rest (architecture:component-style-authoring
 * INV7): it mounts as it opens, and after it closes it stays only until its
 * dialog has closed, so the exit plays out and focus returns to the trigger.
 * The sheet has no content padding: callers inset their content with
 * menuBottomSheetStyles.content, so no wrapper sits between the sheet and it.
 */
export function MenuBottomSheet({
  finalFocusRef,
  isOpen,
  onOpenChange,
  label,
  children,
}: MenuBottomSheetProps) {
  const {isMounted, panelRef} = useSheetPresence(isOpen);

  if (!isMounted) {
    return null;
  }
  return (
    <BottomSheet
      ref={panelRef}
      finalFocusRef={finalFocusRef}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      label={label}
      height="hug"
      padding={0}
      purpose="info">
      {children}
    </BottomSheet>
  );
}

MenuBottomSheet.displayName = 'MenuBottomSheet';
