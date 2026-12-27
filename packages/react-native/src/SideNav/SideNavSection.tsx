// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SideNavSection — a titled group of side-nav items (core SideNavSection).
 * @input title, subtitle, children, endContent, isHeaderHidden; id/isHidden
 * @output A column: a header row (title as a heading, subtitle, end content) and the items; isHeaderHidden (and the
 *   collapsed rail) keep the title for screen readers only, the rail drawing a hairline in its place
 * @position In SideNav's children, between groups of SideNavItems
 * RN/system control: a `View` (no system section header for a side bar in RN core); the title is RN `Text` with role
 *   header so screen readers can jump between sections.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {textRamp} from '../theme/typography';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import {isPresent, useSideNavContext} from './internal/context';
import type {SideNavSectionCoreProps} from './SideNavSection.contract';
import {useSideNavSectionStyles} from './SideNavSection.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type SideNavSectionProps = SideNavSectionCoreProps & RNBaseProps;

export function SideNavSection({
  title,
  subtitle,
  children,
  endContent,
  isHeaderHidden = false,
  ...base
}: SideNavSectionProps): React.JSX.Element {
  useInspectable('SideNavSection', base);
  const s = useSideNavSectionStyles();
  const nav = useSideNavContext();
  const isRail = nav?.isCollapsed === true;
  const baseProps = baseTargetProps(base);
  const hiddenHeader = isHeaderHidden || isRail;
  return (
    <View accessible={false} {...baseProps} style={[s.root, baseProps.style]}>
      {hiddenHeader ? (
        <>
          <VisuallyHidden>
            {subtitle !== undefined ? `${title}\n${subtitle}` : title}
          </VisuallyHidden>
          {isRail && !isHeaderHidden ? <View style={s.railRule} /> : null}
        </>
      ) : (
        <View style={s.header}>
          <View style={s.titles}>
            <RNText
              style={s.title}
              accessibilityRole="header"
              numberOfLines={1}
              ellipsizeMode="tail"
              {...textRamp('supporting')}>
              {title}
            </RNText>
            {subtitle !== undefined ? (
              <RNText
                style={s.subtitle}
                numberOfLines={2}
                ellipsizeMode="tail"
                {...textRamp('supporting')}>
                {subtitle}
              </RNText>
            ) : null}
          </View>
          {isPresent(endContent) ? endContent : null}
        </View>
      )}
      {children}
    </View>
  );
}
SideNavSection.astryxPart = 'SideNavSection';
