// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file interactiveHost.ts
 * @input createLayerScopedContext, use
 * @output InteractiveHostContext and useIsInsideInteractiveHost
 * @position Internal signal: Core controls that render caller content inside
 *   their own control element provide it; StatusDot reads it. It is not
 *   exported from the package.
 *
 * A control cannot hold another control. Content that has its own focus stop
 * when it stands alone reads this signal and gives up that stop inside a
 * control, so the control stays one focus stop. A control named by its
 * content carries that content in its accessible name.
 */

import {use} from 'react';
import {createLayerScopedContext} from '../Layer/layerScopedContext';

/**
 * `true` inside a button, link, menu item, option, or other interactive row.
 * A layer's content boundary resets it, because a layer shows outside the
 * element that renders it.
 */
export const InteractiveHostContext = createLayerScopedContext<boolean>(
  'InteractiveHostContext',
  1,
  false,
);

/** Whether the caller renders inside an Astryx control. */
export function useIsInsideInteractiveHost(): boolean {
  return use(InteractiveHostContext);
}
