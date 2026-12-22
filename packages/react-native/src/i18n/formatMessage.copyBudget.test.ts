// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Catalog templates fill in one regular expression pass (test/copyBudget.ts): no slice of the rest of the template per
 * placeholder, which Hermes would copy.
 */
import {charactersCopied} from '../../test/copyBudget';
import {formatMessage} from './strings';

describe('formatMessage — linear in the template', () => {
  it('copies under 3× a long template with thousands of placeholders', () => {
    const template = Array.from(
      {length: 5000},
      (_, k) => `{count} of {total} in {label} (${k}) {unknown}`,
    ).join(' · ');
    let out = '';
    expect(
      charactersCopied(
        () =>
          (out = formatMessage(template, {count: 2, total: 9, label: 'Inbox'})),
      ),
    ).toBeLessThan(3 * template.length);
    expect(out.startsWith('2 of 9 in Inbox (0) {unknown}')).toBe(true);
  });
});
