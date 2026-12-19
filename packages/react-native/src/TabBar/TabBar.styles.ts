// Copyright (c) Meta Platforms, Inc. and affiliates.

// TabBar styles (LIBRARY ADDITION; `layout="pill"` is its floating pill). The look follows the platform:
// - iOS 26: the system tab bar's sizes, drawn by the app (an iOS 26 app's floating bar when it needs a separate circle):
//   a 62 pt pill of tabs centred at the foot, `space.s1` inside it; each tab at least 84 pt wide with `space.s2` sides,
//   a 21 pt glyph over a fixed 10 pt medium label 2 pt below (`TAB_LABEL`: the reference app's `.system(size: 10)`, not a
//   theme size); the selected tab on a capsule of
//   `overlayPressed`; glyph and label in `iconPrimary` (a neutral selection, not the accent). The accessory is a 62 pt
//   circle `space.s4` from its edge. Both on the chrome glass (GlassSurface: the surface tint at 0.6, interactive);
//   opaque paint draws `backgroundSurface` with GlassSurface's edge (Increase Contrast / Reduce Transparency: the
//   reference app's strong edge; an opaque app: the hairline) and keeps `shadow.med`. The label keeps its size at
//   every text size (the system bar's does; the large content viewer shows the tab instead). Minimized (`minimize`), the
//   pill holds the selected tab's glyph alone, a circle the pill's height, the bottom accessory inline beside it.
//   `layout="system"`: the pill spans the width less `space.s4` edges, the tabs equal.
// - Android: Material 3's navigation bar: full width, 80 dp, `backgroundSurface` with a top hairline; each tab equal
//   width, a 24 dp glyph in a 64 × 32 dp active indicator (a neutral `overlayPressed` pill on the selected tab) over a
//   label medium (12 sp on a 16 sp line, medium weight) 4 dp below. The accessory is a 56 dp floating action button, `radius.container`
//   + `space.s1` corners, `space.s4` from the end and above the bar.
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';
import {
  IOS_BADGE_FILL,
  IOS_BADGE_WORDS,
} from '../platform/internal/systemBadge';

/** iOS: the pill's height and the accessory circle's side (the system tab bar's 62 pt). */
export const PILL_HEIGHT = 62;
/** iOS: the least width of a tab in the pill. */
export const TAB_MIN_WIDTH = 84;
/** iOS: the glyph's side at every text size (the system tab bar's). */
export const TAB_GLYPH = 21;
/** iOS: the label's size at every text size and in every theme (the reference app's and the system tab bar's 10 pt). */
export const TAB_LABEL = 10;
/** Android: Material 3's navigation glyph (and both platforms' accessory glyph) at every text size. */
export const M3_GLYPH = 24;

/**
 * iOS's tab badge (UITabBar `badgeValue`, measured on iOS 26.2 @3x): a capsule of systemRed with white 12 pt regular
 * words, 4 pt either side, 18.33 pt tall (a circle for one digit and for the empty badge), its leading edge 5 pt inside
 * the icon's trailing edge and its top 4.33 pt above the icon's top; it grows down and out with the text size (16 pt
 * words, 23.33 pt tall at AX3, where UIKit stops growing it), and mirrors in RTL.
 */
/**
 * Material 3's navigation-bar badge (BadgeDrawable): a 6 dp dot for an empty badge, centred on the icon's top-end corner;
 * a 16 dp pill (4 dp padding, 11 sp medium words) on the icon's top-end corner, overlapping only the corner (4 dp in, its
 * middle on the icon's top), never over the glyph.
 */
/** Room for any badge's words on one line ("999+" at the largest text size). */
const BADGE_ROOM = 200;

/** Larger than any badge: React Native clamps a corner radius to half the shorter side (a capsule at any height). */
const CAPSULE_RADIUS_BADGE = 999;

export const M3_TAB_BADGE = {
  dot: 6,
  dotOverlap: 3,
  dotRise: 3,
  height: 16,
  padding: 4,
  wordsSize: 11,
  overlap: 4,
  rise: 8,
} as const;

export const IOS_TAB_BADGE = {
  wordsSize: 12,
  maxWordsSize: 16,
  padding: 4,
  overlap: 5,
  rise: 13 / 3,
  height: (wordsSize: number) => 10 / 3 + wordsSize * 1.25,
} as const;
/** Android: Material 3's navigation bar height, active indicator and FAB. */
export const M3_BAR_HEIGHT = 80;
export const M3_INDICATOR = {width: 64, height: 32} as const;
export const M3_FAB = 56;
/** Android: Material 3's navigation bar label (label medium). */
export const M3_LABEL = {size: 12, lineHeight: 16} as const;

