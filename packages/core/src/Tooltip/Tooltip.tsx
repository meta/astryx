// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Tooltip.tsx
 * @input Uses React, useTooltip hook
 * @output Exports Tooltip component for hover/focus triggered tooltips
 * @position Layer component; uses display:contents wrapper to avoid cloneElement
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Tooltip/index.ts
 * - /apps/storybook/stories/Tooltip.stories.tsx
 * - /packages/cli/assets/templates/blocks/components/Tooltip/ (showcase blocks)
 */

import React, {
  useCallback,
  useRef,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import {useIsomorphicLayoutEffect} from '../hooks/useIsomorphicLayoutEffect';
import * as stylex from '@stylexjs/stylex';
import type {SizeValue} from '../utils/types';
import {focusOutlineProps} from '../utils/focusOutline.stylex';
import {visibleText} from '../utils/accessibleName';
import {useTooltip} from './tooltipTrigger';
import type {TooltipFocusTrigger, TooltipTouchTrigger} from './useTooltip';
import {TooltipDescribesContext} from './tooltipPresentInterest';
import type {LayerAlignment, LayerPlacement} from '../Layer/useLayer';
import {colorVars} from '../theme/tokens.stylex';

export type {TooltipFocusTrigger, TooltipTouchTrigger} from './useTooltip';

const styles = stylex.create({
  wrapperContents: {
    display: 'contents',
  },
  wrapperInline: {
    display: 'inline',
  },
  hoverIndication: {
    textDecorationLine: 'underline',
    textDecorationStyle: 'dashed',
    textDecorationColor: colorVars['--color-border-emphasized'],
    textUnderlineOffset: '2px',
  },
});

export interface TooltipProps {
  /**
   * The trigger element(s). Children refs are preserved.
   * When `anchorRef` is provided, children can be omitted and the tooltip
   * attaches to the external ref element as a sibling.
   */
  children?: ReactNode;

  /**
   * External ref to use as the tooltip anchor.
   * When provided (and no children), the tooltip attaches to this element
   * instead of wrapping children. This enables sibling-mode rendering,
   * useful for lazy-loaded tooltips that shouldn't remount children.
   */
  anchorRef?: React.RefObject<HTMLElement | null>;

  /**
   * Content to display in the tooltip.
   * Typically short, non-interactive text. Until the tooltip first shows, it
   * also renders as the trigger's hidden description, so a component inside
   * it runs its effects before then. The tooltip renders it again inside the
   * layer when it first shows.
   */
  content: ReactNode;

  /**
   * Position placement relative to anchor
   * @default 'above'
   */
  placement?: LayerPlacement;

  /**
   * Alignment along the placement axis
   * @default 'center'
   */
  alignment?: LayerAlignment;

  /**
   * Delay before showing on hover (ms). While a tooltip that a hover opened is
   * still open, and keyboard focus has not reached its trigger since, moving
   * the pointer to this trigger in the same document shows at once.
   * @default 200
   */
  delay?: number;

  /**
   * Delay before hiding after mouse/focus leave (ms)
   * @default 0
   */
  hideDelay?: number;

  /**
   * When to trigger on focus:
   * - `auto`: focus on the trigger itself, or within a trigger that is
   *   focusable when focus arrives
   * - `always`: focus on the trigger or anything inside it
   * - `none`: no focus opens it (for composite widgets). The deprecated
   *   `never` does the same. `astryx upgrade` rewrites it.
   *
   * @default 'auto'
   */
  focusTrigger?: TooltipFocusTrigger;

  /**
   * What a tap does on a touch pointer, where there is no hover:
   * - `auto`: tap opens the tooltip, unless the trigger performs an action of
   *   its own (a button, a link, a form control) — that tap belongs to the
   *   control, and a hint about a control the user just operated is noise
   * - `always`: tap always opens the tooltip, even on a trigger that acts.
   *   The deprecated `tap` does the same. `astryx upgrade` rewrites it.
   * - `none`: touch never opens the tooltip
   *
   * @default 'auto'
   */
  touchTrigger?: TooltipTouchTrigger;

  /**
   * Whether the tooltip is enabled.
   * When false, hover/focus triggers are disabled.
   *
   * @default true
   */
  isEnabled?: boolean;

  /**
   * Callback fired when tooltip visibility changes.
   * Called with `true` when shown and `false` when hidden.
   */
  onOpenChange?: (isOpen: boolean) => void;

  /**
   * Whether to show hover indication (dashed underline) on the trigger.
   * - `'auto'`: Show for text-only children
   * - `true`: Always show
   * - `false`: Never show
   *
   * @default 'auto'
   */
  hasHoverIndication?: 'auto' | boolean;

  /**
   * Controlled open state. When provided, overrides hover/focus triggers:
   * - `true`: force-show the tooltip (hover/focus hide is suppressed)
   * - `false`: force-hide the tooltip
   * - `undefined`: uncontrolled — hover/focus triggers manage visibility
   *
   * A controlled tooltip still takes Escape when it is the top-most layer, and
   * answers by calling `onOpenChange(false)` without hiding itself — closing is
   * your update's decision, exactly as for a controlled Dialog. Ignore the call
   * and the tip stays, and so does the press: nothing underneath dismisses.
   *
   * The same holds for focus held closed: focus that would open the tooltip
   * calls `onOpenChange(true)` and shows nothing until your update sets
   * `isOpen`.
   */
  isOpen?: boolean;

  /**
   * Whether the tooltip should be shown on mount.
   * The tooltip is still dismissible — this just opens it initially.
   */
  isDefaultOpen?: boolean;

  /**
   * Maximum width of the tooltip, padding included, before its content wraps.
   * A number is pixels. A string is a plain positive length: an unsigned
   * number with no exponent, then a unit, such as `'24rem'` or `'50vw'`. Any other value keeps the default
   * cap: a number that is not positive and finite, or a string such as a
   * percentage, a keyword, a function (`calc()`, `var()`), a zero or negative
   * length, a number without a unit, or a unit the browser rejects.
   * @default 300
   */
  maxWidth?: SizeValue;
}

/**
 * Check if children are text-only (no React elements)
 */
function isTextOnly(children: ReactNode): boolean {
  return typeof children === 'string' || typeof children === 'number';
}

/** Merges ARIA ID lists, each id once. */
function mergeIds(...ids: (string | undefined | null)[]): string | undefined {
  const tokens = new Set(
    ids.flatMap(id => (id == null ? [] : id.split(/\s+/).filter(Boolean))),
  );
  return tokens.size > 0 ? [...tokens].join(' ') : undefined;
}

/**
 * The trigger's accessible name as Button's `tooltip` reads it: its
 * `aria-label`, else the text an assistive technology reads in it (not this
 * tooltip's own hidden copy). Null when `aria-labelledby` names it from
 * other elements: that name is not compared, so the tooltip still describes
 * the trigger.
 */
function nameOf(element: Element): string | null {
  if (element.hasAttribute('aria-labelledby')) {
    return null;
  }
  const label = element.getAttribute('aria-label');
  if (label != null && label.trim() !== '') {
    return label.trim();
  }
  return visibleText(element);
}

/** A tooltip that repeats its trigger's name adds no description. */
function repeatsName(element: Element, contentText: string | null): boolean {
  const text = contentText?.trim() ?? '';
  return text !== '' && text === nameOf(element);
}

/** Sets `aria-describedby`, or removes it when no id is left. */
function setDescribedBy(element: Element, ids: string | undefined): void {
  if (ids == null) {
    element.removeAttribute('aria-describedby');
  } else {
    element.setAttribute('aria-describedby', ids);
  }
}

/**
 * Tooltip component for displaying informative text on hover/focus.
 *
 * Uses inverted colors (dark background, light text) for high contrast.
 * Uses a display:contents wrapper so children refs are preserved.
 * Uses CSS anchor positioning and the Popover API for optimal performance.
 *
 * @example
 * ```
 * <Tooltip content="Helpful tooltip text" placement="above">
 *   <Button>Hover me</Button>
 * </Tooltip>
 * ```
 */
export function Tooltip({
  children,
  anchorRef,
  content,
  placement = 'above',
  alignment = 'center',
  delay = 200,
  hideDelay = 0,
  focusTrigger = 'auto',
  touchTrigger = 'auto',
  isEnabled = true,
  onOpenChange,
  hasHoverIndication = 'auto',
  isOpen,
  isDefaultOpen,
  maxWidth,
}: TooltipProps): ReactElement {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const textOnly = children != null ? isTextOnly(children) : false;
  // Plain-text content, the only content that can repeat the trigger's name.
  const contentText =
    typeof content === 'string' || typeof content === 'number'
      ? String(content)
      : null;

  // Determine if hover indication should be shown
  const showHoverIndication =
    hasHoverIndication === true || (hasHoverIndication === 'auto' && textOnly);

  const handleShow = useCallback(() => {
    onOpenChange?.(true);
  }, [onOpenChange]);

  const handleHide = useCallback(() => {
    onOpenChange?.(false);
  }, [onOpenChange]);

  // Use the hook for all tooltip behavior
  const tooltip = useTooltip({
    placement,
    alignment,
    delay,
    hideDelay,
    focusTrigger,
    touchTrigger,
    isEnabled,
    isOpen,
    isDefaultOpen,
    maxWidth,
    // Without `onOpenChange`, a held-closed Tooltip cannot ask to open.
    onShow: onOpenChange == null ? undefined : handleShow,
    onHide: handleHide,
  });

  // Sibling mode: attach to external anchorRef
  useIsomorphicLayoutEffect(() => {
    if (!anchorRef) {
      return;
    }

    const attach = (el: HTMLElement) => {
      // Use combined ref for position + interaction
      tooltip.ref(el);

      // Set aria-describedby, merging with existing
      const existingDescribedBy = el.getAttribute('aria-describedby');
      if (!repeatsName(el, contentText)) {
        setDescribedBy(el, mergeIds(existingDescribedBy, tooltip.describedBy));
      }

      return () => {
        tooltip.ref(null);
        if (existingDescribedBy) {
          el.setAttribute('aria-describedby', existingDescribedBy);
        } else {
          el.removeAttribute('aria-describedby');
        }
      };
    };

    const el = anchorRef.current;
    if (el) {
      return attach(el);
    }

    // React attaches an ancestor's ref after its descendants' layout effects,
    // so a tooltip rendered inside its own anchor (SideNavItem's collapsed
    // rail tooltip) still sees null here on mount, and this effect's deps
    // never change to re-run it. Re-check once the commit has attached all
    // refs; if the anchor is still gone, this tooltip has no anchor, as before.
    let detach: (() => void) | undefined;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) {
        return;
      }
      const el = anchorRef.current;
      if (el) {
        detach = attach(el);
      }
    });
    return () => {
      cancelled = true;
      detach?.();
    };
  }, [anchorRef, contentText, tooltip.ref, tooltip.describedBy]);

  // For element children with display:contents, attach ref to first child
  useIsomorphicLayoutEffect(() => {
    if (anchorRef) {
      return;
    } // Skip if using anchorRef mode
    if (textOnly) {
      return;
    } // Skip for text-only (ref is on wrapper)

    const wrapper = wrapperRef.current;
    if (!wrapper) {
      return;
    }

    const firstChild = wrapper.firstElementChild as HTMLElement | null;
    if (!firstChild) {
      return;
    }

    // Use combined ref for position + interaction
    tooltip.ref(firstChild);

    // Set aria-describedby, merging with existing
    const existingDescribedBy = firstChild.getAttribute('aria-describedby');
    if (!repeatsName(firstChild, contentText)) {
      setDescribedBy(
        firstChild,
        mergeIds(existingDescribedBy, tooltip.describedBy),
      );
    }

    return () => {
      tooltip.ref(null);
      if (existingDescribedBy) {
        firstChild.setAttribute('aria-describedby', existingDescribedBy);
      } else {
        firstChild.removeAttribute('aria-describedby');
      }
    };
  }, [anchorRef, contentText, textOnly, tooltip.ref, tooltip.describedBy]);

  // Sibling mode: render only the tooltip (no wrapper needed)
  if (anchorRef && children == null) {
    return <>{tooltip.renderTooltip(content)}</>;
  }

  // For text-only children: use inline span with ref on wrapper
  if (textOnly) {
    return (
      <>
        <span
          ref={tooltip.ref}
          tabIndex={0}
          aria-describedby={tooltip.describedBy || undefined}
          // The span is a tab stop Astryx adds: it draws the shared ring,
          // which a theme restyles through the focus-outline tokens.
          {...focusOutlineProps.focusVisible(
            styles.wrapperInline,
            showHoverIndication && styles.hoverIndication,
          )}>
          {children}
        </span>
        {tooltip.renderTooltip(content)}
      </>
    );
  }

  // For element children: use display:contents, ref on first child
  return (
    <>
      <div ref={wrapperRef} {...stylex.props(styles.wrapperContents)}>
        {children}
      </div>
      {tooltip.renderTooltip(content)}
    </>
  );
}

