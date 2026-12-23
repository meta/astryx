// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChatComposerInput (rn-library.md section 4). No runtime.
import type React from 'react';
import type {InputHandle} from '../contract/base';
import type {ChatComposerInputProps} from './ChatComposerInput';

export const accepted: ChatComposerInputProps[] = [
  {},
  {
    value: 'x',
    onChange: () => undefined,
    placeholder: 'p',
    maxRows: 3,
    label: 'l',
    isDisabled: true,
    onSubmit: () => undefined,
    enterKeyHint: 'enter',
    id: 'i',
    isHidden: false,
  },
];
export const handle: React.Ref<InputHandle> = {current: null};

export const rejected: ChatComposerInputProps[] = [
  // prettier-ignore
  // @ts-expect-error triggers are web-only
  {triggers: []},
  // prettier-ignore
  // @ts-expect-error hasHistory is web-only
  {hasHistory: true},
  // prettier-ignore
  // @ts-expect-error handleRef is web-only (the ref is InputHandle)
  {handleRef: {current: null}},
  // prettier-ignore
  // @ts-expect-error onFiles is web-only
  {onFiles: () => undefined},
  // prettier-ignore
  // @ts-expect-error onKeyDown is web-only
  {onKeyDown: () => undefined},
  // prettier-ignore
  // @ts-expect-error enterKeyHint is a closed union
  {enterKeyHint: 'return'},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop (label is)
  {accessibilityLabel: 'x'},
];
