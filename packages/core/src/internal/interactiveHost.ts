// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file interactiveHost.ts
 * @input createLayerScopedContext, use
 * @output InteractiveHostContext, StaticInteractiveHost, useIsInsideInteractiveHost
 *   and useHostOwnsTap
 * @position Internal signal: Core controls that render caller content inside
 *   their own control element provide it; StatusDot reads it. It is not
 *   exported from the package.
 *
 * A control cannot hold another control. Content that has its own focus stop
 * when it stands alone reads this signal and gives up that stop inside a
 * control, so the control stays one focus stop. A control named by its
 * content carries that content in its accessible name.
 */

import {createElement, use, type ReactNode} from 'react';
import {createLayerScopedContext} from '../Layer/layerScopedContext';

/**
 * `true` inside a button, link, menu item, option, or other interactive row.
 * `'static'` inside an element that is not a control but must not hold a
 * focus stop: a slot hidden from assistive technology, or an image that
 * presents its content. A tap there still reaches the content. A layer's
 * content boundary resets it, because a layer shows outside the element that
 * renders it.
 */
export const InteractiveHostContext = createLayerScopedContext<
  boolean | 'static'
>('InteractiveHostContext', 1, false);

/** Whether the caller renders where it must not hold its own focus stop. */
export function useIsInsideInteractiveHost(): boolean {
  return use(InteractiveHostContext) !== false;
}

/** Whether a tap on the caller belongs to the Astryx control around it. */
export function useHostOwnsTap(): boolean {
  return use(InteractiveHostContext) === true;
}

/**
 * Marks a slot that is not a control but must not hold a focus stop. Inside a
 * control, the control keeps the tap.
 */
export function StaticInteractiveHost({
  children,
}: {
  children?: ReactNode;
}): ReactNode {
  const parent = use(InteractiveHostContext);
  return createElement(
    InteractiveHostContext,
    {value: parent === true ? true : 'static'},
    children,
  );
}
