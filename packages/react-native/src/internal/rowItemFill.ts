// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/rowItemFill.ts
 * @input Whether the nearest slot is a row item its card should fill
 * @output RowItemFillContext: true inside a Carousel item, read by the card family's frame (Card/internal/surface.tsx)
 * @position A Carousel's items share the row's height (the tallest item's); a card drew at its own height inside its
 *   item, so at large text, where one card's words wrap to a line more, the cards of a row were uneven (AX1 review of
 *   the peeking-cards example). A card in such a slot grows to the slot's height; it provides false to its own content,
 *   so a card nested inside it keeps its height.
 */
import React from 'react';

export const RowItemFillContext = React.createContext(false);
