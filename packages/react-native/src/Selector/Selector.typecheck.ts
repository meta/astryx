// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Selector, shared view (rn-library.md section 4): core props only. No runtime.
import type {RNBaseProps} from '../contract/base';
import type {SelectorProps} from './Selector';
import type {SelectorCoreProps} from './Selector.contract';

const options = [
  {value: 'a', label: 'A'},
  {value: 'b', disabled: true},
];

export const accepted: SelectorProps[] = [
  {label: 'Fruit', options},
  {
    label: 'Fruit',
    options,
    value: 'a',
    onChange: (_value: string) => undefined,
    hasClear: true,
    hasSearch: true,
    searchPlaceholder: 'Find',
    emptyText: 'None',
    emptySearchText: 'No match',
    placeholder: 'Pick',
    size: 'lg',
    variant: 'ghost',
    isDisabled: false,
    isReadOnly: false,
    disabledMessage: 'x',
    isLabelHidden: false,
    description: 'd',
    isOptional: false,
    isRequired: true,
    status: {type: 'warning', message: 'w'},
    statusVariant: 'tooltip',
    indicatorPosition: 'start',
    startIcon: 'funnel',
    isLoading: false,
    id: 's',
    isHidden: false,
  },
];

export const rejected: SelectorProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {options},
  // prettier-ignore
  // @ts-expect-error options is required
  {label: 'x'},
  // prettier-ignore
  // @ts-expect-error options are objects; core's plain strings have no portable form
  {label: 'x', options: ['a']},
  // prettier-ignore
  // @ts-expect-error onChange gets the value, never an event
  {label: 'x', options, onChange: (event: {nativeEvent: unknown}) => event.nativeEvent},
  // prettier-ignore
  // @ts-expect-error variant is a closed set
  {label: 'x', options, variant: 'primary'},
  // prettier-ignore
  // @ts-expect-error presentation is web-only (menuStyle replaces it)
  {label: 'x', options, presentation: 'adaptive'},
  // prettier-ignore
  // @ts-expect-error renderOption is web-only
  {label: 'x', options, renderOption: () => null},
  // prettier-ignore
  // @ts-expect-error renderValue is web-only
  {label: 'x', options, renderValue: () => null},
  // prettier-ignore
  // @ts-expect-error htmlName is web-only
  {label: 'x', options, htmlName: 'fruit'},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', options, width: 200},
  // prettier-ignore
  // @ts-expect-error onClick is web-only (DOM event)
  {label: 'x', options, onClick: () => undefined},
  // prettier-ignore
  // @ts-expect-error onFocus is web-only (DOM event)
  {label: 'x', options, onFocus: () => undefined},
  // prettier-ignore
  // @ts-expect-error onKeyDown is web-only (DOM event)
  {label: 'x', options, onKeyDown: () => undefined},
  // prettier-ignore
  // @ts-expect-error containerStyle is web-only
  {label: 'x', options, containerStyle: {}},
  // prettier-ignore
  // @ts-expect-error controlXstyle is web-only
  {label: 'x', options, controlXstyle: {}},
  // prettier-ignore
  // @ts-expect-error startIcon takes an icon name, not an element
  {label: 'x', options, startIcon: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', options, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {label: 'x', options, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', options, className: 'c'},
  // prettier-ignore
  // @ts-expect-error onPress is not a prop
  {label: 'x', options, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID is not a prop (use id)
  {label: 'x', options, testID: 't'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', options, accessibilityLabel: 'x'},
];

/**
 * The shared view's prop type (Selector.tsx): core + base, no platform prop. Written out because this file is also
 * compiled by the ios/android configs, where `./Selector` resolves to that platform's view (moduleSuffixes).
 */
type SharedSelectorProps = SelectorCoreProps & RNBaseProps;

export const sharedView: SharedSelectorProps[] = [
  // prettier-ignore
  // @ts-expect-error menuStyle is a platform prop: absent from the shared view
  {label: 'x', options, menuStyle: 'popUp'},
  // prettier-ignore
  // @ts-expect-error menuStyle is a platform prop: absent from the shared view
  {label: 'x', options, menuStyle: 'bottomSheet'},
];
