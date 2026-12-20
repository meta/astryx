// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TabList — a strip of tabs that switches between related views (core TabList).
 * @input value, onChange, size, layout, hasDivider, isFullBleed, overflow (+ library 'menu': a trailing More menu), children (Tab, TabMenu); id/isHidden
 * @output A View around a horizontally scrolling row (or a plain row) of tabs, an accent underline
 *   that slides to the selected tab (none under a tab-bar tab: a `fill` tab with an icon, labelled or icon-only), and
 *   an optional divider under the strip
 * @position Under a page or card header; at the bottom of a screen as a tab bar (`layout="fill"` with tab icons)
 * RN/system control: none fits: UITabBar / UISegmentedControl and Material TabRow / NavigationBar are not bridged by
 *   RN core and cannot hold a TabMenu or theme tokens. RN `ScrollView` scrolls an overflowing strip (no scroll
 *   indicator, the selected tab scrolled into view); the underline is an `Animated.View` that slides with the theme's
 *   motion (still under Reduce Motion); a selection change plays the `select` haptic moment (a no-op without a capabilities engine).
 * Overflow: `auto` scrolls a `hug` strip and keeps a `fill` strip to its width (tabs share it equally, labels
 *   truncate): the phone tab bar. Accessibility: the row that holds the tabs (kept a native view) is the tab list:
 *   role `tablist` on Android, no trait on iOS (React Native 0.88 maps `tablist` to no iOS trait, and the tab-bar
 *   trait made UIKit treat its tabs unevenly in the simulator inspection); tabs expose their selected state and their place in the value. No nav landmark or aria-current; core's `role` is web-only.
 * Composition: TabListContext for Tab and TabMenu; isFullBleed cancels the padding of the
 *   B03 stack it sits in (as Divider does) and pads back by what the edge tabs do not supply.
 */
import React from 'react';
import {Animated, View} from 'react-native';
import {OwnedScrollView} from '../internal/OwnedScrollView';
import {MoreMenu} from '../MoreMenu/MoreMenu';
import {useStrings} from '../i18n/strings';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewInstance,
} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {withPositions} from '../internal/composition';
import {tabListRole} from '../internal/platformRoles';
import {useHaptics} from '../platform/haptics';
import {useMotion} from '../platform/useMotion';
import {useParentStack} from '../Stack/internal/StackFrame';
import {useAstryx} from '../theme/useAstryx';
import {
  sameTabLayout,
  TabListContext,
  type TabLayout,
  type TabListContextValue,
} from './internal/context';
import type {TabListCoreProps} from './TabList.contract';
import {TAB_INDICATOR_HEIGHT, useTabListStyles} from './TabList.styles';
import {NativeCapsule} from '../internal/nativeCapsule';
import {USE_NATIVE_DRIVER} from '../internal/nativeDriver';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type TabListProps = TabListCoreProps & RNBaseProps;

