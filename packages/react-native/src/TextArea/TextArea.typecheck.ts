// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TextArea, shared view (rn-library.md section 4): core props only. No runtime.
import React from 'react';
import type {InputHandle} from '../contract/base';
import type {RNBaseProps} from '../contract/base';
import {TextArea, type TextAreaProps} from './TextArea';
import type {TextAreaCoreProps} from './TextArea.contract';

export const accepted: TextAreaProps[] = [
  {label: 'Notes', value: ''},
  {
    label: 'Bio',
    value: 'x',
    onChange: (_text: string) => undefined,
    rows: 5,
    maxLength: 200,
    size: 'sm',
    startIcon: 'info',
    status: {type: 'warning', message: 'x'},
    statusVariant: 'detached',
    isLoading: true,
    isReadOnly: false,
    disabledMessage: 'x',
    hasAutoFocus: true,
    labelTooltip: 'x',
    id: 'a',
    isHidden: false,
  },
  // Core's onFocus/onBlur, with no event argument (gap wave 4).
  {
    label: 'Notes',
    value: '',
    onFocus: () => undefined,
    onBlur: () => undefined,
  },
];

export const rejected: TextAreaProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {value: ''},
  // prettier-ignore
  // @ts-expect-error value is required (controlled only)
  {label: 'x'},
  // prettier-ignore
  // @ts-expect-error rows is a number
  {label: 'x', value: '', rows: 'three'},
  // prettier-ignore
  // @ts-expect-error onPaste is web-only (DOM event)
  {label: 'x', value: '', onPaste: () => undefined},
  // prettier-ignore
  // @ts-expect-error onFocus takes no DOM event (core's type replaced by `() => void`)
  {label: 'x', value: '', onFocus: (event: FocusEvent) => event},
  // prettier-ignore
  // @ts-expect-error autoComplete is web-only
  {label: 'x', value: '', autoComplete: 'x'},
  // prettier-ignore
  // @ts-expect-error changeAction is web-only
  {label: 'x', value: '', changeAction: () => undefined},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', value: '', width: 200},
  // prettier-ignore
  // @ts-expect-error controlStyle is web-only
  {label: 'x', value: '', controlStyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', value: '', style: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', value: '', className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', value: '', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error onChangeText is RN's name
  {label: 'x', value: '', onChangeText: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', value: '', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', value: '', accessibilityLabel: 'x'},
];

/**
 * The shared view's prop type (TextArea.tsx): core + base, no platform prop. Written out because this file is also
 * compiled by the ios/android configs, where `./TextArea` resolves to that platform's view (moduleSuffixes). The ios and
 * android contracts carry the same five touch-keyboard props, so neither platform rejects the other's.
 */
type SharedTextAreaProps = TextAreaCoreProps & RNBaseProps;

export const sharedView: SharedTextAreaProps[] = [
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

export const handle = React.createElement(TextArea, {
  label: 'x',
  value: '',
  ref: React.createRef<InputHandle>(),
});
