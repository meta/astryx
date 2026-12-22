// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file typingLabel.ts
 * @input Uses Core's translator type and shared context
 * @output Exports typingLabel, the localized "… is typing" sentence, and
 *   TypingAnnouncedByOwnerContext, which silences an indicator inside a part
 *   that announces typing itself
 * @position Shared by ChatTypingIndicator and Comments, so a part that
 *   announces typing loads none of the indicator's code
 */

import type {TranslatorFn} from '@astryxdesign/core/i18n';
import {createSharedContext} from '@astryxdesign/core/internal/shared-context';

/**
 * Builds the status sentence for the people currently typing.
 *
 * Every phrase comes from the translation catalog, and the names themselves are
 * joined by `Intl.ListFormat` for the active locale rather than an English
 * "and". Three or more people collapse to the first name plus a translated
 * overflow phrase, which is then joined the same way — so the conjunction, the
 * separator, and their order all follow the locale instead of this file.
 */
export function typingLabel(
  names: string[] | undefined,
  t: TranslatorFn,
  listFormat: Intl.ListFormat,
): string | null {
  if (names == null || names.length === 0) {
    return null;
  }
  if (names.length === 1) {
    return t('@astryx.chatTypingIndicator.one', {name: names[0]});
  }
  const parts =
    names.length === 2
      ? [names[0], names[1]]
      : [
          names[0],
          t('@astryx.chatTypingIndicator.others', {count: names.length - 1}),
        ];
  return t('@astryx.chatTypingIndicator.many', {
    names: listFormat.format(parts),
  });
}

/**
 * True inside a part that announces who is typing itself, such as a comment
 * thread, so the indicator placed in it does not say the same words again.
 * Internal: not exported from the package.
 */
export const TypingAnnouncedByOwnerContext = createSharedContext<boolean>(
  'LabTypingAnnouncedByOwnerContext',
  1,
  false,
);