export function TabList({
  value,
  onChange,
  size = 'md',
  layout = 'hug',
  hasDivider = false,
  isFullBleed = false,
  overflow = 'auto',
  children,
  ...base
}: TabListProps): React.JSX.Element {
  useInspectable('TabList', base, undefined, size);
  const s = useTabListStyles();
  const a = useAstryx();
  const motion = useMotion();
  const haptics = useHaptics();
  const strings = useStrings();
  const stack = useParentStack();
  useControlledWarning('TabList', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });

  const [layouts, setLayouts] = React.useState<
    Readonly<Record<string, TabLayout>>
  >({});
  const reportLayout = React.useCallback(
    (key: string, next: TabLayout | null) => {
      setLayouts(current => {
        if (sameTabLayout(current[key], next)) {
          return current;
        }
        const copy = {...current};
        if (next === null) {
          delete copy[key];
        } else {
          copy[key] = next;
        }
        return copy;
      });
    },
    [],
  );
  const latest = React.useRef({value, onChange});
  latest.current = {value, onChange};
  const select = React.useCallback(
    (next: string) => {
      if (next !== latest.current.value) {
        haptics.select();
      }
      latest.current.onChange(next);
    },
    [haptics],
  );
  // overflow 'menu' (library value; demo-board gap): tabs that do not fit move into a trailing More menu.
  const isMenu = overflow === 'menu';
  const [available, setAvailable] = React.useState<number | null>(null);
  const [moreWidth, setMoreWidth] = React.useState(MORE_ESTIMATE);
  const entries = isMenu ? tabEntries(children) : [];
  // Parts that stay in the row (TabMenu reports its layout under its own value) are reserved before the tabs fit.
  const entryValues = new Set(entries.map(entry => entry.value));
  const fixedWidth = Object.entries(layouts).reduce(
    (sum, [key, item]) =>
      entryValues.has(key) ? sum : sum + item.width + a.tokens.space.s0_5,
    0,
  );
  const collapsedValues =
    isMenu && available !== null
      ? collapseTabs(
          entries.map(entry => ({
            value: entry.value,
            width: layouts[entry.value]?.width,
          })),
          available,
          moreWidth,
          a.tokens.space.s0_5,
          value,
          fixedWidth,
        )
      : [];
  React.useEffect(() => {
    if (__DEV__ && isMenu && layout === 'fill') {
      console.warn(
        "Astryx: TabList overflow 'menu' measures each tab's natural width; with layout 'fill' the tabs share the strip, so nothing collapses. Use layout 'hug'.",
      );
    }
  }, [isMenu, layout]);
  const collapsedKey = collapsedValues.join('\u0000');
  const collapsed = React.useMemo(
    () => new Set(collapsedKey === '' ? [] : collapsedKey.split('\u0000')),
    [collapsedKey],
  );
  const entryKey = entries.map(entry => entry.value).join('\u0000');
  const shownPositions = React.useMemo(() => {
    const shown =
      entryKey === ''
        ? []
        : entryKey.split('\u0000').filter(v => !collapsed.has(v));
    const count = shown.length + (collapsed.size > 0 ? 1 : 0);
    return new Map(shown.map((v, index) => [v, {index, count}]));
  }, [entryKey, collapsed]);
  const context = React.useMemo<TabListContextValue>(
    () => ({
      value,
      select,
      size,
      layout,
      reportLayout,
      ...(isMenu ? {collapsed, shownPositions} : null),
    }),
    [
      value,
      select,
      size,
      layout,
      reportLayout,
      isMenu,
      collapsed,
      shownPositions,
    ],
  );

  // Row width (for the logical indicator offset under RTL), the scroll viewport and offset.
  const [rowWidth, setRowWidth] = React.useState(0);
  const viewport = React.useRef({width: 0, offset: 0});
  // The viewport width as state too: the tabs often report their layout before the scroll view does, so the
  // scroll-into-view below must run again once the viewport is known (a selected tab past the edge on mount).
  const [viewportWidth, setViewportWidth] = React.useState(0);
  const scrollRef = React.useRef<ScrollViewInstance>(null);
  const isScrolling =
    overflow === 'scroll' || (overflow === 'auto' && layout === 'hug');

  const selected = layouts[value];
  const start = React.useRef(new Animated.Value(0)).current;
  const width = React.useRef(new Animated.Value(0)).current;
  const placed = React.useRef(false);
  /** The value the strip last checked scroll-into-view for (null before the first check). */
  const scrolledFor = React.useRef<string | null>(null);
  /** The viewport width the strip was last placed for. */
  const placedWidth = React.useRef(0);
  /** The row's width (the scroll content), so a resize can clamp the remembered offset as the native view does. */
  const rowWidthRef = React.useRef(0);
  // The indicator's logical start (from the row's start edge) and width; NativeCapsule follows the reading direction.
  const target =
    selected === undefined
      ? null
      : {
          start: a.isRTL ? rowWidth - selected.x - selected.width : selected.x,
          width: selected.width,
        };
  React.useEffect(
    () => {
      if (target === null) {
        return undefined;
      }
      if (!placed.current || motion.duration === 0) {
        start.setValue(target.start);
        width.setValue(target.width);
        placed.current = true;
        return undefined;
      }
      // On the native driver (transforms only: NativeCapsule), so the slide keeps pace while the new panel mounts.
      const timing = (node: Animated.Value, toValue: number) =>
        Animated.timing(node, {
          toValue,
          duration: motion.duration,
          easing: motion.easing,
          useNativeDriver: USE_NATIVE_DRIVER,
        });
      const slide = Animated.parallel([
        timing(start, target.start),
        timing(width, target.width),
      ]);
      slide.start();
      return () => slide.stop();
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      target?.start,
      target?.width,
      motion.duration,
      motion.easing,
      start,
      width,
    ],
  );

  // Keep the selected tab in view (core: "the selected tab is always scrolled back into view").
  React.useEffect(
    () => {
      if (!isScrolling || selected === undefined || viewportWidth === 0) {
        return;
      }
      const {offset} = viewport.current;
      const end = selected.x + selected.width;
      const next =
        selected.x < offset
          ? selected.x
          : end > offset + viewportWidth
            ? end - viewportWidth
            : offset;
      const isNewSelection =
        scrolledFor.current !== null && scrolledFor.current !== value;
      scrolledFor.current = value;
      // A changed viewport re-places the strip even when the remembered offset already looks right: the native view may
      // have moved its offset with the resize and sent no scroll event (a doc-site stage measures its example at two widths).
      const isResized = placedWidth.current !== viewportWidth;
      placedWidth.current = viewportWidth;
      if (next === offset && !isResized) {
        return;
      }
      // A new selection slides into view; placing the strip (mounting, or its viewport changing) jumps.
      scrollRef.current?.scrollTo({
        x: Math.max(0, next),
        animated: isNewSelection && !isResized && motion.duration > 0,
      });
      // Remember where it was sent: a scroll to where the view already rests sends no scroll event (iOS
      // `scrollToOffset:animated:` returns early), and right to left the strip rests at the range, not at the 0 the
      // offset starts from, so the next selection would measure from the wrong place.
      viewport.current.offset = Math.max(0, next);
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [isScrolling, selected, viewportWidth, motion.duration],
  );

  const bleedStart = isFullBleed && stack ? stack.padding.start : 0;
  const bleedEnd = isFullBleed && stack ? stack.padding.end : 0;
  const bleed =
    isFullBleed && stack
      ? {marginStart: -bleedStart, marginEnd: -bleedEnd}
      : null;
  // The edge tabs already supply their own inline padding (Tab.styles: `space.s3`); pad back only the rest.
  const tabInset = a.tokens.space.s3;
  const padBack =
    isFullBleed && stack
      ? {
          paddingStart: Math.max(0, bleedStart - tabInset),
          paddingEnd: Math.max(0, bleedEnd - tabInset),
        }
      : null;
  const showIndicator = selected !== undefined && !selected.isStacked;

  const row = (
    <View
      collapsable={false}
      accessibilityRole={tabListRole()}
      style={[s.row, isScrolling && s.scrollContent, padBack]}
      onLayout={(event: LayoutChangeEvent) => {
        rowWidthRef.current = event.nativeEvent.layout.width;
        setRowWidth(event.nativeEvent.layout.width);
      }}
      {...(base.id !== undefined ? {testID: `${base.id}-row`} : null)}>
      {withPositions(children)}
      {showIndicator ? (
        <NativeCapsule
          axis="x"
          offset={start}
          length={width}
          thickness={TAB_INDICATOR_HEIGHT}
          color={s.indicator.backgroundColor}
          isRTL={a.isRTL}
          style={s.indicator}
          {...(base.id !== undefined ? {testID: `${base.id}-indicator`} : null)}
        />
      ) : null}
    </View>
  );
  const baseProps = baseTargetProps(base);
  return (
    <TabListContext.Provider value={context}>
      <View
        {...baseProps}
        style={[
          s.root,
          hasDivider && s.divider,
          overflow === 'visible' ? s.visible : s.clipped,
          bleed,
          isMenu && s.menuRoot,
          baseProps.style,
        ]}
        {...(isMenu
          ? {
              onLayout: (event: LayoutChangeEvent) =>
                setAvailable(event.nativeEvent.layout.width),
            }
          : null)}>
        {isMenu ? (
          <>
            <View style={s.menuRow}>{row}</View>
            {collapsedValues.length > 0 ? (
              <View
                style={s.menuTrigger}
                onLayout={(event: LayoutChangeEvent) =>
                  setMoreWidth(event.nativeEvent.layout.width)
                }>
                <MoreMenu
                  label={strings.more}
                  alignment="end"
                  items={entries
                    .filter(entry => collapsed.has(entry.value))
                    .map(entry => ({
                      label: entry.label,
                      onClick: () => select(entry.value),
                    }))}
                  {...(base.id !== undefined ? {id: `${base.id}-more`} : null)}
                />
              </View>
            ) : null}
          </>
        ) : isScrolling ? (
          <OwnedScrollView
            ref={scrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={s.scroll}
            contentContainerStyle={s.scrollContent}
            scrollEventThrottle={16}
            onLayout={(event: LayoutChangeEvent) => {
              const seen = event.nativeEvent.layout.width;
              viewport.current.width = seen;
              viewport.current.offset = Math.min(
                viewport.current.offset,
                Math.max(0, rowWidthRef.current - seen),
              );
              setViewportWidth(seen);
            }}
            onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) => {
              viewport.current.offset = event.nativeEvent.contentOffset.x;
            }}
            {...(base.id !== undefined ? {testID: `${base.id}-scroll`} : null)}>
            {row}
          </OwnedScrollView>
        ) : (
          row
        )}
      </View>
    </TabListContext.Provider>
  );
}

