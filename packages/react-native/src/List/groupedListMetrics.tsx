// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * useGroupedListMetrics, ListGroupedHeader, ListGroupedFooter, ListGroupedPage — insetGrouped's page metrics, its header
 * and footer words, and the grouped page that holds its groups (library addition; core List has no grouped variant). List
 * `variant="insetGrouped"` reads the same hook and draws these two, so a windowed grouped page (a FlatList whose
 * header rows and footer action row scroll with the rows) lines up with List's own groups without copying numbers.
 * @input density (the rows' Item density: its inline padding is the text inset; default `table`, iOS's cell inset);
 *   ListGroupedHeader / ListGroupedFooter: children (a string or number is drawn as secondary words; anything else as
 *   given), density, id/isHidden
 * insetGrouped owns the page edge: do not pad its container horizontally. On iOS the List already insets itself by
 * UIKit's layout margin (16 pt on phones up to 402 pt wide, 20 pt from 414), so a page that also pads (say `space.s4`)
 * puts the cards at 32 and the text at 48 instead of Settings' 16 and 32. ListGroupedPage applies the page edge once, on every platform.
 * @output useGroupedListMetrics: `{marginHorizontal, textInset, headerGap, footerGap, pageInset, pagePadding}` —
 *   `marginHorizontal` the card's
 *   inset from a full-width container (iOS: UIKit's system minimum layout margin, as iOS 26.2 Settings: 16 pt on
 *   phones up to 402 pt wide, 20 pt from 414; Android and the web: 0), `textInset` the rows' text line from the card's
 *   edge (the density's inline padding: 16 pt for `table`, so iOS text sits at x 32 on a 402 pt phone, as Settings),
 *   `headerGap` the space under the header, `footerGap` the space above the footer. ListGroupedHeader: a View on the
 *   text line, `headerGap` above the card; text is the body size on iOS (iOS 26 Settings), supporting elsewhere, and
 *   a heading for assistive technology (string/number words; other children set their own role). ListGroupedFooter: supporting secondary words, `footerGap` under the card.
 *   `pageInset` the card's edge from the screen on a grouped page (iOS `marginHorizontal`; Android and the web the
 *   screen gutter, 16), for a page that draws its own cards; `pagePadding` what a full-width page adds around an
 *   insetGrouped List (`pageInset - marginHorizontal`: iOS 0, Android and the web 16).
 *   ListGroupedPage: one vertical ScrollView on the grouped page colour (groupedBackground) that lays out its groups
 *   (insetGrouped Lists, each with its header and footer) a section gap apart, padded by `pagePadding` — UIKit's grouped
 *   table: one scroll, sections with headers and footers. It takes ScrollView's props (a screen's scroll props spread
 *   in); its content style may add vertical room but never horizontal padding or margin (a development warning says so,
 *   and the page keeps its own edge). Bottom room on Android: the page ends clear of the navigation bar and the bars over
 *   it, by the screen scroll helpers' rule (see ListGroupedPage).
 * @position on a grouped page (groupedBackground) placed full width: apply `marginHorizontal` to the column holding the
 *   header, the card and the footer; the header and footer go outside the card.
 * RN/system control: none — Views and Text from tokens; React Native has no inset-grouped table.
 */
import React from 'react';
import {ScrollView, StyleSheet, useWindowDimensions} from 'react-native';
import type {ScrollViewProps, ViewStyle} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useItemStyles, type ItemDensity} from '../Item/Item.styles';
import {isAndroid, isIOS} from '../platform/constants';
import {useScrollContentBottomInset} from '../platform/internal/scrollContentBottom';
import {useProvidedChromeScroll} from '../platform/chromeScroll';
import {useRevealRoom} from '../internal/revealAbove';
import {groupedBackground} from '../theme/contrast';
import {useAstryx} from '../theme/useAstryx';
import {GROUPED_WIDE_WINDOW, useListStyles} from './List.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {KEYBOARD_PERSIST_TAPS} from '../internal/scroll/keyboardTaps';
import {GroupedFooterView, GroupedHeaderView} from './internal/groupedText';

