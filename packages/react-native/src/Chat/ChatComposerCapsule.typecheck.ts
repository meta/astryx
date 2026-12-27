// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChatComposerCapsule (rn-library.md section 4). No runtime.
import React from 'react';
import type {InputHandle} from '../contract/base';
import type {ChatComposerProps} from './ChatComposer';
import type {ChatComposerCapsuleProps} from './ChatComposerCapsule';

const handle = React.createRef<InputHandle>();

export const accepted: ChatComposerCapsuleProps[] = [
  {onSubmit: () => undefined},
  {onSubmit: () => undefined, ref: handle},
  {
    onSubmit: () => undefined,
    onStop: () => undefined,
    isStopShown: true,
    value: 'x',
    onChange: () => undefined,
    placeholder: 'p',
    isDisabled: false,
    density: 'compact',
    elevation: 'none',
    drawer: null,
    headerActions: null,
    headerContext: 'ctx',
    input: null,
    footerActions: null,
    sendActions: null,
    sendButton: null,
    status: {type: 'error', message: 'm'},
    statusPosition: 'top',
    leadingAccessory: null,
    id: 'c',
    isHidden: false,
  },
];

/** The same props as ChatComposer: a composer moves between the two parts by its name alone. */
export const sameProps: ChatComposerCapsuleProps[] = [{} as ChatComposerProps];
export const sameBack: ChatComposerProps[] = [{} as ChatComposerCapsuleProps];

export const rejected: ChatComposerCapsuleProps[] = [
  // prettier-ignore
  // @ts-expect-error onSubmit is required
  {},
  // prettier-ignore
  // @ts-expect-error there is no layout prop: the shape is the part
  {onSubmit: () => undefined, layout: 'capsule'},
  // prettier-ignore
  // @ts-expect-error elevation is none | low
  {onSubmit: () => undefined, elevation: 'high'},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {onSubmit: () => undefined, style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {onSubmit: () => undefined, testID: 'x'},
];
