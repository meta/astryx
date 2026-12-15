// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ItemGlyph — the leading tile of a table row: a monogram ("B", "TN") or an icon on a muted tile (library addition;
 * core Item has no glyph preset). Put it in an Item's `startContent` (or `marker`).
 * @input monogram (the tile's letters) or icon; tone (library addition, gap wave 2: the tinted pair of core's colour
 *   variants, as Card's `variant` names them — a place category in a tone circle); id/isHidden
 * @output a square `backgroundMuted` tile in `radius.inner` (nested radii step down inside a grouped surface), its side
 *   `max(size.elementMd, the label line + space.s2)`, so it grows with the text size at the label's own rate and is
 *   never smaller than the element size; letters in label type, semibold, textSecondary; an icon in iconSecondary.
 *   Silent for screen readers: the row's own name already says what the tile abbreviates.
 * @position an Item's start slot, as UIKit's cell image or the Settings icon column. Item knows the tile's width
 *   without a layout pass, so a List's `separatorInset="text"` (and ListRowFrame) starts past it from the first frame.
 * RN/system control: none — React Native has no cell image view outside a native table; a View drawn from tokens.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import type {IconName} from '../icons/registry';
import {baseTargetProps} from '../internal/base';
import {SurroundingText} from '../internal/surroundingText';
import {Text} from '../Text/Text';
import {useItemStyles} from './Item.styles';
import {ITEM_GLYPH_TONES, type ItemGlyphTone} from './internal/glyphTone';

/** The tile's tone: core's colour-variant names (Card `variant`), drawn as `background<Tone>` with `text<Tone>`/`icon<Tone>`. */
export type {ItemGlyphTone};
export {ITEM_GLYPH_TONES};

/** Exactly one of a monogram or an icon; optionally a tone (default: the muted tile). */
export type ItemGlyphProps = (
  {monogram: string; icon?: undefined} | {icon: IconName; monogram?: undefined}
) & {tone?: ItemGlyphTone | undefined} & RNBaseProps;

export function ItemGlyph({
  monogram,
  icon,
  tone,
  ...base
}: ItemGlyphProps): React.JSX.Element {
  const s = useItemStyles();
  const baseProps = baseTargetProps(base);
  const tinted = tone !== undefined ? s.glyphTone[tone] : null;
  const glyph =
    icon !== undefined ? (
      <Icon icon={icon} size="sm" color={tinted ? 'inherit' : 'secondary'} />
    ) : (
      <Text
        type="label"
        weight="semibold"
        color={tinted ? 'inherit' : 'secondary'}
        maxLines={1}>
        {monogram}
      </Text>
    );
  return (
    <View
      {...baseProps}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[s.glyph, tinted?.fill, baseProps.style]}>
      {tinted ? (
        <SurroundingText
          color={icon !== undefined ? tinted.icon.color : tinted.words.color}>
          {glyph}
        </SurroundingText>
      ) : (
        glyph
      )}
    </View>
  );
}
ItemGlyph.astryxPart = 'ItemGlyph';

/** True for an ItemGlyph element: Item reads its side from the theme instead of waiting for a layout pass. */
export function isItemGlyph(node: React.ReactNode): boolean {
  return React.isValidElement(node) && node.type === ItemGlyph;
}
