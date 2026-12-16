// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for HoverCard (rn-library.md section 4). No runtime.
import type {HoverCardProps} from './HoverCard';

export const accepted: HoverCardProps[] = [
  // The deprecated aliases still compile: never is none, tap is always.
  {content: null, focusTrigger: 'never', touchTrigger: 'tap'},
  {content: null},
  {
    content: null,
    children: 'Edited',
    placement: 'end',
    alignment: 'start',
    delay: 0,
    hideDelay: 0,
    focusTrigger: 'none',
    touchTrigger: 'always',
    isEnabled: false,
    label: 'Profile',
    onOpenChange: (isOpen: boolean) => isOpen,
    isDefaultOpen: true,
    isOpen: false,
    id: 'h',
    isHidden: false,
  },
];

export const rejected: HoverCardProps[] = [
  // prettier-ignore
  // @ts-expect-error content is required
  {children: 'x'},
  // prettier-ignore
  // @ts-expect-error hasHoverIndication is web-only ('auto' | boolean mixes kinds)
  {content: null, hasHoverIndication: true},
  // prettier-ignore
  // @ts-expect-error touchTrigger is a closed set
  {content: null, touchTrigger: 'press'},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {content: null, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {content: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {content: null, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {content: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {content: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is the label
  {content: null, accessibilityLabel: 'x'},
];
