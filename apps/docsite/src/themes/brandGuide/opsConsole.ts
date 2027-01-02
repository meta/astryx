// Copyright (c) Meta Platforms, Inc. and affiliates.

import {defineTheme} from '@astryxdesign/core/theme';
import {opsTokens} from './paletteOps';
import {shapeOps} from './shapeOps';

export const opsConsole = defineTheme({
  name: 'ops-console',
  extends: shapeOps,
  tokens: opsTokens,
});
