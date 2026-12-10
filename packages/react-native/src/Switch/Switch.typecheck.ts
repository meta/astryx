// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Switch, shared view (rn-library.md section 4): core props only. No runtime.
import type {RNBaseProps} from '../contract/base';
import type {SwitchProps} from './Switch';
import type {SwitchCoreProps} from './Switch.contract';

const onChange = (_checked: boolean) => undefined;

export const accepted: SwitchProps[] = [
  {label: 'Wi-Fi', value: true},
  {
    label: 'x',
    value: false,
    onChange,
    size: 'sm',
    description: 'x',
    isLoading: true,
    isDisabled: true,
    disabledMessage: 'x',
    isOptional: true,
    status: {type: 'error', message: 'x'},
    labelIcon: 'info',
    labelTooltip: 'x',
    isLabelHidden: false,
    id: 's',
    isHidden: false,
  },
  // The drag's back-swipe arbitration (a library addition shared by every horizontal drag owner).
  {label: 'x', value: true, isBackSwipeAllowed: true},
];

export const rejected: SwitchProps[] = [
  // prettier-ignore
  // @ts-expect-error value is required (controlled only)
  {label: 'x'},
  // prettier-ignore
  // @ts-expect-error value is a boolean
  {label: 'x', value: 'on'},
  // prettier-ignore
  // @ts-expect-error onChange gets the checked boolean, never an event
  {label: 'x', value: true, onChange: (_event: {nativeEvent: unknown}) => undefined},
  // prettier-ignore
  // @ts-expect-error size is sm | md
  {label: 'x', value: true, size: 'lg'},
  // prettier-ignore
  // @ts-expect-error changeAction is web-only (returns a promise)
  {label: 'x', value: true, changeAction: () => undefined},
  // prettier-ignore
  // @ts-expect-error onFocus is web-only (DOM event)
  {label: 'x', value: true, onFocus: () => undefined},
  // prettier-ignore
  // @ts-expect-error htmlName is web-only
  {label: 'x', value: true, htmlName: 'x'},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', value: true, width: 200},
  // prettier-ignore
  // @ts-expect-error onValueChange is RN's name, not core's
  {label: 'x', value: true, onValueChange: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', value: true, style: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', value: true, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', value: true, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', value: true, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', value: true, accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error isBackSwipeAllowed is a boolean
  {label: 'x', value: true, isBackSwipeAllowed: 'yes'},
];

/** The shared view's type, written out: this file is also compiled by the ios/android configs (moduleSuffixes). */
export const sharedView: Array<SwitchCoreProps & RNBaseProps> = [
  // prettier-ignore
  // @ts-expect-error labelPosition is an Android platform prop: absent from the shared view
  {label: 'x', value: true, labelPosition: 'start'},
  // prettier-ignore
  // @ts-expect-error labelSpacing is an Android platform prop: absent from the shared view
  {label: 'x', value: true, labelSpacing: 'spread'},
];
