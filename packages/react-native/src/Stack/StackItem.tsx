// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * StackItem — one child of a stack that changes how it takes space (core StackItem).
 * @input size ('static' | 'fill'), crossAlignSelf, isScrollable, children; id/isHidden
 * @output a View (a vertical ScrollView when isScrollable) with the item's flex rules
 * @position directly inside Stack, HStack or VStack
 * RN/system control: React Native `View` flex item (Yoga); `ScrollView` for isScrollable, which with
 * size="fill" is a complete scroll region (the min-size reset is applied).
 * Composition: part of the Stack group (`astryxPart`); its content sees no parent stack (a plain column).
 */
import React from 'react';
import {ScrollView, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {StackContext} from './internal/StackFrame';
import type {StackItemCoreProps} from './StackItem.contract';
import {useStackItemStyles} from './StackItem.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {KEYBOARD_PERSIST_TAPS} from '../internal/scroll/keyboardTaps';

export type StackItemProps = StackItemCoreProps & RNBaseProps;

export function StackItem({
  size = 'static',
  isScrollable = false,
  crossAlignSelf,
  children,
  ...base
}: StackItemProps): React.JSX.Element {
  useInspectable('StackItem', base, undefined, size);
  const s = useStackItemStyles();
  const baseProps = baseTargetProps(base);
  const style = [
    s.size[size],
    crossAlignSelf !== undefined && s.crossAlignSelf[crossAlignSelf],
    baseProps.style,
  ];
  // The item's own box is a plain column: parts inside it must not follow the outer stack's flow.
  const content = (
    <StackContext.Provider value={null}>{children}</StackContext.Provider>
  );
  return isScrollable ? (
    <ScrollView {...KEYBOARD_PERSIST_TAPS} {...baseProps} style={style}>
      {content}
    </ScrollView>
  ) : (
    <View {...baseProps} style={style}>
      {content}
    </View>
  );
}
StackItem.astryxPart = 'StackItem';
