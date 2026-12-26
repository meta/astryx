// Copyright (c) Meta Platforms, Inc. and affiliates.

import {defineTheme} from '@astryxdesign/core/theme';
import {editorialTokens} from './paletteEditorial';
import {shapeEditorial} from './shapeEditorial';

export const editorialInk = defineTheme({
  name: 'editorial-ink',
  extends: shapeEditorial,
  tokens: editorialTokens,
});
