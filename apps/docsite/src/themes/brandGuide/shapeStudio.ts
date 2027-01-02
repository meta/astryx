// Copyright (c) Meta Platforms, Inc. and affiliates.

import {defineTheme} from '@astryxdesign/core/theme';
import {guideBase} from './base';

export const shapeStudio = defineTheme({
  name: 'shape-studio',
  extends: guideBase,
  radius: {base: 4, multiplier: 1.5},
  components: {
    card: {
      base: {
        borderRadius: 'var(--radius-container)',
        padding: 'var(--spacing-6)',
      },
    },
    button: {base: {borderRadius: 'var(--radius-full)'}},
  },
});
