// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file StatusDotTooltip.tsx
 * @input A status dot's tooltip text, label, and its image and toggle props
 * @output The dot with its tooltip through useTooltip: a toggle button that
 *   pins the tooltip, or, inside a button, link, menu item, or option, an
 *   image whose tooltip previews
 * @position Internal to StatusDot.tsx; StatusDot renders it only when it has
 *   a tooltip, so a dot without one holds no state
 */

import {
  useCallback,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from 'react';

import {mergeIds} from '../HoverCard/mergeIds';
import {useMergedRefs} from '../hooks/useMergedRefs';
import {stopInReactTree} from '../Layer/layerClickBoundary';
import {ACTION_ROLES} from '../Layer/useTouchTrigger';
import {useTooltip} from '../Tooltip/useTooltip';
import {chainEventHandlers} from '../utils/chainEventHandlers';

/**
 * Interactive hosts a dot can sit in. Inside one, the dot stays an image, so
 * a control never nests another control.
 */
const INTERACTIVE_HOST = [
  'button',
  'a[href]',
  'summary',
  'label',
  ...[...ACTION_ROLES, 'treeitem'].map(role => `[role="${role}"]`),
].join(', ');

interface StatusDotTooltipProps {
  content: string;
  label: string;
  rootRef: Ref<HTMLSpanElement> | undefined;
  /** The dot's props as an image: classes, styles and caller props. */
  imageProps: HTMLAttributes<HTMLSpanElement>;
  /** The dot's props as the toggle: the image props plus its button styles. */
  toggleProps: HTMLAttributes<HTMLSpanElement>;
  children: ReactNode;
}

/**
 * A status dot with a tooltip. Where the dot sits decides whether it may be a
 * control. The server and the first client render take the standalone
 * toggle; the mounted dot then checks its ancestors. Standalone, the dot is a
 * button named by `label` whose press pins the tooltip through `useTooltip`'s
 * `clickTrigger: 'toggle'`: hover and keyboard focus preview it, and a click,
 * tap, Enter, or Space pins it until Escape, a second press, a press outside,
 * or focus leaving. Inside a control it is an image whose tooltip previews.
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
  const tooltip = useTooltip({
    clickTrigger: isInsideControl ? 'none' : 'toggle',
  });
  const {ref: triggerRef, onClick: toggle} = tooltip.triggerProps;
  const mergedRef = useMergedRefs(rootRef, placeRef, triggerRef);
  // A caller's description joins the tooltip's, as Tooltip does.
  const describedBy = (props: HTMLAttributes<HTMLSpanElement>) =>
    mergeIds(
      tooltip.triggerProps['aria-describedby'],
      props['aria-describedby'],
    );

  // The press stops at the dot: a clickable row or card around it does
  // nothing, and document listeners still see it.
  const handleClick = (event: MouseEvent<HTMLSpanElement>) => {
    stopInReactTree(event);
    toggle?.(event);
  };

  // A span with the button role does not turn Enter or Space into a click.
  // Enter clicks on key down and Space on key up, as on a native button.
  const handleKey = (event: KeyboardEvent<HTMLSpanElement>) => {
    const isEnter = event.key === 'Enter';
    if (!isEnter && event.key !== ' ') {
      return;
    }
    event.preventDefault();
    if (isEnter === (event.type === 'keydown')) {
      event.currentTarget.click();
    }
  };

  return (
    <>
      {isInsideControl ? (
        <span
          ref={mergedRef}
          role="img"
          aria-label={label}
          {...imageProps}
          aria-describedby={describedBy(imageProps)}>
          {children}
        </span>
      ) : (
        <span
          ref={mergedRef}
          role="button"
          tabIndex={0}
          aria-label={label}
          {...toggleProps}
          aria-describedby={describedBy(toggleProps)}
          aria-expanded={tooltip.triggerProps['aria-expanded']}
          // A caller's handler runs too; it cannot turn the pin off.
          onClick={chainEventHandlers(toggleProps.onClick, handleClick)}
          onKeyDown={chainEventHandlers(toggleProps.onKeyDown, handleKey)}
          onKeyUp={chainEventHandlers(toggleProps.onKeyUp, handleKey)}>
          {children}
        </span>
      )}
      {tooltip.renderTooltip(content)}
    </>
  );
}
