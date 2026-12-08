// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useSheetConfirmation.tsx
 * @input A standalone sheet's `renderConfirmation`, its open, covered and
 *   modal state, its name, its panel, and its owner's `onOpenChange`
 * @output useSheetConfirmation: the asking a sheet does before a close it
 *   asks for (`askOrClose`), whether it asks, the confirmation layer it
 *   shows, and where focus goes into that layer
 * @position Internal to BottomSheet. Only a scrim-backed sheet asks. The
 *   layer is a modal `alertdialog` above the sheet, named by its content's
 *   first heading (else the sheet's name) and described by its first
 *   paragraph: the sheet takes no input while it shows. useSheetGestures
 *   moves the sheet to its peek meanwhile.
 *
 * SYNC: When BottomSheet's `renderConfirmation` changes, update
 * BottomSheet.doc.mjs and BottomSheetRefusalWait.test.tsx.
 */

import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {useCommittedRef} from '../hooks/useCommittedRef';
import {isRenderable} from '../utils/isRenderable';
import {focusFirstEligibleAutofocus} from './bottomSheetStack';
import {LayerDepthProvider} from '../Layer/LayerDepthContext';
import {useBackdropPress} from '../Layer/useBackdropPress';
import {useLayerDismissal} from '../Layer/useLayerDismissal';
import {observeMutations} from '../utils/sharedMutationObserver';
import {
  colorVars,
  radiusVars,
  shadowVars,
  spacingVars,
} from '../theme/tokens.stylex';

/** What `renderConfirmation` gets: the two ways the asking ends. */
export interface SheetConfirmationAnswers {
  /** Requests the close through `onOpenChange`. */
  readonly onConfirm: () => void;
  /** Keeps the sheet open: it returns to the detent it left. */
  readonly onDismiss: () => void;
}

export type RenderSheetConfirmation = (
  answers: SheetConfirmationAnswers,
) => ReactNode;

interface UseSheetConfirmationOptions {
  renderConfirmation: RenderSheetConfirmation | undefined;
  /** Whether the sheet is scrim-backed: a non-modal sheet never asks. */
  isModal: boolean;
  isOpen: boolean;
  /** Whether another sheet covers this one. */
  isCovered: boolean;
  /** The sheet's name, for a confirmation with no heading. */
  label: string;
  panelRef: RefObject<HTMLElement | null>;
  onOpenChange: (isOpen: boolean) => void;
}

interface SheetConfirmationState {
  /** Asks first or closes: what a close the sheet asks for does. */
  readonly askOrClose: () => void;
  /**
   * Whether the sheet asks now, for its wait at the peek; undefined for a
   * sheet that never asks.
   */
  readonly isAsking: boolean | undefined;
  /** The confirmation layer while the sheet asks, else null. */
  readonly layer: ReactNode;
  /**
   * Moves focus into the confirmation of a sheet that asks, for a sheet
   * revealed while it still asks. False when the sheet does not ask.
   */
  readonly focusConfirmation: () => boolean;
}

const styles = stylex.create({
  layer: {
    // A modal dialog is centered over the page, as Core's confirmation
    // dialogs are.
    width: `min(400px, calc(100% - 2 * ${spacingVars['--spacing-4']}))`,
    padding: 0,
    // Shows only where the system forces colors, as the dialog's edge.
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'transparent',
    borderRadius: radiusVars['--radius-container'],
    backgroundColor: colorVars['--color-background-surface'],
    color: colorVars['--color-text-primary'],
    boxShadow: shadowVars['--shadow-high'],
    '::backdrop': {
      backgroundColor: colorVars['--color-overlay'],
    },
  },
  // The padding is the surface's, not the dialog's: a press on the dialog
  // itself is a press on its backdrop.
  surface: {
    padding: spacingVars['--spacing-6'],
  },
});

const HEADING = 'h1,h2,h3,h4,h5,h6';

/** Points `attribute` of the layer at `target`, giving it an id if needed. */
function refer(
  layer: HTMLElement,
  attribute: string,
  target: HTMLElement | null,
  id: string,
): void {
  if (target == null) {
    layer.removeAttribute(attribute);
  } else {
    target.id ||= id;
    layer.setAttribute(attribute, target.id);
  }
}

/**
 * Names the layer by its content's first heading, else `label`, and
 * describes it by the content's first paragraph, if it has one.
 */
function nameLayer(layer: HTMLElement, id: string, label: string): void {
  const heading = layer.querySelector<HTMLElement>(HEADING);
  refer(layer, 'aria-labelledby', heading, `${id}n`);
  if (heading == null) {
    layer.setAttribute('aria-label', label);
  } else {
    layer.removeAttribute('aria-label');
  }
  refer(layer, 'aria-describedby', layer.querySelector('p'), `${id}d`);
}

const NO_SCROLL = {preventScroll: true};

/**
 * Focuses the confirmation's first eligible `data-autofocus` control, or the
 * layer when none can take focus.
 */
function focusInto(layer: HTMLElement): void {
  if (!focusFirstEligibleAutofocus(layer)) {
    layer.focus(NO_SCROLL);
  }
}

/** The asking of a standalone sheet before a close it asks for. */
export function useSheetConfirmation({
  renderConfirmation,
  isModal,
  isOpen,
  isCovered,
  label,
  panelRef,
  onOpenChange,
}: UseSheetConfirmationOptions): SheetConfirmationState {
  const asks = isModal && renderConfirmation != null;
  const [isAsking, setIsAsking] = useState(false);
  const id = useId();
  const layerRef = useRef<HTMLDialogElement | null>(null);
  // Where focus was when the sheet asked, where it goes back when the asking
  // ends with the sheet open.
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const latest = useCommittedRef({
    renderConfirmation,
    isCovered,
    isOpen,
    label,
    onOpenChange,
  });

  const restoreFocus = useCallback(() => {
    if (!latest.current.isCovered && latest.current.isOpen) {
      const target = returnFocusRef.current;
      (target?.isConnected ? target : panelRef.current)?.focus(NO_SCROLL);
    }
  }, [latest, panelRef]);

  const answers = useMemo<SheetConfirmationAnswers>(() => {
    const end = (isConfirmed: boolean) => {
      const layer = layerRef.current;
      // Only a shown confirmation answers, once.
      if (layer != null) {
        layerRef.current = null;
        // The modal goes first, so focus can move back into the sheet.
        layer.close?.();
        restoreFocus();
        setIsAsking(false);
        if (isConfirmed) {
          latest.current.onOpenChange(false);
        }
      }
    };
    return {onConfirm: () => end(true), onDismiss: () => end(false)};
  }, [latest, restoreFocus]);

  const askOrClose = useCallback(() => {
    // While the sheet asks, its modal confirmation takes every close request,
    // so the sheet never asks twice.
    if (!asks || !isRenderable(latest.current.renderConfirmation?.(answers))) {
      latest.current.onOpenChange(false);
      return;
    }
    returnFocusRef.current = panelRef.current?.ownerDocument
      .activeElement as HTMLElement | null;
    setIsAsking(true);
  }, [answers, asks, latest, panelRef]);

  // The sheet renders the function's latest result while it asks. A result
  // that turns null ends the asking as onDismiss does, and a close from code
  // ends it with the close: the layer leaves, and its ref callback ends the
  // asking.
  const content = isAsking && asks && isOpen && renderConfirmation(answers);
  const isShown = isRenderable(content);

  // The layer is inside the sheet's dialog, so the dismissal stack ranks it
  // above the sheet. While another sheet covers its sheet, the layer is not
  // there for a close request: the top sheet takes it.
  const {shouldDismissOnCloseRequest} = useLayerDismissal({
    isActive: isShown,
    onDismiss: answers.onDismiss,
    getContainer: () => layerRef.current,
    isPresent: () => !latest.current.isCovered,
  });
  const backdropPress = useBackdropPress(answers.onDismiss, !isCovered);

  // Shows the modal layer when it mounts, names it from its content as that
  // content changes, and closes it when it leaves. A layer that leaves ends
  // the asking, and returns focus to the sheet when focus was in it, as when
  // the result turns null.
  const showRef = useCallback(
    (node: HTMLDialogElement | null) => {
      layerRef.current = node;
      if (node == null) {
        return;
      }
      const rename = () => nameLayer(node, id, latest.current.label);
      rename();
      const stopNaming = observeMutations(
        node,
        {childList: true, subtree: true},
        rename,
      );
      if (!node.open) {
        node.showModal?.();
      }
      focusInto(node);
      return () => {
        stopNaming();
        node.close?.();
        layerRef.current = null;
        // A layer that only mounts again, as StrictMode does, is back before
        // this runs.
        queueMicrotask(() => {
          if (layerRef.current == null) {
            setIsAsking(false);
            // Focus lost with the layer comes back; focus the sheet already
            // holds, such as where the content moved it as it left, stays.
            if (!panelRef.current?.contains(node.ownerDocument.activeElement)) {
              restoreFocus();
            }
          }
        });
      };
    },
    [id, latest, panelRef, restoreFocus],
  );

  const focusConfirmation = useCallback(() => {
    const layer = layerRef.current;
    if (layer != null) {
      focusInto(layer);
    }
    return layer != null;
  }, []);

  return {
    askOrClose,
    isAsking: asks ? isShown : undefined,
    layer: isShown && (
      <dialog
        ref={showRef}
        role="alertdialog"
        tabIndex={-1}
        onCancel={(event: SyntheticEvent<HTMLDialogElement>) => {
          // A `cancel` from inside, such as a file picker's, is not a close
          // request.
          if (event.target === event.currentTarget) {
            event.preventDefault();
            if (shouldDismissOnCloseRequest()) {
              answers.onDismiss();
            }
          }
        }}
        // Presses inside stop at the sheet's own layer root.
        {...backdropPress}
        {...stylex.props(styles.layer)}>
        <div {...stylex.props(styles.surface)}>
          <LayerDepthProvider>{content}</LayerDepthProvider>
        </div>
      </dialog>
    ),
    focusConfirmation,
  };
}
