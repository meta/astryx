// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file linkPluginOn.ts
 * @input React
 * @output LinkPluginOnContext: whether the editor's link plugin runs
 * @position Internal to RichText. RichTextEditor provides it around the
 *   plugins a caller adds, so a plugin that offers Link hides it while the
 *   built-in `link` entry is turned off.
 */

import {createContext} from 'react';

/** Whether the editor's link plugin runs. */
export const LinkPluginOnContext = createContext(true);
LinkPluginOnContext.displayName = 'LinkPluginOnContext';
