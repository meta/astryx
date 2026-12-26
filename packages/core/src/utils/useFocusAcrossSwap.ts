// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useFocusAcrossSwap.ts
 * @input An optional forwarded ref and focus-target options
 * @output A callback ref that carries focus to a replacement element, and
 *   `focusTargetWithin`, the shared focus-target resolver for a component root
 * @position Internal hook for a component whose element type changes with a
 *   prop (a link row that renders a plain anchor while disabled). React
 *   replaces the element, so focus would fall to the page; spec:AST-085 FR4
 *   keeps it on the row.
 *
 * React can detach and re-attach the same node, as an Activity boundary does.
 * Focus moves only to a different node, and only when focus fell to the page.
 */

import {useCallback, useEffect, useRef, type Ref} from 'react';
import {
  focusedElementOwnedBy,
  isFocusUnclaimed,
  ownsFocus,
} from './focusReturn';
import {mergeRefs} from './mergeRefs';
import {isHTMLElement} from './nodeType';
import {isInMeasureCopy} from '../privateAttributes/measureCopy.stylex';

function isNativeTarget(value: unknown): value is HTMLElement {
  // A router ref can hold an instance instead of an HTML element.
  return (
    isHTMLElement(value) &&
    typeof value.getRootNode === 'function' &&
    typeof value.focus === 'function'
  );
}

// A measuring copy, such as the one OverflowList renders, is never focused.
// It records and takes no handoff, so the visible control keeps it. The mark
// is read at each handoff, not once when the element attaches.
function isMeasuringCopy(value: unknown): boolean {
  return isHTMLElement(value) && isInMeasureCopy(value);
}

function wasHidden(node: HTMLElement): boolean {
  // A hidden Activity can commit another change before microtasks run.
  for (
    let ancestor: HTMLElement | null = node;
    ancestor;
    ancestor = ancestor.parentElement
  ) {
    if (ancestor.style.display === 'none') {
      return true;
    }
  }
  return false;
}

const FOCUSABLE_CONTROL = 'a,button,[role="link"],[role="button"],[tabindex]';

/**
 * A `getFocusTarget` that resolves a content node to the focusable control
 * that holds it inside the component root matched by `rootSelector`. Call it
 * once at module level, so the resolver keeps one identity.
 */
export function focusTargetWithin(
  rootSelector: string,
): (node: HTMLElement) => HTMLElement | null {
  return node => {
    const root = node.closest(rootSelector);
    const control = node.closest<HTMLElement>(FOCUSABLE_CONTROL);
    return control && root?.contains(control) ? control : null;
  };
}

export function useFocusAcrossSwap<T extends HTMLElement>(
  ref?: Ref<T>,
  {
    getFocusTarget,
    getFallbackTarget,
    includesOwnedFocus = false,
  }: {
    getFocusTarget?: (node: T) => HTMLElement | null;
    /** Transfer focus from descendants and layers owned by the outgoing root. */
    includesOwnedFocus?: boolean;
    /**
     * The element that takes focus when the focused node detaches and no
     * node attaches after it in that swap, such as a replacement that renders
     * into a menu already in the page.
     */
    getFallbackTarget?: () => HTMLElement | null;
  } = {},
): (node: T | null) => (() => void) | undefined {
  const focusedNodeRef = useRef<{
    target: HTMLElement;
    source: T;
  } | null>(null);

  // Activity keeps hidden DOM; its focus handoff must not survive a disconnect.
  useEffect(() => {
    return () => {
      focusedNodeRef.current = null;
    };
  }, [getFocusTarget]);
  return useCallback(
    (node: T | null) => {
      if (node === null) {
        return undefined;
      }
      const resolved = getFocusTarget ? getFocusTarget(node) : node;
      const target = isNativeTarget(resolved) ? resolved : null;
      if (!isMeasuringCopy(node)) {
        const outgoing = focusedNodeRef.current;
        focusedNodeRef.current = null;
        if (
          target?.isConnected &&
          outgoing !== null &&
          outgoing.target !== target &&
          !outgoing.target.isConnected &&
          !wasHidden(outgoing.source) &&
          isFocusUnclaimed(target)
        ) {
          target.focus({preventScroll: true});
        }
      }
      const release = mergeRefs<T>(ref)(node);
      return () => {
        if (!isMeasuringCopy(node)) {
          const focused = includesOwnedFocus
            ? focusedElementOwnedBy(node)
            : target && ownsFocus(target)
              ? target
              : null;
          const outgoing =
            focused != null ? {target: focused, source: node} : null;
          focusedNodeRef.current = outgoing;
          if (outgoing) {
            // Descendant refs can detach without disconnecting this hook's
            // Effect. Expire the handoff after this commit, but leave newer
            // handoffs intact. A handoff that no node took goes to the
            // fallback.
            queueMicrotask(() => {
              if (focusedNodeRef.current !== outgoing) {
                return;
              }
              focusedNodeRef.current = null;
              const fallback = getFallbackTarget?.();
              if (
                fallback?.isConnected &&
                fallback !== outgoing.target &&
                !outgoing.target.isConnected &&
                !wasHidden(outgoing.source) &&
                isFocusUnclaimed(fallback)
              ) {
                fallback.focus({preventScroll: true});
              }
            });
          }
        }
        release?.();
      };
    },
    [ref, getFocusTarget, getFallbackTarget, includesOwnedFocus],
  );
}
