// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Tooltip (rn-library.md section 4). No runtime.
import type {TooltipProps} from './Tooltip';

export const accepted: TooltipProps[] = [
  // The deprecated aliases still compile: never is none, tap is always.
  {content: 'Words', focusTrigger: 'never', touchTrigger: 'tap'},
  {content: 'Words', children: null},
  {},
  {
    content: 'Words',
    children: null,
    placement: 'end',
    alignment: 'start',
    delay: 0,
    hideDelay: 100,
    focusTrigger: 'none',
    touchTrigger: 'always',
    isEnabled: false,
    onOpenChange: (isOpen: boolean) => isOpen,
    isDefaultOpen: true,
    isOpen: false,
    id: 'tip',
    isHidden: false,
  },
];

export const rejected: TooltipProps[] = [
  // prettier-ignore
  // @ts-expect-error anchorRef is web-only (a DOM element reference)
  {content: 'x', anchorRef: {current: null}},
  // prettier-ignore
  // @ts-expect-error hasHoverIndication is web-only (a dashed underline)
  {content: 'x', hasHoverIndication: true},
  // prettier-ignore
  // @ts-expect-error placement is a closed set (logical start/end, not left/right)
  {content: 'x', placement: 'left'},
  // prettier-ignore
  // @ts-expect-error touchTrigger is a closed set
  {content: 'x', touchTrigger: 'longPress'},
  // prettier-ignore
  // @ts-expect-error onOpenChange receives the open state, not an event
  {content: 'x', onOpenChange: (event: {nativeEvent: unknown}) => event},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {content: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {content: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {content: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {content: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {content: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityHint is not a platform override
  {content: 'x', accessibilityHint: 'x'},
];