/** insetGrouped's page metrics, in pt/dp (see useGroupedListMetrics). */
export interface GroupedListMetrics {
  /** The card's inset from a full-width container: iOS 16 (windows up to 402 pt wide) or 20 (≥ 414 pt); Android and the web 0. */
  marginHorizontal: number;
  /** The rows' text line from the card's edge: the density's inline padding (`table`: 16). Header and footer sit on it. */
  textInset: number;
  /** Space between the header and the card. */
  headerGap: number;
  /** Space between the card and the footer. */
  footerGap: number;
  /** The card's edge from the screen on a grouped page: iOS `marginHorizontal`; Android and the web the screen gutter (16). */
  pageInset: number;
  /** What a full-width page adds horizontally around an insetGrouped List (`pageInset - marginHorizontal`): iOS 0, Android and the web 16. */
  pagePadding: number;
}

/** insetGrouped's page metrics for rows of `density` (default `table`): the values List insetGrouped itself uses. */
export function useGroupedListMetrics(
  density: ItemDensity = 'table',
): GroupedListMetrics {
  const s = useListStyles();
  const item = useItemStyles();
  const {width} = useWindowDimensions();
  const isWide = width >= GROUPED_WIDE_WINDOW;
  const marginHorizontal = isIOS()
    ? Number(
        (isWide ? s.groupedInset.wide : s.groupedInset.narrow).marginHorizontal,
      )
    : 0;
  const textInset = Number(item.density[density].paddingHorizontal ?? 0);
  const headerGap = Number(s.groupHeader.marginBottom ?? 0);
  const footerGap = Number(s.footer.marginTop ?? 0);
  // iOS: the List's own margin is the page edge; elsewhere the List adds none and the page pads by the screen gutter.
  const pageInset = isIOS()
    ? marginHorizontal
    : Number(s.groupedPage.paddingHorizontal ?? 0);
  const pagePadding = pageInset - marginHorizontal;
  return React.useMemo(
    () => ({
      marginHorizontal,
      textInset,
      headerGap,
      footerGap,
      pageInset,
      pagePadding,
    }),
    [marginHorizontal, textInset, headerGap, footerGap, pageInset, pagePadding],
  );
}

export interface ListGroupedTextProps extends RNBaseProps {
  /** The words: a string or number is drawn as secondary text (sentence case, wrapping); anything else as given. */
  children: React.ReactNode;
  /** The rows' Item density, whose inline padding places the words on the rows' text line. Default `table`. */
  density?: ItemDensity;
}

/**
 * insetGrouped's header, outside the card on the rows' text line (iOS: body size; elsewhere supporting). String or number
 * words are one heading element for assistive technology; other children are drawn as given, so they carry their own
 * heading role (e.g. `accessibilityRole="header"` on the element that holds the words).
 */
export function ListGroupedHeader({
  children,
  density,
  ...base
}: ListGroupedTextProps): React.JSX.Element {
  useInspectable('ListGroupedHeader', base);
  const m = useGroupedListMetrics(density);
  return (
    <GroupedHeaderView metrics={m} target={baseTargetProps(base)}>
      {children}
    </GroupedHeaderView>
  );
}

/** insetGrouped's footer, under the card on the rows' text line: supporting secondary words. */
export function ListGroupedFooter({
  children,
  density,
  ...base
}: ListGroupedTextProps): React.JSX.Element {
  useInspectable('ListGroupedFooter', base);
  const m = useGroupedListMetrics(density);
  return (
    <GroupedFooterView metrics={m} target={baseTargetProps(base)}>
      {children}
    </GroupedFooterView>
  );
}

export interface ListGroupedPageProps
  extends
    RNBaseProps,
    Omit<
      ScrollViewProps,
      'children' | 'horizontal' | 'testID' | 'nativeID' | 'id' | 'ref'
    > {
  /** The groups: insetGrouped Lists (each with its header and footer), laid out a section gap apart. */
  children: React.ReactNode;
  /** The page's scroll view (scroll-to-top, a screen's scroll ref). */
  ref?: React.Ref<React.ComponentRef<typeof ScrollView>>;
}

