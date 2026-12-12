// Copyright (c) Meta Platforms, Inc. and affiliates.

// SyntaxTheme draws nothing itself. `useSyntaxBlockStyles` styles the code preview its examples render;
// `useSyntaxTokenStyles` turns the resolved syntax colours (useSyntaxColors) into one text style per role,
// and is what a code component (CodeBlock, Markdown) uses to colour its spans.
import {useMemo} from 'react';
import {StyleSheet} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {useSyntaxColors} from './SyntaxTheme';
import type {SyntaxThemeDefinition} from './syntaxTypes';
import {textStyle} from './typography';

export const useSyntaxBlockStyles = createStyles(a => ({
  block: {
    borderRadius: a.tokens.radius.inner,
    paddingHorizontal: a.tokens.space.s3,
    paddingVertical: a.tokens.space.s2,
    borderColor: a.border(),
    borderWidth: a.tokens.size.borderWidth,
  },
  code: textStyle(a, 'code'),
}));

export function useSyntaxTokenStyles() {
  const colors = useSyntaxColors();
  return useMemo(
    () =>
      StyleSheet.create({
        keyword: {color: colors.keyword},
        string: {color: colors.string},
        comment: {color: colors.comment},
        number: {color: colors.number},
        function: {color: colors.function},
        type: {color: colors.type},
        variable: {color: colors.variable},
        operator: {color: colors.operator},
        constant: {color: colors.constant},
        tag: {color: colors.tag},
        attribute: {color: colors.attribute},
        property: {color: colors.property},
        punctuation: {color: colors.punctuation},
        background: {backgroundColor: colors.background},
        added: {backgroundColor: colors.added},
        removed: {backgroundColor: colors.removed},
        diffHeader: {backgroundColor: colors['diff-header']},
        addedMarker: {color: colors['added-marker']},
        removedMarker: {color: colors['removed-marker']},
      }),
    [colors],
  );
}

/** A custom definition with light/dark pairs, used by the examples (colours live in this styles file). */
export const EXAMPLE_CUSTOM_SYNTAX_THEME: SyntaxThemeDefinition = {
  name: 'example-custom',
  tokens: {
    keyword: ['#7a2e8eff', '#e0a8f0ff'],
    string: ['#1f6f3aff', '#9fe0b0ff'],
    comment: ['#6b6b6bff', '#a0a0a0ff'],
    number: ['#9a4a00ff', '#ffc08aff'],
    function: ['#0b4f9cff', '#9cc8ffff'],
    type: ['#7a2e8eff', '#e0a8f0ff'],
    variable: ['#1b1b1bff', '#f1f1f1ff'],
    operator: ['#6b6b6bff', '#a0a0a0ff'],
    constant: ['#9a4a00ff', '#ffc08aff'],
    tag: ['#9c1020ff', '#ffb0a8ff'],
    attribute: ['#6a5000ff', '#f0d070ff'],
    property: ['#005e52ff', '#90d8c8ff'],
    punctuation: ['#6b6b6bff', '#a0a0a0ff'],
    background: ['#ffffffff', '#141414ff'],
  },
};