export const useTabBarStyles = createStyles(a => {
  const c = a.tokens.color;
  const {space, radius, shadow, size} = a.tokens;
  const weights = fontWeights(a).body;
  return {
    root: {alignSelf: 'stretch', width: '100%'} satisfies ViewStyle,
    screen: {
      position: 'absolute',
      start: 0,
      end: 0,
      bottom: 0,
    } satisfies ViewStyle,
    /** iOS: the row the pill is centred in, the accessory laid over one end. */
    /** iOS: every state's container: one wrapping row (the bottom accessory takes a full line above the bar when expanded). */
    groupRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'center',
      rowGap: space.s2,
    } satisfies ViewStyle,
    group: {alignSelf: 'stretch', minHeight: PILL_HEIGHT} satisfies ViewStyle,
    /** iOS inline: the pill and the accessory side by side, centred as one group (no screen width to centre in). */
    groupInline: {columnGap: a.tokens.space.s2} satisfies ViewStyle,
    pill: {
      flexDirection: 'row',
      height: PILL_HEIGHT,
      padding: space.s1,
      borderRadius: PILL_HEIGHT / 2,
    } satisfies ViewStyle,
    /** Opaque paint (Reduce Transparency, Increase Contrast, an opaque app): GlassSurface draws the surface and its edge; the bar keeps its shadow. */
    opaqueShadow: {boxShadow: shadow.med} satisfies ViewStyle,
    tab: {
      minWidth: TAB_MIN_WIDTH,
      paddingHorizontal: space.s2,
      alignItems: 'center',
      justifyContent: 'center',
      gap: space.s0_5,
      borderRadius: (PILL_HEIGHT - space.s1 * 2) / 2,
    } satisfies ViewStyle,
    selected: {backgroundColor: c.overlayPressed} satisfies ViewStyle,
    disabled: {opacity: 0.4} satisfies ViewStyle,
    label: {
      ...textStyle(a, 'supporting'),
      fontSize: TAB_LABEL,
      lineHeight: undefined,
      ...weights.medium,
      color: c.iconPrimary,
      textAlign: 'center',
    } satisfies TextStyle,
    accessory: {
      width: PILL_HEIGHT,
      height: PILL_HEIGHT,
      borderRadius: PILL_HEIGHT / 2,
      alignItems: 'center',
      justifyContent: 'center',
    } satisfies ViewStyle,
    /** Over a screen the circle lies over the bar line's end (the last line: bottom 0). */
    accessoryOver: {position: 'absolute', bottom: 0} satisfies ViewStyle,
    accessoryEnd: {end: space.s4} satisfies ViewStyle,
    accessoryStart: {start: space.s4} satisfies ViewStyle,
    /** The accessory's glass fills its circle, the glyph centred inside it. */
    accessoryGlass: {
      alignItems: 'center',
      justifyContent: 'center',
    } satisfies ViewStyle,
    /** Android: Material 3's navigation bar and its parts. */
    m3Bar: {
      flexDirection: 'row',
      minHeight: M3_BAR_HEIGHT,
      backgroundColor: c.backgroundSurface,
      borderTopWidth: size.borderWidth,
      borderTopColor: c.border,
    } satisfies ViewStyle,
    m3Tab: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: space.s1,
      paddingTop: space.s3,
      paddingBottom: space.s4,
    } satisfies ViewStyle,
    m3Indicator: {
      width: M3_INDICATOR.width,
      height: M3_INDICATOR.height,
      alignItems: 'center',
      justifyContent: 'center',
    } satisfies ViewStyle,
    /** The selected pill: the indicator's full corners (half its 32 dp height; a theme with square corners keeps them). */
    m3IndicatorFill: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      borderRadius: Math.min(radius.full, M3_INDICATOR.height / 2),
    } satisfies ViewStyle,
    /**
     * Material 3's label medium: 12 sp on a 16 sp line (in sp: it grows with the system font size). The theme's own
     * face keeps its tracking: Roboto's 0.5 sp would cut a five-tab bar's longer words on a 412 dp window.
     */
    m3Label: {
      ...textStyle(a, 'supporting'),
      fontSize: M3_LABEL.size,
      lineHeight: M3_LABEL.lineHeight,
      ...weights.medium,
      color: c.textSecondary,
      textAlign: 'center',
    } satisfies TextStyle,
    m3LabelSelected: {color: c.textPrimary} satisfies TextStyle,
    /** iOS minimized: the minimized pill, the inline accessory and the circle in one row across the bar. */
    minimizedRow: {
      flexWrap: 'nowrap',
      justifyContent: 'flex-start',
      alignSelf: 'stretch',
      gap: space.s2,
      paddingHorizontal: space.s4,
      minHeight: PILL_HEIGHT,
    } satisfies ViewStyle,
    /** iOS minimized: the selected tab alone, its glyph only, a circle of the pill's height. */
    minimizedTab: {
      width: PILL_HEIGHT - space.s1 * 2,
      minWidth: 0,
      paddingHorizontal: 0,
    } satisfies ViewStyle,
    /** iOS `layout="system"`: the bar spans the width (less the edges), the tabs share it equally, the circle beside it. */
    systemRow: {
      flexWrap: 'wrap',
      alignSelf: 'stretch',
      columnGap: space.s2,
      paddingHorizontal: space.s4,
    } satisfies ViewStyle,
    systemPill: {flex: 1} satisfies ViewStyle,
    /** An app-styled dot badge (TabBar `dot`), at the glyph's top trailing corner; its ring is the surface colour. */
    dot: {
      position: 'absolute',
      borderColor: c.backgroundSurface,
    } satisfies ViewStyle,
    /** iOS's tab badge (IOS_TAB_BADGE): the theme's negative colour (systemRed in iOS Default) under its on-colour. */
    /** A badged glyph keeps the unbadged glyph's place: centred in its tab (never at the tab's start). */
    badgedGlyph: {alignSelf: 'center'} satisfies ViewStyle,
    m3BadgeDot: {
      width: M3_TAB_BADGE.dot,
      height: M3_TAB_BADGE.dot,
      borderRadius: M3_TAB_BADGE.dot / 2,
      flexShrink: 0,
      backgroundColor: c.error,
    } satisfies ViewStyle,
    m3Badge: {
      minHeight: M3_TAB_BADGE.height,
      minWidth: M3_TAB_BADGE.height,
      borderRadius: CAPSULE_RADIUS_BADGE,
      paddingHorizontal: M3_TAB_BADGE.padding,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      backgroundColor: c.error,
    } satisfies ViewStyle,
    m3BadgeWords: {
      color: c.onError,
      fontWeight: '500',
      textAlign: 'center',
      includeFontPadding: false,
    } satisfies TextStyle,
    /**
     * The badge's anchor: BADGE_ROOM wide (the words lay out on one line; a zero-width anchor squeezed them to a character
     * per line) with its start edge on the icon view's trailing edge: its end sits BADGE_ROOM past that edge (`end` is
     * logical, so RTL mirrors). Not a percentage: `start: '100%'` resolved against the tab, not the icon, on device.
     */
    iosBadgeAnchor: {
      position: 'absolute',
      end: -BADGE_ROOM,
      width: BADGE_ROOM,
      flexDirection: 'row',
      alignItems: 'flex-start',
      overflow: 'visible',
    } satisfies ViewStyle,
    /** UIKit's badge in every theme: systemRed (Increase Contrast's under that setting), white words, no ring or shadow. */
    iosBadge: {
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      paddingHorizontal: IOS_TAB_BADGE.padding,
      backgroundColor:
        IOS_BADGE_FILL[
          a.isIncreaseContrast
            ? a.mode === 'dark'
              ? 'contrastDark'
              : 'contrastLight'
            : a.mode
        ],
    } satisfies ViewStyle,
    iosBadgeWords: {
      color: IOS_BADGE_WORDS,
      fontWeight: '400',
      textAlign: 'center',
      includeFontPadding: false,
    } satisfies TextStyle,
    systemTab: {flex: 1, minWidth: 0} satisfies ViewStyle,
    /** The bottom accessory above the bar (expanded). */
    /** Expanded: the bottom accessory's own full line above the bar, `space.s4` in (the container's padding in the system layout). */
    accessoryAbove: {
      width: '100%',
      paddingHorizontal: space.s4,
    } satisfies ViewStyle,
    accessoryAboveFlush: {paddingHorizontal: 0} satisfies ViewStyle,
    /** Minimized: beside the pill, taking the free room. */
    accessoryInline: {flex: 1} satisfies ViewStyle,
    /** Android: the bottom accessory's card above the bar, the theme's `s4` space from the edges (16 dp in most themes). */
    m3AccessoryAbove: {
      marginHorizontal: space.s4,
      marginBottom: space.s2,
    } satisfies ViewStyle,
    /**
     * Android with a floating action button: a clear lane on top of the bar's frame holds it. TalkBack and uiautomator
     * clip a node to every ancestor's frame, so a button laid out past the bar (`bottom: '100%'`) drew whole but read as
     * an inverted, untappable node. The negative margin grows the frame upward only: the tabs stay put. The bar reports
     * its height less the lane.
     */
    m3FabLane: {
      paddingTop: M3_FAB + space.s4,
      marginTop: -(M3_FAB + space.s4),
    } satisfies ViewStyle,
    /** In the lane, `space.s4` above the bar (the lane's bottom). */
    m3Fab: {
      position: 'absolute',
      top: 0,
      width: M3_FAB,
      height: M3_FAB,
      borderRadius: radius.container + space.s1,
      backgroundColor: c.backgroundSurface,
      boxShadow: shadow.med,
      alignItems: 'center',
      justifyContent: 'center',
    } satisfies ViewStyle,
  };
});
