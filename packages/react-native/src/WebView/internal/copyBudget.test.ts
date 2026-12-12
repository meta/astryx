// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * WebContent's fallback text: whole-document regular expression passes, never a slice of the rest per tag
 * (test/copyBudget.ts; Hermes copies a string slice).
 */
import {charactersCopied} from '../../../test/copyBudget';
import {htmlToText} from './htmlToText';

describe('htmlToText — linear in the document', () => {
  it('copies under 3× a 300,000-character document', () => {
    const html = Array.from(
      {length: 5000},
      (_, k) =>
        `<p>Paragraph ${k} &amp; <b>bold</b> &#x41;<br/>more</p><ul><li>item ${k}</li></ul>`,
    ).join('');
    expect(charactersCopied(() => htmlToText(html))).toBeLessThan(
      3 * html.length,
    );
  });
});
