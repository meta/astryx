// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TextInput, shared view (rn-library.md section 4): core props only. No runtime.
import React from 'react';
import type {InputHandle} from '../contract/base';
import type {RNBaseProps} from '../contract/base';
import {TextInput, type TextInputProps} from './TextInput';
import type {TextInputCoreProps} from './TextInput.contract';

export const accepted: TextInputProps[] = [
  {label: 'Name', value: ''},
  {
    label: 'Search',
    value: '',
    onFocus: () => undefined,
    onBlur: () => undefined,
  },
  {
    label: 'Email',
    value: 'a@b.c',
    onChange: (_text: string) => undefined,
    type: 'email',
    size: 'lg',
    description: 'Work',
    isRequired: true,
    onEnter: () => undefined,
    isDisabled: false,
    isReadOnly: false,
    disabledMessage: 'x',
    isLoading: false,
    placeholder: 'you@example.com',
    labelTooltip: 'x',
    startIcon: 'search',
    status: {type: 'error', message: 'Bad'},
    statusVariant: 'tooltip',
    hasClear: true,
    hasAutoFocus: false,
    isLabelHidden: false,
    isOptional: false,
    id: 't',
    isHidden: false,
  },
];

export const rejected: TextInputProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {value: ''},
  // prettier-ignore
  // @ts-expect-error value is required (controlled only)
  {label: 'x'},
  // prettier-ignore
  // @ts-expect-error onChange gets the text, never an event
  {label: 'x', value: '', onChange: (event: {nativeEvent: unknown}) => event.nativeEvent},
  // prettier-ignore
  // @ts-expect-error type is web's closed set (text, password, email, search, tel, url)
  {label: 'x', value: '', type: 'number'},
  // prettier-ignore
  // @ts-expect-error status type is a closed set
  {label: 'x', value: '', status: {type: 'info'}},
  // prettier-ignore
  // @ts-expect-error startIcon takes an icon name, not an element
  {label: 'x', value: '', startIcon: {}},
  // prettier-ignore
  // @ts-expect-error autoComplete is web-only
  {label: 'x', value: '', autoComplete: 'email'},
  // prettier-ignore
  // @ts-expect-error onKeyDown is web-only (DOM event)
  {label: 'x', value: '', onKeyDown: () => undefined},
  // prettier-ignore
  // @ts-expect-error changeAction is web-only (returns a promise)
  {label: 'x', value: '', changeAction: () => undefined},
  // prettier-ignore
  // @ts-expect-error htmlName is web-only
  {label: 'x', value: '', htmlName: 'x'},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', value: '', width: 200},
  // prettier-ignore
  // @ts-expect-error containerStyle is web-only
  {label: 'x', value: '', containerStyle: {}},
  // prettier-ignore
  // @ts-expect-error controlXstyle is web-only
  {label: 'x', value: '', controlXstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', value: '', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {label: 'x', value: '', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', value: '', className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', value: '', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error onChangeText is RN's name, not core's
  {label: 'x', value: '', onChangeText: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', value: '', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', value: '', accessibilityLabel: 'x'},
];

/**
 * The shared view's prop type (TextInput.tsx): core + base, no platform prop. Written out because this file is also
 * compiled by the ios/android configs, where `./TextInput` resolves to that platform's view (moduleSuffixes). The ios and
 * android contracts carry the same five touch-keyboard props, so neither platform rejects the other's.
 */
type SharedTextInputProps = TextInputCoreProps & RNBaseProps;

export const sharedView: SharedTextInputProps[] = [
  // prettier-ignore
  // @ts-expect-error enterKeyHint is a platform prop: absent from the shared view
  {label: 'x', value: '', enterKeyHint: 'go'},
  // prettier-ignore
  // @ts-expect-error inputMode is a platform prop: absent from the shared view
  {label: 'x', value: '', inputMode: 'numeric'},
  // prettier-ignore
  // @ts-expect-error autoCapitalize is a platform prop: absent from the shared view
  {label: 'x', value: '', autoCapitalize: 'none'},
  // prettier-ignore
  // @ts-expect-error hasAutoCorrect is a platform prop: absent from the shared view
  {label: 'x', value: '', hasAutoCorrect: false},
  // prettier-ignore
  // @ts-expect-error hasSpellCheck is a platform prop: absent from the shared view
  {label: 'x', value: '', hasSpellCheck: false},
];

/** The only ref is the InputHandle (DECISIONS A6). */
export const handle = React.createElement(TextInput, {
  label: 'x',
  value: '',
  ref: React.createRef<InputHandle>(),
});
