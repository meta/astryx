// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file StackItemScrollRegion.tsx
 * @input A scrollable `div` or `span` StackItem's props, ref and children
 * @output StackItemScrollRegion (internal; not re-exported from
 *   hooks/index.ts), which renders that element and names it as a group
 *   while its content overflows
 * @position Internal client island for StackItem and Section, which
 *   themselves stay static renders. Only a scrollable `div` or `span`
 *   measures its overflow, on the client; another element keeps its own role.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Stack/StackItem.tsx
 * - /packages/core/src/Section/Section.tsx
 * - /packages/core/src/serverSafeComponents.test.ts
 */

import {
  createElement,
  useState,
  type AriaRole,
  type FocusEvent,
  type ReactNode,
  type Ref,
} from 'react';
import {useMergedRefs} from './useMergedRefs';
import {useScrollRegionProps} from './useScrollRegionProps';

export interface StackItemScrollRegionProps {
  as: 'div' | 'span';
  ref?: Ref<HTMLElement>;
  elementProps: {
    role?: AriaRole;
    'aria-label'?: string;
    [prop: string]: unknown;
  };
  children?: ReactNode;
  /**
   * While it overflows, the element is a Tab stop, whatever its role, so a
   * pane with nothing focusable still scrolls from the keyboard. Once it
   * fits it keeps `tabindex="-1"` while it holds focus, so focus stays.
   */
  isTabStop?: boolean;
}

export function StackItemScrollRegion({
  as: element,
  ref,
  elementProps,
  children,
  isTabStop = false,
}: StackItemScrollRegionProps) {
  const callerRole = elementProps.role;
  const callerLabel = elementProps['aria-label'];
  const hasCallerName =
    callerLabel != null || elementProps['aria-labelledby'] != null;
  // A Tab stop measures its overflow even under a caller role; the caller's
  // role then still takes only the caller's name.
  const region = useScrollRegionProps({
    isScrollable: true,
    role: isTabStop ? undefined : callerRole,
    label: callerLabel,
  });
  const [isFocused, setFocused] = useState(false);
  const mergedRef = useMergedRefs(ref, region.ref);
  const tabStopProps = isTabStop
    ? {
        role: callerRole ?? region.role,
        // A Tab stop needs a name: a caller role with none takes the
        // translated default, except a single `main`, which its role names.
        'aria-label':
          callerRole == null || (!hasCallerName && callerRole !== 'main')
            ? region['aria-label']
            : callerLabel,
        tabIndex: region.role === 'group' ? 0 : isFocused ? -1 : undefined,
        onFocus: (event: FocusEvent<HTMLElement>) =>
          setFocused(event.target === event.currentTarget),
        onBlur: (event: FocusEvent<HTMLElement>) => {
          if (event.target === event.currentTarget) {
            setFocused(false);
          }
        },
      }
    : {role: region.role, 'aria-label': region['aria-label']};
  return createElement(
    element,
    {...elementProps, ref: mergedRef, ...tabStopProps},
    children,
  );
}
