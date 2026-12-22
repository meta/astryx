// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Section — a painted page region that groups related content (core Section).
 * @input variant, dividers, padding (+ inline/block and start/end edges), children; id/isHidden
 * @output a View with the variant background, borders on the chosen logical sides and token padding
 * @position settings groups, form sections, sidebar areas; Card is for discrete items
 * RN/system control: React Native `View`. A grouped list section (UITableView / Compose list) is a list row
 * container with its own insets and cannot hold arbitrary content, so it does not fit.
 * Composition: children render as given (words become body Text). It publishes itself as a block container to
 * B03's StackContext (full-bleed Divider/ScrollableArea reach its edges) and its padding to ContainerInsetContext
 * (a nested Layout's regions use it, as core describes).
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {textContent} from '../Layout/internal/content';
import {ColumnContainer, useLogicalPadding} from '../Layout/internal/spacing';
import {SPACE_STEPS, spaceValue} from '../Stack/Stack.styles';
import {useComponentOverrides} from '../theme/componentOverrides';
import {useAstryx} from '../theme/useAstryx';
import {useSectionStyles} from './Section.styles';
import type {SectionCoreProps} from './Section.contract';
import {ContainerInsetContext} from '../internal/containerInset';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type SectionProps = SectionCoreProps & RNBaseProps;

export function Section({
  variant = 'section',
  children,
  dividers,
  padding: paddingProp,
  paddingInline,
  paddingInlineStart,
  paddingInlineEnd,
  paddingBlock,
  paddingBlockStart,
  paddingBlockEnd,
  ...base
}: SectionProps): React.JSX.Element {
  useInspectable('Section', base, variant);
  const s = useSectionStyles();
  const a = useAstryx();
  // Theme component overrides (DECISIONS I13): the theme's section padding when the caller sets none (else step 4), and
  // any frame properties after the variant.
  const o = useComponentOverrides('Section', {variant});
  const {padding: themedPadding, ...themedFrame} = o.root ?? {};
  const themedStep =
    typeof themedPadding === 'number'
      ? SPACE_STEPS.find(
          candidate => spaceValue(a, candidate) === themedPadding,
        )
      : undefined;
  const padding = paddingProp ?? themedStep ?? 4;
  const {style, edges} = useLogicalPadding({
    padding,
    paddingInline,
    paddingInlineStart,
    paddingInlineEnd,
    paddingBlock,
    paddingBlockStart,
    paddingBlockEnd,
  });
  const sides = new Set(dividers ?? []);
  const baseProps = baseTargetProps(base);
  return (
    <View
      {...baseProps}
      style={[
        s.variant[variant],
        sides.has('top') && s.divider.top,
        sides.has('bottom') && s.divider.bottom,
        sides.has('start') && s.divider.start,
        sides.has('end') && s.divider.end,
        ...style,
        o.root && themedFrame,
        baseProps.style,
      ]}>
      <ContainerInsetContext.Provider value={padding}>
        <ColumnContainer edges={edges}>{textContent(children)}</ColumnContainer>
      </ContainerInsetContext.Provider>
    </View>
  );
}
