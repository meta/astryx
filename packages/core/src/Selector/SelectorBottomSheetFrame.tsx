// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file SelectorBottomSheetFrame.tsx
 * @input Uses BottomSheet, Section, and Heading
 * @output Mobile listbox sheet frame for Selector and MultiSelector
 * @position Internal presentation frame loaded on demand by SelectorBottomSheet
 */

import {
  useCallback,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {Heading} from '../Heading/Heading';
import {SectionFrame} from '../Section/SectionFrame';
import {spacingVars} from '../theme/tokens.stylex';
import {isCoarsePointer} from '../utils/coarsePointer';

/**
 * The named keys the list takes from the panel, beside typed characters.
 * Escape and Tab keep their own paths.
 */
const LIST_KEYS = new Set([
  'ArrowDown',
  'ArrowUp',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Enter',
]);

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
  isSearchRequested?: boolean;
  label: string;
  /**
   * The list's own key handler. While focus rests on the sheet's panel, as
   * when a searchable sheet opens on a touch screen, the panel hands it the
   * keys that move and choose the highlighted option, and typed characters,
   * which go to search.
   */
  onPanelKeyDown?: (event: KeyboardEvent<HTMLElement>) => void;
  /**
   * The active option or action while the panel can hold focus, for
   * `aria-activedescendant`, as the list carries it in a sheet without
   * search: `null` with nothing active, `undefined` when the panel never
   * holds focus.
   */
  panelActiveDescendant?: string | null;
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
  isSearchRequested = false,
  label,
  onOpenChange,
  onPanelKeyDown,
  panelActiveDescendant,
  dialogId,
}: SelectorBottomSheetProps) {
  // Only a key pressed on the panel itself: search and the list handle their
  // own keys, and a control inside the sheet keeps its keys.
  const handlePanelKeyDown =
    onPanelKeyDown == null
      ? undefined
      : (event: KeyboardEvent<HTMLDivElement>) => {
          if (
            event.target === event.currentTarget &&
            (LIST_KEYS.has(event.key) || event.key.length === 1)
          ) {
            onPanelKeyDown(event);
          }
        };
  const setPanelRef = useCallback(
    (panel: HTMLDivElement | null) => {
      if (panel == null) {
        return;
      }
      // BottomSheet gives its own props to the panel inside its dialog, so the
      // id goes on the dialog around the panel.
      const dialog = dialogId != null ? panel.closest('dialog') : null;
      if (dialog != null && dialogId != null) {
        dialog.id = dialogId;
      }
      const releaseDialogId = () => {
        dialog?.removeAttribute('id');
      };
      if (!isOpen) {
        return releaseDialogId;
      }
      const view = panel.ownerDocument.defaultView;
      const hasTouchSearch =
        initialFocusRef.current?.tagName === 'INPUT' &&
        view != null &&
        isCoarsePointer(view);
      const defersSearch = hasTouchSearch && !isSearchRequested;
      const focusAtOpen = panel.ownerDocument.activeElement;
      if (hasTouchSearch) {
        // The panel ref attaches before showModal runs. Native focusing must
        // not reach search, even before a deferred focus move could correct it.
        // A typed opener already seeds its key; native search focus would
        // insert it twice.
        panel.setAttribute('autofocus', '');
      }
      const frame = requestAnimationFrame(() => {
        // A reopen during exit keeps the native dialog open, so its focusing
        // steps do not run again. Keep any focus the person has already moved
        // into the panel.
        const active = panel.ownerDocument.activeElement;
        if (defersSearch && active !== focusAtOpen && panel.contains(active)) {
          return;
        }
        (defersSearch ? panel : initialFocusRef.current)?.focus({
          preventScroll: true,
        });
      });
      return () => {
        cancelAnimationFrame(frame);
        if (hasTouchSearch) {
          panel.removeAttribute('autofocus');
        }
        releaseDialogId();
      };
    },
    [dialogId, initialFocusRef, isOpen, isSearchRequested],
  );
  return (
    <BottomSheet
      ref={setPanelRef}
      onKeyDown={handlePanelKeyDown}
      {...(panelActiveDescendant !== undefined && {
        role: 'group',
        'aria-label': label,
        'aria-activedescendant': panelActiveDescendant ?? undefined,
      })}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      finalFocusRef={finalFocusRef}
      label={label}
      height="hug"
      purpose="info">
      <SectionFrame paddingBlockStart={4} paddingBlockEnd={0} paddingInline={1}>
        <div {...stylex.props(styles.content)}>
          <Heading level={3} xstyle={styles.heading}>
            {label}
          </Heading>
          {children}
        </div>
      </SectionFrame>
    </BottomSheet>
  );
}

SelectorBottomSheetFrame.displayName = 'SelectorBottomSheetFrame';
