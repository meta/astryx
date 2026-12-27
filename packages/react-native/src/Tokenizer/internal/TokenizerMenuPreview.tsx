// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Tokenizer/internal/TokenizerMenuPreview.tsx
 * @input The field's label, the menu rows and the pick action
 * @output The open anchored menu (the real menu rows) in place under the field, live: a row press picks
 * @position The doc-site drawing of Tokenizer's open menu under its live field, so the list shows without a floating
 *   layer over the page (the menu floats under the field while it is open). Tokenizer examples only; not exported.
 */
import React from 'react';
import {View} from 'react-native';
import type {TokenizerItem} from '../Tokenizer.contract';
import {useTokenizerStyles} from '../Tokenizer.styles';
import {MenuRows} from './TokenizerMenu';

export function TokenizerMenuPreview({
  label,
  rows,
  onPick,
}: {
  label: string;
  rows: ReadonlyArray<TokenizerItem>;
  onPick: (item: TokenizerItem) => void;
}): React.JSX.Element {
  const s = useTokenizerStyles();
  return (
    <View
      accessibilityRole="list"
      accessibilityLabel={label}
      style={[s.menu, s.menuInPlace]}>
      <MenuRows
        rows={rows}
        density="balanced"
        rowFrame={s.menuRowMd}
        onPick={onPick}
        onCreate={() => undefined}
      />
    </View>
  );
}
