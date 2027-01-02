// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file next transform manifest
 *
 * Staged codemods for the next release. The Version Packages PR promotes
 * this file into the resolved version folder.
 */

import renameHoverTriggerValues, {
  meta as renameHoverTriggerValuesMeta,
} from './rename-hover-trigger-values.mjs';

export default [
  {
    name: 'rename-hover-trigger-values',
    transform: renameHoverTriggerValues,
    meta: renameHoverTriggerValuesMeta,
  },
];
