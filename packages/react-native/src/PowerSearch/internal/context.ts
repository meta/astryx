// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/PowerSearch/internal/context.ts
 * @input PowerSearch's `size`
 * @output PowerSearchSizeContext: the token size PowerSearchToken reads (core: `size` sizes "the search input and tokens";
 *   PowerSearchToken has no size prop of its own); EditorAutoFocusContext: whether a filter editor in add mode takes focus
 * @position Provided by PowerSearch around its tokens; read by PowerSearchToken (both batch B13). Not exported.
 */
import React from 'react';

export const PowerSearchSizeContext = React.createContext<
  'sm' | 'md' | 'lg' | null
>(null);
PowerSearchSizeContext.displayName = 'AstryxPowerSearchSizeContext';

/**
 * True only inside PowerSearch's own editor panel, which the person opened by choosing a field: there the add-mode value
 * field takes focus. A PowerSearchFilterEditor placed by a caller (a page, a list of examples) never takes focus on
 * mount, as core's editor does not; a field that grabbed focus on mount raised the keyboard over another part of the page.
 */
export const EditorAutoFocusContext = React.createContext(false);
EditorAutoFocusContext.displayName = 'AstryxPowerSearchEditorAutoFocusContext';
