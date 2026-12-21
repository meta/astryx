// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file textDirection.test.ts
 * @input Uses vitest, textDirectionProps
 * @output Unit tests for the plain-text direction rule
 * @position Testing; validates utils/textDirection.ts
 */

import {describe, it, expect} from 'vitest';
import {createElement, isValidElement} from 'react';
import {
  cutText,
  cutTextDirection,
  textDirectionProps,
  truncatedTextStyles,
  withTextDirection,
} from './textDirection';
import * as stylex from '@stylexjs/stylex';

describe('textDirectionProps', () => {
  it('lays out plain text with no right-to-left letter left to right', () => {
    for (const text of [
      'https://',
      '.com',
      '+3',
      '@alice',
      'C++',
      '#design',
      'Inbox',
      '',
    ]) {
      expect(textDirectionProps(text), text).toEqual({dir: 'ltr'});
    }
    expect(textDirectionProps(42)).toEqual({dir: 'ltr'});
  });

  it('leaves text with a right-to-left letter in the page direction', () => {
    for (const text of [
      'iPhone \u062c\u062f\u064a\u062f',
      'example.com \u0645\u0648\u0642\u0639',
      '\u05e9\u05dc\u05d5\u05dd',
      '\u0710\u0712',
      '\u0780\u0781',
      '\u07ca\u07cb',
      '\ufb50',
      // Samaritan and Adlam (a supplementary-plane script).
      '\u0800\u0801',
      '\u{1E900}\u{1E923}\u{1E924}!',
    ]) {
      expect(textDirectionProps(text), text).toEqual({});
    }
  });

  it('reads an invisible leading character as no right-to-left letter', () => {
    expect(textDirectionProps('\uFEFF+3')).toEqual({dir: 'ltr'});
    expect(textDirectionProps('\uFEFFhttps://')).toEqual({dir: 'ltr'});
    expect(textDirectionProps('\uFEFF\u05E9\u05DC\u05D5\u05DD')).toEqual({});
  });

  it('agrees with the shared classifier on the right-to-left mark and Arabic letter mark', () => {
    expect(textDirectionProps('\u200F+3')).toEqual({});
    expect(textDirectionProps('\u061C+3')).toEqual({});
  });

  it('leaves a rich node to its caller', () => {
    expect(textDirectionProps(null)).toEqual({});
    expect(textDirectionProps(undefined)).toEqual({});
    expect(textDirectionProps(['a', 'b'])).toEqual({});
  });
});

describe('withTextDirection', () => {
  it('puts plain left-to-right text in a dir="ltr" span', () => {
    const node = withTextDirection('https://');
    expect(isValidElement(node)).toBe(true);
    expect(node).toMatchObject({
      type: 'span',
      props: {dir: 'ltr', children: 'https://'},
    });
  });

  it('returns text with a right-to-left letter, an empty string and a rich node as they are', () => {
    expect(withTextDirection('\u05e9\u05dc\u05d5\u05dd')).toBe(
      '\u05e9\u05dc\u05d5\u05dd',
    );
    expect(withTextDirection('')).toBe('');
    const rich = createElement('b', null, 'bold');
    expect(withTextDirection(rich)).toBe(rich);
  });
});

describe('cutText', () => {
  const cut = stylex.create({label: {overflow: 'hidden'}});
  type SpanProps = {dir?: string; className?: string; children?: unknown};
  const props = (node: ReturnType<typeof cutText>) => node.props as SpanProps;

  it('gives plain left-to-right text its own direction and the page alignment', () => {
    const span = cutText('Monthly revenue', cut.label);
    expect(span.type).toBe('span');
    expect(props(span).dir).toBe('ltr');
    expect(props(span).className).toBe(
      stylex.props(cut.label, truncatedTextStyles.pageAlign).className,
    );
    expect(props(span).children).toBe('Monthly revenue');
  });

  it('gives right-to-left text its own direction, and leaves mixed text and a rich node alone', () => {
    expect(props(cutText('הכנסה חודשית', cut.label)).dir).toBe('rtl');
    expect(props(cutText('iPhone של דנה', cut.label)).dir).toBeUndefined();
    const rich = createElement('b', null, 'bold');
    const span = cutText(rich, cut.label);
    expect(props(span).dir).toBeUndefined();
    expect(props(span).className).toBe(stylex.props(cut.label).className);
  });
});

describe('cutTextDirection', () => {
  it("reads a cut label's direction from its own content, on any page", () => {
    expect(cutTextDirection('Monthly')).toEqual({dir: 'ltr'});
    expect(cutTextDirection(30)).toEqual({dir: 'ltr'});
    expect(cutTextDirection('C++')).toEqual({dir: 'ltr'});
    expect(cutTextDirection('חודשי')).toEqual({dir: 'rtl'});
    expect(cutTextDirection('דוח 2026')).toEqual({dir: 'rtl'});
    expect(cutTextDirection('تقرير شهري')).toEqual({dir: 'rtl'});
  });

  it('gives a label of strongly right-to-left digits rtl, so Button and the other cut labels keep its start', () => {
    expect(cutTextDirection('\u07C1\u07C2\u07C3')).toEqual({dir: 'rtl'});
    expect(cutTextDirection('\u{1E951}\u{1E952}')).toEqual({dir: 'rtl'});
    expect(cutTextDirection('\u{1EC71}\u{1EC72}')).toEqual({dir: 'rtl'});
    expect(cutTextDirection('١٬٢٣٤')).toEqual({dir: 'rtl'});
  });

  it('leaves a label that mixes both scripts to the page, as before', () => {
    expect(cutTextDirection('Invoice for שירה כהן')).toEqual({});
    expect(cutTextDirection('iPhone של דנה')).toEqual({});
    expect(cutTextDirection(createElement('b', null, 'bold'))).toEqual({});
  });
});
