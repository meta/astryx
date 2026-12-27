// Copyright (c) Meta Platforms, Inc. and affiliates.

/** The code preview SyntaxTheme's examples render (private); stands in for CodeBlock until it ships. */
import React from 'react';
import {Text, View} from 'react-native';
import {
  useSyntaxBlockStyles,
  useSyntaxTokenStyles,
} from '../SyntaxTheme.styles';
import type {SyntaxTokenKey} from '../syntaxTypes';
import {textRamp} from '../typography';

/** One line of code: each part in its syntax role's colour. */
export function CodeSample({
  parts,
}: {
  parts: ReadonlyArray<readonly [SyntaxTokenKey, string]>;
}): React.JSX.Element {
  const s = useSyntaxBlockStyles();
  const token = useSyntaxTokenStyles();
  return (
    <View style={[s.block, token.background]}>
      <Text style={s.code} {...textRamp('code')}>
        {parts.map(([role, words], index) => (
          <Text key={index} style={token[role]}>
            {words}
          </Text>
        ))}
      </Text>
    </View>
  );
}
