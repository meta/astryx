// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CommandPalette/internal/ResultContent.tsx
 * @input One search result
 * @output The content of a CommandPalette result row: the item's label, and `auxiliaryData.description` as a second line
 * @position Core's rows show `renderItem(item, isSelected)` content or, without it, the label. `renderItem` is web-only
 *   here (a render function), so every result row is this. Drawn in B06 Item's label/description styles (the
 *   description in supporting text, `color.textSecondary`). The row reads both lines as its name. Never exported.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import type {SearchableItem} from '../../internal/searchSource';
import {useItemStyles} from '../../Item/Item.styles';
import {textRamp} from '../../theme/typography';

export function ResultContent({
  item,
}: {
  item: SearchableItem;
}): React.JSX.Element {
  const s = useItemStyles();
  const description = item.auxiliaryData?.description;
  return (
    <>
      <RNText style={s.label} {...textRamp('body')}>
        {item.label}
      </RNText>
      {description !== undefined && description !== '' ? (
        <RNText style={s.description} {...textRamp('supporting')}>
          {description}
        </RNText>
      ) : null}
    </>
  );
}
