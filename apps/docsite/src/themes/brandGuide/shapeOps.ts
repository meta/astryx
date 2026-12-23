// Copyright (c) Meta Platforms, Inc. and affiliates.

import {defineTheme} from '@astryxdesign/core/theme';
import {guideBase} from './base';

export const shapeOps = defineTheme({
  name: 'shape-ops',
  extends: guideBase,
  radius: {base: 4, multiplier: 1},
  typography: {
    scale: {base: 14, ratio: 1.18},
    heading: {family: 'ui-monospace', fallbacks: 'Menlo, monospace'},
  },
  components: {
    card: {base: {padding: 'var(--spacing-4)'}},
  },
});
