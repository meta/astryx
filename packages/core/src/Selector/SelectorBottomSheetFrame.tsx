// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file SelectorBottomSheetFrame.tsx
 * @input Uses BottomSheet, Section, and Heading
 * @output Mobile listbox sheet frame for Selector and MultiSelector
 * @position Internal presentation frame loaded on demand by SelectorBottomSheet
 */

import {useCallback, type ReactNode, type RefObject} from 'react';
import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {Heading} from '../Heading/Heading';
import {Section} from '../Section/Section';
import {spacingVars} from '../theme/tokens.stylex';

const styles = stylex.create({
  content: {
    width: '100%',
  },
  heading: {
    marginBlockEnd: spacingVars['--spacing-2'],
    marginInline: spacingVars['--spacing-3'],
  },
});

export interface SelectorBottomSheetProps {
  children: ReactNode;
  finalFocusRef: RefObject<HTMLElement | null>;
  initialFocusRef: RefObject<HTMLElement | null>;
  isOpen: boolean;
  label: string;
  onOpenChange: (isOpen: boolean) => void;
  /**
   * An id for the sheet's dialog, so a caller-rendered trigger's
   * `aria-controls` can name it.
   */
  dialogId?: string;
}

export function SelectorBottomSheetFrame({
  children,
  finalFocusRef,
  initialFocusRef,
  isOpen,
  label,
  onOpenChange,
  dialogId,
}: SelectorBottomSheetProps) {
  // The content stays mounted while the sheet is closed, so this ref changes
  // identity only when `isOpen` does: React attaches it again on the commit
  // that opens the sheet, and focus moves to the target on the next frame.
  const focusTargetOnOpen = useCallback(
    (content: HTMLDivElement | null) => {
      if (content == null || !isOpen) {
        return;
      }
      const frame = requestAnimationFrame(() => {
        initialFocusRef.current?.focus({preventScroll: true});
      });
      return () => cancelAnimationFrame(frame);
    },
    [isOpen, initialFocusRef],
  );
  // BottomSheet gives its own props to the panel inside its dialog, so the id
  // goes on the dialog around the panel.
  const nameDialog = (panel: HTMLDivElement | null) => {
    const dialog = panel?.closest('dialog');
    if (dialog == null || dialogId == null) {
      return;
    }
    dialog.id = dialogId;
    return () => {
      dialog.removeAttribute('id');
    };
  };
  return (
    <BottomSheet
      ref={dialogId != null ? nameDialog : undefined}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      finalFocusRef={finalFocusRef}
      label={label}
      height="hug"
      purpose="info">
      <Section paddingBlockStart={4} paddingBlockEnd={0} paddingInline={1}>
        <div ref={focusTargetOnOpen} {...stylex.props(styles.content)}>
          <Heading level={3} xstyle={styles.heading}>
            {label}
          </Heading>
          {children}
        </div>
      </Section>
    </BottomSheet>
  );
}

SelectorBottomSheetFrame.displayName = 'SelectorBottomSheetFrame';
