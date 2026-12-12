// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Maps app's styles and geometry, all from tokens: the map's metrics and palettes (per map type, so every theme
 * and mode recolours the city), the floating controls, the sheet panels, the navigating chrome and the photo grid.
 * Map geometry (block and street sizes) derives from the spacing scale; angles and grid positions are data (data.ts).
 */
import type {ColorValue} from 'react-native';
import type {Astryx} from '@astryxdesign/react-native';
import {
  FLOATING_CONTROL_DP,
  MIN_TOUCH_TARGET,
  shadowStyle,
} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import type {Tone} from './data';
import type {MapMetrics} from './geo';
import type {MapType} from './state';

/** Block and street sizes from the spacing scale: a block is s12 + s8 (80 in Neutral), a street s3 (12). */
export function mapMetrics(a: Astryx): MapMetrics {
  const {space} = a.tokens;
  const block = space.s12 + space.s8;
  const street = space.s3;
  return {block, street, pitch: block + street};
}

export interface MapPalette {
  readonly land: ColorValue;
  readonly street: ColorValue;
  readonly avenue: ColorValue;
  readonly avenueEdge: ColorValue;
  readonly water: ColorValue;
  readonly park: ColorValue;
  readonly label: ColorValue;
  readonly waterLabel: ColorValue;
  readonly parkLabel: ColorValue;
  readonly transit: readonly [ColorValue, ColorValue];
  readonly route: ColorValue;
  readonly routeAlt: ColorValue;
  readonly user: ColorValue;
  readonly userHalo: ColorValue;
}

/** The map's colours for a map type, from the theme's tone families (no literal colours). */
export function mapPalette(a: Astryx, type: MapType): MapPalette {
  const c = a.tokens.color;
  const base: MapPalette = {
    land: c.backgroundMuted,
    street: c.backgroundCard,
    avenue: c.backgroundYellow,
    avenueEdge: c.borderYellow,
    water: c.backgroundBlue,
    park: c.backgroundGreen,
    label: c.textSecondary,
    waterLabel: c.textBlue,
    parkLabel: c.textGreen,
    transit: [c.dataCategoricalPurple, c.dataCategoricalOrange],
    route: c.iconAccent,
    routeAlt: c.iconSecondary,
    user: c.iconInfo,
    userHalo: c.infoMuted,
  };
  switch (type) {
    case 'standard':
      return base;
    case 'toned':
      return {
        ...base,
        land: c.backgroundGray,
        street: c.backgroundMuted,
        avenue: c.backgroundMuted,
        avenueEdge: c.borderGray,
        park: c.backgroundTeal,
        water: c.backgroundCyan,
        parkLabel: c.textTeal,
        waterLabel: c.textCyan,
      };
    case 'transit':
      return {
        ...base,
        avenue: c.backgroundCard,
        avenueEdge: c.border,
        park: c.backgroundGray,
        parkLabel: c.textSecondary,
      };
  }
}

/** A tone family's fill and mark (pins, result glyphs). */
export function toneColors(
  a: Astryx,
  tone: Tone,
): {fill: ColorValue; mark: ColorValue; solid: ColorValue} {
  const c = a.tokens.color;
  const fills: Record<Tone, ColorValue> = {
    blue: c.backgroundBlue,
    cyan: c.backgroundCyan,
    green: c.backgroundGreen,
    orange: c.backgroundOrange,
    pink: c.backgroundPink,
    purple: c.backgroundPurple,
    red: c.backgroundRed,
    teal: c.backgroundTeal,
    yellow: c.backgroundYellow,
  };
  const marks: Record<Tone, ColorValue> = {
    blue: c.textBlue,
    cyan: c.textCyan,
    green: c.textGreen,
    orange: c.textOrange,
    pink: c.textPink,
    purple: c.textPurple,
    red: c.textRed,
    teal: c.textTeal,
    yellow: c.textYellow,
  };
  const solids: Record<Tone, ColorValue> = {
    blue: c.iconBlue,
    cyan: c.iconCyan,
    green: c.iconGreen,
    orange: c.iconOrange,
    pink: c.iconPink,
    purple: c.iconPurple,
    red: c.iconRed,
    teal: c.iconTeal,
    yellow: c.iconYellow,
  };
  return {fill: fills[tone], mark: marks[tone], solid: solids[tone]};
}

