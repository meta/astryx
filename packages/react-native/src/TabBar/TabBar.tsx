// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TabBar — the tab bar an app draws with any router (or none), on the chrome glass; the floating pill is its own look.
 * @input TabBarItem children (value, label, icon, selectedIcon, badge: a count, a short string or "dot", badgeLabel,
 *   aria-disabled), value, onChange, onReselect, moreValue, label (default "Tabs"), layout ("pill", "system"), accessory
 *   (an IconButton, drawn as the glass circle), accessoryEdge, bottomAccessory (a BottomAccessory), minimize ("never",
 *   "onScrollDown"), scrollSource, placement ("screen", "inline"), isVisible, onHeightChange, onLongPress; id/isHidden.
 * @output iOS: a 62 pt glass pill of tabs (glyph over a 10 pt label; the selected tab on a pressed-overlay capsule),
 *   centred, with the accessory as a 62 pt glass circle at one edge (past five tabs: the first four and More), both in one glass group; with the platform's glass view
 *   the tabs sit inside the glass (interactive glass responds to their presses). `layout="system"`: the pill spans the
 *   width. Minimized (the screen's scroll, `minimize`): the pill holds the selected tab's glyph alone (pressing it
 *   expands the bar), the bottom accessory inline beside it; with GlassView the pill's glass springs to each layout
 *   (`animatesLayout`), a real morph inside the group. The bottom accessory sits above the bar otherwise. Android:
 *   Material 3's navigation bar (equal tabs, the selected glyph in a neutral active indicator) with the accessory as a
 *   floating action button; `minimize` slides the bar away as the content scrolls down and back on the way up (native
 *   driver), settling shown or away when the scroll rests part-way. Out of sight, a part is inert (InertView: no keyboard focus, touch or accessibility tree): the tabs and the
 *   bottom accessory while hidden or wholly scrolled away, the floating action button while hidden or faded away
 *   (Reduce Motion); the slide leaves the button's lane on screen. A tab list named by `label`: tabs with the selected
 *   state, a badge read as the tab's value; on iOS each tab and the accessory show the large content viewer (the label
 *   keeps its size, as the system bar's does).
 * @position the foot of a screen (`placement="screen"`: laid over its parent's bottom, clear of the home indicator, the
 *   content scrolling under it; a navigator's `tabBar` render prop returns `TabBar.ForNavigation`), or in flow
 *   (`inline`)
 * RN/system control: UITabBar (a router's native tabs) cannot hold a separate circle beside the pill and is the
 *   system's to draw; this bar is drawn on the library's chrome glass (GlassSurface / GlassGroup: the platform's glass
 *   and glass container, iOS 26 UIGlassEffect / UIGlassContainerEffect), as a SwiftUI app does with a
 *   GlassEffectContainer. Android: Material 3's NavigationBar pattern, drawn (not bridged).
 * Composition: each tab and the accessory press through the library's Pressable. Hiding (`isVisible={false}`) slides the
 *   bar down on the native driver (fades under Reduce Motion). Minimize never runs while a screen reader is on (every tab
 *   stays reachable); under Reduce Motion the minimized layout swaps without the spring.
 * Accessibility: a held tab (`onLongPress`) and a held accessory are never gesture-only — each carries the standard
 *   `longpress` action (TalkBack's long click; a VoiceOver custom action) running the same handler, beside any actions
 *   the accessory names.
 */
import React from 'react';
import {
  Animated,
  StyleSheet,
  Text as RNText,
  View,
  useWindowDimensions,
} from 'react-native';
import type {
  AccessibilityActionEvent,
  AccessibilityActionInfo,
  ColorValue,
  LayoutChangeEvent,
} from 'react-native';
import {BottomAccessoryPlacementContext} from '../BottomAccessory/BottomAccessory';
import type {RNBaseProps} from '../contract/base';
import {useStrings} from '../i18n/strings';
import {formatNumber} from '../i18n/numbers';
import {Icon} from '../Icon/Icon';
import {baseTargetProps} from '../internal/base';
import {TabTintContext} from '../internal/barTint';
import {IconFrameContext} from '../internal/iconFrame';
import {CoreSizeScope} from '../internal/mobileSizing';
import {SurroundingText} from '../internal/surroundingText';
import {
  GlassGroup,
  GlassSurface,
  useGlassPaint,
} from '../platform/capabilities/GlassSurface';
import {
  useChromeScroll,
  useChromeScrollState,
  useWarnUnfedChromeScroll,
} from '../platform/chromeScroll';
import {
  FootBarAwayContext,
  FootBarReportContext,
} from './internal/footBarReport';
import {useClaimBottomAccessory} from './internal/bottomAccessoryClaim';
import {isIOS} from '../platform/constants';
import {useInsets} from '../platform/insets';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {Pressable} from '../platform/Pressable';
import {useMotion} from '../platform/useMotion';
import {useScreenReaderEnabled} from '../platform/useSystemSettings';
import type {ColorValue as TokenColor} from '../theme/generated/Tokens';
import {useAstryx} from '../theme/useAstryx';
import type {IconName} from '../icons/registry';
import type {ResolvedChromeConfig} from '../platform/chromeConfig';
import type {
  TabBarAccessory,
  TabBarCoreProps,
  TabBarItemData,
  TabBarItemProps,
  TabBarMinimize,
} from './TabBar.contract';
import {
  IOS_TAB_BADGE,
  M3_FAB,
  M3_GLYPH,
  M3_TAB_BADGE,
  PILL_HEIGHT,
  TAB_GLYPH,
  TAB_MIN_WIDTH,
  useTabBarStyles,
} from './TabBar.styles';
import {floatingTabBarFoot} from './internal/foot';
import {InertView} from '../../platform/src/focus/InertView';
import {useHideOnScroll} from './internal/hiddenOnScroll';
import {pressHandler} from '../internal/pressProps';
import type {TabBarInternalProps} from './internal/dataProps';

export type TabBarProps = TabBarCoreProps & RNBaseProps;

/** A tab as the bar draws it: an `items` entry, or a `<TabBarItem>` read into one (an icon element, a string badge). */
type TabSpec = Omit<TabBarItemData, 'icon' | 'badge'> & {
  readonly icon: IconName | React.ReactElement;
  readonly selectedIcon?: IconName | React.ReactElement | undefined;
  readonly badge?: 'dot' | number | string | undefined;
};

/** The action circle as the bar draws it: the object form, or an `<IconButton>` read into one (an icon element too). */
type AccessorySpec = Omit<TabBarAccessory, 'icon'> & {
  readonly icon: IconName | React.ReactElement;
};

/** The bar's drawing: normalized tabs, selection and action circle. */
type TabBarViewProps = Omit<
  TabBarCoreProps,
  | 'children'
  | 'value'
  | 'onChange'
  | 'onReselect'
  | 'moreValue'
  | 'items'
  | 'selectedKey'
  | 'onSelect'
  | 'label'
  | 'accessory'
> &
  RNBaseProps & {
    items: readonly TabSpec[];
    selectedKey: string;
    onSelect: (key: string) => void;
    label: string;
    accessory?: AccessorySpec | undefined;
  };

/** Whether a badge shows: none for undefined, 0 (as an app clears badgeValue) or an empty string. */
function hasBadge(badge: TabSpec['badge']): badge is 'dot' | number | string {
  return badge !== undefined && badge !== 0 && badge !== '';
}

/** Whether the bar is minimized for a scroll state (pure: tested without a renderer). */
export function isTabBarMinimized(
  minimize: TabBarMinimize,
  state: {direction: 'up' | 'down'; isAtTop: boolean},
  expandedByPress: boolean,
): boolean {
  if (minimize === 'never' || expandedByPress || state.isAtTop) {
    return false;
  }
  return minimize === 'onScrollDown'
    ? state.direction === 'down'
    : state.direction === 'up';
}

function TabBarView({
  items,
  selectedKey,
  onSelect,
  label,
  layout = 'pill',
  accessory,
  accessoryEdge = 'end',
  bottomAccessory,
  minimize = 'never',
  scrollSource,
  placement = 'screen',
  isVisible = true,
  onHeightChange,
  onLongPress,
  dot,
  tabsId,
  ...base
}: TabBarViewProps): React.JSX.Element {
  const s = useTabBarStyles();
  const a = useAstryx();
  const strings = useStrings();
  const insets = useInsets();
  const motion = useMotion();
  const {fontScale, width: windowWidth} = useWindowDimensions();
  const baseProps = baseTargetProps(base);
  const ios = isIOS();
  const isScreen = placement === 'screen';
  const foot = isScreen
    ? ios
      ? floatingTabBarFoot(insets.bottom, a.tokens.space.s4)
      : insets.bottom
    : 0;
  // Over a screen the tabs also clear the window's side insets (a vertical status bar or bar column on a window that
  // resizes while the app runs, a landscape notch); the Android bar's background keeps spanning the whole edge.
  const sideLeft = isScreen ? insets.left : 0;
  const sideRight = isScreen ? insets.right : 0;
  // The tabs' room comes from the bar's own measured width (a split view's column, a sheet; padding included), the
  // window's until measured, less the side insets the bar pads.
  const [barWidth, setBarWidth] = React.useState<number | null>(null);
  const width = (barWidth ?? windowWidth) - sideLeft - sideRight;
  const glass = useGlassPaint();

  // Minimize: the screen's scroll direction (JavaScript state, changes only at a turn); never with a screen reader.
  const ownScroll = useChromeScroll();
  useWarnUnfedChromeScroll(
    'TabBar',
    minimize === 'never' || scrollSource !== undefined,
  );
  const source = scrollSource ?? ownScroll;
  const screenReader = useScreenReaderEnabled();
  const follows = minimize !== 'never' && !screenReader;
  const scrollState = useChromeScrollState(follows && ios ? source : null);
  const [expandedByPress, setExpandedByPress] = React.useState(false);
  // A press expands the bar until the content turns again.
  React.useEffect(
    () => setExpandedByPress(false),
    [scrollState.direction, scrollState.isAtTop],
  );
  const isMinimized =
    ios && follows && isTabBarMinimized(minimize, scrollState, expandedByPress);

  // Hiding: 0 shown, 1 hidden; on the native driver. The travel is the bar's measured height.
  const [hidden] = React.useState(() => new Animated.Value(isVisible ? 0 : 1));
  const [height, setHeight] = React.useState(PILL_HEIGHT + foot);
  React.useEffect(() => {
    Animated.timing(hidden, {
      toValue: isVisible ? 0 : 1,
      duration: motion.duration,
      easing: motion.easing,
      useNativeDriver: true,
      isInteraction: false,
    }).start();
  }, [hidden, isVisible, motion.duration, motion.easing]);
  // Android: hide on scroll (Material 3), the offset's diffClamp on the native driver. A scroll that rests part-way
  // settles the bar shown or away. JavaScript reads whether the bar is wholly away: it then leaves keyboard focus.
  const {value: scrolledAway, isAway: isScrolledAway} = useHideOnScroll(
    !ios && follows ? source : null,
    height,
    motion,
  );
  const tabsInert = !isVisible || isScrolledAway;
  const latest = React.useRef(onHeightChange);
  latest.current = onHeightChange;
  // Over a screen the bar reports its height (foot included; 0 while hidden) to the drawn tabs view around it, which
  // passes it to every tab screen's bottom inset: laid out absolutely, its container measures nothing.
  // Minimized (iOS, on scroll), it keeps reporting the expanded height: the screens' inset never moves mid-scroll (a
  // size change while minimized — rotation, a text size — reaches them when the bar expands again).
  // Under the router's drawn tabs view, a bar that draws a bottom accessory is its only owner: the view docks no copy.
  useClaimBottomAccessory(
    bottomAccessory !== undefined && bottomAccessory !== null,
  );
  const reportFoot = React.useContext(FootBarReportContext);
  const expandedHeight = React.useRef(height);
  React.useEffect(() => {
    if (!isMinimized) {
      expandedHeight.current = height;
    }
    if (isScreen && reportFoot !== null) {
      reportFoot(isVisible ? expandedHeight.current : 0);
    }
  }, [isScreen, reportFoot, isVisible, isMinimized, height]);
  React.useEffect(() => {
    if (!isScreen || reportFoot === null) {
      return undefined;
    }
    return () => reportFoot(null);
  }, [isScreen, reportFoot]);
  // Wholly scrolled away (Android), the bar covers nothing: the view passes that to the screens' useTabBarHeight().
  const reportAway = React.useContext(FootBarAwayContext);
  React.useEffect(() => {
    if (!isScreen || reportAway === null) {
      return undefined;
    }
    reportAway(isScrolledAway);
    return undefined;
  }, [isScreen, reportAway, isScrolledAway]);
  React.useEffect(() => {
    if (!isScreen || reportAway === null) {
      return undefined;
    }
    return () => reportAway(false);
  }, [isScreen, reportAway]);
  // Android's floating action button sits in a lane on top of the bar's own frame (styles `m3FabLane`); the bar's height
  // (reported, the hide travel) leaves it out.
  const fabLane =
    !ios && accessory !== undefined ? M3_FAB + a.tokens.space.s4 : 0;
  const onLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      const next = Math.round(event.nativeEvent.layout.height) - fabLane;
      const nextWidth = Math.round(event.nativeEvent.layout.width);
      setHeight(next);
      setBarWidth(previous => (previous === nextWidth ? previous : nextWidth));
      latest.current?.(next);
    },
    [fabLane],
  );
  // Hidden plus scrolled away (Android), 0 → 2; one value for the transform and the fade.
  const away = React.useMemo(
    () =>
      (scrolledAway !== null
        ? Animated.add(hidden, scrolledAway)
        : hidden) as Animated.Value,
    [hidden, scrolledAway],
  );
  // Built once per height and motion setting (a new interpolation each render re-attaches the animated node).
  const moved = React.useMemo(
    () =>
      motion.reduced
        ? null
        : {
            transform: [
              {
                translateY: away.interpolate({
                  inputRange: [0, 1, 2],
                  outputRange: [0, height, height],
                  extrapolate: 'clamp',
                }),
              },
            ],
          },
    [away, height, motion.reduced],
  );
  // The fade belongs to hiding (`isVisible`), and to every hide under Reduce Motion (no slide then). Android's scroll-away
  // only slides: the bar and the bottom accessory above it move together, opaque at every offset (Material 3's bottom
  // bars on scroll: translated by their height, never faded), so a partial reveal never leaves a translucent accessory.
  const faded = React.useMemo(() => {
    const fades = motion.reduced ? away : hidden;
    return {
      opacity: fades.interpolate({
        inputRange: [0, motion.reduced ? 1 : 0.6, 1, 2],
        outputRange: [1, motion.reduced ? 0 : 1, 0, 0],
        extrapolate: 'clamp',
      }),
    };
  }, [away, hidden, motion.reduced]);
  const isShown = isVisible;

  const id = base.id;
  // The navigator's tab tints (the drawn default tab bar's tabBarActiveTintColor / tabBarInactiveTintColor): the
  // selected tab's glyph and label, the others'; unset, the theme's ink.
  const tabTint = React.useContext(TabTintContext);
  const tabInk = (item: TabSpec) =>
    tabTint === undefined
      ? undefined
      : item.key === selectedKey
        ? tabTint.active
        : tabTint.inactive;
  // A count of 0 or an empty string shows no badge (as an app clears badgeValue), and reads no value.
  const badgeWords = (item: TabSpec) =>
    !hasBadge(item.badge)
      ? undefined
      : (item.badgeLabel ??
        (item.badge === 'dot'
          ? strings.badgeNew
          : typeof item.badge === 'string'
            ? item.badge
            : formatNumber(strings, item.badge)));
  const glyph = (item: TabSpec) => {
    // The glyph keeps the system bar's size at every text size (the large content viewer is the way to read it).
    const ink = tabInk(item);
    const glyphSource =
      item.key === selectedKey && item.selectedIcon !== undefined
        ? item.selectedIcon
        : item.icon;
    const size = ios ? 'md' : 'lg';
    const color = ink !== undefined ? 'inherit' : 'primary';
    const drawnIcon = (
      <IconFrameContext.Provider value={ios ? TAB_GLYPH : M3_GLYPH}>
        {tabGlyph(glyphSource, size, color)}
      </IconFrameContext.Provider>
    );
    const icon =
      ink !== undefined ? (
        <SurroundingText color={ink as TokenColor}>{drawnIcon}</SurroundingText>
      ) : (
        drawnIcon
      );
    if (!hasBadge(item.badge)) {
      return icon;
    }
    if (item.badge === 'dot' && dot !== undefined) {
      // The app's dot: its tone, size and surface ring, its top trailing corner on the glyph's, then moved by the offset.
      const side = dot.size ?? 10;
      const offset = dot.offset ?? {x: 0, y: 0};
      return (
        <View>
          {icon}
          <View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            {...(item.badgeId !== undefined ? {testID: item.badgeId} : null)}
            style={[
              s.dot,
              {
                width: side,
                height: side,
                borderRadius: side / 2,
                borderWidth: dot.ring ?? 0,
                backgroundColor:
                  dot.tone === 'accent'
                    ? a.tokens.color.accent
                    : a.tokens.color.iconInfo,
                top: offset.y,
                end: -offset.x,
              },
            ]}
          />
        </View>
      );
    }
    if (ios) {
      // iOS: UITabBar's own badge (IOS_TAB_BADGE) in every theme: top trailing, overlapping the icon, the theme's
      // negative colour; a dot is UIKit's empty badge (a full circle, no words). Read as the tab's value, not on its own.
      const drawn =
        IOS_TAB_BADGE.wordsSize *
        Math.min(
          Math.max(a.textScale, 1),
          IOS_TAB_BADGE.maxWordsSize / IOS_TAB_BADGE.wordsSize,
        );
      const height = IOS_TAB_BADGE.height(drawn);
      const words =
        item.badge === 'dot'
          ? null
          : typeof item.badge === 'string'
            ? item.badge
            : item.badge > 99
              ? formatNumber(strings, 99) + '+'
              : formatNumber(strings, item.badge);
      // Drawn at UIKit's size whatever the window's font scale (divided out, as the tab label is).
      const unscale = fontScale > 0 ? fontScale : 1;
      const wordsStyle = {
        fontSize: drawn / unscale,
        lineHeight: height / unscale,
      };
      return (
        <View style={s.badgedGlyph}>
          {icon}
          {/* A zero-width anchor on the icon's trailing edge (whatever the icon view's width): the badge starts 5 pt back
              inside it, as UIKit's does for every icon, and mirrors in RTL. */}
          <View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[s.iosBadgeAnchor, {top: -IOS_TAB_BADGE.rise}]}>
            <View
              {...(item.badgeId !== undefined ? {testID: item.badgeId} : null)}
              style={[
                s.iosBadge,
                {
                  marginStart: -IOS_TAB_BADGE.overlap,
                  height,
                  minWidth: height,
                  borderRadius: height / 2,
                },
                words === null && {width: height, paddingHorizontal: 0},
                item.badgeColor !== undefined && {
                  backgroundColor: item.badgeColor,
                },
              ]}>
              {words !== null ? (
                <RNText
                  style={[
                    s.iosBadgeWords,
                    wordsStyle,
                    item.badgeTextColor !== undefined && {
                      color: item.badgeTextColor,
                    },
                  ]}>
                  {words}
                </RNText>
              ) : null}
            </View>
          </View>
        </View>
      );
    }
    // Android: Material 3's navigation-bar badge (BadgeDrawable): the theme's error colour with its on-colour, a 6 dp dot
    // for an empty badge, a 16 dp pill with 11 sp medium words otherwise ("999+" past 999), at the icon's top end; the
    // glyph stays centred in its tab.
    const m3Words =
      item.badge === 'dot'
        ? null
        : typeof item.badge === 'string'
          ? item.badge
          : item.badge > 999
            ? formatNumber(strings, 999) + '+'
            : formatNumber(strings, item.badge);
    // In sp, as BadgeDrawable's LabelSmall: the words grow with the system font size and the pill with them (16 dp a floor).
    const m3WordsStyle = {
      fontSize: M3_TAB_BADGE.wordsSize,
      lineHeight: M3_TAB_BADGE.height,
    };
    return (
      <View style={s.badgedGlyph}>
        {icon}
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            s.iosBadgeAnchor,
            {
              top:
                m3Words === null ? -M3_TAB_BADGE.dotRise : -M3_TAB_BADGE.rise,
            },
          ]}>
          <View
            {...(item.badgeId !== undefined ? {testID: item.badgeId} : null)}
            style={[
              m3Words === null
                ? [s.m3BadgeDot, {marginStart: -M3_TAB_BADGE.dotOverlap}]
                : [s.m3Badge, {marginStart: -M3_TAB_BADGE.overlap}],
              item.badgeColor !== undefined && {
                backgroundColor: item.badgeColor,
              },
            ]}>
            {m3Words !== null ? (
              <RNText
                style={[
                  s.m3BadgeWords,
                  m3WordsStyle,
                  item.badgeTextColor !== undefined && {
                    color: item.badgeTextColor,
                  },
                ]}>
                {m3Words}
              </RNText>
            ) : null}
          </View>
        </View>
      </View>
    );
  };
  // The label keeps its size at every text size on iOS (the system bar's 10 pt; the large content viewer shows it). The
  // library's source rules forbid maxFontSizeMultiplier and allowFontScaling={false}; dividing by the window's
  // fontScale draws the same size (as Avatar's initials and Button's capped label do).
  const fixedLabel =
    ios && fontScale > 0 && typeof s.label.fontSize === 'number'
      ? {fontSize: s.label.fontSize / fontScale}
      : null;

  // iOS pill: the room the pill has in the window (less the edges, the accessory and the pill's own padding).
  // Over a screen the pill is centred with the accessory at one edge, so it keeps clear of that circle on both sides.
  const beside = accessory !== undefined ? PILL_HEIGHT + a.tokens.space.s2 : 0;
  const room =
    width -
    a.tokens.space.s4 * 2 -
    (isScreen ? beside * 2 : beside) -
    a.tokens.space.s1 * 2;
  // Each tab takes at most its share of that room (a long label truncates), and at least 84 pt where that fits.
  const share =
    items.length > 0 ? Math.max(0, Math.floor(room / items.length)) : 0;
  const tabWidth =
    layout === 'system'
      ? s.systemTab
      : {maxWidth: share, minWidth: Math.min(TAB_MIN_WIDTH, share)};
  // Minimized: the selected tab alone (the first tab when the selection names none).
  const selectedItem = items.find(item => item.key === selectedKey) ?? items[0];
  const shown = isMinimized
    ? selectedItem !== undefined
      ? [selectedItem]
      : []
    : items;
  const holdActions = React.useMemo(
    () => longPressActions(strings.holdAction),
    [strings.holdAction],
  );
  const tab = (item: TabSpec) => {
    const isSelected = item.key === selectedKey;
    const isDisabled = item.isDisabled === true;
    const words = badgeWords(item);
    return (
      <Pressable
        key={item.key}
        // Minimized, the selected tab alone expands the bar (as iOS 26's minimized bar does).
        onPress={
          isMinimized
            ? () => setExpandedByPress(true)
            : () => onSelect(item.key)
        }
        {...(onLongPress !== undefined && !isMinimized
          ? {
              onLongPress: () => onLongPress(item.key),
              // The hold's screen-reader path: the standard `longpress` action runs the same handler.
              accessibilityActions: holdActions,
              onAccessibilityAction: (event: AccessibilityActionEvent) => {
                if (event.nativeEvent.actionName === 'longpress') {
                  onLongPress(item.key);
                }
              },
            }
          : null)}
        disabled={isDisabled}
        accessibilityRole="tab"
        accessibilityLabel={item.accessibilityLabel ?? item.label}
        accessibilityState={{selected: isSelected, disabled: isDisabled}}
        aria-selected={isSelected}
        {...(words !== undefined ? {accessibilityValue: {text: words}} : null)}
        {...(ios
          ? {
              accessibilityShowsLargeContentViewer: true,
              accessibilityLargeContentTitle: item.label,
            }
          : null)}
        {...(item.id !== undefined
          ? {testID: item.id}
          : id !== undefined
            ? {testID: `${id}-tab-${item.key}`}
            : null)}
        style={
          ios
            ? [
                s.tab,
                isMinimized ? s.minimizedTab : tabWidth,
                isSelected && s.selected,
                isDisabled && s.disabled,
              ]
            : [s.m3Tab, isDisabled && s.disabled]
        }>
        {ios ? (
          <>
            {glyph(item)}
            {isMinimized ? null : (
              <RNText
                style={[
                  s.label,
                  fixedLabel,
                  tabInk(item) !== undefined && {color: tabInk(item)},
                ]}
                numberOfLines={1}>
                {item.label}
              </RNText>
            )}
          </>
        ) : (
          <>
            {/* The selected pill is a layer of its own under the glyph: a badged glyph's anchor reaches past the
                indicator's frame, and the pill's full corners must not depend on what the glyph draws. */}
            <View style={s.m3Indicator}>
              {isSelected ? (
                <View
                  pointerEvents="none"
                  style={[s.m3IndicatorFill, s.selected]}
                  {...(id !== undefined
                    ? {testID: `${id}-indicator-${item.key}`}
                    : null)}
                />
              ) : null}
              {glyph(item)}
            </View>
            <RNText
              style={[
                s.m3Label,
                isSelected && s.m3LabelSelected,
                tabInk(item) !== undefined && {color: tabInk(item)},
              ]}
              numberOfLines={1}>
              {item.label}
            </RNText>
          </>
        )}
      </Pressable>
    );
  };

  const accessoryGlyph =
    accessory !== undefined ? (
      <IconFrameContext.Provider value={M3_GLYPH}>
        {tabGlyph(accessory.icon, 'lg', 'primary')}
      </IconFrameContext.Provider>
    ) : null;
  // Over a screen in the pill layout the circle is laid over one end of the centred row; in a row (inline, system,
  // minimized) it sits in flow.
  const overRow = isScreen && layout === 'pill' && !isMinimized;
  const accessoryButton =
    accessory !== undefined ? (
      <Pressable
        onPress={pressHandler(accessory.onPress, accessory.onClick)}
        {...(accessory.onLongPress !== undefined
          ? {onLongPress: accessory.onLongPress}
          : null)}
        accessibilityRole="button"
        accessibilityLabel={accessory.label}
        {...(accessory.accessibilityHint !== undefined
          ? {accessibilityHint: accessory.accessibilityHint}
          : null)}
        {...accessoryActionProps(accessory, strings.holdAction)}
        {...(ios
          ? {
              accessibilityShowsLargeContentViewer: true,
              accessibilityLargeContentTitle: accessory.label,
            }
          : null)}
        {...(accessory.id !== undefined
          ? {testID: accessory.id}
          : id !== undefined
            ? {testID: `${id}-accessory`}
            : null)}
        style={
          ios
            ? [
                s.accessory,
                overRow && [
                  s.accessoryOver,
                  accessoryEdge === 'start' ? s.accessoryStart : s.accessoryEnd,
                ],
              ]
            : [
                s.m3Fab,
                accessoryEdge === 'start' ? s.accessoryStart : s.accessoryEnd,
              ]
        }>
        {ios ? (
          // The glyph inside the circle's glass, so interactive glass responds to the press (GlassSurface).
          <GlassSurface
            paintState={glass}
            cornerRadius={PILL_HEIGHT / 2}
            isInteractive
            opaqueStyle={s.opaqueShadow}
            style={[StyleSheet.absoluteFill, s.accessoryGlass]}
            {...(id !== undefined ? {testID: `${id}-accessory-glass`} : null)}>
            {accessoryGlyph}
          </GlassSurface>
        ) : (
          accessoryGlyph
        )}
      </Pressable>
    ) : null;

  // In the root's whole frame, so the button keeps the place it is laid out at from the root's top.
  const fab =
    accessoryButton !== null && !ios ? (
      <InertView
        inert={!isShown || (motion.reduced && isScrolledAway)}
        activePointerEvents="box-none"
        style={StyleSheet.absoluteFill}>
        {accessoryButton}
      </InertView>
    ) : null;

  const tabListProps = {
    accessibilityRole: 'tablist' as const,
    accessibilityLabel: label,
    ...(tabsId !== undefined
      ? {testID: tabsId}
      : id !== undefined
        ? {testID: `${id}-tabs`}
        : null),
  };
  // iOS: the tabs inside the pill's glass (GlassSurface: with the platform's glass view the glass responds to the tabs'
  // presses, and springs to each new layout when minimizing); Android: Material 3's bar.
  const tabs = ios ? (
    <GlassSurface
      {...tabListProps}
      paintState={glass}
      cornerRadius={PILL_HEIGHT / 2}
      isInteractive
      animatesLayout={minimize !== 'never' && !motion.reduced}
      opaqueStyle={s.opaqueShadow}
      style={[s.pill, layout === 'system' && !isMinimized && s.systemPill]}>
      {shown.map(tab)}
    </GlassSurface>
  ) : (
    <View
      {...tabListProps}
      style={[
        s.m3Bar,
        {paddingBottom: foot, paddingLeft: sideLeft, paddingRight: sideRight},
      ]}>
      {items.map(tab)}
    </View>
  );

  const extra =
    bottomAccessory !== undefined && bottomAccessory !== null ? (
      <BottomAccessoryPlacementContext.Provider
        value={isMinimized ? 'inline' : 'expanded'}>
        <View
          pointerEvents="box-none"
          style={
            isMinimized
              ? s.accessoryInline
              : ios
                ? [
                    s.accessoryAbove,
                    layout === 'system' && s.accessoryAboveFlush,
                  ]
                : s.m3AccessoryAbove
          }
          {...(id !== undefined ? {testID: `${id}-bottom-accessory`} : null)}>
          <CoreSizeScope>{bottomAccessory}</CoreSizeScope>
        </View>
      </BottomAccessoryPlacementContext.Provider>
    ) : null;

  // iOS: one wrapping row holds the accessory, the tabs and the bottom accessory in every state, so the bottom accessory
  // moves between its line above the bar (expanded: the full width) and its place beside the minimized pill without
  // remounting (one parent, keyed children reordered).
  const groupStyle = [
    s.groupRow,
    isMinimized
      ? s.minimizedRow
      : layout === 'system'
        ? s.systemRow
        : isScreen
          ? s.group
          : s.groupInline,
  ];
  const startKeyed =
    accessoryEdge === 'start' && accessoryButton !== null ? (
      <React.Fragment key="accessory">{accessoryButton}</React.Fragment>
    ) : null;
  const endKeyed =
    accessoryEdge === 'end' && accessoryButton !== null ? (
      <React.Fragment key="accessory">{accessoryButton}</React.Fragment>
    ) : null;
  const tabsKeyed = <React.Fragment key="tabs">{tabs}</React.Fragment>;
  const extraKeyed =
    extra !== null ? (
      <React.Fragment key="bottom-accessory">{extra}</React.Fragment>
    ) : null;
  // Reading order follows the screen: expanded, the bottom accessory above, then a leading circle, the tabs, a trailing
  // circle; minimized, the bottom accessory between the pill and a trailing circle.
  const groupChildren = isMinimized
    ? [startKeyed, tabsKeyed, extraKeyed, endKeyed]
    : [extraKeyed, startKeyed, tabsKeyed, endKeyed];
  return (
    <Animated.View
      {...baseProps}
      onLayout={onLayout}
      pointerEvents={isShown ? 'box-none' : 'none'}
      {...(isShown
        ? null
        : {
            'aria-hidden': true,
            accessibilityElementsHidden: true,
            importantForAccessibility: 'no-hide-descendants' as const,
          })}
      style={[
        s.root,
        isScreen && s.screen,
        ios && {
          paddingBottom: foot,
          paddingLeft: sideLeft,
          paddingRight: sideRight,
        },
        fabLane > 0 && s.m3FabLane,
        moved,
        faded,
        baseProps.style,
      ]}>
      {ios ? (
        // One glass group: with the native glass the pill and the circle blend where they meet (iOS 26's glass
        // container, as SwiftUI's GlassEffectContainer); elsewhere a plain row.
        <GlassGroup
          paintState={glass}
          spacing={a.tokens.space.s2}
          style={groupStyle}
          pointerEvents="box-none"
          {...(id !== undefined ? {testID: `${id}-group`} : null)}>
          {groupChildren}
        </GlassGroup>
      ) : (
        // Android (never minimizes): the bottom accessory above Material 3's bar; the floating action button is not a
        // tab: outside the tab list, above its end. Android's focus search ignores a slide or a fade, so what is out of
        // sight is inert. The slide leaves the button's lane on screen; a hide or Reduce Motion's fade does not.
        <>
          <InertView inert={tabsInert} activePointerEvents="box-none">
            {extra}
          </InertView>
          {accessoryEdge === 'start' ? fab : null}
          <InertView inert={tabsInert} activePointerEvents="box-none">
            {tabs}
          </InertView>
          {accessoryEdge === 'end' ? fab : null}
        </>
      )}
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The public TabBar: `<TabBarItem>` children with `value` / `onChange` / `onReselect` / `moreValue` (lab TabBar's shape),
// drawn by TabBarView; the `items` data form draws the same bar.
// ---------------------------------------------------------------------------------------------------------------

/** More than this many tabs and the bar shows the first four and a More tab (UIKit's `moreNavigationController`). */
const MAX_TABS = 5;

/**
 * One tab of a TabBar: its value, label, icon and badge. It renders nothing on its own: TabBar reads its props and
 * draws the tab (it must be a direct child of TabBar).
 */
export function TabBarItem(_props: TabBarItemProps): null {
  return null;
}

TabBarItem.astryxPart = 'TabBarItem';

/** The `<TabBarItem>` children, in order (other children are ignored). */
function readTabBarItems(children: React.ReactNode): TabBarItemProps[] {
  return React.Children.toArray(children).flatMap(child =>
    React.isValidElement(child) && child.type === TabBarItem
      ? [(child as React.ReactElement<TabBarItemProps>).props]
      : [],
  );
}

/** A `<TabBarItem>` read into the tab the bar draws. */
function tabFromItem(item: TabBarItemProps): TabSpec {
  const disabled = item['aria-disabled'];
  return {
    key: item.value,
    label: item.label,
    icon: item.icon,
    ...(item.selectedIcon !== undefined
      ? {selectedIcon: item.selectedIcon}
      : null),
    ...(item.badge !== undefined ? {badge: item.badge} : null),
    ...(item.badgeLabel !== undefined ? {badgeLabel: item.badgeLabel} : null),
    ...(disabled === true || disabled === 'true' ? {isDisabled: true} : null),
    ...(item.accessibilityLabel !== undefined
      ? {accessibilityLabel: item.accessibilityLabel}
      : null),
    ...(item.id !== undefined ? {id: item.id} : null),
    ...(item.badgeId !== undefined ? {badgeId: item.badgeId} : null),
    ...(item.badgeColor !== undefined ? {badgeColor: item.badgeColor} : null),
    ...(item.badgeTextColor !== undefined
      ? {badgeTextColor: item.badgeTextColor}
      : null),
  };
}

/**
 * The tabs and the selection from `<TabBarItem>` children (pure: tested without a renderer). Past five tabs the bar
 * holds the first four and More (`moreValue`), selected while `value` is More's or a tab past the fourth; a press on the
 * selected tab is a reselect.
 */
function tabBarSelection(
  children: React.ReactNode,
  value: string,
  moreValue: string,
  moreLabel: string,
): {items: TabSpec[]; selectedKey: string} {
  const all = readTabBarItems(children).map(tabFromItem);
  if (all.length <= MAX_TABS) {
    return {items: all, selectedKey: value};
  }
  const shown = all.slice(0, MAX_TABS - 1);
  const held = all.slice(MAX_TABS - 1);
  const more: TabSpec = {
    key: moreValue,
    label: moreLabel,
    icon: 'moreHorizontal',
  };
  const holdsSelection =
    value === moreValue || held.some(item => item.key === value);
  return {
    items: [...shown, more],
    selectedKey: holdsSelection ? moreValue : value,
  };
}

/** The action circle from an `<IconButton>` element (its label, icon, press, hint and id), or the object form as given. */
function accessoryFrom(
  accessory: React.ReactElement | TabBarAccessory | undefined,
): AccessorySpec | undefined {
  if (accessory === undefined || !React.isValidElement(accessory)) {
    return accessory;
  }
  const own = accessory.props as {
    label?: string;
    icon?: IconName | React.ReactElement;
    onClick?: () => void;
    onPress?: () => void;
    onLongPress?: () => void;
    accessibilityHint?: string;
    id?: string;
  };
  return {
    label: own.label ?? '',
    icon: own.icon ?? 'plus',
    ...(own.onPress !== undefined
      ? {onPress: own.onPress}
      : {onClick: own.onClick ?? (() => undefined)}),
    ...(own.onLongPress !== undefined ? {onLongPress: own.onLongPress} : null),
    ...(own.accessibilityHint !== undefined
      ? {accessibilityHint: own.accessibilityHint}
      : null),
    ...(own.id !== undefined ? {id: own.id} : null),
  } as AccessorySpec;
}

export function TabBar({
  children,
  value,
  onChange,
  onReselect,
  moreValue = 'more',
  label,
  accessory,
  ...rest
}: TabBarProps): React.JSX.Element {
  useInspectable('TabBar', rest);
  // The tabs as data (the router's drawn tab bar: TabBarInternalProps), kept off the bar's own props.
  const {items, selectedKey, onSelect, ...base} = rest as Omit<
    TabBarInternalProps,
    | 'children'
    | 'value'
    | 'onChange'
    | 'onReselect'
    | 'moreValue'
    | 'label'
    | 'accessory'
  >;
  const strings = useStrings();
  const fromChildren = items === undefined;
  const selection = React.useMemo(
    () =>
      fromChildren
        ? tabBarSelection(children, value ?? '', moreValue, strings.more)
        : {items: items ?? [], selectedKey: selectedKey ?? ''},
    [
      fromChildren,
      children,
      value,
      moreValue,
      strings.more,
      items,
      selectedKey,
    ],
  );
  // The children form: a different tab is a change, the selected one again a reselect (More while it holds a tab).
  const choose = fromChildren
    ? (key: string) => {
        if (key === selection.selectedKey) {
          onReselect?.(key);
        } else {
          onChange?.(key);
        }
      }
    : (onSelect ?? (() => undefined));
  const circle = accessoryFrom(accessory);
  return (
    <TabBarView
      {...base}
      label={label ?? strings.tabs}
      {...(circle !== undefined ? {accessory: circle} : null)}
      items={selection.items}
      selectedKey={selection.selectedKey}
      onSelect={choose}
    />
  );
}

/** TabBar as the library's own callers render it with data (the router's drawn tab bar: TabBarInternalProps). */
const TabBarWithData = TabBar as unknown as (
  props: TabBarInternalProps,
) => React.JSX.Element;

TabBar.astryxPart = 'TabBar';

/** A tab's glyph: an icon name drawn as the bar's Icon, or an `<Icon />` given the bar's size and colour where it sets none. */
function tabGlyph(
  source: IconName | React.ReactElement,
  size: 'md' | 'lg',
  color: 'inherit' | 'primary',
): React.ReactNode {
  if (typeof source === 'string') {
    return <Icon icon={source} size={size} color={color} />;
  }
  if (source.type === Icon) {
    const own = source.props as {size?: unknown; color?: unknown};
    return React.cloneElement(
      source as React.ReactElement<{size?: unknown; color?: unknown}>,
      {size: own.size ?? size, color: own.color ?? color},
    );
  }
  return source;
}

// ---------------------------------------------------------------------------------------------------------------
// TabBar.ForNavigation: the bar in a navigator's `tabBar` render prop. The navigator keeps
// the routes; the bar draws them. Typed against a minimal local shape (state, descriptors, navigate/emit), so it needs
// no navigation import: the Astryx router's `createTabs({render: 'drawn'})` hands exactly this.
// ---------------------------------------------------------------------------------------------------------------

/** A route as a navigator's state holds it (its nested navigator's state, if any). */
export interface ChromeRoute {
  readonly key: string;
  readonly name: string;
  readonly params?: object | undefined;
  /** Its nested navigator's state. A partial state (a deep link's, before the navigator mounts) leaves its routes' keys out. */
  readonly state?:
    | {
        readonly index?: number;
        readonly routes: readonly (Omit<ChromeRoute, 'key'> & {
          readonly key?: string;
        })[];
      }
    | undefined;
}

/** A tab's glyph (and words) for the drawn bar, by route name. */
export interface TabBarRouteSpec {
  readonly icon: IconName;
  readonly label?: string;
  /** The tab's test id (`tab-library`). */
  readonly id?: string;
  /** Its dot's test id (`activity-unread`). */
  readonly badgeId?: string;
  /** The tab's spoken name (else the route's `tabBarAccessibilityLabel`, else its words). */
  readonly accessibilityLabel?: string;
}

/** What a tab navigator hands its `tabBar` render prop. */
export interface TabBarNavigatorProps {
  readonly state: {
    readonly key: string;
    readonly index: number;
    readonly routes: readonly ChromeRoute[];
  };
  readonly descriptors: Readonly<
    Record<
      string,
      {
        readonly options: {
          readonly title?: string;
          readonly tabBarLabel?: unknown;
          readonly tabBarBadge?: number | string;
          readonly tabBarBadgeColor?: ColorValue;
          readonly tabBarBadgeTextColor?: ColorValue;
          readonly tabBarAccessibilityLabel?: string;
        };
      }
    >
  >;
  readonly navigation: {
    emit(
      event:
        | {type: 'tabPress'; target: string; canPreventDefault: true}
        | {type: 'tabLongPress'; target: string},
    ): {defaultPrevented: boolean} | void;
    navigate(name: string, params?: object): void;
  };
}

export type TabBarForNavigationProps = TabBarNavigatorProps & {
  /** The app's chrome (`defineChrome`): the bar's layout, accessory and minimize. */
  readonly chrome: ResolvedChromeConfig;
  /** Each tab route's glyph (and words, else the route's `tabBarLabel`, `title` or name), by route name. */
  readonly tabs: Readonly<Record<string, TabBarRouteSpec>>;
  /** The accessory circle's press (the chrome names its glyph and words). */
  readonly onAccessory?: () => void;
  /** The accessory's hold, hint, named actions and test id (the chrome holds only data). */
  readonly accessoryProps?: Pick<
    TabBarAccessory,
    'onLongPress' | 'accessibilityHint' | 'accessibilityActions' | 'id'
  >;
  /** The tab list's name for screen readers ("Tabs", "Library sections"). */
  readonly label: string;
} & Partial<
    Pick<
      TabBarCoreProps & RNBaseProps,
      | 'bottomAccessory'
      | 'onHeightChange'
      | 'isVisible'
      | 'placement'
      | 'dot'
      | 'tabsId'
      | 'id'
    >
  >;

let warnedAccessory = false;

/**
 * React Native's standard long-press action (TalkBack's long click; VoiceOver lists it as a custom action, read by its
 * label: iOS reads the bare name otherwise).
 */
const longPressActions = (label: string): AccessibilityActionInfo[] => [
  {name: 'longpress', label},
];

/**
 * The accessory's screen-reader actions: the caller's named actions, and — whenever it takes a hold the caller did not
 * name — the standard `longpress` action running the same `onLongPress`, so the hold is never gesture-only.
 */
function accessoryActionProps(
  accessory: AccessorySpec,
  holdLabel: string,
): {
  accessibilityActions: AccessibilityActionInfo[];
  onAccessibilityAction: (event: AccessibilityActionEvent) => void;
} | null {
  const named = accessory.accessibilityActions ?? [];
  const hold = accessory.onLongPress;
  const actions: AccessibilityActionInfo[] = named.map(action => ({
    name: action.name,
    label: action.label,
  }));
  if (
    hold !== undefined &&
    !named.some(action => action.name === 'longpress')
  ) {
    actions.push(...longPressActions(holdLabel));
  }
  if (actions.length === 0) {
    return null;
  }
  return {
    accessibilityActions: actions,
    onAccessibilityAction: (event: AccessibilityActionEvent) => {
      const name = event.nativeEvent.actionName;
      const action = named.find(each => each.name === name);
      if (action !== undefined) {
        action.onAction();
      } else if (name === 'longpress') {
        hold?.();
      }
    },
  };
}

/** One development warning: the chrome names an accessory circle, but nothing presses it (so it is not drawn). */
function warnAccessoryWithoutPress(): void {
  if (warnedAccessory) {
    return;
  }
  warnedAccessory = true;
  console.warn(
    'Astryx: the chrome names a tab bar accessory, but TabBar.ForNavigation has no `onAccessory`, so the circle is not drawn. Pass `onAccessory`.',
  );
}

/** The focused leaf route's key (a nested stack's top): the screen whose scroll the bar follows for `minimize`. */
export function focusedLeafKey(state: {
  readonly index?: number;
  readonly routes: readonly ChromeRoute[];
}): string | undefined {
  let route:
    {readonly key?: string; readonly state?: ChromeRoute['state']} | undefined =
    state.routes[state.index ?? 0];
  while (route?.state !== undefined && route.state.routes.length > 0) {
    route =
      route.state.routes[route.state.index ?? route.state.routes.length - 1];
  }
  return route?.key;
}

/** Tab routes as the bar's items (pure: tested without a renderer). A numeric badge is a count; words are a dot read with them. */
export function tabBarItemsFromRoutes(
  state: TabBarNavigatorProps['state'],
  descriptors: TabBarNavigatorProps['descriptors'],
  tabs: TabBarForNavigationProps['tabs'],
): TabBarItemData[] {
  return state.routes.map(route => {
    const options = descriptors[route.key]?.options ?? {};
    const spec = tabs[route.name];
    const label =
      spec?.label ??
      (typeof options.tabBarLabel === 'string'
        ? options.tabBarLabel
        : undefined) ??
      options.title ??
      route.name;
    const badge = options.tabBarBadge;
    const accessibilityLabel =
      spec?.accessibilityLabel ?? options.tabBarAccessibilityLabel;
    return {
      key: route.key,
      label,
      ...(accessibilityLabel !== undefined ? {accessibilityLabel} : null),
      icon: spec?.icon ?? 'menu',
      ...(spec?.id !== undefined ? {id: spec.id} : null),
      ...(spec?.badgeId !== undefined ? {badgeId: spec.badgeId} : null),
      ...(typeof badge === 'number'
        ? {badge}
        : typeof badge === 'string'
          ? {
              badge: 'dot' as const,
              ...(badge !== '' ? {badgeLabel: badge} : null),
            }
          : null),
      ...(options.tabBarBadgeColor !== undefined
        ? {badgeColor: options.tabBarBadgeColor}
        : null),
      ...(options.tabBarBadgeTextColor !== undefined
        ? {badgeTextColor: options.tabBarBadgeTextColor}
        : null),
    };
  });
}

/** The drawn TabBar for a tab navigator's `tabBar` render prop: `tabBar={props => <TabBar.ForNavigation {...props} chrome={chrome} tabs={tabs} />}`. */
export function TabBarForNavigation({
  state,
  descriptors,
  navigation,
  chrome,
  tabs,
  onAccessory,
  accessoryProps,
  label,
  bottomAccessory,
  onHeightChange,
  isVisible,
  placement,
  dot,
  tabsId,
  id,
}: TabBarForNavigationProps): React.JSX.Element {
  const leaf = focusedLeafKey(state);
  const scroll = useChromeScroll(leaf !== undefined ? {key: leaf} : {});
  const items = tabBarItemsFromRoutes(state, descriptors, tabs);
  const focused = state.routes[state.index];
  const onSelect = (key: string) => {
    const route = state.routes.find(each => each.key === key);
    if (route === undefined) {
      return;
    }
    const event = navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    // A press on another tab navigates; on the focused tab the navigator's listeners act (scroll to top, pop to root).
    if (route.key !== focused?.key && !(event?.defaultPrevented ?? false)) {
      navigation.navigate(route.name, route.params);
    }
  };
  const onLongPress = (key: string) => {
    navigation.emit({type: 'tabLongPress', target: key});
  };
  const {accessory} = chrome.tabBar;
  if (__DEV__ && accessory !== undefined && onAccessory === undefined) {
    warnAccessoryWithoutPress();
  }
  return (
    <TabBarWithData
      onLongPress={onLongPress}
      items={items}
      selectedKey={focused?.key ?? ''}
      onSelect={onSelect}
      label={label}
      layout={chrome.tabBar.layout}
      minimize={chrome.tabBar.minimize}
      scrollSource={scroll}
      {...(accessory !== undefined && onAccessory !== undefined
        ? {
            accessory: {
              icon: accessory.icon,
              label: accessory.label,
              onClick: onAccessory,
              ...accessoryProps,
            },
            ...(accessory.edge !== undefined
              ? {accessoryEdge: accessory.edge}
              : null),
          }
        : null)}
      {...(bottomAccessory !== undefined ? {bottomAccessory} : null)}
      {...(onHeightChange !== undefined ? {onHeightChange} : null)}
      {...(isVisible !== undefined ? {isVisible} : null)}
      {...(placement !== undefined ? {placement} : null)}
      {...(dot !== undefined ? {dot} : null)}
      {...(tabsId !== undefined ? {tabsId} : null)}
      {...(id !== undefined ? {id} : null)}
    />
  );
}

TabBar.ForNavigation = TabBarForNavigation;
