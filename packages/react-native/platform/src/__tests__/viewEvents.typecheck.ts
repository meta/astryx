// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Type-level assertions for the view seams' events (principle 9: `on<Event>(event)` with one object argument, so a
 * field can join without a new signature; field names in the public spelling). A handler written against a positional shape is a type
 * error; a handler that ignores the event is fine. No runtime (the tarball excludes `__tests__`; Jest matches `*.test.*`).
 */
import type {
  NativeDatePickerProps,
  NativeDateRangePickerProps,
  NativeDragSnapProps,
  NativeSwipeRowProps,
  NativeZoomPagerProps,
  PresentationHostProps,
  SystemMenuProps,
} from '../index';

type DragSnapEvents = Pick<
  NativeDragSnapProps,
  'onDragStateChange' | 'onSnap' | 'onDismiss' | 'onDismissAttempt'
>;
export const dragSnapAccepted: DragSnapEvents[] = [
  {
    onDragStateChange: ({state, axis}) => [state, axis],
    onSnap: ({index, isChosen}) => [index, isChosen],
    onDismiss: ({axis, direction}) => [axis, direction],
    onDismissAttempt: () => undefined,
  },
  {
    onDragStateChange: () => undefined,
    onSnap: () => undefined,
    onDismiss: () => undefined,
    onDismissAttempt: event => event,
  },
];
export const dragSnapRejected: DragSnapEvents[] = [
  // prettier-ignore
  // @ts-expect-error onDragStateChange takes one event object, not (state, axis)
  {onDragStateChange: (state: string, axis: string) => [state, axis]},
  // prettier-ignore
  // @ts-expect-error onSnap takes one event object, not (index, chosen)
  {onSnap: (index: number, chosen: boolean) => [index, chosen]},
  // prettier-ignore
  // @ts-expect-error the field is isChosen, not chosen
  {onSnap: ({chosen}) => chosen},
  // prettier-ignore
  // @ts-expect-error onDismiss takes one event object, not (axis, direction)
  {onDismiss: (axis: 'x' | 'y', direction: 1 | -1) => [axis, direction]},
  // prettier-ignore
  // @ts-expect-error onDismissAttempt takes one event object (no fields yet), not a flag
  {onDismissAttempt: (isSettled: boolean) => isSettled},
  // prettier-ignore
  // @ts-expect-error onDragState is onDragStateChange
  {onDragState: () => undefined},
];

type ZoomPagerEvents = Pick<
  NativeZoomPagerProps,
  'onIndexChange' | 'onZoom' | 'onDismiss' | 'onTap' | 'onSwipeUp'
>;
export const zoomPagerAccepted: ZoomPagerEvents[] = [
  {
    onIndexChange: ({index}) => index,
    onZoom: ({scale}) => scale,
    onDismiss: () => undefined,
    onTap: () => undefined,
    onSwipeUp: () => undefined,
  },
  {onIndexChange: () => undefined, onDismiss: event => event},
];
export const zoomPagerRejected: ZoomPagerEvents[] = [
  // prettier-ignore
  // @ts-expect-error onIndexChange takes one event object, not the index
  {onIndexChange: (index: number) => index, onDismiss: () => undefined},
  // prettier-ignore
  // @ts-expect-error onZoom takes one event object, not the scale
  {onIndexChange: () => undefined, onZoom: (scale: number) => scale, onDismiss: () => undefined},
  // prettier-ignore
  // @ts-expect-error onDismiss takes one event object (no fields yet), not a direction
  {onIndexChange: () => undefined, onDismiss: (direction: 1 | -1) => direction},
];

type SwipeRowEvents = Pick<
  NativeSwipeRowProps,
  'onBegin' | 'onThreshold' | 'onSettle' | 'onCommit'
>;
export const swipeRowAccepted: SwipeRowEvents[] = [
  {
    onBegin: ({side}) => side,
    onThreshold: ({isArmed}) => isArmed,
    onSettle: ({index}) => index,
    onCommit: ({side}) => side,
  },
  {
    onBegin: () => undefined,
    onThreshold: () => undefined,
    onSettle: () => undefined,
    onCommit: () => undefined,
  },
];
export const swipeRowRejected: SwipeRowEvents[] = [
  // prettier-ignore
  // @ts-expect-error onBegin takes one event object, not the side
  {onBegin: (side: 'leading' | 'trailing') => side, onThreshold: () => undefined, onSettle: () => undefined, onCommit: () => undefined},
  // prettier-ignore
  // @ts-expect-error onThreshold takes one event object, not the flag
  {onBegin: () => undefined, onThreshold: (armed: boolean) => armed, onSettle: () => undefined, onCommit: () => undefined},
  // prettier-ignore
  // @ts-expect-error the field is isArmed, not armed
  {onBegin: () => undefined, onThreshold: ({armed}) => armed, onSettle: () => undefined, onCommit: () => undefined},
  // prettier-ignore
  // @ts-expect-error onSettle takes one event object, not the index
  {onBegin: () => undefined, onThreshold: () => undefined, onSettle: (index: number) => index, onCommit: () => undefined},
];

