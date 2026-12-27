#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.
/* global process */

import {realpathSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {defineThemePaletteRefs} from './generate-selected-palette-refs.mjs';

const theme = defineThemePaletteRefs({
  slug: 'matcha',
  displayName: 'Matcha',
});

export const THEME_SOURCE_REL = theme.themeSourceRel;
export const FULL_PALETTE_REL = theme.fullPaletteRel;
export const SELECTED_REFS_REL = theme.selectedRefsRel;
export const TEMPLATE_REFS_REL = theme.templateRefsRel;

export const generateMatchaPaletteRefs = theme.generate;

if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exit(theme.main());
}
