// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChatComposer (rn-library.md section 4). No runtime.
import React from 'react';
import type {InputHandle} from '../contract/base';
import type {ChatComposerProps} from './ChatComposer';

const handle = React.createRef<InputHandle>();

export const accepted: ChatComposerProps[] = [
  {onSubmit: () => undefined},
  // Library addition (gap wave 4): the ref is the input's InputHandle.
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
    id: 'c',
    isHidden: false,
  },
];

export const rejected: ChatComposerProps[] = [
  // prettier-ignore
  // @ts-expect-error onSubmit is required
  {},
  // prettier-ignore
  // @ts-expect-error elevation is none | low
  {onSubmit: () => undefined, elevation: 'high'},
  // prettier-ignore
  // @ts-expect-error status type is error | warning
  {onSubmit: () => undefined, status: {type: 'success'}},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {onSubmit: () => undefined, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {onSubmit: () => undefined, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {onSubmit: () => undefined, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {onSubmit: () => undefined, accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error there is no layout prop: the one-row shape is ChatComposerCapsule
  {onSubmit: () => undefined, layout: 'capsule'},
];