/** The More trigger's width before it is measured (an icon button). */
const MORE_ESTIMATE = 44;

/** The Tab children (value + label) in order; TabMenu and other parts are left out of the menu. */
function tabEntries(
  children: React.ReactNode,
): Array<{value: string; label: string}> {
  const out: Array<{value: string; label: string}> = [];
  React.Children.forEach(children, child => {
    if (!React.isValidElement(child)) {
      return;
    }
    const props = child.props as {value?: unknown; label?: unknown};
    if (
      (child.type as {astryxPart?: string}).astryxPart === 'Tab' &&
      typeof props.value === 'string' &&
      typeof props.label === 'string'
    ) {
      out.push({value: props.value, label: props.label});
    }
  });
  return out;
}

/**
 * The tab values that move into the More menu: none while every tab fits (or a width is unmeasured); otherwise the
 * tail that does not fit beside the More trigger, with the selected tab always kept in the row (it takes the last
 * kept slot when it would have collapsed).
 */
export function collapseTabs(
  tabs: ReadonlyArray<{value: string; width: number | undefined}>,
  available: number,
  moreWidth: number,
  gap: number,
  selected: string,
  fixedWidth = 0,
): string[] {
  if (tabs.some(tab => tab.width === undefined)) {
    return [];
  }
  const widths = tabs.map(tab => tab.width ?? 0);
  const total =
    fixedWidth +
    widths.reduce((sum, w) => sum + w, 0) +
    gap * Math.max(0, tabs.length - 1);
  if (total <= available) {
    return [];
  }
  // Room for the tabs beside the More trigger and the always-shown parts (TabMenu).
  const room = available - moreWidth - fixedWidth;
  const usedBy = (kept: readonly number[]) =>
    kept.reduce((sum, index) => sum + (widths[index] ?? 0), 0) +
    gap * kept.length;
  const kept: number[] = [];
  for (let index = 0; index < tabs.length; index += 1) {
    if (usedBy([...kept, index]) > room) {
      break;
    }
    kept.push(index);
  }
  const selectedIndex = tabs.findIndex(tab => tab.value === selected);
  if (selectedIndex >= 0 && !kept.includes(selectedIndex)) {
    kept.push(selectedIndex);
    // The selected tab stays: drop kept tabs from the end (never the selected one) until the row fits again.
    while (usedBy(kept) > room && kept.length > 1) {
      const drop = kept
        .slice()
        .reverse()
        .find(index => index !== selectedIndex);
      if (drop === undefined) {
        break;
      }
      kept.splice(kept.indexOf(drop), 1);
    }
  }
  return tabs.filter((_, index) => !kept.includes(index)).map(tab => tab.value);
}
