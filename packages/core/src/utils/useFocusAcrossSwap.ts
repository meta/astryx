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
import {isFocusUnclaimed, ownsFocus} from './focusReturn';
import {mergeRefs} from './mergeRefs';
import {isHTMLElement, isModalDialog} from './nodeType';

function isNativeTarget(value: unknown): value is HTMLElement {
  // A router ref can hold an instance instead of an HTML element.
  return (
    isHTMLElement(value) &&
    typeof value.getRootNode === 'function' &&
    typeof value.focus === 'function'
  );
}

// An element under an `inert` attribute, such as the copy OverflowList renders
// to measure its items, cannot hold focus. It records and takes no handoff.
// An open modal dialog escapes an inert ancestor, so its content still can.
// Inertness is read at each handoff: a region can stop being inert later.
function isUnderInertAttribute(value: unknown): boolean {
  if (!isHTMLElement(value)) {
    return false;
  }
  const inertRoot = value.closest('[inert]');
  if (inertRoot == null) {
    return false;
  }
  const dialog = value.closest('dialog[open]');
  return !(
    dialog != null &&
    isModalDialog(dialog) &&
    inertRoot.contains(dialog)
  );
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
  }: {
    getFocusTarget?: (node: T) => HTMLElement | null;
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
      if (!isUnderInertAttribute(node)) {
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
        if (!isUnderInertAttribute(node)) {
          const outgoing =
            target && ownsFocus(target) ? {target, source: node} : null;
          focusedNodeRef.current = outgoing;
          if (outgoing) {
            // Descendant refs can detach without disconnecting this hook's
            // Effect. Expire the handoff after this commit, but leave newer
            // handoffs intact.
            queueMicrotask(() => {
              if (focusedNodeRef.current === outgoing) {
                focusedNodeRef.current = null;
              }
            });
          }
        }
        release?.();
      };
    },
    [ref, getFocusTarget],
  );
}