Tooltip.displayName = 'Tooltip';

/**
 * A tooltip whose content is its anchor's own text (cut Text, a cut Button
 * label or table heading), so it adds no description: the anchor gets no
 * `aria-describedby`. With `isOpen`, it is open while `isOpen` is true and
 * `onHide` closes it (Escape). Without `isOpen`, hover, tap and focus open it,
 * as they open a Tooltip. Internal: the truncation tooltip module loads it
 * with this module; the Tooltip entry does not export it.
 */
export function UndescribedTooltip(props: UndescribedTooltipProps): ReactNode {
  // No hidden copy: the anchor's own text is the tooltip's content.
  return (
    <TooltipDescribesContext value={false}>
      <UndescribedTooltipLayer {...props} />
    </TooltipDescribesContext>
  );
}

interface UndescribedTooltipProps {
  anchorRef: RefObject<HTMLElement | null>;
  content: ReactNode;
  placement?: LayerPlacement;
  isOpen?: boolean;
  onHide?: () => void;
}

function UndescribedTooltipLayer({
  anchorRef,
  content,
  placement = 'above',
  isOpen,
  onHide,
}: UndescribedTooltipProps): ReactNode {
  const tooltip = useTooltip({placement, isOpen, onHide});
  const attach = tooltip.ref;
  // Syncs the trigger listeners with the anchor's current element on every
  // render: a Button that renders a new element (a link Button that becomes
  // disabled) moves them to it. Attaching the same element again is a no-op.
  useIsomorphicLayoutEffect(() => {
    attach(anchorRef.current);
  });
  // Syncs the trigger listeners with this tooltip's lifetime.
  useIsomorphicLayoutEffect(
    () => () => {
      attach(null);
    },
    [attach],
  );
  return tooltip.renderTooltip(content);
}
