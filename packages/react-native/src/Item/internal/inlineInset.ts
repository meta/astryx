// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Item/internal/inlineInset.ts
 * @input A row owner's own padding for the Item it draws (a ViewStyle from the owner's styles table: inline and/or block
 *   padding), and the owner's own label text style (a TextStyle: type role and weight)
 * @output ItemInlineInsetContext: Item lays the frame style over its density padding (after the density style, before
 *   any fill); its paddingHorizontal, when set, is the row's text inset. ItemLabelStyleContext: Item lays the text style
 *   over its label's (after the label style, before the disabled words colour).
 * @position Providers: TreeList (core TreeListItem `contentWrapper` keeps `space.s2` inline at every density while core
 *   Item's spacious inset is `space.s3`); the selector option rows, Tokenizer's suggestion rows (core's per-size option
 *   padding and label-size words). Styles only: no layout logic, no behaviour.
 */
import React from 'react';
import type {TextStyle, ViewStyle} from 'react-native';

export const ItemInlineInsetContext = React.createContext<ViewStyle | null>(
  null,
);
ItemInlineInsetContext.displayName = 'AstryxItemInlineInsetContext';

export const ItemLabelStyleContext = React.createContext<TextStyle | null>(
  null,
);
ItemLabelStyleContext.displayName = 'AstryxItemLabelStyleContext';
