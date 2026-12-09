// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pastedTextLabel.ts
 * @input Pasted text and the provider-bound translator
 * @output formatPastedTextLabel, the line and character count label;
 *   markPastedTextToken and isPastedTextToken, which identify the default token
 * @position Chat-internal helper shared by ChatPastedTextToken, the default
 *   token of useChatPasteAsToken, and ChatComposerInput, so the chip and the
 *   token read the same.
 */

import {registerEnglishFallback} from '../i18n/englishFallback';
import english from '../i18n/generated-english/Chat/pastedTextLabel.generated';
import type {TranslatorFn} from '../i18n/useTranslator';
import {sharedWeakSet} from '../utils/sharedRealm';
import type {ChatComposerToken} from './ChatComposerInput';

registerEnglishFallback(english);

/** The count label for pasted text: "240 chars", or "3 lines, 302 chars". */
export function formatPastedTextLabel(text: string, t: TranslatorFn): string {
  return t('@astryx.chat.pastedText.label', {
    lines: text.split('\n').length,
    chars: text.length,
  });
}

const pastedTextTokens = sharedWeakSet<ChatComposerToken>(
  'chat/pasted-text-label/pasted-text-tokens',
  1,
);

/**
 * Marks the default paste-as-token token. Only a marked token renders as the
 * expandable pasted-text chip; a token from a caller's toToken renders as the
 * caller built it.
 */
export function markPastedTextToken<T extends ChatComposerToken>(token: T): T {
  pastedTextTokens.add(token);
  return token;
}

export function isPastedTextToken(token: ChatComposerToken): boolean {
  return pastedTextTokens.has(token);
}