const HORIZONTAL_EDGE_KEYS = [
  'padding',
  'paddingHorizontal',
  'paddingLeft',
  'paddingRight',
  'paddingStart',
  'paddingEnd',
  'margin',
  'marginHorizontal',
  'marginLeft',
  'marginRight',
  'marginStart',
  'marginEnd',
] as const;

/** The horizontal edge keys a content style sets (the page owns them). */
function horizontalEdgeKeys(
  style: ScrollViewProps['contentContainerStyle'],
): string[] {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  return HORIZONTAL_EDGE_KEYS.filter(
    key => flat[key] !== undefined && flat[key] !== 0,
  );
}

/**
 * The bottom padding a content style sets, in React Native's order for the bottom edge (`paddingBottom`, else
 * `paddingBlockEnd`, else `paddingBlock`, else `paddingVertical`): a number, `'other'` for any other value (a
 * percentage), or undefined when it sets none. A `padding` shorthand never sets the page's bottom: the page's own
 * `paddingVertical` comes before the caller's style and beats `padding`.
 */
function contentBottom(
  style: ScrollViewProps['contentContainerStyle'],
): number | 'other' | undefined {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const value =
    flat.paddingBottom ??
    flat.paddingBlockEnd ??
    flat.paddingBlock ??
    flat.paddingVertical;
  if (value === undefined || value === null) {
    return undefined;
  }
  return typeof value === 'number' ? value : 'other';
}

/** Drops an app's horizontal edge (the page's own `paddingHorizontal` follows it and beats `padding`; `marginHorizontal` beats `margin`). */
const STRIP_HORIZONTAL: ViewStyle = {
  marginHorizontal: 0,
  marginLeft: undefined,
  marginRight: undefined,
  marginStart: undefined,
  marginEnd: undefined,
  paddingLeft: undefined,
  paddingRight: undefined,
  paddingStart: undefined,
  paddingEnd: undefined,
};

/**
 * A grouped page (iOS Settings, UIKit's grouped table): one vertical ScrollView on the grouped page colour holding
 * insetGrouped Lists a section gap apart. It owns the page edge: iOS pads nothing (each List insets itself by UIKit's
 * layout margin, as Settings: cards at 16 pt, text at 32 up to 402 pt wide; 20 and 36 from 414), Android and the web pad the screen gutter.
 * A tap on a control acts while the keyboard is up (`keyboardShouldPersistTaps="handled"`, as every library scroll
 * container). Pass the screen's scroll props through; `contentContainerStyle` may add vertical room (say a bottom inset) but not
 * horizontal padding or margin: a development warning names it and the page keeps its own edge.
 *
 * Bottom room: iOS clears the home indicator and the bars through the scroll view's automatic adjustment
 * (`contentInsetAdjustmentBehavior="automatic"`, which a screen's scroll props set). Android has no such adjustment and
 * an app there runs edge to edge, so the page pads its own bottom on top of its section gap, by the same rule as the
 * screen scroll helpers (`useScrollContentBottomInset`): inside a screen, the screen's bottom inset (the navigation bar
 * where the screen's frame reaches it, a tab bar over that edge) less chrome laid out in flow below the page (a keyboard
 * composer); outside a screen, the window's bottom inset plus the app's chrome over that edge. The last group ends above
 * the navigation bar when scrolled to the end. Inside a router screen, a sheet that stops short of the bottom and a page
 * above a composer get no extra room. The caller's bottom padding in `contentContainerStyle` (`paddingBottom`,
 * `paddingBlockEnd`, `paddingBlock` or `paddingVertical`, in React Native's order; a screen's scroll props carry the bars
 * there on Android) counts as room the page already has: a number is compared, and the page pads the larger of that
 * number and its gap plus the room, never both; a non-numeric one (a percentage) stays as given, with no room added. A
 * `padding` shorthand does not set the page's bottom.
 * `contentInsetAdjustmentBehavior="never"` opts out on Android as it does on iOS. While a sheet over the page asks for
 * room under the content (a date field's bottom sheet), that room is added on top of the page's bottom, never compared.
 */