type SystemMenuEvents = Pick<
  SystemMenuProps,
  'onSelect' | 'onOpenChange' | 'onUnavailable'
>;
export const systemMenuAccepted: SystemMenuEvents[] = [
  {
    onSelect: ({id}) => id,
    onOpenChange: ({isOpen}) => isOpen,
    onUnavailable: ({reason}) => reason,
  },
  {
    onSelect: () => undefined,
    onOpenChange: () => undefined,
    onUnavailable: () => undefined,
  },
];
export const systemMenuRejected: SystemMenuEvents[] = [
  // prettier-ignore
  // @ts-expect-error onSelect takes one event object, not the id
  {onSelect: (id: string) => id, onOpenChange: () => undefined, onUnavailable: () => undefined},
  // prettier-ignore
  // @ts-expect-error onOpenChange takes one event object, not the flag
  {onSelect: () => undefined, onOpenChange: (isOpen: boolean) => isOpen, onUnavailable: () => undefined},
  // prettier-ignore
  // @ts-expect-error the reason is one of the SystemMenuUnavailableReason tokens
  {onSelect: () => undefined, onOpenChange: () => undefined, onUnavailable: ({reason}: {reason: 'later'}) => reason},
];

type PresentationEvents = Pick<
  PresentationHostProps,
  | 'onPresented'
  | 'onDismissAttempt'
  | 'onUserDismiss'
  | 'onDismissed'
  | 'onStopChange'
>;
export const presentationAccepted: PresentationEvents[] = [
  {
    onPresented: () => undefined,
    onDismissAttempt: () => undefined,
    onUserDismiss: ({reason}) => reason,
    onDismissed: () => undefined,
    onStopChange: ({index}) => index,
  },
  {onUserDismiss: () => undefined, onDismissed: event => event},
  {
    onUserDismiss: () => undefined,
    onDismissed: () => undefined,
    onDismissAttempt: ({reason}) => reason,
  },
];
export const presentationRejected: PresentationEvents[] = [
  // prettier-ignore
  // @ts-expect-error onUserDismiss takes one event object, not the reason
  {onUserDismiss: (reason: 'swipe') => reason, onDismissed: () => undefined},
  // prettier-ignore
  // @ts-expect-error onStopChange takes one event object, not the index
  {onUserDismiss: () => undefined, onDismissed: () => undefined, onStopChange: (index: number) => index},
];

type DatePickerEvents = Pick<
  NativeDatePickerProps,
  'onChange' | 'onOpenChange' | 'onClear'
>;
export const datePickerAccepted: DatePickerEvents[] = [
  {
    onChange: ({value, feedback}) => [value, feedback],
    onOpenChange: ({isOpen}) => isOpen,
    onClear: () => undefined,
  },
  {onChange: () => undefined, onClear: event => event},
];
export const datePickerRejected: DatePickerEvents[] = [
  // prettier-ignore
  // @ts-expect-error onChange takes one event object, not (value, feedback)
  {onChange: (value: string, feedback: 'none' | 'system') => [value, feedback], onClear: () => undefined},
  // prettier-ignore
  // @ts-expect-error onChange takes one event object, not the value
  {onChange: (value: string) => value, onClear: () => undefined},
  // prettier-ignore
  // @ts-expect-error onOpenChange takes one event object, not the flag
  {onChange: () => undefined, onOpenChange: (isOpen: boolean) => isOpen, onClear: () => undefined},
];

export const dateRangeAccepted: Pick<NativeDateRangePickerProps, 'onChange'>[] =
  [{onChange: ({value: {start, end}, feedback}) => [start, end, feedback]}];
export const dateRangeRejected: Pick<NativeDateRangePickerProps, 'onChange'>[] =
  [
    // prettier-ignore
    // @ts-expect-error onChange takes one event object, not (range, feedback)
    {onChange: (value: {start: string; end: string}, feedback: 'none') => [value, feedback]},
  ];
