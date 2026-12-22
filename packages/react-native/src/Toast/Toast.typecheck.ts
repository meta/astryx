// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Toast (rn-library.md section 4). No runtime.
import type {ToastProps} from './Toast';

const onDismiss = (reason: 'auto' | 'manual') => reason;

export const accepted: ToastProps[] = [
  {body: 'Saved', onDismiss},
  {
    body: 'Saved',
    onDismiss,
    type: 'error',
    isAutoHide: true,
    autoHideDuration: 8000,
    endContent: null,
    uniqueID: 'save',
    collisionBehavior: 'ignore',
    onHide: onDismiss,
    id: 't',
    isHidden: false,
  },
];

export const rejected: ToastProps[] = [
  // prettier-ignore
  // @ts-expect-error body is required
  {onDismiss},
  // prettier-ignore
  // @ts-expect-error onDismiss is required
  {body: 'x'},
  // prettier-ignore
  // @ts-expect-error onDismiss receives 'auto' | 'manual' (DECISIONS A5 override), not an event
  {body: 'x', onDismiss: (event: {nativeEvent: unknown}) => event},
  // prettier-ignore
  // @ts-expect-error renderContent is web-only (a render function returning web UI)
  {body: 'x', onDismiss, renderContent: () => null},
  // prettier-ignore
  // @ts-expect-error type is a closed set
  {body: 'x', onDismiss, type: 'success'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {body: 'x', onDismiss, style: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {body: 'x', onDismiss, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {body: 'x', onDismiss, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {body: 'x', onDismiss, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a platform override
  {body: 'x', onDismiss, accessibilityLabel: 'x'},
];
