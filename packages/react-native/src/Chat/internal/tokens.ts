// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Chat/internal/tokens.ts
 * @input A message string and the token definitions it may hold
 * @output `splitTokens`: the string as ordered text and token segments (no React)
 * @position ChatTokenizedText's matcher. core matches every non-empty token value literally; where values overlap at
 *   one position the longest wins, so "@astryx-docs" is not cut short by "@astryx". Unmatched text is kept exactly.
 */
import type {ChatComposerToken} from '../ChatComposerTokenElement.contract';

export type TokenSegment =
  | {readonly kind: 'text'; readonly text: string}
  | {readonly kind: 'token'; readonly token: ChatComposerToken};

export function splitTokens(
  text: string,
  tokens: ReadonlyArray<ChatComposerToken> | undefined,
): TokenSegment[] {
  const usable = (tokens ?? [])
    .filter(token => token.value !== '')
    .slice()
    .sort((x, y) => y.value.length - x.value.length);
  if (usable.length === 0 || text === '') {
    return [{kind: 'text', text}];
  }
  const segments: TokenSegment[] = [];
  // The unmatched text since the last token is `text[pending, index)`, copied once when a token or the end closes it
  // (never grown a character at a time).
  let pending = 0;
  let index = 0;
  while (index < text.length) {
    const match = usable.find(token => text.startsWith(token.value, index));
    if (match) {
      if (index > pending) {
        segments.push({kind: 'text', text: text.slice(pending, index)});
      }
      segments.push({kind: 'token', token: match});
      index += match.value.length;
      pending = index;
    } else {
      index += 1;
    }
  }
  if (pending < text.length || segments.length === 0) {
    segments.push({kind: 'text', text: text.slice(pending)});
  }
  return segments;
}
