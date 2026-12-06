// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file ReorderModeHint.tsx
 * @input The handle of the item in reorder mode, its collection's axis, and
 *   Core's keyboard hint layer (hooks/anchoredHint.tsx)
 * @output `ReorderModeHint`: reorder mode's hint, anchored below the start of
 *   the handle. Its glyphs and Done are buttons that do what their keys do;
 *   a move past the collection's end is disabled
 * @position Rendered by List's reorder session (List/listReorderEngine.tsx),
 *   and by Lab collections through `@astryxdesign/core/internal/reorder-mode`
 */

import {useRef, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {anchoredHintStyles, renderAnchoredHint} from '../hooks/anchoredHint';
import {useCommittedRef} from '../hooks/useCommittedRef';
import {useIsomorphicLayoutEffect} from '../hooks/useIsomorphicLayoutEffect';
import english from '../i18n/generated-english/List/ReorderModeHint.generated';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import {touchHitAreaStyles} from '../internal/touchHitArea.stylex';
import {Kbd} from '../Kbd/Kbd';
import {useLayer} from '../Layer/useLayer';
import {useLayerDismissal} from '../Layer/useLayerDismissal';
import {spacingVars} from '../theme/tokens.stylex';
import {focusOutlineProps} from '../utils/focusOutline.stylex';
import {useTouchHitArea} from '../utils/touchHitArea';

registerEnglishFallback(english);

/** A move reorder mode's hint offers: one place in a direction on screen. */
export type ReorderHintMove = 'up' | 'down' | 'left' | 'right';

/** What `ReorderModeHint` takes. */
export interface ReorderModeHintProps {
  /** The handle of the item in reorder mode, or null outside the mode. */
  readonly target: HTMLElement | null;
  /**
   * The axis the collection orders along: `block` offers Up and Down,
   * `inline` offers Left and Right.
   */
  readonly axis: 'block' | 'inline';
  /**
   * The moves that would pass the first or last place of the collection,
   * which the hint disables because their keys do nothing there.
   */
  readonly disabledMoves?: ReadonlyArray<ReorderHintMove>;
  /** Does what the move's arrow key does. */
  readonly onMove: (move: ReorderHintMove) => void;
  /** Ends reorder mode, as Escape does. */
  readonly onDone: () => void;
  /** Receives the hint's element, which holds its buttons. */
  readonly onHintElement?: (element: HTMLElement | null) => void;
}

const styles = stylex.create({
  // A glyph or Done: the hint's text, with nothing of a button's own, the
  // same size under every pointer. A finger's 44 px target is the shared
  // touch hit layer, which stops short of a neighbouring target.
  button: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    cursor: {
      default: 'pointer',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
  },
  done: {
    paddingInline: spacingVars['--spacing-1'],
  },
  // The Kbd glyph paints its own color, so the whole button dims.
  disabled: {
    opacity: 0.5,
  },
});

/**
 * One of the hint's buttons: it never takes the focus from the handle (a
 * press does not move it), and does what its key does. A disabled one stays
 * focusable (`aria-disabled`) and does nothing: a native `disabled` button
 * would drop a screen reader's focus in the hint to the page.
 */
function HintButton({
  label,
  onPress,
  isText = false,
  isDisabled = false,
  children,
}: {
  label?: string;
  onPress: () => void;
  isText?: boolean;
  isDisabled?: boolean;
  children: ReactNode;
}) {
  // A finger's target: the shared touch hit area grows the button's hit
  // layer where the primary pointer is coarse.
  const hitAreaRef = useTouchHitArea(true);
  return (
    <button
      ref={hitAreaRef}
      type="button"
      tabIndex={-1}
      aria-label={label}
      aria-disabled={isDisabled || undefined}
      onPointerDown={event => event.preventDefault()}
      onMouseDown={event => event.preventDefault()}
      onClick={isDisabled ? undefined : onPress}
      {...focusOutlineProps.focusVisible([
        styles.button,
        isText && styles.done,
        isDisabled && styles.disabled,
        touchHitAreaStyles.layer,
      ])}>
      {children}
    </button>
  );
}

/**
 * Reorder mode's hint. It is anchored below the start of the handle whose
 * item is in the mode, in Core's keyboard hint's layer and theme roles. It
 * shows the moves for the collection's axis and Done until the mode ends.
 * Each move is a button that does what its key does, and the focus stays on
 * the handle. Done ends the mode as Escape does. So a pointer or a finger
 * can reorder by tapping the handle, the moves, then Done. A move past the
 * collection's first or last place is disabled, because its key does nothing
 * there.
 */
export function ReorderModeHint({
  target,
  axis,
  disabledMoves,
  onMove,
  onDone,
  onHintElement,
}: ReorderModeHintProps): ReactNode {
  const t = useComponentTranslator();
  const layer = useLayer({mode: 'context'});
  // The latest layer handle, for the effect below, which re-runs only when
  // the mode's item changes.
  const layerRef = useCommittedRef(layer);
  const hintRef = useRef<HTMLElement | null>(null);
  // External system: the hint's popover in the top layer (useLayer),
  // anchored to the handle of the item in reorder mode. Shown while that
  // item is in the mode; hidden and unanchored when the mode ends or moves on.
  useIsomorphicLayoutEffect(() => {
    if (target == null) {
      return undefined;
    }
    const shown = layerRef.current;
    shown.ref(target);
    shown.show();
    return () => {
      shown.hide();
      shown.ref(null);
    };
  }, [target]);
  // The shared dismissal stack. While the hint is up, an Escape that reaches
  // the stack, with the focus in the hint, ends reorder mode. A layer below
  // it, such as a Dialog, stays open. The handle claims its own Escape first.
  useLayerDismissal({
    isActive: target != null,
    onDismiss: onDone,
    getContainer: () => hintRef.current,
  });
  const [back, forward]: ReadonlyArray<ReorderHintMove> =
    axis === 'block' ? ['up', 'down'] : ['left', 'right'];
  return renderAnchoredHint(
    layer,
    target == null ? null : (
      <span
        ref={element => {
          hintRef.current = element;
          onHintElement?.(element);
        }}
        {...stylex.props(anchoredHintStyles.keys)}>
        <HintButton
          label={
            axis === 'block'
              ? t('@astryx.list.reorderMoveUp')
              : t('@astryx.list.reorderMoveLeft')
          }
          isDisabled={disabledMoves?.includes(back) === true}
          onPress={() => onMove(back)}>
          <Kbd keys={back} aria-hidden />
        </HintButton>
        <HintButton
          label={
            axis === 'block'
              ? t('@astryx.list.reorderMoveDown')
              : t('@astryx.list.reorderMoveRight')
          }
          isDisabled={disabledMoves?.includes(forward) === true}
          onPress={() => onMove(forward)}>
          <Kbd keys={forward} aria-hidden />
        </HintButton>
        <HintButton isText onPress={onDone}>
          {t('@astryx.list.reorderDone')}
        </HintButton>
      </span>
    ),
    {isInteractive: true},
  );
}
