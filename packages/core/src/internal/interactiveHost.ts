// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file interactiveHost.ts
 * @input createSharedContext, use
 * @output InteractiveHostContext and useIsInsideInteractiveHost
 * @position Internal signal: Button, Link, interactive Item rows, SideNavItem
 *   and SideNavHeading controls, and TabList's tabs and TabMenu provide it;
 *   StatusDot reads it. It is not exported from the package.
 *
 * A control cannot hold another control. Content that has its own focus stop
 * when it stands alone reads this signal and gives up that stop inside a
 * control, so the control stays one focus stop and carries the content in its
 * own accessible name.
 */

import {use} from 'react';
import {createSharedContext} from '../utils/sharedContext';

/** `true` inside a button, link, menu item, option, or other interactive row. */
export const InteractiveHostContext = createSharedContext<boolean>(
  'InteractiveHostContext',
  1,
  false,
);

/** Whether the caller renders inside an Astryx control. */
export function useIsInsideInteractiveHost(): boolean {
  return use(InteractiveHostContext);
}
