// Copyright (c) Meta Platforms, Inc. and affiliates.

import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

// A family needs one local root. Keep it identical to Neutral so each
// comparison changes only the properties it teaches.
export const guideBase = defineTheme({
  name: 'guide-base',
  extends: neutralTheme,
});
