// Copyright (c) Meta Platforms, Inc. and affiliates.

// Item styles (rn-library.md section 4; proposal B §2.2). The only Item file with visual values. Density padding is
// core's (Item.tsx `densityStyles`: compact `space.s1` block, balanced `space.s2`, spacious `space.s3` block and inline
// through `--_item-inset-inline`; `space.s2` inline otherwise); the slot gap is core's `space.s2` at every density, and
// an inline label/description pair sits `space.s1` apart (core `inlineContent` columnGap). Label is body text in
// textPrimary, description supporting text in textSecondary; disabled draws both in textDisabled.
// `table` (a library addition ahead of core) is an iOS table cell: the text at the layout margin (`space.s4` inline,
// UIKit's 16 pt), `space.s2` block padding and slot gap, and at least MIN_TOUCH_TARGET tall (44 pt iOS, 48 dp
// Android) grown with the text size (`a.scaled`, uncapped; never under the floor at small sizes), as a self-sizing
// UITableViewCell grows past 44 pt with Dynamic Type. The label stays body text and the description supporting text in
// textSecondary (a Subtitle cell's secondary line).
// ItemGlyph (library addition): a square tile `max(size.elementMd, label line + space.s2)` — the label line grown with
// the text size, so the tile tracks the words beside it and never drops under the element size — in `backgroundMuted`
// with `radius.inner` (one step inside a surface's radius). With a `tone` (library addition, gap wave 2) the tile is the
// tone's tinted pair, as core Card's colour variants: `background<Tone>` with `text<Tone>` letters or an `icon<Tone>` icon.
// Highlighted is the hover overlay colour, selected the selection fill (internal/selection: the muted accent, or the pressed
// overlay where it paints the page or the surface); both are fills, never opacity.
// In a row group (src/internal/rowGroup.ts) the row and its swipe frame are square (core ListItem `borderRadius: 0`).
// Swipe actions (core ItemSwipeLayer): an entry is at least 72 dp wide (`space.s12 + space.s6`), `space.s3` inline
// padding, `space.s1` between icon and words, supporting words in medium weight; neutral is `color.neutral` with
// `textPrimary`, accent `color.accent` with `onAccent`, destructive `color.error` with `onError`; a side's panel wears
// its outermost entry's fill, so a long drag fills the row with it, while the entries themselves sit on
// `backgroundSurface` (core `swipeEntries`). A disabled entry draws `backgroundMuted` and
// `textDisabled` (core dims it with opacity; this library uses tokens). The swipe's axis is decided at the theme's
// touch slop `space.s2` (core: 10 px), the distance a touch-slop ancestor such as the doc site's back swipe also waits,
// so the row decides no later than it. ITEM_SWIPE holds core useSwipeAction's other gesture numbers in dp and ms
// (commit point, rest fraction, overshoot resistance, fling, slide-out) and the settle spring this library uses instead
// of core's 200 ms ease-out transition.
import type {TextStyle, ViewStyle} from 'react-native';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {createStyles} from '../styles/createStyles';
import {destructiveFill, destructiveText} from '../theme/contrast';
import {scaledLineHeight, textStyle} from '../theme/typography';
import type {ItemCoreProps} from './Item.contract';
import type {ItemSwipeActionVariant} from './itemSwipe';
import type {ItemGlyphTone} from './internal/glyphTone';
import type {ColorValue} from '../theme/generated/Tokens';
import {selectionFill} from '../internal/selection';

export type ItemDensity = NonNullable<ItemCoreProps['density']>;
export type ItemAlign = NonNullable<ItemCoreProps['align']>;

/** core useSwipeAction's gesture numbers (dp, ms, dp/ms) and the settle spring's name (theme/springs). */
export const ITEM_SWIPE = {
  /** The commit point: this far past the side's panel, or this fraction of the row, whichever is greater. */
  commitPastPanel: 48,
  commitFraction: 0.5,
  /** `reveal`: a release this far into the panel rests the row open. */
  restFraction: 0.5,
  /** Travel past the commit point moves the row this much per dp of finger. */
  overshootResistance: 0.35,
  /** A release this fast (dp/ms toward the side) commits from flingMin, short of the commit point. */
  flingVelocity: 0.6,
  flingMin: 44,
  /** How far past the row's edge a slide-out travels, and over how long. */
  slideOutOvershoot: 24,
  slideOutMs: 200,
  /**
   * The settle: the theme's `quick` spring (0.3 s, no bounce; theme/springs), clamped so the row snaps open or closed
   * without passing its stop, continuing at the release speed.
   */
  spring: 'quick',
} as const;

