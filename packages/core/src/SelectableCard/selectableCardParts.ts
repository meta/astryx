// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file selectableCardParts.ts
 * @input A SelectableCard's element, its input and its group's element
 * @output SelectableCardPartsContext, which the card provides around a
 *   caller's indicator
 * @position Private: SelectableCardIndicatorState reads it, so the card itself
 *   tracks no hover, focus or position.
 */

import type {RefObject} from 'react';
import {createLayerScopedContext} from '../Layer/layerScopedContext';

/** The parts of the card around a caller's indicator. */
export interface SelectableCardParts {
  readonly cardRef: RefObject<HTMLElement | null>;
  readonly inputRef: RefObject<HTMLInputElement | null>;
  /** The group's element; absent on a standalone card. */
  readonly groupRef: RefObject<HTMLElement | null> | undefined;
}

/** Without a provider, the indicator is not inside a card. */
export const SelectableCardPartsContext =
  createLayerScopedContext<SelectableCardParts | null>(
    'SelectableCardPartsContext',
    1,
    null,
  );
SelectableCardPartsContext.displayName = 'SelectableCardPartsContext';
