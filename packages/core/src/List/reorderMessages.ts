// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file reorderMessages.ts
 * @input A translator
 * @output `reorderMessagesFrom`: the strings a reorder session announces,
 *   from the catalog's `@astryx.list.reorder*` messages
 * @position Read by List's reorder session (List/listReorderEngine.tsx), and
 *   by Lab collections through `@astryxdesign/core/internal/reorder-mode`, so a
 *   collection that runs its own reorder mode announces as a List does
 */

import english from '../i18n/generated-english/List/reorderMessages.generated';
import {registerEnglishFallback} from '../i18n/useComponentTranslator';
import type {TranslatorFn} from '../i18n/useTranslator';

registerEnglishFallback(english);

/** The strings a reorder session announces, from the translator. */
export interface ReorderMessages {
  /**
   * An item's place in reorder mode: its name, place and count. Also the
   * names of the items before and after it, null at the top or the end.
   */
  place: (
    label: string,
    position: number,
    total: number,
    previous: string | null,
    next: string | null,
  ) => string;
  /** A reorder mode move refused by the item that stays where it would go. */
  refused: (label: string) => string;
  /** An item's name when it shows no text: its place. */
  itemAt: (position: number) => string;
  /**
   * A reorder mode move the app did not apply by the end of the task: the
   * item's name. Without it, the item's unchanged place is announced.
   */
  notMoved?: (label: string) => string;
  /** Reorder mode ended: the item's name and its place. */
  modeDone: (label: string, position: number, total: number) => string;
  pickedUp: (position: number, total: number) => string;
  dropped: (position: number, total: number) => string;
  cancelled: (position: number, total: number) => string;
}

export function reorderMessagesFrom(t: TranslatorFn): ReorderMessages {
  return {
    place: (label, position, total, previous, next) =>
      previous == null
        ? t('@astryx.list.reorderPlaceTop', {label, position, total, next})
        : next == null
          ? t('@astryx.list.reorderPlaceEnd', {
              label,
              position,
              total,
              previous,
            })
          : t('@astryx.list.reorderPlace', {
              label,
              position,
              total,
              previous,
              next,
            }),
    refused: label => t('@astryx.list.reorderRefused', {label}),
    itemAt: position => t('@astryx.list.reorderItemAt', {position}),
    modeDone: (label, position, total) =>
      t('@astryx.list.reorderModeDone', {label, position, total}),
    pickedUp: (position, total) =>
      t('@astryx.list.reorderPickedUp', {position, total}),
    dropped: (position, total) =>
      t('@astryx.list.reorderDropped', {position, total}),
    cancelled: (position, total) =>
      t('@astryx.list.reorderCancelled', {position, total}),
  };
}