export const useItemStyles = createStyles(a => {
  const {space, color: c} = a.tokens;
  const label = textStyle(a, 'body');
  const glyphSide = Math.max(
    a.tokens.size.elementMd,
    scaledLineHeight(a, 'label') + space.s2,
  );
  return {
    root: {
      flexDirection: 'row',
      alignSelf: 'stretch',
      borderRadius: a.tokens.radius.element,
    },
    /** In a row group (src/internal/rowGroup.ts): square, so the fills reach the row's edges (core ListItem `borderRadius: 0`). */
    square: {borderRadius: 0},
    density: {
      compact: {
        paddingVertical: space.s1,
        paddingHorizontal: space.s2,
        gap: space.s2,
      },
      balanced: {
        paddingVertical: space.s2,
        paddingHorizontal: space.s2,
        gap: space.s2,
      },
      spacious: {
        paddingVertical: space.s3,
        paddingHorizontal: space.s3,
        gap: space.s2,
      },
      table: {
        paddingVertical: space.s2,
        paddingHorizontal: space.s4,
        gap: space.s2,
        minHeight: Math.max(MIN_TOUCH_TARGET, a.scaled(MIN_TOUCH_TARGET)),
      },
    } satisfies Record<ItemDensity, ViewStyle>,
    align: {
      center: {alignItems: 'center'},
      start: {alignItems: 'flex-start'},
      'first-line': {alignItems: 'flex-start'},
    } satisfies Record<ItemAlign, ViewStyle>,
    /** first-line: each slot is centred in a box one label line tall. */
    firstLineSlot: {
      minHeight: scaledLineHeight(a, 'body'),
      justifyContent: 'center',
    },
    slot: {flexShrink: 0},
    text: {flexGrow: 1, flexShrink: 1, minWidth: 0},
    /** Large text: word end content under the label and description, at its own width. */
    stackedEnd: {alignSelf: 'flex-start', marginTop: space.s1},
    inline: {flexDirection: 'row', alignItems: 'baseline', columnGap: space.s1},
    label: {...label, color: c.textPrimary},
    /**
     * LIBRARY ADDITION `tone="destructive"`: the label and the leading slot's ink in the error colour stepped to 4.5:1 on
     * the surface, page and pressed fill (theme/contrast destructiveText), as iOS's destructive row; trailing content
     * stays as drawn.
     */
    destructiveWords: {color: destructiveText(a)},
    /** LIBRARY ADDITION `labelWeight`: the label in the body family at that weight. */
    labelWeight: {
      normal: a.fonts.resolve(
        a.tokens.font.family.body,
        a.tokens.font.weight.normal,
      ),
      medium: a.fonts.resolve(
        a.tokens.font.family.body,
        a.tokens.font.weight.medium,
      ),
      semibold: a.fonts.resolve(
        a.tokens.font.family.body,
        a.tokens.font.weight.semibold,
      ),
      bold: a.fonts.resolve(
        a.tokens.font.family.body,
        a.tokens.font.weight.bold,
      ),
    } satisfies Record<'normal' | 'medium' | 'semibold' | 'bold', TextStyle>,
    /** A node description: under the label like the string one. */
    descriptionNode: {alignSelf: 'stretch'},
    inlineLabel: {flexShrink: 1},
    /**
     * LIBRARY ADDITION `labelEndContent`: the label and the content after it share a wrapping row, the slot gap apart,
     * so the content follows the label and drops to the next line when the label fills the line (never cutting it).
     */
    labelRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      columnGap: space.s2,
      rowGap: space.s0_5,
    },
    labelInRow: {flexShrink: 1, maxWidth: '100%'},
    labelEnd: {flexShrink: 0, maxWidth: '100%'},
    description: {...textStyle(a, 'supporting'), color: c.textSecondary},
    /** LIBRARY ADDITION `endValue`: UIKit's value text — the label's type in the secondary colour, before the end content. */
    endValue: {...label, color: c.textSecondary},
    /** The end slot holding a value and the end content side by side. */
    endRow: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space.s2,
      flexShrink: 1,
      minWidth: 0,
    },
    /**
     * Below AX the value and the label share an overflow in proportion to their widths (the same shrink weight as the
     * label column), so a long value gives most and wraps inside its half of the row while a short one stays whole and
     * the label wraps. Nothing truncates: both wrap.
     */
    endValueShrink: {flexShrink: 1, minWidth: 0},
    /** The end slot when it holds a value: it may shrink (the value wraps), at most half the row. */
    slotShrink: {flexShrink: 1, minWidth: 0, maxWidth: '50%'},
    // Inline layout: the description gives way first (a much larger shrink weight than the label's).
    inlineDescription: {flexShrink: 1000},
    disabledWords: {color: c.textDisabled},
    highlighted: {backgroundColor: c.overlayHover},
    selected: {backgroundColor: selectionFill(a)},
    swipe: {
      /** Clips the panels and the slid-out row to the row's box. */
      frame: {
        alignSelf: 'stretch',
        overflow: 'hidden',
        borderRadius: a.tokens.radius.element,
      },
      squareFrame: {borderRadius: 0},
      panel: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        start: 0,
        end: 0,
        overflow: 'hidden',
      },
      /** Laid across the whole row, counter-translated so the entries stay put while the panel uncovers them. */
      entries: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        start: 0,
        end: 0,
        flexDirection: 'row',
        alignItems: 'stretch',
      },
      entriesLeading: {justifyContent: 'flex-start'},
      entriesTrailing: {justifyContent: 'flex-end'},
      /** The entries at their natural width; the outermost (last) at the panel's outer edge. They sit on the surface
       *  (core `swipeEntries`), so a translucent neutral entry does not take the panel's outermost fill through it. */
      entriesRow: {
        flexDirection: 'row',
        alignItems: 'stretch',
        backgroundColor: c.backgroundSurface,
      },
      entriesRowLeading: {flexDirection: 'row-reverse'},
      /** The travel before the axis is decided (see the header). */
      axisLock: {width: space.s2},
      entry: {
        minWidth: space.s12 + space.s6,
        paddingHorizontal: space.s3,
        gap: space.s1,
        alignItems: 'center',
        justifyContent: 'center',
      },
      entryLabel: {
        ...textStyle(a, 'supporting'),
        ...a.fonts.resolve(
          a.tokens.font.family.body,
          a.tokens.font.weight.medium,
        ),
      } satisfies TextStyle,
      fill: {
        neutral: {backgroundColor: c.neutral},
        accent: {backgroundColor: c.accent},
        destructive: {backgroundColor: destructiveFill(a)},
      } satisfies Record<ItemSwipeActionVariant, ViewStyle>,
      ink: {
        neutral: {color: c.textPrimary},
        accent: {color: c.onAccent},
        destructive: {color: c.onError},
      } satisfies Record<ItemSwipeActionVariant, TextStyle>,
      disabledFill: {backgroundColor: c.backgroundMuted},
      disabledInk: {color: c.textDisabled},
    },
    glyph: {
      width: glyphSide,
      height: glyphSide,
      borderRadius: a.tokens.radius.inner,
      backgroundColor: c.backgroundMuted,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    } satisfies ViewStyle,
    glyphTone: {
      blue: {
        fill: {backgroundColor: c.backgroundBlue},
        words: {color: c.textBlue},
        icon: {color: c.iconBlue},
      },
      cyan: {
        fill: {backgroundColor: c.backgroundCyan},
        words: {color: c.textCyan},
        icon: {color: c.iconCyan},
      },
      gray: {
        fill: {backgroundColor: c.backgroundGray},
        words: {color: c.textGray},
        icon: {color: c.iconGray},
      },
      green: {
        fill: {backgroundColor: c.backgroundGreen},
        words: {color: c.textGreen},
        icon: {color: c.iconGreen},
      },
      orange: {
        fill: {backgroundColor: c.backgroundOrange},
        words: {color: c.textOrange},
        icon: {color: c.iconOrange},
      },
      pink: {
        fill: {backgroundColor: c.backgroundPink},
        words: {color: c.textPink},
        icon: {color: c.iconPink},
      },
      purple: {
        fill: {backgroundColor: c.backgroundPurple},
        words: {color: c.textPurple},
        icon: {color: c.iconPurple},
      },
      red: {
        fill: {backgroundColor: c.backgroundRed},
        words: {color: c.textRed},
        icon: {color: c.iconRed},
      },
      teal: {
        fill: {backgroundColor: c.backgroundTeal},
        words: {color: c.textTeal},
        icon: {color: c.iconTeal},
      },
      yellow: {
        fill: {backgroundColor: c.backgroundYellow},
        words: {color: c.textYellow},
        icon: {color: c.iconYellow},
      },
    } satisfies Record<
      ItemGlyphTone,
      {fill: ViewStyle; words: {color: ColorValue}; icon: {color: ColorValue}}
    >,
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
  };
});
