// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatTokenizedText's matcher copies each run of text once (test/copyBudget.ts). It once grew the text between tokens a
 * character at a time with `+=`, which this count cannot see (it counts `slice`/`substring`/`substr` only): these tests
 * guard against a slice-per-character or slice-the-rest regression, and the device run of the chat-tokenized-text scaling
 * case is the evidence for the matcher as a whole.
 */
import {charactersCopied} from '../../../test/copyBudget';
import {splitTokens} from './tokens';

describe('splitTokens — linear in the message', () => {
  const TOKENS = [
    {value: '@astryx-docs', label: 'Astryx docs'},
    {value: '@astryx', label: 'Astryx'},
  ];

  it('copies under 3× a 200,000-character message with thousands of tokens', () => {
    const message = Array.from(
      {length: 5000},
      (_, k) => `hello @astryx-docs and @astryx with words ${k} `,
    ).join('');
    let segments: ReturnType<typeof splitTokens> = [];
    expect(
      charactersCopied(() => (segments = splitTokens(message, TOKENS))),
    ).toBeLessThan(3 * message.length);
    expect(segments.filter(segment => segment.kind === 'token')).toHaveLength(
      10_000,
    );
  });

  it('copies a message with no token once', () => {
    const message = 'plain words '.repeat(20_000);
    expect(
      charactersCopied(() => splitTokens(message, TOKENS)),
    ).toBeLessThanOrEqual(message.length);
  });
});
