// Copyright (c) Meta Platforms, Inc. and affiliates.

// AppHeader styles (LIBRARY ADDITION). The look follows the platform:
// - iOS 26: a 52 pt bar row under the safe area (the start and end content `space.s4` from the edges, the
//   title centred in heading 4), the large title's 52 pt row under it (heading 1, `space.s4` in), then the search row
//   (`space.s4` sides, a 44 pt search field, 52 pt). Nothing is drawn behind the bar but the scroll edge: the platform's
//   effect (ScrollEdgeView) or, drawn, `backgroundBody` (hard) / `backgroundBody` at 0.82 (soft) fading in as content
//   passes under the header.
// - Android: Material 3's top app bar: a 64 dp bar row (the leading items, then the title in heading 3 start-aligned, the
//   trailing items), the large variant's 88 dp expanded row (heading 1 at its foot, `space.s4` in), collapsing with the
//   scroll (exitUntilCollapsed); the container turns `backgroundMuted` once content scrolls under it.
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const BAR_ROW = 52;
export const LARGE_ROW = 52;
export const SEARCH_ROW = 52;
export const M3_BAR_ROW = 64;
export const M3_LARGE_ROW = 88;
/**
 * The room a measured row (the large title's, the search's) keeps above and below its content: the old rows' least
 * centring room, so default-size content still fits them (iOS: the tallest themes' 44 dp heading 1 + 2 × 4 = 52; the
 * 44 pt search capsule + 2 × 4 = 52). A large title with a subtitle may grow at the default size (it overflowed the
 * 52 dp row before); Android's 56 dp search bar grows its row to 64 (it overflowed the 52 dp row before).
 */
export const HEADER_ROW_ROOM = 4;
/** Android (content props): the room above and below the 56 dp search bar (a 72 dp row: the field never meets the band's edge). */
export const M3_SEARCH_ROW_ROOM = 8;
/** iOS: the room at each end of a capsule of joining buttons alone (40 pt per glyph plus this on each side). */
export const JOINED_CAPSULE_PAD = 4;
/** The drawn soft edge's alpha over the page colour. */
export const SOFT_EDGE_ALPHA = 0.82;

export const useHeaderStyles = createStyles(a => {
  const c = a.tokens.color;
  const {space} = a.tokens;
  return {
    root: {alignSelf: 'stretch'} satisfies ViewStyle,
    screen: {
      position: 'absolute',
      top: 0,
      start: 0,
      end: 0,
    } satisfies ViewStyle,
    edge: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    } satisfies ViewStyle,
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: space.s4,
      gap: space.s2,
    } satisfies ViewStyle,
    side: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      flexShrink: 0,
    } satisfies ViewStyle,
    /** A side's items followed by the views its content hosts (an avatar, an app's own control), one gap apart. */
    hosted: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
    } satisfies ViewStyle,
    /** iOS: the sides take equal room, so the title between them is centred on the bar. */
    sideStart: {
      flex: 1,
      flexBasis: 0,
      justifyContent: 'flex-start',
    } satisfies ViewStyle,
    sideEnd: {
      flex: 1,
      flexBasis: 0,
      justifyContent: 'flex-end',
    } satisfies ViewStyle,
    /** iOS: the inline title between the sides, shrinking (truncating) before they do. */
    centreTitle: {
      flexShrink: 1,
      alignItems: 'center',
      justifyContent: 'center',
    } satisfies ViewStyle,
    /** iOS (content props): the title's words and subtitle centred in the view that fades them. */
    titleColumn: {alignItems: 'center'} satisfies ViewStyle,
    /** Android: the title start-aligned after the leading items. */
    startTitle: {flex: 1, justifyContent: 'center'} satisfies ViewStyle,
    title: {
      ...textStyle(a, {heading: 4}),
      color: c.textPrimary,
      textAlign: 'center',
    } satisfies TextStyle,
    m3Title: {
      ...textStyle(a, {heading: 3}),
      color: c.textPrimary,
    } satisfies TextStyle,
    subtitle: {
      ...textStyle(a, 'supporting'),
      color: c.textSecondary,
      textAlign: 'center',
    } satisfies TextStyle,
    m3Subtitle: {
      ...textStyle(a, 'supporting'),
      color: c.textSecondary,
    } satisfies TextStyle,
    largeRow: {
      justifyContent: 'center',
      paddingHorizontal: space.s4,
    } satisfies ViewStyle,
    m3LargeRow: {
      justifyContent: 'flex-end',
      paddingHorizontal: space.s4,
      paddingBottom: space.s5,
    } satisfies ViewStyle,
    /** Android: the expanded row's frame, clipping it at the bar's lower edge as it scrolls up. */
    m3LargeClip: {overflow: 'hidden'} satisfies ViewStyle,
    largeTitle: {
      ...textStyle(a, {heading: 1}),
      color: c.textPrimary,
    } satisfies TextStyle,
    largeSubtitle: {
      ...textStyle(a, 'supporting'),
      color: c.textSecondary,
    } satisfies TextStyle,
    searchRow: {
      justifyContent: 'center',
      paddingHorizontal: space.s4,
    } satisfies ViewStyle,
    // The search dim's frame: over the screen from the header's top; the dim inside starts under the search row.
    scrimFrame: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
    } satisfies ViewStyle,
    hardEdge: {backgroundColor: c.backgroundBody} satisfies ViewStyle,
    m3Scrolled: {backgroundColor: c.backgroundMuted} satisfies ViewStyle,
    m3Rest: {backgroundColor: c.backgroundBody} satisfies ViewStyle,
    circleSlot: {width: 44, height: 44} satisfies ViewStyle,
    /** Content props: the search row as a line, the field taking the room its buttons leave. */
    searchRowLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
    } satisfies ViewStyle,
    fieldSlot: {flex: 1, justifyContent: 'center'} satisfies ViewStyle,
    /** iOS: the search row's buttons, 44 pt glass circles 8 apart. */
    rowEnd: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
    } satisfies ViewStyle,
    /** Android: the search row's 48 dp icon buttons, touching, their last target 8 dp from the edge. */
    m3RowEnd: {
      flexDirection: 'row',
      alignItems: 'center',
      marginEnd: -space.s2,
    } satisfies ViewStyle,
    /** iOS: the trailing edge's shared capsule (44 pt tall; the buttons inside it draw no glass of their own). */
    capsuleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 44,
    } satisfies ViewStyle,
    capsulePad: {paddingHorizontal: JOINED_CAPSULE_PAD} satisfies ViewStyle,
    /** iOS: a glyph that joined the capsule (its 44 pt target centred in its 40 pt). */
    joined: {
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'visible',
    } satisfies ViewStyle,
    joinedTarget: {width: 44, height: 44} satisfies ViewStyle,
    /** Android: the joining icon buttons before endContent's. */
    m3Joined: {flexDirection: 'row', alignItems: 'center'} satisfies ViewStyle,
    /** iOS: the invisible copy that measures the bar title's own width (absolute: outside the row's flow). */
    measure: {
      position: 'absolute',
      left: 0,
      top: 0,
      opacity: 0,
      alignItems: 'flex-start',
    } satisfies ViewStyle,
    centred: {
      alignItems: 'center',
      justifyContent: 'center',
    } satisfies ViewStyle,
    /** The drawn search circle before the collapse (the engine's glass dematerializes instead). */
    invisible: {opacity: 0} satisfies ViewStyle,
  };
});
