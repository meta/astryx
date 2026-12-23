// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Toolbar — a row of separately usable controls in start, center and end slots (core Toolbar).
 * @input label, startContent, centerContent, endContent, size, gap, variant, dividers; id/isHidden
 * @output A row View (not an element, no label on it) led by its name as a VisuallyHidden element (X5), then the
 *   slots; members stay their own elements and default to the toolbar's size
 * @position Above tables and lists, in panel headers, under a page title
 * RN/system control: none fits: iOS UIToolbar and Android's Toolbar are not bridged by RN core, and neither carries
 *   arbitrary members in three aligned slots. A View row; with centerContent the start and end slots share the
 *   remaining width equally so the center stays centred (core's 1fr auto 1fr grid).
 * Composition: SlotSizeContext gives members the toolbar's size as their default (core SizeContext); B03's row
 *   StackContext lets Buttons shrink in a narrow row. Members are not joined (core keeps gaps between them), so the
 *   connected-group context is not provided. Core's roving tabindex is keyboard-only (orientation is web-only here).
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {SlotSizeContext} from '../internal/size';
import {
  COMPACT_LABEL,
  CompactLabelContext,
} from '../Button/internal/labelLayout';
import {spaceValue} from '../Stack/Stack.styles';
import {
  StackContext,
  type StackContextValue,
} from '../Stack/internal/StackFrame';
import {useStackAtLargeText} from '../platform/useSystemSettings';
import {useAstryx} from '../theme/useAstryx';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import type {ToolbarCoreProps} from './Toolbar.contract';
import {useToolbarStyles} from './Toolbar.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {inspectTag} from '../platform/inspect/registry';

export type ToolbarProps = ToolbarCoreProps & RNBaseProps;

const ROW: StackContextValue = {
  flow: 'row',
  alignItems: 'center',
  padding: {start: 0, end: 0, top: 0, bottom: 0},
};

const isPresent = (content: React.ReactNode) =>
  content !== undefined && content !== null && content !== false;

export function Toolbar({
  label,
  startContent,
  centerContent,
  endContent,
  size = 'md',
  gap = 1,
  variant = 'transparent',
  dividers,
  id,
  isHidden,
  ...inspected
}: ToolbarProps): React.JSX.Element {
  const inspectBase = {
    ...inspectTag(inspected),
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('Toolbar', inspectBase, variant, size);
  const s = useToolbarStyles();
  const a = useAstryx();
  const spacing = {gap: spaceValue(a, gap)};
  const hasCenter = isPresent(centerContent);
  // Large text (AX1 and up): the start and end slots wrap onto lines of their own, and so do their members, instead of
  // squeezing the start words to a sliver (two-column layouts stack at this size; upstream-gaps: Toolbar large text).
  const wraps = useStackAtLargeText() && !hasCenter;
  const slot = (name: 'start' | 'center' | 'end', content: React.ReactNode) => (
    <View
      style={[
        s.slot,
        s.slots[hasCenter ? 'centered' : 'split'][name],
        wraps && s.wrapSlot,
        spacing,
      ]}
      {...(id !== undefined ? {testID: `${id}-${name}`} : null)}>
      {content}
    </View>
  );
  const baseProps = baseTargetProps(inspectBase);
  return (
    <View
      accessible={false}
      {...baseProps}
      style={[
        s.root,
        wraps && s.wrapRoot,
        s.size[size],
        s.variant[variant],
        ...(dividers ?? []).map(edge => s.divider[edge]),
        baseProps.style,
      ]}>
      <VisuallyHidden>{label}</VisuallyHidden>
      <SlotSizeContext.Provider value={size}>
        <StackContext.Provider value={ROW}>
          {/* Bar items keep one line, as iOS's bar button items do (Button/internal/labelLayout). */}
          <CompactLabelContext.Provider value={COMPACT_LABEL}>
            {isPresent(startContent) || hasCenter
              ? slot('start', startContent)
              : null}
            {hasCenter ? slot('center', centerContent) : null}
            {isPresent(endContent) || hasCenter
              ? slot('end', endContent)
              : null}
          </CompactLabelContext.Provider>
        </StackContext.Provider>
      </SlotSizeContext.Provider>
    </View>
  );
}
