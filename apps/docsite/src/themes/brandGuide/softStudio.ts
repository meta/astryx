// Copyright (c) Meta Platforms, Inc. and affiliates.

import {defineTheme} from '@astryxdesign/core/theme';
import {studioTokens} from './paletteStudio';
import {shapeStudio} from './shapeStudio';

export const softStudio = defineTheme({
  name: 'soft-studio',
  extends: shapeStudio,
  tokens: studioTokens,
});
