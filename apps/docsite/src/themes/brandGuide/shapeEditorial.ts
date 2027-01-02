// Copyright (c) Meta Platforms, Inc. and affiliates.

import {defineTheme} from '@astryxdesign/core/theme';
import {guideBase} from './base';

export const shapeEditorial = defineTheme({
  name: 'shape-editorial',
  extends: guideBase,
  radius: {base: 4, multiplier: 0},
  typography: {
    scale: {base: 15, ratio: 1.25},
    heading: {family: 'Georgia', fallbacks: '"Times New Roman", Times, serif'},
    body: {family: 'Georgia', fallbacks: '"Times New Roman", Times, serif'},
  },
  components: {
    card: {base: {padding: 'var(--spacing-6)', borderWidth: '2px'}},
    button: {
      base: {
        borderRadius: 'var(--radius-none)',
        textTransform: 'uppercase',
        letterSpacing: '0.07em',
      },
    },
    badge: {
      base: {
        borderRadius: 'var(--radius-none)',
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
      },
    },
  },
});
