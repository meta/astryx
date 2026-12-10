// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Lightbox',

  baseTarget: 'container',
  typeOverrides: {media: 'LightboxMedia[]'},
  types: {
    LightboxMedia: {
      src: {type: {kind: 'string'}},
      alt: {type: {kind: 'string'}},
      caption: {type: {kind: 'content'}, optional: true},
      type: {type: {kind: 'enum', values: ['image', 'video']}, optional: true},
    },
  },
};
