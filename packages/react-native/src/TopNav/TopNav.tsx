// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TopNav — the product's navigation bar (core TopNav).
 * @input heading, startContent, children (alias for startContent), centerContent, endContent, label; id/isHidden
 * @output [heading] [start items, scrolling sideways when they do not fit, with a fade at each edge that has items out
 *   of view] [end]; with centerContent [heading + start]
 *   [centre] [end] on equal sides. Named by `label` (default "Top navigation"), read first as screen-reader-only text
 * @position AppShell `topNav`, or the top of a screen
 * RN/system control: RN `View` + a horizontal `ScrollView` for the start items; UINavigationBar / Android's top app bar
 *   belong to the app's navigator and cannot hold library slots. RN has no navigation landmark.
 * Insets: app-fed, through useInsets() only (DECISIONS B3); none inside a frame that owns them (AppShell, a fill
 *   Layout), else its top and sides. Provides its bar view to TopNavMegaMenu, whose wide panel spans the bar.
 */
import React from 'react';
import {Animated, View} from 'react-native';
import {OwnedScrollView} from '../internal/OwnedScrollView';
import type {HostInstance, LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useIsSafeAreaOwned} from '../Layout/internal/safeArea';
import {useInsets} from '../platform/insets';
import {useStackAtLargeText} from '../platform/useSystemSettings';
import {useAstryx} from '../theme/useAstryx';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import {TopNavBarContext, type TopNavBarValue} from './internal/context';
import {
  edgeFadeImage,
  stripOverflow,
  type StripExtent,
} from './internal/edgeFade';
import {useEdgeFades} from './internal/useEdgeFades';
import {TOP_NAV_CONTRACT, type TopNavCoreProps} from './TopNav.contract';
import {useTopNavStyles} from './TopNav.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';

export type TopNavProps = TopNavCoreProps & RNBaseProps;

const HIDDEN = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

const DEFAULT_LABEL = String(TOP_NAV_CONTRACT.core.label?.default ?? '');

const isPresent = (content: React.ReactNode) =>
  content !== undefined && content !== null && content !== false;

export function TopNav({
  heading,
  startContent,
  children,
  centerContent,
  endContent,
  label = DEFAULT_LABEL,
  ...base
}: TopNavProps): React.JSX.Element {
  useInspectable('TopNav', base);
  const s = useTopNavStyles();
  const a = useAstryx();
  const insets = useInsets();
  const isOwned = useIsSafeAreaOwned();
  const barRef = React.useRef<HostInstance>(null);
  const bar = React.useMemo<TopNavBarValue>(() => ({barRef}), []);
  const hasStart = isPresent(startContent) || isPresent(children);
  const start = hasStart ? (
    <>
      {startContent}
      {children}
    </>
  ) : null;
  const hasHeading = isPresent(heading);
  const hasEnd = isPresent(endContent);
  // Large text (AX1 and up) with centerContent: each side keeps its own width, the centre follows the start side and the
  // rest wraps, instead of two equal sides that squeeze the heading to a sliver (upstream-gaps: TopNav large text).
  const isStartLed = useStackAtLargeText();
  const {s2} = a.tokens.space;
  // The insets are physical; the bar's sides are logical (start = left in LTR).
  const insetStyle = isOwned
    ? null
    : {
        paddingTop: s2 + insets.top,
        paddingStart: s2 + (a.isRTL ? insets.right : insets.left),
        paddingEnd: s2 + (a.isRTL ? insets.left : insets.right),
      };
  // Start items that do not fit scroll sideways; a fade at each edge with items out of view shows there is more (a
  // touch screen has no hover arrows). The items stay elements in the scroll view, so a screen reader reaches them in
  // order (VoiceOver and TalkBack scroll a scroll view to the item they move to; not measured here). The widths are
  // layout (state); the offset is not: each fade's opacity follows it natively (internal/useEdgeFades).
  const [extent, setExtent] = React.useState<StripExtent>({
    viewport: 0,
    content: 0,
  });
  const setWidth = React.useCallback(
    (key: keyof StripExtent, value: number) => {
      setExtent(current =>
        current[key] === value ? current : {...current, [key]: value},
      );
    },
    [],
  );
  const overflow = stripOverflow(extent);
  const fades = useEdgeFades(overflow, a.tokens.space.s8, a.isRTL);
  const surface = s.fadeSurface.backgroundColor;
  const startFade =
    surface !== undefined
      ? edgeFadeImage(surface, 'start', a.isRTL)
      : undefined;
  const endFade =
    surface !== undefined ? edgeFadeImage(surface, 'end', a.isRTL) : undefined;
  // One style object per fade across renders (the bound opacity stays put when the bar re-renders).
  const startFadeStyle = React.useMemo(
    () => [s.fade.box, s.fade.start, {backgroundImage: startFade}, fades.start],
    [s.fade.box, s.fade.start, startFade, fades.start],
  );
  const endFadeStyle = React.useMemo(
    () => [s.fade.box, s.fade.end, {backgroundImage: endFade}, fades.end],
    [s.fade.box, s.fade.end, endFade, fades.end],
  );
  const baseProps = baseTargetProps(base);
  const testID = (part: string) =>
    base.id !== undefined ? {testID: `${base.id}-${part}`} : null;

  return (
    <View
      accessible={false}
      {...baseProps}
      ref={withInspectRef(baseProps, barRef)}
      style={[
        s.root,
        isStartLed && isPresent(centerContent) && s.startLed.root,
        insetStyle,
        baseProps.style,
      ]}>
      <VisuallyHidden>{label}</VisuallyHidden>
      <TopNavBarContext.Provider value={bar}>
        {isPresent(centerContent) ? (
          <>
            <View
              style={[s.side.start, isStartLed && s.startLed.start]}
              {...testID('start')}>
              {hasHeading ? <View style={s.sideHeading}>{heading}</View> : null}
              {hasStart ? <View style={s.items}>{start}</View> : null}
            </View>
            <View style={s.center} {...testID('center')}>
              {centerContent}
            </View>
            <View
              style={[s.side.end, isStartLed && s.startLed.end]}
              {...testID('end')}>
              {endContent}
            </View>
          </>
        ) : (
          <>
            {hasHeading ? (
              <View style={s.heading} {...testID('heading')}>
                {heading}
              </View>
            ) : null}
            {hasStart ? (
              <View style={s.start.scroll} {...testID('start-frame')}>
                <OwnedScrollView
                  ref={fades.ref}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={s.start.fill}
                  contentContainerStyle={s.start.content}
                  scrollEventThrottle={fades.scrollEventThrottle}
                  onLayout={(event: LayoutChangeEvent) =>
                    setWidth('viewport', event.nativeEvent.layout.width)
                  }
                  onContentSizeChange={width => setWidth('content', width)}
                  {...testID('start')}>
                  {start}
                </OwnedScrollView>
                {overflow > 0 && startFade ? (
                  <Animated.View
                    pointerEvents="none"
                    {...HIDDEN}
                    style={startFadeStyle}
                    {...testID('fade-start')}
                  />
                ) : null}
                {overflow > 0 && endFade ? (
                  <Animated.View
                    pointerEvents="none"
                    {...HIDDEN}
                    style={endFadeStyle}
                    {...testID('fade-end')}
                  />
                ) : null}
              </View>
            ) : (
              <View style={s.spacer} />
            )}
            {hasEnd ? (
              <View style={s.end} {...testID('end')}>
                {endContent}
              </View>
            ) : null}
          </>
        )}
      </TopNavBarContext.Provider>
    </View>
  );
}
TopNav.astryxPart = 'TopNav';
