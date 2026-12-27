// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file SelectableCardIndicatorState.tsx
 * @input The card parts SelectableCard provides around a caller's indicator
 * @output SelectableCardIndicatorState: the card's hover, focus and position,
 *   for an indicator that a caller draws with `renderIndicator`
 * @position Opt-in: only a page that imports it pays for this tracking.
 */

import * as stylex from '@stylexjs/stylex';
import {use, useCallback, useState, type ReactNode} from 'react';
import {observeMutations} from '../utils/sharedMutationObserver';
import {SelectableCardPartsContext} from './selectableCardParts';

export interface SelectableCardIndicatorStateValue {
  /**
   * Whether the last mouse or pen that entered the card has not left it.
   * Touch and an unknown pointer never set it.
   */
  isHovered: boolean;
  /** Whether the card's input has focus. */
  isFocused: boolean;
  /**
   * The card's 0-based position among its group's members in DOM order,
   * following a reorder; `undefined` on a standalone card and before the
   * card mounts, as in server-rendered HTML.
   */
  index: number | undefined;
}

// eslint-disable-next-line @astryx/require-base-props, @astryx/require-ref-prop -- a render-prop helper whose element has no box (display: contents)
export interface SelectableCardIndicatorStateProps {
  /** Draws the indicator from the card's hover, focus and position. */
  children: (state: SelectableCardIndicatorStateValue) => ReactNode;
  /** Allow data-* attributes (e.g. data-testid) on its element. */
  [dataAttr: `data-${string}`]: string | undefined;
}

const styles = stylex.create({
  contents: {display: 'contents'},
});

const REST: SelectableCardIndicatorStateValue = {
  isHovered: false,
  isFocused: false,
  index: undefined,
};

/**
 * Gives a caller's indicator the card's hover, focus and position. Render it
 * inside `renderIndicator`.
 *
 * @example
 * ```
 * <SelectableCard
 *   value="pro"
 *   label="Pro"
 *   renderIndicator={({state}, {defaultIndicator}) => (
 *     <SelectableCardIndicatorState>
 *       {({isHovered, index}) =>
 *         state === 'checked' || isHovered ? defaultIndicator : (index ?? 0) + 1
 *       }
 *     </SelectableCardIndicatorState>
 *   )}
 * />
 * ```
 */
export function SelectableCardIndicatorState({
  children,
  ...dataAttributes
}: SelectableCardIndicatorStateProps) {
  const parts = use(SelectableCardPartsContext);
  const [state, setState] = useState(REST);
  const attach = useCallback(
    (anchor: HTMLSpanElement | null) => {
      if (anchor == null || parts == null) {
        return undefined;
      }
      // The state this attachment last set. An unchanged value sets nothing,
      // so a card renders only when its own hover, focus or position changes.
      let current = REST;
      const update = (patch: Partial<SelectableCardIndicatorStateValue>) => {
        const next = {...current, ...patch};
        if (
          next.isHovered !== current.isHovered ||
          next.isFocused !== current.isFocused ||
          next.index !== current.index
        ) {
          current = next;
          setState(next);
        }
      };
      let stop: (() => void) | undefined;
      let isAttached = true;
      // The card's own element attaches after its children, so the parts are
      // read once the commit is done.
      queueMicrotask(() => {
        const card = parts.cardRef.current;
        const input = parts.inputRef.current;
        const group = parts.groupRef?.current;
        if (!isAttached || card == null || input == null) {
          return;
        }
        const place = () => {
          const members = group
            ? [...group.querySelectorAll('input')].filter(
                peer => peer.name === input.name && peer.type !== 'hidden',
              )
            : [];
          const at = members.indexOf(input);
          update({index: at < 0 ? undefined : at});
        };
        let hoverPointer: number | null = null;
        // A finger cannot hover, so only a mouse or a pen sets hover.
        const enter = (event: PointerEvent) => {
          if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
            hoverPointer = event.pointerId;
            update({isHovered: true});
          }
        };
        // Only the pointer that set hover ends it.
        const leave = (event: PointerEvent) => {
          if (event.pointerId === hoverPointer) {
            hoverPointer = null;
            update({isHovered: false});
          }
        };
        const focus = () => update({isFocused: true});
        const blur = () => update({isFocused: false});
        card.addEventListener('pointerenter', enter);
        card.addEventListener('pointerleave', leave);
        input.addEventListener('focus', focus);
        input.addEventListener('blur', blur);
        place();
        // The input may already have focus when the indicator first draws.
        update({isFocused: input.matches(':focus')});
        const stopMoves =
          group == null
            ? undefined
            : observeMutations(group, {childList: true, subtree: true}, place);
        stop = () => {
          card.removeEventListener('pointerenter', enter);
          card.removeEventListener('pointerleave', leave);
          input.removeEventListener('focus', focus);
          input.removeEventListener('blur', blur);
          stopMoves?.();
        };
      });
      return () => {
        isAttached = false;
        stop?.();
        setState(REST);
      };
    },
    [parts],
  );
  return (
    <span {...dataAttributes} ref={attach} {...stylex.props(styles.contents)}>
      {children(state)}
    </span>
  );
}
