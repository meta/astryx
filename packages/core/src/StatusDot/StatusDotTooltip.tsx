// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file StatusDotTooltip.tsx
 * @input A status dot's tooltip text, label, and its image and toggle props
 * @output The dot with its tooltip: a toggle button that pins the tooltip,
 *   or, inside a button, link, menu item, or option, an image whose tooltip
 *   previews
 * @position Internal to StatusDot.tsx; StatusDot renders it only when it has
 *   a tooltip, so a dot without one holds no state
 */

import {
  useCallback,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from 'react';

import {useMergedRefs} from '../hooks/useMergedRefs';
import {stopInReactTree} from '../Layer/layerClickBoundary';
import {Tooltip} from '../Tooltip/Tooltip';
import {tooltipIdOf} from '../Tooltip/tooltipPresentInterest';
import {useTooltip} from '../Tooltip/useTooltip';
import {useTouchHitArea} from '../utils/touchHitArea';

/**
 * Interactive hosts a dot can sit in. Inside one, the dot stays an image, so
 * a control never nests another control.
 */
const INTERACTIVE_HOST =
  'button, a[href], [role="button"], [role="link"], [role="menuitem"], [role="option"]';

interface StatusDotTooltipProps {
  content: string;
  label: string;
  rootRef: Ref<HTMLSpanElement> | undefined;
  /** The dot's props as an image: classes, styles and caller props. */
  imageProps: Record<string, unknown>;
  /** The dot's props as the toggle: the image props plus its button styles. */
  toggleProps: Record<string, unknown>;
  children: ReactNode;
}

/**
 * A status dot with a tooltip. Where the dot sits decides whether it may be a
 * control. The server and the first client render take the standalone
 * toggle; the mounted dot then checks its ancestors.
 */
export function StatusDotTooltip({
  content,
  label,
  rootRef,
  imageProps,
  toggleProps,
  children,
}: StatusDotTooltipProps) {
  const [isInsideControl, setIsInsideControl] = useState(false);
  const placeRef = useCallback((node: HTMLSpanElement | null) => {
    if (node != null) {
      setIsInsideControl(node.parentElement?.closest(INTERACTIVE_HOST) != null);
    }
  }, []);
  const mergedRef = useMergedRefs(rootRef, placeRef);

  if (isInsideControl) {
    return (
      <Tooltip content={content}>
        <span ref={mergedRef} role="img" aria-label={label} {...imageProps}>
          {children}
        </span>
      </Tooltip>
    );
  }
  return (
    <StatusDotToggle
      content={content}
      label={label}
      rootRef={mergedRef}
      rootProps={toggleProps}>
      {children}
    </StatusDotToggle>
  );
}

/**
 * A standalone dot with a tooltip: a button named by `label` whose press
 * pins the tooltip through `useTooltip`'s `show()` and `hide()`, as InfoTip
 * does. Hover and keyboard focus preview it. A click, tap, Enter, or Space
 * pins it until Escape, a second press, a press outside, or focus leaving.
 */
function StatusDotToggle({
  content,
  label,
  rootRef,
  rootProps,
  children,
}: {
  content: string;
  label: string;
  rootRef: Ref<HTMLSpanElement>;
  rootProps: Record<string, unknown>;
  children: ReactNode;
}) {
  const hitAreaRef = useTouchHitArea(true);
  const [isPinned, setIsPinned] = useState(false);
  const [isShown, setIsShown] = useState(false);
  const handleShow = useCallback(() => setIsShown(true), []);
  // Every close ends the pin.
  const handleHide = useCallback(() => {
    setIsShown(false);
    setIsPinned(false);
  }, []);
  const tooltip = useTooltip({onShow: handleShow, onHide: handleHide});
  const mergedRef = useMergedRefs(rootRef, hitAreaRef, tooltip.ref);

  const togglePin = useCallback(() => {
    if (isPinned) {
      tooltip.hide();
      return;
    }
    tooltip.show();
    setIsPinned(true);
  }, [isPinned, tooltip]);

  // A primary mouse or pen press on a preview calls show() first. The hook's
  // press-to-close then leaves it open. The click pins it.
  const handlePointerDownCapture = useCallback(
    (event: PointerEvent<HTMLSpanElement>) => {
      if (
        event.button !== 0 ||
        event.pointerType === 'touch' ||
        isPinned ||
        !isShown
      ) {
        return;
      }
      tooltip.show();
    },
    [isPinned, isShown, tooltip],
  );

  // The press stops at the dot: a clickable row or card around it does
  // nothing, and document listeners still see it.
  const handleClick = useCallback(
    (event: MouseEvent<HTMLSpanElement>) => {
      stopInReactTree(event);
      event.preventDefault();
      togglePin();
    },
    [togglePin],
  );

  // A span with the button role does not turn Enter or Space into a click.
  // Enter acts on key down and Space on key up, as on a native button.
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLSpanElement>) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        togglePin();
      } else if (event.key === ' ') {
        event.preventDefault();
      }
    },
    [togglePin],
  );
  const handleKeyUp = useCallback(
    (event: KeyboardEvent<HTMLSpanElement>) => {
      if (event.key === ' ') {
        event.preventDefault();
        togglePin();
      }
    },
    [togglePin],
  );

  return (
    <>
      <span
        ref={mergedRef}
        role="button"
        tabIndex={0}
        aria-label={label}
        aria-describedby={tooltip.describedBy || undefined}
        aria-expanded={isPinned}
        aria-controls={isShown ? tooltipIdOf(tooltip.describedBy) : undefined}
        onPointerDownCapture={handlePointerDownCapture}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        {...rootProps}>
        {children}
      </span>
      {tooltip.renderTooltip(content)}
    </>
  );
}
