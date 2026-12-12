// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TextArea, android view (rn-library.md section 4): core props + the touch-keyboard props. No runtime.
import type {TextAreaProps} from './TextArea.android';

export const accepted: TextAreaProps[] = [
  {
    label: 'Message',
    value: '',
    enterKeyHint: 'send',
    inputMode: 'text',
    autoCapitalize: 'sentences',
    hasAutoCorrect: true,
    hasSpellCheck: false,
  },
];

export const rejected: TextAreaProps[] = [
  // prettier-ignore
  // @ts-expect-error enterKeyHint is a closed set
  {label: 'x', value: '', enterKeyHint: 'return'},
  // prettier-ignore
  // @ts-expect-error autoCapitalize: the web's 'on' stays web-only
  {label: 'x', value: '', autoCapitalize: 'on'},
  // prettier-ignore
  // @ts-expect-error spellCheck is RN's name, not the contract's
  {label: 'x', value: '', spellCheck: false},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', value: '', style: {}},
];
