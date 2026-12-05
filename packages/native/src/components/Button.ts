// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file components/Button.ts
 * @input None
 * @output What @astryxdesign/native adds to the core Button contract
 * @position Native additions read by fromComponentDoc together with core's
 *   Button documentation
 */

import type {NativeAdditions} from '../contract/fromComponentDoc.js';

export const button: NativeAdditions = {
  name: 'Button',
  baseTarget: 'root',
  // `icon` is a leading shared icon; `children` replaces the visible words
  // while `label` stays the accessible name; `endContent` holds one trailing
  // Icon or Badge.
  slots: {icon: 'icon', children: 'text', endContent: 'content'},
  callbacks: ['onClick'],
  actions: ['clickAction'],
  sameMeaning: {
    onClick: 'a press, as in Compose',
    children: "the button's visible words, as on the web",
  },
  projections: {width: {content: 'auto', fill: '100%'}},
  webOnly: {
    type: 'HTML form submission type',
    name: 'HTML form field name',
    form: 'HTML form owner',
    target: 'HTML link target',
    rel: 'HTML link relationship',
  },
};
