// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Unit tests for the inline-markdown tokenizer used by authored docs.
 *
 * Run: pnpm -F @astryxdesign/docsite test
 */

import {describe, it, expect} from 'vitest';
import {
  renderSwatches,
  swatchValue,
} from '../../../../packages/cli/foundation/doc-compiler/swatch.mjs';
import {
  tokenizeInline,
  tokenizeLinkLabel,
} from '../components/docs/inlineTokens';

describe('tokenizeInline', () => {
  it('returns a single text token for plain prose', () => {
    expect(tokenizeInline('just words')).toEqual([
      {type: 'text', value: 'just words'},
    ]);
  });

  it('returns nothing for an empty string', () => {
    expect(tokenizeInline('')).toEqual([]);
  });

  it('splits code spans out of the surrounding text', () => {
    expect(tokenizeInline('use `light-dark()` here')).toEqual([
      {type: 'text', value: 'use '},
      {type: 'code', value: 'light-dark()'},
      {type: 'text', value: ' here'},
    ]);
  });

  it('splits links out of the surrounding text', () => {
    expect(tokenizeInline('see [Button](/components/Button) now')).toEqual([
      {type: 'text', value: 'see '},
      {
        type: 'link',
        href: '/components/Button',
        label: 'Button',
        isCodeLabel: false,
      },
      {type: 'text', value: ' now'},
    ]);
  });

  it('marks a backticked link label as a code label and unwraps it', () => {
    expect(
      tokenizeInline('[`<InternationalizationProvider>`](/components/X)'),
    ).toEqual([
      {
        type: 'link',
        href: '/components/X',
        label: '<InternationalizationProvider>',
        isCodeLabel: true,
      },
    ]);
  });

  it('only treats a label as code when the whole label is one span', () => {
    expect(tokenizeInline('[the `Button` prop](/x)')).toEqual([
      {
        type: 'link',
        href: '/x',
        label: 'the `Button` prop',
        isCodeLabel: false,
      },
    ]);
  });

  it('handles a code span adjacent to a link', () => {
    expect(tokenizeInline('`a`[`b`](/c)')).toEqual([
      {type: 'code', value: 'a'},
      {type: 'link', href: '/c', label: 'b', isCodeLabel: true},
    ]);
  });

  it('keeps an unpaired backtick as literal text', () => {
    expect(tokenizeInline('a ` b')).toEqual([{type: 'text', value: 'a ` b'}]);
  });

  it('splits bold spans out of the surrounding text', () => {
    expect(tokenizeInline('click **Save** or **Email receipts**')).toEqual([
      {type: 'text', value: 'click '},
      {type: 'strong', value: 'Save'},
      {type: 'text', value: ' or '},
      {type: 'strong', value: 'Email receipts'},
    ]);
  });

  it('keeps unpaired asterisks and code spans with asterisks literal', () => {
    expect(tokenizeInline('a ** b and `/** @type */`')).toEqual([
      {type: 'text', value: 'a ** b and '},
      {type: 'code', value: '/** @type */'},
    ]);
  });

  it('splits a swatch tag out of the surrounding text', () => {
    expect(
      tokenizeInline(
        '{@swatch --color-data-gray-1 dark} Fill, {@swatch  --color-border  light } outline',
      ),
    ).toEqual([
      {type: 'swatch', token: '--color-data-gray-1', mode: 'dark'},
      {type: 'text', value: ' Fill, '},
      {type: 'swatch', token: '--color-border', mode: 'light'},
      {type: 'text', value: ' outline'},
    ]);
  });

  it('keeps a swatch tag in a code span as code', () => {
    expect(tokenizeInline('write `{@swatch --color-border light}`')).toEqual([
      {type: 'text', value: 'write '},
      {type: 'code', value: '{@swatch --color-border light}'},
    ]);
  });

  it('shows an escaped swatch tag as text with one @ fewer', () => {
    expect(tokenizeInline('or {@@swatch --color-border light}.')).toEqual([
      {type: 'text', value: 'or {@swatch --color-border light}.'},
    ]);
    expect(tokenizeInline('{@@@swatch x}')).toEqual([
      {type: 'text', value: '{@@swatch x}'},
    ]);
  });

  it('keeps a malformed swatch tag as text', () => {
    for (const text of [
      '{@swatch --color-border}',
      '{@swatch --color-border dim}',
      '{@swatch --color-border light extra}',
      '{@swatch --spacing-1 light}',
    ]) {
      expect(tokenizeInline(text)).toEqual([{type: 'text', value: text}]);
    }
  });

  it('keeps external and internal hrefs verbatim', () => {
    expect(
      tokenizeInline('[MDN](https://developer.mozilla.org/en-US/)'),
    ).toEqual([
      {
        type: 'link',
        href: 'https://developer.mozilla.org/en-US/',
        label: 'MDN',
        isCodeLabel: false,
      },
    ]);
  });

  it('keeps a swatch tag in a link label for the label to draw', () => {
    expect(
      tokenizeInline(
        'see [{@swatch --color-border dark} outline](/docs/color)',
      ),
    ).toEqual([
      {type: 'text', value: 'see '},
      {
        type: 'link',
        href: '/docs/color',
        label: '{@swatch --color-border dark} outline',
        isCodeLabel: false,
      },
    ]);
  });
});

describe('tokenizeLinkLabel', () => {
  it('splits each swatch tag out of the label', () => {
    expect(
      tokenizeLinkLabel(
        'the {@swatch --color-border dark} outline and {@swatch --color-text-primary light}',
      ),
    ).toEqual([
      {type: 'text', value: 'the '},
      {type: 'swatch', token: '--color-border', mode: 'dark'},
      {type: 'text', value: ' outline and '},
      {type: 'swatch', token: '--color-text-primary', mode: 'light'},
    ]);
  });

  it('shows an escaped tag in a label with one @ fewer', () => {
    expect(tokenizeLinkLabel('write {@@swatch --color-border dark}')).toEqual([
      {type: 'text', value: 'write {@swatch --color-border dark}'},
    ]);
  });

  it('keeps a code span in a label as written, a tag in it included', () => {
    expect(
      tokenizeLinkLabel('the `{@swatch --color-border dark}` tag'),
    ).toEqual([
      {type: 'text', value: 'the `{@swatch --color-border dark}` tag'},
    ]);
  });
});

describe('the tag parse', () => {
  // The CLI's own read is the oracle: each tag the page draws must be a tag
  // the CLI renders as its value, and each other text the CLI's text.
  const texts = [
    'Fill {@swatch --color-text-primary light}, then {@swatch --color-text-primary dark}.',
    '{@swatch   --color-border   dark   }',
    '{@swatch\t--color-border\tdark}',
    '{@swatch --color-border light extra}',
    '{@swatch --color-border}',
    '{@swatch --color-Border light}',
    '{@swatch --spacing-1 light}',
    '{@swatch--color-border light}',
    '{@swatch --color-border LIGHT}',
    '{@swatch --color-border light',
    'Escaped {@@swatch --color-border light} and {@@@swatch --color-border dark}.',
    '{@@swatch} alone, {@@@@swatch x}',
  ];

  it('matches the CLI on every tag and escape', () => {
    for (const text of texts) {
      const drawn = tokenizeInline(text)
        .map(token => {
          if (token.type === 'swatch') {
            const found = swatchValue(token.token, token.mode);
            return 'value' in found ? found.value : `<${token.token}>`;
          }
          return token.type === 'text' ? token.value : `<${token.type}>`;
        })
        .join('');
      expect(drawn, text).toBe(renderSwatches(text));
    }
  });
});
