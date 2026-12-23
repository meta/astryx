// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file StaticInteractiveHost.tsx
 * @input InteractiveHostContext
 * @output StaticInteractiveHost, which marks a slot that is not a control but
 *   must not hold a focus stop
 * @position Internal client island: a server-safe component renders it
 *   around a decorative slot; on the server it adds no markup
 */

import {use, type ReactNode} from 'react';
import {InteractiveHostContext} from './interactiveHost';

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
  return (
    <InteractiveHostContext value={parent === true ? true : 'static'}>
      {children}
    </InteractiveHostContext>
  );
}