export function ListGroupedPage(
  props: ListGroupedPageProps,
): React.JSX.Element {
  // No inspector registration of its own: a page part, not a catalog component (its Lists register).
  const {children, style, contentContainerStyle, ref, ...rest} = props;
  // The ScrollView's own props: the base props (id, isHidden) reach it through baseTargetProps only.
  const scroll: Partial<ListGroupedPageProps> = {...rest};
  delete scroll.id;
  delete scroll.isHidden;
  const a = useAstryx();
  const s = useListStyles();
  const m = useGroupedListMetrics();
  const target = baseTargetProps(props);
  const extra = horizontalEdgeKeys(contentContainerStyle);
  const warned = React.useRef(false);
  if (__DEV__ && extra.length > 0 && !warned.current) {
    warned.current = true;
    console.warn(
      `Astryx: ListGroupedPage owns the page edge; its contentContainerStyle sets ${extra.join(', ')}, whose horizontal part it ignores. ` +
        `insetGrouped already ${m.marginHorizontal ? `insets itself ${m.marginHorizontal} pt (UIKit's layout margin)` : 'gets the screen gutter from the page'}: do not pad around it horizontally.`,
    );
  }
  const content: ViewStyle = {
    paddingVertical: s.groupedPage.paddingVertical,
    gap: s.groupedPage.gap,
  };
  // Android: no automatic adjustment, so the page pads its bottom room itself, by the screen scroll helpers' rule.
  const scrollBottom = useScrollContentBottomInset();
  const room =
    isAndroid() && rest.contentInsetAdjustmentBehavior !== 'never'
      ? scrollBottom
      : 0;
  // The room a sheet over the page asks for while it is open (internal/revealAbove), read from the screen's chrome
  // scroll source. A sheet asks for it only when this page's scroll view feeds that source, which it does through the
  // screen's scroll props; their content style (useScreenScrollProps, useScreenContentStyle) carries the room in its
  // bottom padding. So the page takes the room out of the caller's bottom, computes its own bottom by its rule, and adds
  // the room last: never compared away, never counted twice.
  const revealRoom = useRevealRoom(useProvidedChromeScroll());
  const reveal = isAndroid() ? revealRoom : 0;
  const given =
    room > 0 || reveal > 0 ? contentBottom(contentContainerStyle) : undefined;
  const carried = typeof given === 'number' && given >= reveal ? reveal : 0;
  // A bottom that was only the room (a screen with no bottom bars) is no bottom of the caller's.
  const yours =
    typeof given === 'number'
      ? carried > 0 && given === carried
        ? undefined
        : given - carried
      : given;
  const pageBottom = Number(s.groupedPage.paddingVertical ?? 0);
  // A non-numeric bottom of the caller's (a percentage) stays as given: it cannot be compared with the room.
  let bottomRoom: ViewStyle | null = null;
  if ((room > 0 || reveal > 0) && yours !== 'other') {
    const own =
      room > 0
        ? Math.max(yours ?? pageBottom, pageBottom + room)
        : (yours ?? pageBottom);
    bottomRoom = {paddingBottom: own + reveal};
  }
  return (
    <ScrollView
      {...KEYBOARD_PERSIST_TAPS}
      {...scroll}
      {...target}
      ref={ref}
      style={[
        {flex: 1, backgroundColor: groupedBackground(a)},
        style,
        target.style,
      ]}
      contentContainerStyle={[
        content,
        contentContainerStyle,
        bottomRoom,
        extra.length > 0 ? STRIP_HORIZONTAL : null,
        {paddingHorizontal: m.pagePadding},
      ]}>
      {children}
    </ScrollView>
  );
}
