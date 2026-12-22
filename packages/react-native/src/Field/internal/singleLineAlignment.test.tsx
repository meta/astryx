// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Input controls audit D1: iOS single-line text fields draw their value (and placeholder) vertically centred. React
 * Native turns a TextInput's `lineHeight` into a paragraph style that UITextField fills from the top (no baseline
 * offset on the input path), so the value sat 4.8 pt low under Neutral and the placeholder about half as low. Single-line
 * inputs carry no `lineHeight` on iOS; multiline inputs (UITextView) and Android keep the body leading. Test-renderer
 * facts (flattened styles); pixels are the capture script's.
 */
import React from 'react';
import {Platform} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../../test/render';
import {pointWithMouse} from '../../../test/tree';
import {DateInput} from '../../DateInput/DateInput';
import {NumberInput} from '../../NumberInput/NumberInput';
import {TextArea} from '../../TextArea/TextArea';
import {TextInput} from '../../TextInput/TextInput';
import {TimeInput} from '../../TimeInput/TimeInput';

function withOS<T>(os: 'ios' | 'android', run: () => T): T {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  try {
    return run();
  } finally {
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
}

const textInputs = (root: ReactTestInstance) =>
  root.findAll(node => (node.type as unknown) === 'TextInput');
const noop = () => undefined;

const singleLine: Array<[string, (value: string) => React.ReactElement]> = [
  [
    'TextInput',
    value => (
      <TextInput
        label="Name"
        value={value}
        onChange={noop}
        placeholder="Your name"
      />
    ),
  ],
  [
    'DateInput',
    value => <DateInput label="Due" value={value} onChange={noop} />,
  ],
  [
    'TimeInput',
    value => <TimeInput label="At" value={value} onChange={noop} />,
  ],
  [
    'NumberInput',
    value => (
      <NumberInput
        label="Size"
        value={value === '' ? Number.NaN : 50}
        onChange={noop}
        placeholder="0"
      />
    ),
  ],
];

/** The typed field (a mouse or trackpad seen on the field): the date family's touch field holds no TextInput. */
const typed = (
  element: React.ReactElement,
  options?: Parameters<typeof renderWithTheme>[1],
) => {
  const tree = renderWithTheme(element, options);
  pointWithMouse(tree.root);
  return tree;
};

describe('D1: single-line inputs are vertically centred on iOS', () => {
  it.each(singleLine)(
    '%s: no lineHeight on iOS with a value and with the placeholder showing, at 1× and a large text size',
    (_name, field) => {
      withOS('ios', () => {
        for (const value of [
          field === singleLine[1]![1]
            ? '2026-03-21'
            : field === singleLine[2]![1]
              ? '08:00'
              : 'Ada',
          '',
        ]) {
          for (const textScale of [1, 1.6]) {
            const [input] = textInputs(typed(field(value), {textScale}).root);
            const style = flattenedStyle(input!);
            expect(style.lineHeight).toBeUndefined();
            expect(style.fontSize).toBeGreaterThan(0);
          }
        }
      });
    },
  );

  it.each(singleLine)('%s: Android keeps the body leading', (_name, field) => {
    withOS('android', () => {
      const [input] = textInputs(typed(field('')).root);
      expect(flattenedStyle(input!).lineHeight).toBeGreaterThan(0);
    });
  });

  it('TextArea (multiline, UITextView) keeps the body leading on iOS', () => {
    withOS('ios', () => {
      const [input] = textInputs(
        renderWithTheme(<TextArea label="Notes" value="Hi" onChange={noop} />)
          .root,
      );
      expect(flattenedStyle(input!).lineHeight).toBeGreaterThan(0);
    });
  });
});
