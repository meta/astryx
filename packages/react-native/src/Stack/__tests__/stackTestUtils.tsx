// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Stack/__tests__/stackTestUtils.tsx
 * @input A stack element rendered with `id="stack"`
 * @output The resolved theme, the stack host and its flattened style; a probe for StackContext
 * @position Test helper shared by the Stack, StackItem, HStack and VStack tests (imported by *.test.tsx only).
 */
import React from 'react';
import {StyleSheet} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../../test/render';
import {findByTestID} from '../../../test/tree';
import {useAstryx, type Astryx} from '../../theme/useAstryx';
import {useParentStack, type StackContextValue} from '../internal/StackFrame';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

/** Captures the StackContext a child sees. */
export function ContextProbe({
  onValue,
}: {
  onValue: (value: StackContextValue | null) => void;
}) {
  onValue(useParentStack());
  return null;
}

export function renderStack(
  node: React.ReactElement,
  id = 'stack',
): {host: ReactTestInstance; style: Record<string, unknown>; a: Astryx} {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  const host = findByTestID(tree.root, id);
  const raw = host.props.contentContainerStyle ?? host.props.style;
  return {
    host,
    style: (StyleSheet.flatten(raw) ?? {}) as Record<string, unknown>,
    a: a as Astryx,
  };
}
