// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Card/internal/surface.tsx
 * @input A card's variant, elevation and padding step (Card, ClickableCard, SelectableCard)
 * @output The frame styles (Card.styles) and the content wrapper every card draws inside its frame
 * @position Shared by the B11 card family so the three draw one surface. The wrapper publishes the card's padding
 *   step to ContainerInsetContext (a Layout inside a card uses it, core: "the enclosing Card … padding"), publishes a
 *   block container to B03's StackContext (a full-bleed Divider reaches the card edges) and turns bare words into
 *   body Text (B05's textContent).
 */
import React from 'react';
import type {StyleProp, ViewStyle} from 'react-native';
import {ContainerInsetContext} from '../../internal/containerInset';
import {RowItemFillContext} from '../../internal/rowItemFill';
import {textContent} from '../../Layout/internal/content';
import {
  ColumnContainer,
  useLogicalPadding,
} from '../../Layout/internal/spacing';
import {
  SPACE_STEPS,
  spaceValue,
  type SpaceStep,
} from '../../Stack/Stack.styles';
import {
  ComponentTokenScope,
  useComponentOverrides,
} from '../../theme/componentOverrides';
import {useAstryx} from '../../theme/useAstryx';
import {
  CARD_DEFAULT_PADDING,
  useCardStyles,
  type CardElevation,
  type CardVariant,
} from '../Card.styles';

export interface CardSurfaceOptions {
  readonly variant: CardVariant;
  readonly elevation: CardElevation;
  readonly padding: SpaceStep | undefined;
  readonly isSelected?: boolean;
}

export function useCardSurface({
  variant,
  elevation,
  padding,
  isSelected = false,
}: CardSurfaceOptions): {
  frame: StyleProp<ViewStyle>[];
  content(children: React.ReactNode): React.JSX.Element;
} {
  const s = useCardStyles();
  const a = useAstryx();
  // In a Carousel item the card fills the item's height, so a row's cards are even (internal/rowItemFill).
  const fillsItem = React.useContext(RowItemFillContext);
  // Theme component overrides (DECISIONS I13): the frame (radius, borders), the theme's card padding when the caller sets
  // none (core: "Omit it and the card takes the theme's card padding"), and a token scope for the content's words.
  const o = useComponentOverrides('Card', {variant, elevation});
  // Split once per override (memoised with it), so the frame keeps its identity across renders.
  const {themedPadding, themedFrame} = React.useMemo(() => {
    const {padding: rootPadding, ...frameStyle} = o.root ?? {};
    return {themedPadding: rootPadding, themedFrame: frameStyle};
  }, [o.root]);
  const themedStep =
    typeof themedPadding === 'number'
      ? SPACE_STEPS.find(
          candidate => spaceValue(a, candidate) === themedPadding,
        )
      : undefined;
  const step = padding ?? themedStep ?? CARD_DEFAULT_PADDING;
  const {style, edges} = useLogicalPadding({padding: step});
  // core `withBorder` (default variant): the border is drawn inside the padding, so each padded side is the step less
  // the theme border width and the total inset (border + padding) equals the spacing step; never below zero.
  const borderWidth = a.tokens.size.borderWidth;
  // One object while its inputs hold, so a card's frame keeps its identity across renders (its press layer's corners
  // are worked out again only when the frame changes, useCornerRadii).
  const borderInset = React.useMemo<ViewStyle | null>(
    () =>
      variant === 'default'
        ? {
            paddingTop: Math.max(0, edges.top - borderWidth),
            paddingBottom: Math.max(0, edges.bottom - borderWidth),
            paddingStart: Math.max(0, edges.start - borderWidth),
            paddingEnd: Math.max(0, edges.end - borderWidth),
          }
        : null,
    [variant, borderWidth, edges.top, edges.bottom, edges.start, edges.end],
  );
  const frame: StyleProp<ViewStyle>[] = [
    s.frame,
    s.variant[variant],
    isSelected ? s.selectedShadow[variant][elevation] : s.shadow[elevation],
    ...style,
    borderInset,
    o.root && themedFrame,
    fillsItem && s.fillItem,
  ];
  return {
    frame,
    content: children => (
      <ContainerInsetContext.Provider value={step}>
        <RowItemFillContext.Provider value={false}>
          <ComponentTokenScope tokens={o.scope}>
            <ColumnContainer edges={edges}>
              {textContent(children)}
            </ColumnContainer>
          </ComponentTokenScope>
        </RowItemFillContext.Provider>
      </ContainerInsetContext.Provider>
    ),
  };
}
