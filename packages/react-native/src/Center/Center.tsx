// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Center — centres its content on one or both axes (core Center).
 * @input axis, padding (+ inline/block and start/end edges), isInline, children; id/isHidden
 * @output a flex row View that centres its children
 * @position empty states, loading screens, sign-in forms; Layout or AppShell for page structure
 *   — parts as wide as their content (Button, Spinner, Badge …) follow its centring on both axes, as in a centred stack.
 * RN/system control: React Native `View` flexbox (Yoga), the platform layout; no system "centre" view exists.
 * `horizontal` centres the row's main (inline) axis and `vertical` its cross (block) axis, as core does in
 * horizontal writing. Layout only: no role, no label; the content keeps its own names.
 * Composition: children render as given; words become body Text.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {textContent} from '../Layout/internal/content';
import {useLogicalPadding} from '../Layout/internal/spacing';
import {
  StackContext,
  type StackContextValue,
} from '../Stack/internal/StackFrame';
import {useCenterStyles} from './Center.styles';
import type {CenterCoreProps} from './Center.contract';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type CenterProps = CenterCoreProps & RNBaseProps;

export function Center({
  axis = 'both',
  padding,
  paddingInline,
  paddingInlineStart,
  paddingInlineEnd,
  paddingBlock,
  paddingBlockStart,
  paddingBlockEnd,
  isInline = false,
  children,
  ...base
}: CenterProps): React.JSX.Element {
  useInspectable('Center', base);
  const s = useCenterStyles();
  const {style, edges} = useLogicalPadding({
    padding,
    paddingInline,
    paddingInlineStart,
    paddingInlineEnd,
    paddingBlock,
    paddingBlockStart,
    paddingBlockEnd,
  });
  const {start, end, top, bottom} = edges;
  // A row that centres its cross axis tells the parts inside (StackContext), so a content-width part (Spinner, Button,
  // Badge …) does not hug itself to the top (Stack/internal/selfAlign). `horizontal` keeps the row's default stretch and
  // publishes no stack (null, never the stack around the Center): the parts hug there, as in a plain View.
  const stack = React.useMemo<StackContextValue | null>(
    () =>
      axis === 'horizontal'
        ? null
        : {
            flow: 'row',
            alignItems: 'center',
            padding: {start, end, top, bottom},
          },
    [axis, start, end, top, bottom],
  );
  const baseProps = baseTargetProps(base);
  return (
    <View
      {...baseProps}
      style={[
        s.root,
        s.axis[axis],
        isInline && s.inline,
        ...style,
        baseProps.style,
      ]}>
      <StackContext.Provider value={stack}>
        {textContent(children)}
      </StackContext.Provider>
    </View>
  );
}