/** A pin's head diameter (a touch target's worth of hit area is added around it). */
export function pinSize(a: Astryx, selected: boolean): number {
  return selected ? a.tokens.space.s9 : a.tokens.space.s6;
}

/** The route line's width; the alternative is thinner. */
export const routeWidth = (a: Astryx, primary: boolean): number =>
  primary ? a.tokens.space.s1_5 : a.tokens.space.s1;

export const useMapsStyles = createStyles(a => {
  const c = a.tokens.color;
  const {space, radius, size} = a.tokens;
  const m = mapMetrics(a);
  return {
    screen: {flex: 1, backgroundColor: c.backgroundBody, overflow: 'hidden'},
    fill: {flex: 1},
    absolute: {position: 'absolute', left: 0, top: 0, right: 0, bottom: 0},
    // ——— Map
    world: {position: 'absolute', left: 0, top: 0, transformOrigin: 'top left'},
    mapA11y: {position: 'absolute', left: 0, top: 0, right: 0, bottom: 0},
    streetLabel: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
    },
    labelText: {paddingHorizontal: space.s0_5},
    diagonal: {
      position: 'absolute',
      height: m.street,
      borderRadius: radius.full,
    },
    station: {
      position: 'absolute',
      width: space.s3,
      height: space.s3,
      borderRadius: radius.full,
      borderWidth: size.borderWidth * 2,
      backgroundColor: c.backgroundCard,
    },
    pinHit: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'flex-end',
      minWidth: MIN_TOUCH_TARGET,
      minHeight: MIN_TOUCH_TARGET,
      transformOrigin: 'bottom center',
    },
    pinOnTop: {zIndex: 2},
    pinPress: {alignItems: 'center'},
    centerText: {textAlign: 'center'},
    pinHead: {
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.full,
      borderWidth: size.borderWidth * 2,
      borderColor: c.backgroundCard,
      ...shadowStyle(a.tokens.shadow.low),
    },
    pinTail: {
      width: space.s2,
      height: space.s2,
      marginTop: -space.s1,
      transform: [{rotate: '45deg'}],
    },
    pinLabel: {
      position: 'absolute',
      top: '100%',
      alignItems: 'center',
      minWidth: space.s12 * 3,
      paddingTop: space.s0_5,
    },
    pinPressed: {
      position: 'absolute',
      left: 0,
      top: 0,
      right: 0,
      bottom: 0,
      borderRadius: radius.full,
      backgroundColor: c.overlayPressed,
    },
    pinDot: {
      width: space.s2,
      height: space.s2,
      borderRadius: radius.full,
      backgroundColor: c.backgroundCard,
    },
    user: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
      width: space.s8,
      height: space.s8,
      borderRadius: radius.full,
      transformOrigin: 'center',
    },
    userDot: {
      width: space.s4,
      height: space.s4,
      borderRadius: radius.full,
      borderWidth: size.borderWidth * 3,
      borderColor: c.backgroundCard,
      ...shadowStyle(a.tokens.shadow.low),
    },
    // ——— Floating controls (top trailing)
    // M4: on the page gutter, clear of the status bar (they sat 8 pt under it and 12 pt in).
    controls: {
      position: 'absolute',
      end: space.s4,
      alignItems: 'flex-end',
      gap: space.s2,
    },
    // The system Maps' floating controls (Showcase icon-button references): one glass capsule 48 pt wide holding 48 pt
    // slots, fully rounded, so the capsule's ends are concentric with its buttons.
    controlStack: {
      borderRadius: FLOATING_CONTROL_DP / 2,
      overflow: 'hidden',
      ...shadowStyle(a.tokens.shadow.med),
    },
    controlStackFill: {backgroundColor: c.backgroundPopover},
    controlDivider: {
      height: size.borderWidth,
      backgroundColor: c.border,
      marginHorizontal: space.s2,
    },
    controlButton: {
      width: FLOATING_CONTROL_DP,
      height: FLOATING_CONTROL_DP,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // ——— Sheet panels
    panelHeader: {
      paddingHorizontal: space.s4,
      paddingBottom: space.s2,
      gap: space.s2,
    },
    titleRow: {flexDirection: 'row', alignItems: 'flex-start', gap: space.s2},
    titleWords: {flex: 1, gap: space.s0_5},
    panelBody: {paddingHorizontal: space.s4, gap: space.s5},
    // Android pins the chips in the header (panels.tsx pinsChips): the body starts the section gap below them, as it did
    // when the chips were its first row (header padding s2 + this = s5).
    panelBodyBelowPinnedChips: {paddingTop: space.s5 - space.s2},
    section: {gap: space.s2},
    // At least the default 96 pt; HomeBody widens every tile to the widest favourite word (FavoriteWordSizer).
    favoriteTile: {
      width: space.s12 * 2,
      minWidth: space.s12 * 2,
      alignItems: 'center',
      gap: space.s1,
      paddingVertical: space.s1,
    },
    favoriteWords: {alignItems: 'center', alignSelf: 'stretch'},
    // Accessibility text sizes: one favourite per row, the glyph over the name and distance, start-aligned (Apple Maps'
    // Places row at AX5); hairlines between rows.
    favoriteRow: {
      alignSelf: 'stretch',
      alignItems: 'flex-start',
      gap: space.s1,
      paddingVertical: space.s2,
    },
    favoriteRowWords: {alignItems: 'flex-start', alignSelf: 'stretch'},
    favoriteDivider: {height: size.borderWidth, backgroundColor: c.border},
    // The stacked row's glyph (panels.tsx FixedFavoriteGlyph): ItemGlyph's default side and tone pairs, kept at every text
    // size (Apple Maps' 32 pt Places glyph at AX5). The pairs restate the library's Item.styles `glyphTone`
    // (background<Tone> / text<Tone>); the Maps test compares them with an ItemGlyph render so a retune can't drift.
    favoriteGlyphFixed: {
      width: size.elementMd,
      height: size.elementMd,
      borderRadius: radius.inner,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    // The muted tile of an untoned glyph (a recent search), ItemGlyph's own `backgroundMuted`.
    glyphMutedFill: {backgroundColor: c.backgroundMuted},
    favoriteGlyphTone: {
      blue: {
        fill: {backgroundColor: c.backgroundBlue},
        words: {color: c.textBlue},
      },
      cyan: {
        fill: {backgroundColor: c.backgroundCyan},
        words: {color: c.textCyan},
      },
      green: {
        fill: {backgroundColor: c.backgroundGreen},
        words: {color: c.textGreen},
      },
      orange: {
        fill: {backgroundColor: c.backgroundOrange},
        words: {color: c.textOrange},
      },
      pink: {
        fill: {backgroundColor: c.backgroundPink},
        words: {color: c.textPink},
      },
      purple: {
        fill: {backgroundColor: c.backgroundPurple},
        words: {color: c.textPurple},
      },
      red: {
        fill: {backgroundColor: c.backgroundRed},
        words: {color: c.textRed},
      },
      teal: {
        fill: {backgroundColor: c.backgroundTeal},
        words: {color: c.textTeal},
      },
      yellow: {
        fill: {backgroundColor: c.backgroundYellow},
        words: {color: c.textYellow},
      },
    } satisfies Record<
      Tone,
      {fill: {backgroundColor: ColorValue}; words: {color: ColorValue}}
    >,
    // Unseen: sizes to the widest favourite word (panels.tsx FavoriteWordSizer); words sit on their own lines.
    favoriteSizer: {
      position: 'absolute',
      top: 0,
      start: 0,
      opacity: 0,
      alignItems: 'flex-start',
    },
    metaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      columnGap: space.s2,
      rowGap: space.s1,
    },
    actionRow: {flexDirection: 'row', gap: space.s2},
    photo: {width: space.s12 * 3},
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space.s2,
    },
    routeEnd: {flexDirection: 'row', alignItems: 'center', gap: space.s2},
    turnGlyph: {
      width: size.elementMd,
      height: size.elementMd,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.full,
      backgroundColor: c.backgroundMuted,
    },
    // ——— Navigating chrome
    banner: {position: 'absolute', left: space.s3, right: space.s3},
    bannerWords: {flex: 1, gap: space.s0_5},
    bannerTurn: {
      width: size.elementLg,
      height: size.elementLg,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.element,
      backgroundColor: c.accent,
    },
    bottomBar: {position: 'absolute', left: space.s3, right: space.s3},
    // ——— Photos screen
    photosContent: {padding: space.s4, gap: space.s4},
  };
});
