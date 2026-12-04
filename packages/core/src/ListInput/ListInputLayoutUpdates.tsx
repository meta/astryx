// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file ListInputLayoutUpdates.tsx
 * @input ListInput's list element, the app's `animatedLayout` handle, and a
 *   ref to publish the measurement through
 * @output Default-exports the lazily loaded part that runs List's layout
 *   updates for ListInput's records
 * @position Split out of ListInput so a list without a handle never loads
 *   List's layout-update code. It renders nothing.
 */

import {useImperativeHandle, type Ref, type RefObject} from 'react';
import {useListLayoutUpdates} from '../List/listLayoutUpdates';
import type {AnimatedLayout} from '../motion/animatedLayout';

export interface ListInputLayoutUpdatesProps {
  listRef: RefObject<HTMLOListElement | null>;
  animatedLayout: AnimatedLayout;
  /** Gets the function that measures the records before a change. */
  measureRef: Ref<() => void>;
}

export default function ListInputLayoutUpdates({
  listRef,
  animatedLayout,
  measureRef,
}: ListInputLayoutUpdatesProps): null {
  const measure = useListLayoutUpdates(listRef, animatedLayout);
  useImperativeHandle(measureRef, () => measure, [measure]);
  return null;
}
