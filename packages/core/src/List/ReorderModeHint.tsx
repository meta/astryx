// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file ReorderModeHint.tsx
 * @input The handle of the item in reorder mode, its collection's axis, and
 *   the hint's layer (List/useReorderModeHintLayer.ts), drawn as Core's
 *   keyboard hint (hooks/anchoredHint.tsx)
 * @output `ReorderModeHint`: reorder mode's hint, anchored below the start of
 *   the handle. Its glyphs and Done are buttons that do what their keys do;
 *   a move past the collection's end is disabled
 * @position Rendered by List's reorder session (List/listReorderEngine.tsx),
 *   and by Lab collections through `@astryxdesign/core/internal/reorder-mode`
 */

import type {ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {anchoredHintStyles, renderAnchoredHint} from '../hooks/anchoredHint';
import english from '../i18n/generated-english/List/ReorderModeHint.generated';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import {touchHitAreaStyles} from '../internal/touchHitArea.stylex';
import {Kbd} from '../Kbd/Kbd';
import {spacingVars} from '../theme/tokens.stylex';
import {focusOutlineProps} from '../utils/focusOutline.stylex';
import {useTouchHitArea} from '../utils/touchHitArea';
import {useReorderModeHintLayer} from './useReorderModeHintLayer';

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
  // touch band, and a box under the finger wins over it.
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
  // A finger's target: the button's touch band, with the hint's room between
  // buttons.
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
        touchHitAreaStyles.member,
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
  const {layer, setHintElement} = useReorderModeHintLayer(target, onDone);
  const [back, forward]: ReadonlyArray<ReorderHintMove> =
    axis === 'block' ? ['up', 'down'] : ['left', 'right'];
  const moves = (
    <>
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
    </>
  );
  return renderAnchoredHint(
    layer,
    target == null ? null : (
      <span
        ref={element => {
          setHintElement(element);
          onHintElement?.(element);
        }}
        {...stylex.props(
          anchoredHintStyles.keys,
          // Half the keys' gap is each button's touch room toward the next.
          // SYNC: hooks/anchoredHint.tsx keys gap.
          touchHitAreaStyles.inlineGroupSpacing1,
        )}>
        {axis === 'block' ? (
          moves
        ) : (
          // Left and Right name sides of the screen, so they keep that
          // order in right-to-left too. They hold glyphs only, no text.
          <span
            dir="ltr"
            {...stylex.props(
              anchoredHintStyles.keys,
              touchHitAreaStyles.inlineGroupSpacing1,
            )}>
            {moves}
          </span>
        )}
        <HintButton isText onPress={onDone}>
          {t('@astryx.list.reorderDone')}
        </HintButton>
      </span>
    ),
    {isInteractive: true},
  );
}
